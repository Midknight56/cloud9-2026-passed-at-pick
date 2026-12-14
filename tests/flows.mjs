import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import { chromium } from 'playwright'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)

const historical = Boolean(process.env.STUDY_SOURCE)
const port = Number(process.env.TEST_PORT || 19721)
const url = 'http://127.0.0.1:' + port
const run = spawn(
  process.env.PYTHON_EXE || 'python',
  [
    'serve.py',
    '--port',
    String(port),
    ...(historical ? ['--source', process.env.STUDY_SOURCE] : []),
  ],
  { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] },
)
const done = new Promise((resolve) => run.once('exit', resolve))
const errors = []
const folder = 'test-results'
let browser
try {
  await fs.mkdir(folder, { recursive: true })
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Server start timeout')), 8000)
    run.stdout.on('data', (data) => {
      if (data.toString().includes(url)) {
        clearTimeout(timer)
        resolve()
      }
    })
    run.on('exit', () => {
      clearTimeout(timer)
      reject(Error('Launch failed'))
    })
  })
  assert.equal((await fetch(url + '/serve.py')).status, 404)
  const response = await fetch(url + '/cases')
  assert.match(response.headers.get('cache-control'), /no-store/)
  const cases = await response.json()
  assert.equal(cases.kind, historical ? 'historical' : 'practice')
  browser = await chromium.launch({ headless: true, args: ['--disable-gpu'] })
  const page = await browser.newPage({
    viewport: { width: 1440, height: 950 },
    reducedMotion: 'reduce',
  })
  page.on('pageerror', (e) => errors.push(historical ? e.name : e.stack))
  page.on('request', (q) => {
    if (!q.url().startsWith(url + '/')) errors.push('remote dependency')
  })
  if (!historical) await page.addInitScript({ path: require.resolve('axe-core/axe.min.js') })
  await page.goto(url + '/?case=999999')
  await page.locator('#study').waitFor({ timeout: 8000 })
  const click = async (s) => page.locator(s).click({ timeout: 4000 })
  const select = async (s, v) => page.locator(s).selectOption(String(v), { timeout: 4000 })
  const label = async (s) => (await page.locator(s).innerText()).trim()
  const snap = async (name) => {
    if (!historical) await page.screenshot({ path: folder + '/' + name + '.png', fullPage: true })
  }
  const fit = async () => {
    const a = await page.evaluate(() => ({
      width: innerWidth,
      doc: document.documentElement.scrollWidth,
      bad: [...document.querySelectorAll('main>* ,select,.tickets,.ticket,.panel')]
        .filter((el) => el.getBoundingClientRect().right > innerWidth + 1)
        .map((el) => el.className || el.id),
    }))
    assert.ok(a.doc <= a.width + 1, JSON.stringify(a))
  }
  assert.equal(await page.locator('#study').inputValue(), '0')
  assert.equal(await page.locator('#study option').count(), cases.cards.length)
  const studyLabels = await page.locator('#study option').allTextContents()
  assert.equal(new Set(studyLabels).size, cases.cards.length)
  for (const c of cases.cards) {
    assert.ok(c.rows.every((row) => historical
      ? row.match?.seriesId && row.match?.gameId && row.match?.date
      : !['match', 'gameId', 'seriesId', 'date'].some((field) => field in row)))
  }
  await fit()
  await snap('desktop')
  if (!historical) {
    const checks = await page.evaluate(async () => {
      const results = await window.axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
      })
      return results.violations.map((item) => ({
        rule: item.id,
        hits: item.nodes.length,
        selector: item.nodes[0].target,
        why: item.nodes[0].failureSummary?.slice(0, 175),
      }))
    })
    await fs.writeFile(folder + '/accessibility.json', JSON.stringify(checks, null, 2))
    assert.deepEqual(checks, [], 'Review accessibility.json')
  }
  await page.evaluate(() => (document.documentElement.style.fontSize = '32px'))
  await fit()
  await page.evaluate(() => document.documentElement.style.removeProperty('font-size'))
  for (let i = 0; i < cases.cards.length; i++) {
    await select('#study', i)
    assert.equal(await page.locator('#study').inputValue(), String(i))
    assert.ok(!(await label('main')).match(/undefined|NaN|\[object Object\]/))
    await fit()
  }
  await click('#reset')
  await click('#change')
  assert.equal(await page.locator('#change').getAttribute('aria-pressed'), 'true')
  if (!historical) {
    assert.match(await label('.box'), /Both open in 2 of 10 games/)
    assert.equal(await page.locator('.ticket h2').first().innerText(), 'Vesper')
  }
  await snap('comparison')
  await click('#s1')
  await click('#s2')
  await click('#s0')
  if (!historical) {
    const first = cases.cards[0]
    const rowIds = async () => page.locator('.ledger input').evaluateAll((boxes) => boxes.map((b) => b.id))
    const ids = (rows) => rows.map((r) => 'pick-' + r.s + '-' + r.n)
    const filterText = () => page.locator('#filter option:checked').textContent()
    for (const scope of [1, 2, 0]) {
      await click('#s' + scope)
      const rows = first.rows.filter((r) => !scope || (scope === 1 ? r.n === 1 : r.n > 1))
      assert.equal(await page.locator('#filter').inputValue(), 'all')
      for (const side of [0, 1]) {
        for (const fate of ['prior', 'own', 'rival', 'taken', 'selected', 'passed']) {
          const button = '#k' + side + '-' + fate
          await click(button)
          const eligible = rows.filter((r) => r.outcomes[side][0] === fate)
          assert.equal(Number(await label(button + ' b')), eligible.length)
          assert.deepEqual(await rowIds(), ids(eligible))
          assert.equal(await filterText(), first.pair[side] + ' · ' + await label(button + ' span'))
          assert.equal(await page.locator('.fates [aria-pressed=true]').count(), 1)
          assert.equal(await page.locator(button).getAttribute('aria-pressed'), 'true')
          assert.equal(await page.locator('#clear-filter').count(), Number(!eligible.length))
        }
      }
      await click('#both-open')
      const shared = rows.filter((r) => r.outcomes.every(([v]) => ['selected', 'passed'].includes(v)))
      assert.deepEqual(await rowIds(), ids(shared))
      assert.equal(shared.length, scope ? 1 : 2)
      assert.equal(await filterText(), 'Both open')
      assert.equal(await page.locator('.fates [aria-pressed=true]').count(), 0)
    }
    await click('#both-open')
    assert.equal(await page.locator('#filter').inputValue(), 'all')
    await select('#filter', 'both')
    assert.equal(await page.locator('#both-open').getAttribute('aria-pressed'), 'true')
    await page.locator('#pick-1-1').check()
    await page.locator('#pick-2-2').check()
    await click('#k0-passed')
    assert.equal(await label('#result-count'), '0 of 10 games')
    assert.match(await label('.ledger .empty'), /Vesper · Passed/)
    assert.equal(await page.locator('.pinned-draft').count(), 2)
    await click('#change')
    assert.equal(await filterText(), 'Vesper · Passed')
    assert.equal(await page.locator('.ledger input').count(), 0)
    await click('#clear-filter')
    assert.equal(await page.locator('.ledger input:checked').count(), 2)
    await click('#k0-passed')
    await click('#k0-passed')
    assert.equal(await page.locator('#filter').inputValue(), 'all')
    await click('#s1')
    assert.match(await label('.pinned-draft'), /S1 · G1/)
    await click('#s2')
    assert.match(await label('.pinned-draft'), /S2 · G2/)
    await click('#s0')
    assert.equal(await page.locator('.pinned-draft').count(), 2)
    await select('#study', 1)
    assert.equal(await page.locator('.pinned-draft').count(), 0)
    await click('#reset')
    await click('#change')
    const originalSize = page.viewportSize()
    await page.setViewportSize({ width: 320, height: 640 })
    await page.evaluate(() => (document.documentElement.style.fontSize = '32px'))
    await fit()
    await page.locator('#k0-prior').focus()
    await page.keyboard.press('Space')
    assert.equal(await page.locator('#filter:focus').count(), 1)
    await page.keyboard.press('Tab')
    for (const checked of [true, false]) {
      await page.keyboard.press('Space')
      const saved = page.locator('#pick-3-2:focus')
      assert.equal(await saved.isChecked(), checked)
      assert.ok(
        await saved.evaluate((box) => {
          const row = box.closest('.tableWrap').getBoundingClientRect()
          const rect = box.getBoundingClientRect()
          return (
            rect.left >= row.left &&
            rect.right <= row.right &&
            rect.top >= 0 &&
            rect.bottom <= innerHeight
          )
        }),
      )
    }
    await page.evaluate(() => document.documentElement.style.removeProperty('font-size'))
    await page.setViewportSize(originalSize)
    await select('#filter', 'all')
  }
  await page.locator('#k0-passed').focus()
  await page.keyboard.press('Enter')
  assert.equal(await page.locator('#filter:focus').count(), 1)
  assert.equal(await page.locator('#filter').getAttribute('aria-describedby'), 'result-count')
  assert.match(await page.locator('#k0-passed').getAttribute('aria-label'), /Passed [0-9]+ for /)
  await select('#filter', 'all')
  await select('#filter', 'passed')
  assert.ok(await page.locator('.ledger input').count())
  assert.equal(await page.locator('.fates [aria-pressed=true]').count(), 0)
  if (!historical) assert.equal(await page.locator('.ledger input').count(), 4)
  const pinned = await page.locator('.match-ref').first().textContent()
  await page.locator('.ledger input').first().check()
  await select('#filter', 'all')
  assert.ok((await label('.brief')).includes(' · G'))
  assert.ok((await label('.pinned-draft')).includes(pinned))
  if (historical) {
    const ref = cases.cards[0].rows.find((r) => r.outcomes.some(([v]) => v === 'passed')).match
    assert.ok([ref.seriesId, ref.gameId, ref.date].every((v) => pinned.includes(v)))
    await page.emulateMedia({ media: 'print' })
    assert.ok(await page.locator('.pinned-draft').isVisible())
    assert.ok((await label('.pinned-draft')).includes(pinned))
    await page.emulateMedia({ media: 'screen' })
  } else {
    assert.ok(!(await label('.brief')).includes('Game ID'))
  }
  await snap('brief')
  if (!historical)
    await page.pdf({ path: folder + '/handout.pdf', format: 'A4', printBackground: false })
  await click('#reset')
  for (const [width, height] of [
    [980, 780],
    [720, 910],
    [390, 844],
    [320, 640],
  ]) {
    await page.setViewportSize({ width, height })
    await fit()
    if (width === 390) await snap('mobile')
    if (width === 320) {
      const wrap = page.locator('.tableWrap')
      const choice = page.locator('.ledger input').first()
      await choice.scrollIntoViewIfNeeded()
      await wrap.evaluate((t) => (t.scrollLeft = t.scrollWidth))
      const before = await wrap.evaluate((t) => t.scrollLeft)
      await choice.focus()
      await page.keyboard.press('Space')
      assert.equal(await wrap.evaluate((t) => t.scrollLeft), before)
      assert.equal(await page.locator('.ledger input:focus').count(), 1)
      assert.ok(await choice.isChecked())
    }
  }
  await page.keyboard.press('Tab')
  assert.ok(await page.evaluate(() => document.activeElement !== document.body))
  const selected = cases.cards.length > 1 ? '1' : '0'
  await select('#study', selected)
  await page.reload()
  await page.waitForFunction((id) => document.querySelector('#study')?.value === id, selected, {
    timeout: 6000,
  })
  await page.route('**/cases', (route) => route.fulfill({ status: 503, body: 'test' }))
  await page.reload()
  await page.locator('#retry').waitFor({ timeout: 5000 })
  await page.unroute('**/cases')
  await click('#retry')
  await page.locator('#study').waitFor({ timeout: 5000 })
  if (historical) {
    await page.route('**/status', (r) => r.abort('failed'))
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await page.getByText('Offline.', { exact: false }).waitFor({ timeout: 8000 })
    assert.equal(await page.locator('#study').count(), 0)
  } else {
    // Use two otherwise identical invented studies to exercise private-mode
    // labels, escaping and print layout without an archive or saved artifacts.
    const local = {
      kind: 'historical',
      report: {},
      cards: [0, 1].map((index) => ({
        ...cases.cards[0],
        rows: cases.cards[0].rows.map((r) => ({
          ...r,
          match: {
            seriesId: 'series<&' + index + '-' + r.s,
            gameId: 'draft"' + index + '-' + r.s,
            date: '2026-06-18',
          },
        })),
      })),
    }
    await page.route('**/status', (r) => r.fulfill({ json: { kind: 'historical' } }))
    await page.route('**/cases', (r) => r.fulfill({ json: local }))
    await page.goto(url)
    await page.locator('#study').waitFor({ timeout: 5000 })
    const labels = await page.locator('#study option').allTextContents()
    assert.equal(new Set(labels).size, 2)
    assert.ok(labels.every((s) => s.includes(local.cards[0].event) && s.includes(local.cards[0].dates[0])))
    await select('#study', 1)
    const reference = 'Series series<&1-1 · G1 · 2026-06-18 · Game ID draft"1-1'
    assert.equal(await page.locator('.match-ref').first().textContent(), reference)
    await page.locator('#pick-1-1').check()
    await click('#k0-passed')
    assert.ok((await label('.pinned-draft')).includes(reference))
    assert.equal(page.url(), url + '/?case=1')
    await page.emulateMedia({ media: 'print' })
    assert.ok(await page.locator('.pinned-draft').isVisible())
    assert.ok((await label('.pinned-draft')).includes(reference))
    assert.ok(await page.locator('.ledger').isHidden())
    await page.emulateMedia({ media: 'screen' })
    await page.unroute('**/cases')
    await page.unroute('**/status')

    const missing = structuredClone(cases)
    delete missing.cards[1].scopes
    const partial = structuredClone(cases)
    partial.cards[1].scopes[2].counts[1] = null
    const badRow = structuredClone(cases)
    badRow.cards[1].rows[0].outcomes.pop()
    const oldLocal = { ...cases, kind: 'historical' }
    const exposed = { ...local, kind: 'practice' }
    for (const data of [missing, partial, badRow, oldLocal, exposed, { ...cases, kind: 'unknown' }]) {
      await page.route('**/cases', (r) => r.fulfill({ json: data }))
      await page.goto(url) // Start at the intact first card.
      await page.locator('#retry').waitFor({ timeout: 5000 })
      assert.equal(await page.locator('#study, #print, .ledger, .brief').count(), 0)
      await page.unroute('**/cases')
    }
    const single = { ...cases, cards: [{ ...cases.cards[0], optionalNote: null }] }
    await page.route('**/cases', (r) => r.fulfill({ json: single }))
    await click('#retry')
    await page.locator('#study').waitFor({ timeout: 5000 })
    assert.equal(await page.locator('#study option').count(), 1)
    await click('#s2')
    assert.ok(await page.locator('#print').isEnabled())
    await page.unroute('**/cases')

    // A failed redraw after a successful load must also discard the old print view.
    await page.locator('#app').evaluate((root) => {
      Object.defineProperty(root, 'innerHTML', {
        configurable: true,
        set() {
          delete this.innerHTML
          throw new Error('Simulated render failure')
        },
      })
    })
    await click('#change')
    await page.locator('#retry').waitFor({ timeout: 5000 })
    assert.equal(await page.locator('#study, #print, .ledger, .brief').count(), 0)
    await click('#retry')
    await page.locator('#study').waitFor({ timeout: 5000 })
    assert.equal(await page.locator('#study option').count(), cases.cards.length)
  }
  assert.deepEqual(errors, [])
  console.log(
    'PASS',
    cases.kind,
    cases.cards.length,
    'case paths, 5 layouts, 200% desktop text, controls, retry and private file checks',
  )
} finally {
  if (browser) await browser.close()
  run.kill()
  await done
}
