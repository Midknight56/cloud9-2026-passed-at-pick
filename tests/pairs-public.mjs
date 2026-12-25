import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { chromium } from 'playwright'

const require = createRequire(import.meta.url)
const pairsPath = 'public-data/pairs.json'
const keys = (value) => {
  if (Array.isArray(value)) return value.flatMap(keys)
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, item]) => [key, ...keys(item)])
  }
  return []
}
try {
  await fs.access(pairsPath)
} catch {
  console.log('SKIP pairs-public: public-data/pairs.json is not prepared')
  process.exit(0)
}
const minimumMemory = 6 * 1024 * 1024 * 1024
if (os.freemem() < minimumMemory) {
  throw new Error(`Not enough free memory for the browser test: ${Math.floor(os.freemem() / 1024 / 1024)} MB available, 6144 MB required.`)
}

const cases = JSON.parse(await fs.readFile(pairsPath, 'utf8'))
const drafts = JSON.parse(await fs.readFile('public-data/drafts.json', 'utf8'))
assert.equal(cases.kind, 'public')
assert.ok(cases.cards.length)
assert.ok(['match', 'series_id', 'game_id'].every((key) => !keys(cases).includes(key)))
assert.ok(cases.cards.every((card) => drafts.teams.includes(card.team)))
assert.ok(cases.cards.every((card) => card.pair.every((champion) => drafts.champions.includes(champion))))

const portProbe = createServer()
await new Promise((resolve, reject) => {
  portProbe.once('error', reject)
  portProbe.listen(0, '127.0.0.1', resolve)
})
const port = portProbe.address().port
await new Promise((resolve, reject) => portProbe.close((error) => error ? reject(error) : resolve()))
const origin = `http://127.0.0.1:${port}`
const run = spawn(process.env.PYTHON_EXE || 'python', ['serve.py', '--port', String(port)], {
  windowsHide: true,
  stdio: ['ignore', 'pipe', 'pipe'],
})
const done = new Promise((resolve) => run.once('exit', resolve))
let serverErrors = ''
let browser

