import assert from 'node:assert/strict'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { checkArtwork } from './artwork.mjs'

const url = 'http://127.0.0.1:9283/'
const folder = process.argv[2]
const browser = await chromium.launch({ headless: true, args: ['--disable-gpu'] })
try {
  const page = await browser.newPage({ hasTouch: true, viewport: { width: 390, height: 844 } })
  const errors = []
  page.setDefaultTimeout(6000)
  page.on('pageerror', (e) => errors.push(e.name))
  await page.route('**/*', (r) => {
    if (r.request().url().startsWith(url)) return r.continue()
    errors.push('remote request')
    return r.abort()
  })
  await page.goto(url)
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
  await page.route('**/dispenser.svg', (r) => r.abort())
  await page.route('**/cases', (r) => r.fulfill({ status: 404 }))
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
  console.log('PASS two packaged exercises, mobile touch, 3 groups, 4 pins, 2 A4 sheets, 404 recovery, missing art, no stored data', browser.version())
} finally {
  await browser.close()
}
