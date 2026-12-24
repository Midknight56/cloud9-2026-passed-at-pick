import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import os from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { checkArtwork } from './artwork.mjs'

const origin = 'http://127.0.0.1:9283'
const folder = process.argv[2]
const minimumMemory = 8 * 1024 * 1024 * 1024
if (os.freemem() < minimumMemory) {
  throw new Error(`Not enough free memory for the browser test: ${Math.floor(os.freemem() / 1024 / 1024)} MB available, 8192 MB required.`)
}
const browser = await chromium.launch({ headless: true, args: ['--disable-gpu', '--mute-audio'] })
try {
  const context = await browser.newContext({ hasTouch: true, viewport: { width: 1440, height: 950 } })
  const page = await context.newPage()
  const errors = []
  const failedRequests = []
  let loading = 0
  const externalRequests = []
  page.setDefaultTimeout(6000)
  page.on('pageerror', (error) => errors.push(error.name))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('requestfinished', () => { loading -= 1 })
  page.on('requestfailed', (request) => {
    loading -= 1
    failedRequests.push(request.url())
  })
  page.on('request', (request) => {
    loading += 1
    if (new URL(request.url()).origin !== origin) externalRequests.push(request.url())
  })
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === origin) return route.continue()
    return route.abort()
  })

  await page.goto(origin + '/')
  const favicon = await context.request.get(origin + '/favicon.ico')
  assert.equal(favicon.status(), 200)
  assert.match(favicon.headers()['content-type'], /image\/x-icon/i)
  await page.locator('#app tbody tr').first().waitFor()
  assert.equal(
    (await page.getByRole('heading', { level: 1 }).innerText()).trim(),
    'Team Liquid Alienware picked Orianna in 14% of games. When it was open, they picked it 8 of 13 times.',
  )
  const orianna = page.getByRole('row').filter({ hasText: 'Orianna' })
  assert.equal(await orianna.count(), 1)
  const openCount = orianna.getByRole('button', { name: /8 of 13/ })
  assert.equal(await openCount.count(), 1)
  await openCount.click()
  const dialog = page.getByRole('dialog')
  await dialog.waitFor({ state: 'visible' })
  assert.equal(await dialog.locator('tbody tr').count(), 13)
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'hidden' })

  const mainText = await page.locator('body').innerText()
  assert.doesNotMatch(mainText, /invented|practice|sample|demo|simulated/i)
  await page.setViewportSize({ width: 390, height: 844 })
  const mobileWidth = await page.evaluate(() => document.documentElement.scrollWidth)
  assert.ok(mobileWidth <= 390, `The main page scrolls horizontally at 390 pixels: ${mobileWidth}`)
  assert.deepEqual(await context.cookies(), [])
  assert.deepEqual(await page.evaluate(async () => [
    document.cookie,
    localStorage.length,
    (await navigator.serviceWorker.getRegistrations()).length,
  ]), ['', 0, 0])
  // The next page cuts off a picture that still loads, and it would count as failed. So wait for the last picture.
  for (let turn = 0, quiet = 0; quiet < 4; turn += 1) {
    assert.ok(turn < 400, `${loading} files still load after 20 seconds`)
    quiet = loading ? 0 : quiet + 1
    await page.waitForTimeout(50)
  }
  assert.deepEqual(errors, [])
  assert.deepEqual(failedRequests, [])
  assert.deepEqual(externalRequests, [])

  await page.goto(origin + '/pairs.html')
  const tap = (selector) => page.locator(selector).tap()
  const cases = JSON.parse(await readFile(join(folder, 'cases'), 'utf8'))
  await page.locator('#study').waitFor()
  assert.deepEqual(errors, [])
  assert.deepEqual(failedRequests, [])
  assert.equal(await page.locator('#study option').count(), cases.cards.length)
  const card = cases.cards[0]
  assert.ok((await page.locator('.hero p').innerText()).includes(card.team))
  assert.deepEqual(
    new Set(await page.locator('.ticket h2').allTextContents()),
    new Set(card.pair),
  )
  assert.equal(await page.locator('.ticket').count(), 2)
  const activeTicket = await page.locator('.ticket').first().locator('.fates button').evaluateAll((buttons) =>
    buttons.find((button) => Number(button.querySelector('b').textContent) > 0)?.id)
  assert.ok(activeTicket, 'a ticket has an outcome to filter')
  await tap('#' + activeTicket)
  assert.equal(await page.locator('#' + activeTicket).getAttribute('aria-pressed'), 'true')
  await page.locator('#filter').selectOption('all')
  const ledgerRows = page.locator('.ledger tbody tr')
  assert.ok(await ledgerRows.count() > 0, 'real card rows render')
  const pin = ledgerRows.first().locator('input[type="checkbox"]')
  await pin.check()
  assert.equal(await page.locator('.pinned-draft').count(), 1, 'a saved row appears in the brief')
  const pdf = await page.pdf({ path: join(folder, 'pair-package.pdf'), format: 'A4', printBackground: false })
  assert.equal(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length, 1)
  await page.setViewportSize({ width: 1440, height: 950 })
  await checkArtwork(page)
  await page.route('**/dispenser.svg', (route) => route.abort())
  await page.route('**/cases', (route) => route.fulfill({ status: 404 }))
  await page.reload()
  await page.locator('#retry:focus').waitFor()
  assert.equal(await page.locator('.brief').count(), 0)
  await page.unroute('**/cases')
  await tap('#retry')
  await page.locator('#study').waitFor()
  await page.waitForLoadState('networkidle')
  await checkArtwork(page, 'missing')
  await page.screenshot({ path: join(folder, 'no-illustration.png') })
  assert.ok((await page.locator('.source').innerText()).startsWith('Real drafts ·'))
  assert.deepEqual(await page.evaluate(async () => [localStorage.length, sessionStorage.length,
    (await navigator.serviceWorker.getRegistrations()).length, (await caches.keys()).length]), [0, 0, 0, 0])
  await page.unroute('**/dispenser.svg')
  errors.length = 0
  failedRequests.length = 0
  externalRequests.length = 0
  await page.reload()
  await page.locator('#study').waitFor()
  await checkArtwork(page)
  assert.deepEqual(errors, [])
  assert.deepEqual(externalRequests, [])
  console.log('PASS real data headline and ledger, 390 pixel layout, no storage or external requests, real pair ticket filter, pin, one page, 404 recovery and artwork recovery', browser.version())
} finally {
  await browser.close()
}
