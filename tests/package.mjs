import assert from 'node:assert/strict'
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
  const externalRequests = []
  page.setDefaultTimeout(6000)
  page.on('pageerror', (error) => errors.push(error.name))
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== origin) externalRequests.push(request.url())
  })
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === origin) return route.continue()
    return route.abort()
  })

  await page.goto(origin + '/')
  await page.locator('#app tbody tr').first().waitFor()
  assert.equal(
    (await page.getByRole('heading', { level: 1 }).innerText()).trim(),
    'Team Liquid Alienware picked Orianna in 14% of games. When it was open: 8 of 13.',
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
  assert.deepEqual(errors, [])
  assert.deepEqual(externalRequests, [])

  await page.goto(origin + '/pairs.html')
  const tap = (selector) => page.locator(selector).tap()
  const tickets = () => page.locator('.ticket').evaluateAll((items) => items.map((item) => [
    item.querySelector('h2').textContent, item.querySelector('.basis').firstChild.textContent,
  ]))
  const expect = (first, second) => [['Vesper', first], ['Briarwood', second]]
  await page.locator('#study').waitFor()
  assert.equal(await page.locator('#study option').count(), 2)
  for (const [i, team] of ['Northstar', 'Southbank'].entries()) {
    await page.locator('#study').selectOption(String(i))
    assert.ok((await page.locator('.hero p').innerText()).includes(team))
    assert.equal(await page.locator('.pinned-draft').count(), 0)
    assert.deepEqual(await tickets(), expect('2 / 10', '4 / 10').reverse())
    await tap('#change')
    assert.deepEqual(await tickets(), expect('2 / 2', '4 / 8'))
    await tap('#k0-passed')
    assert.ok(await page.locator('.empty').isVisible())
    await page.locator('#filter').selectOption('passed')
    assert.equal(await page.locator('.pin').count(), 4)
    assert.ok(await page.locator('.pin').first().evaluate((label) =>
      label.offsetHeight >= 44 && label.offsetWidth >= 44))
    assert.match(await page.locator('tbody tr:first-child').innerText(), i ? /Rival took later/ : /Selected later/)
    await tap('#pick-1-1')
    await tap('#k0-rival')
    await tap('#pick-8-1')
    await tap('#back-to-tickets')
    await tap('#s1')
    assert.deepEqual(await tickets(), expect('1 / 1', '2 / 3'))
    await tap('#s2')
    assert.deepEqual(await tickets(), expect('1 / 1', '2 / 5'))
    assert.match(await page.locator('.scope').innerText(), /Game 2 only/)
    await tap('#s0')
    await tap('#pick-2-2')
    await tap('#pick-5-2')
    assert.equal(await page.locator('.pinned-draft').count(), 4)
    const pdf = await page.pdf({ path: join(folder, team + '-package.pdf'), format: 'A4', printBackground: false })
    assert.equal(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length, 1)
  }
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
  await tap('#change')
  assert.deepEqual(await tickets(), expect('2 / 2', '4 / 8'))
  await page.screenshot({ path: join(folder, 'no-illustration.png') })
  assert.equal(await page.locator('#study').inputValue(), '1')
  assert.equal(await page.locator('.pinned-draft').count(), 0)
  assert.deepEqual(await page.evaluate(async () => [localStorage.length, sessionStorage.length,
    (await navigator.serviceWorker.getRegistrations()).length, (await caches.keys()).length]), [0, 0, 0, 0])
  await page.unroute('**/dispenser.svg')
  await page.reload()
  await page.locator('#study').waitFor()
  await checkArtwork(page)
  assert.deepEqual(errors, [])
  assert.deepEqual(externalRequests, [])
  console.log('PASS real data headline and ledger, 390 pixel layout, no storage or external requests, two packaged exercises, mobile touch, 3 groups, 4 pins, 2 A4 sheets, 404 recovery and artwork recovery', browser.version())
} finally {
  await browser.close()
}