try {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Server start timeout')), 8000)
    run.stdout.on('data', (data) => {
      if (data.toString().includes(origin)) {
        clearTimeout(timer)
        resolve()
      }
    })
    run.stderr.on('data', (data) => { serverErrors += data.toString() })
    run.once('exit', (code) => {
      clearTimeout(timer)
      reject(Error(`Server exited before starting with code ${code}: ${serverErrors}`))
    })
  })

  const casesResponse = await fetch(`${origin}/cases`)
  assert.equal(casesResponse.status, 200)
  assert.deepEqual(await casesResponse.json(), cases)
  const statusResponse = await fetch(`${origin}/status`)
  assert.deepEqual(await statusResponse.json(), { kind: 'public' })
  const favicon = await fetch(`${origin}/favicon.ico`)
  assert.equal(favicon.status, 200)
  assert.match(favicon.headers.get('content-type') || '', /image\/x-icon/i)

  browser = await chromium.launch({ headless: true, args: ['--disable-gpu', '--mute-audio'] })
  const page = await browser.newPage({ viewport: { width: 1440, height: 950 }, reducedMotion: 'reduce' })
  const errors = []
  const failedRequests = []
  const externalRequests = []
  const statusRequests = []
  page.on('pageerror', (error) => errors.push(error.stack || error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`)
  })
  page.on('requestfailed', (request) => failedRequests.push(`${request.url()}: ${request.failure()?.errorText}`))
  page.on('request', (request) => {
    const requestUrl = new URL(request.url())
    if (requestUrl.origin !== origin) externalRequests.push(request.url())
    if (requestUrl.pathname === '/status') statusRequests.push(request.url())
  })
  await page.addInitScript({ path: require.resolve('axe-core/axe.min.js') })

  await page.goto(`${origin}/`)
  await page.getByRole('heading', { level: 1 }).waitFor()
  await page.locator('#table-wrap tbody tr').first().waitFor()
  await page.waitForLoadState('networkidle')
  assert.deepEqual(errors, [], `root page errors: ${errors.join('\n')}`)
  assert.deepEqual(failedRequests, [], `root page failed requests: ${failedRequests.join('\n')}`)
  const letters = () => page.evaluate(() => getComputedStyle(document.documentElement).textSizeAdjust)
  assert.equal(await letters(), '100%', 'the table keeps the size of its letters when a phone lies on its side')

  // A page that leaves while a font still loads cancels it, and that would count as a failed request.
  const fontsReady = () => page.evaluate(async () => { await document.fonts.ready })
  await fontsReady()
  await page.goto(`${origin}/pairs.html`)
  assert.equal(await letters(), '100%', 'the pair study keeps the size of its letters when a phone lies on its side')
  await page.locator('#study').waitFor()
  await page.waitForLoadState('networkidle')
  const card = cases.cards[0]
  const pageText = () => page.locator('body').innerText()
  assert.equal(await page.locator('.source').innerText(), `Real drafts · ${card.event.replace(/ - /g, ' ')}`)
  assert.match(await pageText(), new RegExp(card.team.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
  const initialText = await pageText()
  assert.ok(card.pair.some((champion) => initialText.includes(champion)))
  assert.equal(await page.locator('.ticket').count(), 2)
  await page.locator('.method summary').click()
  const openedText = await pageText()
  assert.match(openedText, /open means/i)
  assert.match(openedText, /only observed removals count/i)
  assert.match(openedText, /few champion pairs from real drafts/i)
  assert.doesNotMatch(openedText, /invented|practice|sample|demo|simulated/i)
  assert.ok(card.pair.some((champion) => openedText.includes(champion)))

  // Every study: no dash stands between words, and the note under the numbers is made of full sentences
  for (const [index, study] of cases.cards.entries()) {
    await page.locator('#study').selectOption(String(index))
    const text = await pageText()
    assert.doesNotMatch(text, / [-—–] /, `study ${index + 1} has no dash between words`)
    assert.ok(text.includes(['Every game of this study is in the count.', '1 game is left out: '][study.unresolved.length] ?? `${study.unresolved.length} games are left out: `), `study ${index + 1} says what is left out`)
    assert.match(text, /The study does not rank what the team prefers\./)
    assert.ok(text.includes(`Patch ${study.patch}`) || text.includes(`PATCH ${study.patch}`), `study ${index + 1} names its patch`)
  }
  // The link in the table opens a study of the same team, when there is one
  for (const team of ['Cloud9 Kia', 'LYON', 'Team Liquid Alienware', 'Shopify Rebellion']) {
    await fontsReady()
    await page.goto(`${origin}/?view=table&league=LCS&year=2026&team=${encodeURIComponent(team)}`)
    await page.waitForLoadState('networkidle')
    await page.getByRole('link', { name: 'Pair study' }).click()
    await page.locator('#study').waitFor()
    const first = cases.cards.findIndex((study) => study.team === team)
    assert.equal(await page.locator('#study').inputValue(), String(Math.max(first, 0)), `the pair study opens on ${team}`)
  }
  await page.locator('#study').selectOption('0')
  assert.match(await page.locator('.box').innerText(), /At this turn they picked:\s+Only Rakan\s+0\s+Only Xayah\s+1\s+Both\s+1\s+Neither\s+0/, 'the box says what the counts mean')
  // In one draft they passed Rakan at the first pick turn and took him later. The cell says when each of the two happened.
  assert.match(await page.locator('.ledger tbody').innerText(), /Passed this turn\s+Picked later/, 'a pass says which turn it is about')
  assert.doesNotMatch(await pageText(), /selected|verified|↔|in the brief|pinned/i, 'no label needs an explanation that the page does not give')
  assert.match(await page.locator('.ledger').innerText(), /Tick Save to put a draft on the coach brief below/, 'the page says where a saved draft goes')
  assert.match(await page.locator('.ledger').innerText(), /A study holds games of one event, one patch, the same five players and one pick order, so game numbers can be missing\./, 'the page says why a game number can be missing')
  assert.match(await page.locator('.ticket').first().innerText(), /2 \/ 8\s+games with this pick/i, 'the big number says what it counts')
  // The link back stands in line with the page, never at the edge of the screen
  for (const width of [1920, 1440, 390, 320]) {
    await page.setViewportSize({ width, height: 950 })
    const [link, brand] = await page.locator('.pair-back a, .brand').evaluateAll((parts) => parts.map((part) => part.getBoundingClientRect().left))
    assert.ok(link >= 16 && Math.abs(link - brand) <= 1, `at ${width} px the link starts at ${link}, the page at ${brand}`)
    // Safari on a Mac gives a list no inner space and lets it be 18 pixels high. Only a set height counts there. This puts that rule on the page and takes it off again.
    const lists = await page.evaluate(() => {
      const heights = () => [...document.querySelectorAll('select')].filter((list) => list.checkVisibility()).map((list) => `${list.id} ${Math.round(list.getBoundingClientRect().height)}`)
      const rule = new CSSStyleSheet(), before = heights(), sheets = [...document.adoptedStyleSheets]
      rule.replaceSync('select { min-height: 18px !important; padding: 0 !important; line-height: normal !important }')
      document.adoptedStyleSheets = [...sheets, rule]
      const after = heights()
      document.adoptedStyleSheets = sheets
      return { before, after }
    })
    assert.ok(lists.before.length > 0, `at ${width} px there are lists to measure`)
    assert.deepEqual(lists.after, lists.before, `at ${width} px each list keeps its height in Safari on a Mac`)
    // The page is never wider than the screen. Safari counts the hidden end of a long choice as page width, unless the list paints only inside its own box
    const room = await page.evaluate(() => ({ sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth, open: [...document.querySelectorAll('select')].filter((list) => !/paint|strict|content/.test(getComputedStyle(list).contain)).map((list) => list.id) }))
    assert.deepEqual(room, { sideways: 0, open: [] }, `at ${width} px nothing makes the page wider, and each list paints only inside its own box`)
    const tight = await page.evaluate(() => ['.toolbar .row button', '.fates button'].flatMap((group) => [...document.querySelectorAll(group)].flatMap((one, index, all) => all.slice(index + 1).flatMap((two) => {
      const a = one.getBoundingClientRect(), b = two.getBoundingClientRect()
      const gap = Math.max(Math.max(a.left, b.left) - Math.min(a.right, b.right), Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom))
      return gap < 11.5 ? [`${one.textContent.trim()} and ${two.textContent.trim()} ${gap.toFixed(1)} px`] : []
    }))))
    assert.deepEqual(tight, [], `at ${width} px the buttons stand 12 px apart`)
  }
  await page.setViewportSize({ width: 1440, height: 950 })

  const ticketAction = page.locator('#k0-passed')
  await ticketAction.click()
  assert.equal(await ticketAction.getAttribute('aria-pressed'), 'true')
  await page.locator('#filter').selectOption('passed')
  assert.equal(await page.locator('#filter').inputValue(), 'passed')
  assert.match(await page.locator('#result-count').innerText(), /\d+ of \d+ games?/)

  const axe = await page.evaluate(() => window.axe.run(document))
  assert.ok(!axe.violations.some((issue) => ['serious', 'critical'].includes(issue.impact)), JSON.stringify(axe.violations))
  assert.deepEqual(statusRequests, [], 'public studies do not refresh permission status')
  assert.deepEqual(errors, [], `browser errors: ${errors.join('\n')}`)
  assert.deepEqual(failedRequests, [], `failed requests: ${failedRequests.join('\n')}`)
  assert.deepEqual(externalRequests, [], `external requests: ${externalRequests.join('\n')}`)
  console.log('PASS public pair study, tickets, Passed filter, accessibility, favicon and local requests')
} finally {
  await browser?.close()
  run.kill()
  await done
}