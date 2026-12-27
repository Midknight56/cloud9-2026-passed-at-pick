import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { chromium } from 'playwright'
import { parseDrafts, tableFor } from '../web/wide-core.js'

const require = createRequire(import.meta.url)
const minimumMemory = 8 * 1024 * 1024 * 1024
if (os.freemem() < minimumMemory) {
  console.error(`Not enough free memory for the browser test: ${Math.floor(os.freemem() / 1024 / 1024)} MB available, 8192 MB required.`)
  process.exit(1)
}

let assertions = 0
const check = (condition, message) => {
  assertions += 1
  assert.ok(condition, message)
}
const equal = (actual, expected, message) => {
  assertions += 1
  assert.equal(actual, expected, message)
}
const deepEqual = (actual, expected, message) => {
  assertions += 1
  assert.deepEqual(actual, expected, message)
}

const portProbe = createServer()
await new Promise((resolve, reject) => {
  portProbe.once('error', reject)
  portProbe.listen(0, '127.0.0.1', resolve)
})
const port = portProbe.address().port
await new Promise((resolve, reject) => portProbe.close((error) => error ? reject(error) : resolve()))
const url = `http://127.0.0.1:${port}`
const run = spawn(process.env.PYTHON_EXE || 'python', ['serve.py', '--port', String(port)], {
  windowsHide: true,
  stdio: ['ignore', 'pipe', 'pipe'],
})
const done = new Promise((resolve) => run.once('exit', resolve))
const folder = 'test-results'
const errors = []
let serverErrors = ''
let browser

const bucketNames = ['Game 1', 'Games 2 and 3', 'Games 4 and 5']
const defaultScopeLeague = 'LCS'
const defaultScopeYear = 2026
const defaultTeamName = 'Team Liquid Alienware'
const allViews = [
  { view: 'table', label: 'Table', path: 'view-table-1440.png' },
  { view: 'fearless', label: 'Fearless', path: 'view-fearless-1440.png' },
  { view: 'banned', label: 'Under-banned', path: 'view-banned-1440.png' },
  { view: 'claim', label: 'Check a claim', path: 'view-claim-1440.png' },
]

function teamForGame(drafts, game, teamName) {
  return drafts.teams[game.b] === teamName || drafts.teams[game.r] === teamName
}

function gamesForTeam(drafts, teamName) {
  return drafts.games.filter((game) => {
    const event = drafts.events[game.e]
    return event.league === defaultScopeLeague && event.year === defaultScopeYear && teamForGame(drafts, game, teamName)
  })
}

function picksForTeam(drafts, game, teamName) {
  const side = drafts.teams[game.b] === teamName ? 'b' : 'r'
  return game.a.flatMap((championIndex, index) => game.k[index] === 'p' && game.o[index] === side
    ? [drafts.champions[championIndex]]
    : [])
}

function underBannedRows(team) {
  return team.rows
    .filter((row) => row.open >= 8 && row.picks / row.open >= 0.4 && row.banned_against / team.games <= 0.15)
    .sort((left, right) => right.picks / right.open - left.picks / left.open || left.champion.localeCompare(right.champion))
}

function displayRate(numerator, denominator) {
  return denominator === 0 ? 'no chances' : `${Math.floor((numerator * 100) / denominator + 0.5)}%`
}

async function waitForScreen(page) {
  await page.locator('.site-header').waitFor({ state: 'visible', timeout: 10000 })
  await page.waitForFunction(() => {
    const heading = document.querySelector('#finding-headline')
    return heading instanceof HTMLElement && Boolean(heading.innerText.trim())
  }, null, { timeout: 10000 })
}

// Safari gives no focus to a button that a mouse presses. This does the same. The part that gets the focus next shows no frame then, and a key brings the frame back.
async function checkFrames(browser, address, press, first, second) {
  const page = await browser.newPage()
  await page.goto(address)
  await page.waitForSelector(press)
  await page.evaluate(() => document.addEventListener('mousedown', (event) => event.preventDefault(), true))
  const frame = async () => {
    // A dialog gives the focus back a moment after it closes
    await page.waitForFunction(() => document.activeElement !== document.body)
    return page.evaluate(() => `${document.activeElement.id || document.activeElement.classList[0]} ${getComputedStyle(document.activeElement).outlineStyle}`)
  }
  await page.locator(press).first().click()
  equal(await frame(), first, 'a mouse press leaves no frame in Safari')
  await page.keyboard.press('Enter')
  equal(await frame(), second, 'a key brings the frame back')
  await page.close()
}

async function checkPageRules(page, view) {
  const text = await page.locator('body').innerText()
  check(!/invented|practice|sample|demo|simulated/i.test(text), `${view} visible text has no prohibited words`)
  check(!/\s-\s|\p{L}\s*[–—]\s*\p{L}/u.test(text), `${view} visible text has no dash between words`)

  const axeResult = await page.evaluate(() => window.axe.run(document, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
  }))
  check(!axeResult.violations.some((item) => ['serious', 'critical'].includes(item.impact)), `${view} axe violations: ${JSON.stringify(axeResult.violations)}`)

  await page.setViewportSize({ width: 390, height: 844 })
  const mobile = await page.evaluate(() => {
    const visible = (element) => {
      const style = getComputedStyle(element)
      const rect = element.getBoundingClientRect()
      return style.visibility !== 'hidden' && style.display !== 'none' && rect.width > 0 && rect.height > 0
    }
    const buttons = [...document.querySelectorAll('button')].filter(visible).map((button) => {
      const rect = button.getBoundingClientRect()
      return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right, height: rect.height, row: button.closest('tr') || button.parentElement }
    })
    const overlaps = []
    for (let left = 0; left < buttons.length; left += 1) {
      for (let right = left + 1; right < buttons.length; right += 1) {
        if (buttons[left].row === buttons[right].row && buttons[left].left < buttons[right].right && buttons[right].left < buttons[left].right && buttons[left].top < buttons[right].bottom && buttons[right].top < buttons[left].bottom) overlaps.push([left, right])
      }
    }
    const h1 = document.querySelector('h1')
    const h1Rect = h1.getBoundingClientRect()
    const main = document.querySelector('.site-header').getBoundingClientRect()
    const wrappers = [...document.querySelectorAll('.table-wrap, .claim-table-wrap')].filter((wrapper) => visible(wrapper) && visible(wrapper.querySelector('table')))
    return {
      width: document.documentElement.scrollWidth,
      buttons,
      overlaps,
      h1: { height: h1Rect.height, scrollHeight: h1.scrollHeight, clientHeight: h1.clientHeight },
      main: { left: main.left, right: main.right },
      wrapperScrolls: wrappers.some((wrapper) => wrapper.scrollWidth > wrapper.clientWidth),
      hasTables: [...document.querySelectorAll('table')].some(visible),
    }
  })
  check(mobile.width <= 390, `${view} page scroll width is ${mobile.width}`)
  // Safari on a Mac gives a list no inner space and lets it be 18 pixels high. Only a set height counts there. This puts that rule on the page and takes it off again.
  const lists = await page.evaluate(() => {
    const heights = () => [...document.querySelectorAll('select')].filter((list) => list.checkVisibility()).map((list) => `${list.id || 'list'} ${Math.round(list.getBoundingClientRect().height)}`)
    const rule = new CSSStyleSheet(), before = heights(), sheets = [...document.adoptedStyleSheets]
    rule.replaceSync('select { min-height: 18px !important; padding: 0 !important; line-height: normal !important }')
    document.adoptedStyleSheets = [...sheets, rule]
    const after = heights()
    document.adoptedStyleSheets = sheets
    return { before, after }
  })
  check(lists.before.length > 0, `${view} has lists to measure`)
  deepEqual(lists.after, lists.before, `${view} lists keep their height in Safari on a Mac`)
  equal(await page.evaluate(() => [...document.querySelectorAll('select')].filter((list) => !/paint|strict|content/.test(getComputedStyle(list).contain)).length), 0, `${view} lists paint only inside their own boxes, so a long choice cannot widen the page in Safari`)
  check(mobile.buttons.every((button) => button.height >= 44), `${view} visible buttons are at least 44 pixels tall`)
  deepEqual(mobile.overlaps, [], `${view} visible buttons do not overlap within a row`)
  check(mobile.h1.clientHeight === mobile.h1.scrollHeight, `${view} headline is not clipped: ${JSON.stringify(mobile.h1)}`)
  check(mobile.main.left >= 16 && mobile.main.right <= 374, `${view} content keeps 16 pixel side margins`)
  if (mobile.hasTables) equal(mobile.wrapperScrolls, false, `${view} tables do not scroll sideways on a phone`)
  await page.setViewportSize({ width: 1440, height: 950 })
}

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
    run.stderr.on('data', (data) => { serverErrors += data.toString() })
    run.once('exit', (code) => {
      clearTimeout(timer)
      reject(Error(`Server exited before starting with code ${code}: ${serverErrors}`))
    })
  })

  const [draftResponse, wideResponse] = await Promise.all([
    fetch(`${url}/data/drafts.json`),
    fetch(`${url}/data/wide.json`),
  ])
  equal(draftResponse.status, 200, 'draft data is available')
  equal(wideResponse.status, 200, 'wide data is available')
  const drafts = parseDrafts(await draftResponse.json())
  const wide = await wideResponse.json()
  const scope = wide.scopes.find((item) => item.league === defaultScopeLeague && item.year === defaultScopeYear)
  const liquid = scope.teams.find((item) => item.team === defaultTeamName)
  check(scope && liquid, 'default team and scope exist in wide data')

  browser = await chromium.launch({ headless: true, args: ['--disable-gpu', '--mute-audio'] })
  const page = await browser.newPage({ viewport: { width: 1440, height: 950 }, reducedMotion: 'reduce' })
  page.on('pageerror', (error) => errors.push(error.stack || error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`)
  })
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== url) errors.push(`external request: ${request.url()}`)
  })
  await page.addInitScript({ path: require.resolve('axe-core/axe.min.js') })

  await page.goto(`${url}/?league=LCS&year=2026&view=claim&team=Team%20Liquid%20Alienware`)
  await waitForScreen(page)
  equal(await page.getByRole('heading', { level: 1 }).innerText(), 'Check a claim for Team Liquid Alienware.', 'claim view headline')
  equal(await page.locator('#claim-output').getAttribute('aria-live'), 'polite', 'claim output is announced politely')
  equal(await page.locator('.claim-sentence').innerText(), 'Team Liquid Alienware picked Orianna in 14% of games. When it was open, they picked it 8 of 13 times.', 'claim sentence matches the default finding')
  equal(await page.locator('.claim-passed').innerText(), 'Passed 5 times when open', 'claim reports passed total')
  equal(await page.locator('.claim-ledger').filter({ hasText: 'Picked in' }).locator('tbody tr').count(), 8, 'Picked in ledger has eight games')
  equal(await page.locator('.claim-ledger').filter({ hasText: 'Passed in' }).locator('tbody tr').count(), 5, 'Passed in ledger has five games')
  const passedIn = page.locator('.claim-ledger').filter({ hasText: 'Passed in' })
  equal(await passedIn.getByRole('columnheader', { name: 'What came next', exact: true }).count(), 1, 'Passed in ledger says what came next')
  equal(await passedIn.getByRole('cell', { name: /^(Rival picked it|Rival banned it|They banned it|Nobody took it)$/ }).count(), 5, 'each pass has its next step')
  for (const heading of ['Picked in', 'Passed in']) {
    const ledgerTable = page.locator('.claim-ledger').filter({ hasText: heading }).locator('table')
    for (const column of ['Date', 'Against', 'Game', 'Side', 'Pick order', 'Result']) {
      equal(await ledgerTable.getByRole('columnheader', { name: column, exact: true }).count(), 1, `${heading} ledger has ${column} column`)
    }
  }
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
  await page.mouse.move(1, 1)
  await page.screenshot({ path: `${folder}/view-claim-1440.png`, fullPage: true })

  const zeroOpenCase = wide.scopes.flatMap((candidateScope) => candidateScope.teams.flatMap((team) => {
    const table = tableFor(drafts, {
      league: candidateScope.league,
      year: candidateScope.year,
      team: team.team,
    })
    return table.rows.filter((row) => row.open === 0).map((row) => ({ scope: candidateScope, team, champion: row.champion }))
  })).find(Boolean)
  if (!zeroOpenCase) {
    console.log('wide-views note: no real-data champion row has zero open chances; zero-open rendering was not exercised here')
  } else {
    await page.goto(`${url}/?view=claim&league=${encodeURIComponent(zeroOpenCase.scope.league)}&year=${zeroOpenCase.scope.year}&team=${encodeURIComponent(zeroOpenCase.team.team)}`)
    await waitForScreen(page)
    await page.locator('#claim-champion').selectOption({ label: zeroOpenCase.champion })
    equal(
      await page.locator('.claim-sentence').innerText(),
      `${zeroOpenCase.team.team} never had a chance to pick ${zeroOpenCase.champion} in this filter.`,
      'zero-open claim explains that the champion was never available',
    )
    equal(await page.locator('.claim-passed').count(), 0, 'zero-open claim hides passed count')
    equal(await page.locator('.claim-ledger').count(), 0, 'zero-open claim hides ledgers')
  }

  await page.goto(`${url}/?view=claim&league=LCS&year=2026&team=Team%20Liquid%20Alienware&champion=Rumble`)
  await waitForScreen(page)
  equal(await page.locator('#claim-champion').inputValue(), 'Rumble', 'claim URL selects its champion')
  check((await page.locator('.claim-sentence').innerText()).includes('Rumble'), 'claim URL sentence names its champion')
  const tableHref = await page.getByRole('link', { name: 'Table', exact: true }).getAttribute('href')
  check(!new URL(tableHref, url).searchParams.has('champion'), 'other views omit the claim champion')
  const claimHref = await page.getByRole('link', { name: 'Check a claim', exact: true }).getAttribute('href')
  equal(new URL(claimHref, url).searchParams.get('champion'), 'Rumble', 'claim tab link keeps the selected champion')

  check(drafts.champions.includes("Kai'Sa"), 'draft data includes Kai\'Sa')
  await page.locator('#claim-champion').selectOption({ label: "Kai'Sa" })
  const championUrl = page.url()
  equal(new URL(championUrl).searchParams.get('champion'), "Kai'Sa", 'selecting a champion writes its apostrophe to the URL')
  const championPage = await browser.newPage({ viewport: { width: 1440, height: 950 }, reducedMotion: 'reduce' })
  championPage.on('pageerror', (error) => errors.push(error.stack || error.message))
  championPage.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`)
  })
  await championPage.goto(championUrl)
  await waitForScreen(championPage)
  equal(await championPage.locator('#claim-champion').inputValue(), "Kai'Sa", 'apostrophe champion survives opening its URL in a new page')

  await page.goto(`${url}/?view=claim&league=LCS&year=2026&team=Team%20Liquid%20Alienware&champion=Nobody`)
  await waitForScreen(page)
  equal(await page.locator('#claim-champion').inputValue(), 'Orianna', 'unknown claim champion falls back to the default')

  const missingRowCase = wide.scopes.flatMap((candidateScope) => {
    const champions = [...new Set(candidateScope.teams.flatMap((team) => team.rows.map((row) => row.champion)))]
    return candidateScope.teams.flatMap((team) => champions
      .filter((champion) => !team.rows.some((row) => row.champion === champion))
      .map((champion) => ({ scope: candidateScope, team, champion })))
  }).find(Boolean)
  check(Boolean(missingRowCase), 'wide data has a champion with no row for at least one team')
  await page.goto(`${url}/?view=claim&league=${encodeURIComponent(missingRowCase.scope.league)}&year=${missingRowCase.scope.year}&team=${encodeURIComponent(missingRowCase.team.team)}`)
  await waitForScreen(page)
  await page.locator('#claim-champion').selectOption({ label: missingRowCase.champion })
  equal(await page.locator('.claim-sentence').innerText(), `${missingRowCase.team.team} never had a chance to pick ${missingRowCase.champion} in this filter.`, 'claim without a team row explains no chance')

  const [onceTeam, once] = wide.scopes.flatMap((part) => part.teams.flatMap((team) => team.rows.map((row) => [{ ...part, team: team.team }, row])))
    .find(([, row]) => row.open - row.picks === 1)
  await page.goto(`${url}/?view=claim&team=${encodeURIComponent(onceTeam.team)}&league=${encodeURIComponent(onceTeam.league)}&year=${onceTeam.year}`)
  await waitForScreen(page)
  await page.locator('#claim-champion').selectOption({ label: once.champion })
  equal(await page.locator('.claim-passed').innerText(), 'Passed 1 time when open', 'one pass is one time, not times')

  const populatedTeam = scope.teams.find((team) => underBannedRows(team).length > 0)
  check(Boolean(populatedTeam), 'wide data has a populated under-banned list')
  const expectedUnder = underBannedRows(populatedTeam)
  await page.goto(`${url}/?view=banned&team=${encodeURIComponent(populatedTeam.team)}&league=LCS&year=2026`)
  await waitForScreen(page)
  equal(await page.getByRole('heading', { level: 1 }).innerText(), `Champions that ${populatedTeam.team} takes when open and rivals rarely ban.`, 'under-banned headline')
  const bannedRows = page.locator('.under-banned-row')
  equal(await bannedRows.count(), expectedUnder.length, 'under-banned list count matches wide data')
  for (let index = 0; index < expectedUnder.length; index += 1) {
    const row = expectedUnder[index]
    const element = bannedRows.nth(index)
    equal((await element.locator('.under-banned-champion').innerText()).trim(), row.champion, 'under-banned ordering matches wide data')
    check((await element.innerText()).includes(`Picked ${row.picks} of ${row.open} times when open`), `${row.champion} shows its open pick count`)
    check((await element.innerText()).includes(`· ${displayRate(row.picks, row.open)}`), `${row.champion} shows its open pick rate`)
    check((await element.innerText()).includes(`Banned against them in ${row.banned_against} of ${populatedTeam.games} games`), `${row.champion} shows its ban count`)
    check(row.open >= 8 && row.picks / row.open >= 0.4 && row.banned_against / populatedTeam.games <= 0.15, `${row.champion} satisfies all three filter rules`)
  }
  if (expectedUnder.length) {
    const firstBanned = bannedRows.first()
    await firstBanned.getByRole('button', { name: 'Show the drafts' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.waitFor({ state: 'visible' })
    equal(await dialog.locator('tbody tr').count(), expectedUnder[0].open, 'under-banned ledger shows every open chance')
    equal(await dialog.locator('#ledger-title').textContent(), `${populatedTeam.team} · ${expectedUnder[0].champion} · Picked ${expectedUnder[0].picks} times in ${expectedUnder[0].open} chances`, 'the open ledger title is one plain sentence')
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' })
  }
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
  await page.mouse.move(1, 1)
  await page.screenshot({ path: `${folder}/view-banned-1440.png`, fullPage: true })
  // The list fits the smallest phone: a card is never wider than the screen
  for (const width of [390, 360, 320]) {
    await page.setViewportSize({ width, height: 640 })
    equal(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0, `no sideways scroll in the under-banned list at ${width} px`)
  }
  await page.setViewportSize({ width: 1440, height: 950 })

  const emptyTeam = scope.teams.find((team) => underBannedRows(team).length === 0)
  check(Boolean(emptyTeam), 'wide data has a team with an empty under-banned list')
  await page.locator('#team').selectOption({ label: emptyTeam.team })
  equal(new URL(page.url()).searchParams.get('view'), 'banned', 'filter changes preserve the active view')
  equal(await page.locator('.under-banned-empty').innerText(), 'No champion passes the filter: at least 8 open chances, picked in 40% of them, banned in at most 15% of games.', 'empty list explains the shared filter thresholds')
  equal(await page.evaluate(() => document.activeElement?.id), 'team', 'filter redraw keeps focus on Team')
  // An empty list names the teams of the same league and year that have an entry. A press opens that team.
  const teamsWithOne = scope.teams.filter((team) => underBannedRows(team).length > 0)
  equal(await page.locator('.under-banned-teams-title').innerText(), `${teamsWithOne.length} of ${scope.teams.length} teams in LCS 2026 have one:`, 'empty list counts the teams that have an entry')
  const teamButtons = page.locator('.under-banned-teams button')
  equal((await teamButtons.evaluateAll((list) => list.map((button) => button.dataset.openTeam))).sort().join(' | '), teamsWithOne.map((team) => team.team).sort().join(' | '), 'every team with an entry has a button')
  await page.setViewportSize({ width: 390, height: 844 })
  equal(await teamButtons.evaluateAll((list) => list.filter((button) => { const box = button.getBoundingClientRect(); return box.height < 44 || box.left < 16 || box.right > innerWidth - 16 }).length), 0, 'the team buttons fit a phone')
  await page.setViewportSize({ width: 1440, height: 950 })
  await page.locator(`.under-banned-teams button[data-open-team="${teamsWithOne[0].team}"]`).click()
  equal(await page.locator('.under-banned-row').count(), underBannedRows(teamsWithOne[0]).length, 'a team button opens the list of that team')
  equal(new URL(page.url()).searchParams.get('team'), teamsWithOne[0].team, 'a team button writes the team into the link')
  equal(await page.evaluate(() => document.activeElement?.id), 'team', 'a team button moves the focus to Team')
  await page.goto(`${url}/?view=banned&league=LTA%20Cross-Conference&year=2025`)
  await waitForScreen(page)
  equal(await page.locator('.under-banned-teams-title').innerText(), 'No team in LTA Cross-Conference 2025 has one.', 'a league with no entry says so')
  equal(await teamButtons.count(), 0, 'a league with no entry has no team button')

  await page.goto(`${url}/?view=fearless&league=LCS&year=2026&team=Team%20Liquid%20Alienware`)
  await waitForScreen(page)
  equal(await page.getByRole('heading', { level: 1 }).innerText(), 'What Team Liquid Alienware takes in Game 1, and what they turn to later.', 'Fearless headline')
  const columns = page.locator('.fearless-column')
  equal(await columns.count(), 3, 'Fearless has three columns')
  const games = gamesForTeam(drafts, defaultTeamName)
  const expectedGameCounts = [
    games.filter((game) => game.n === 1).length,
    games.filter((game) => game.n === 2 || game.n === 3).length,
    games.filter((game) => game.n === 4 || game.n === 5).length,
  ]
  equal(expectedGameCounts.reduce((sum, count) => sum + count, 0), liquid.games, 'Fearless bucket data covers every team game')
  const shownGameCounts = []
  for (let index = 0; index < 3; index += 1) {
    const column = columns.nth(index)
    equal(await column.getByRole('heading', { name: bucketNames[index], exact: true }).count(), 1, `${bucketNames[index]} column exists`)
    const columnText = await column.innerText()
    if (expectedGameCounts[index] === 0) {
      shownGameCounts.push(0)
      equal(columnText.replace(bucketNames[index], '').trim(), 'No games in this filter', `${bucketNames[index]} empty column has no other content`)
      continue
    }
    const countMatch = columnText.match(/\b(\d+) games?\b/)
    check(Boolean(countMatch), `${bucketNames[index]} shows a game count`)
    const count = Number(countMatch[1])
    shownGameCounts.push(count)
    equal(count, expectedGameCounts[index], `${bucketNames[index]} count matches draft data`)
    check(/On average, [\d.]+ of their five most picked champions were closed\./.test(columnText), `${bucketNames[index]} shows the closed top five measure`)
    check(/CHAMPION\s+PICKS/i.test(columnText), `${bucketNames[index]} says that its numbers are picks`)
    const pickButtons = column.locator('button[data-ledger="picks"]')
    for (let pickIndex = 0; pickIndex < await pickButtons.count(); pickIndex += 1) {
      const button = pickButtons.nth(pickIndex)
      const pickCount = Number((await button.innerText()).trim())
      await button.click()
      const dialog = page.getByRole('dialog')
      await dialog.waitFor({ state: 'visible' })
      equal(await dialog.locator('tbody tr').count(), pickCount, `${bucketNames[index]} pick count opens matching ledger rows`)
      const ledgerHeading = await dialog.locator('#ledger-title').textContent()
      check(ledgerHeading.includes(` Picked in ${pickCount} of ${count} games `), `${bucketNames[index]} ledger title counts that bucket only: ${ledgerHeading}`)
      await page.keyboard.press('Escape')
      await dialog.waitFor({ state: 'hidden' })
    }
  }
  equal(shownGameCounts.reduce((sum, count) => sum + count, 0), liquid.games, 'Fearless displayed game counts add up to the team total')
  const gameOnePicks = games.filter((game) => game.n === 1).flatMap((game) => picksForTeam(drafts, game, defaultTeamName))
  const gameFourFivePicks = games.filter((game) => game.n === 4 || game.n === 5).flatMap((game) => picksForTeam(drafts, game, defaultTeamName))
  const sentence = `Game 1 uses ${new Set(gameOnePicks).size} different champions in ${expectedGameCounts[0]} games. Games 4 and 5 use ${new Set(gameFourFivePicks).size} different champions in ${expectedGameCounts[2]} games.`
  equal(await page.locator('.fearless-summary').innerText(), sentence, 'Fearless summary is computed from all games in the buckets')
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
  await page.mouse.move(1, 1)
  await page.screenshot({ path: `${folder}/view-fearless-1440.png`, fullPage: true })
  await page.locator('#team').selectOption({ label: 'Cloud9 Kia' })
  equal(new URL(page.url()).searchParams.get('view'), 'fearless', 'team changes preserve Fearless view')
  equal(await page.evaluate(() => document.activeElement?.id), 'team', 'Fearless filter redraw keeps focus on Team')

  await page.goto(`${url}/`)
  await waitForScreen(page)
  equal(await page.locator('#show-minimum').inputValue(), 'picked', 'table defaults to picked at least once')
  deepEqual((await page.locator('#show-minimum option').allTextContents()).map((text) => text.trim()), [
    'Picked at least once', '5 or more open chances', '10 or more open chances', 'Every row',
  ], 'table filter has the four requested choices')
  const firstTableChampion = (await page.locator('#table-wrap tbody tr').first().locator('th').first().innerText()).trim()
  equal(firstTableChampion, 'Orianna', 'default table remains sorted with Orianna first by Gap')
  check(!(await page.locator('#table-wrap tbody tr td:nth-child(2)').allInnerTexts()).some((text) => /\b0 of\b/.test(text)), 'default table contains no zero-picked rows')
  const spokenCounts = await page.locator('#table-wrap .metric-button').evaluateAll((buttons) => buttons.map((button) => button.getAttribute('aria-label')))
  check(spokenCounts.some((label) => /, 1 game$/.test(label)) && !spokenCounts.some((label) => /\b1 games\b/.test(label)), 'a spoken count of one says game, not games')
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
  await page.mouse.move(1, 1)
  await page.screenshot({ path: `${folder}/view-table-1440.png`, fullPage: true })

  for (const { view, label } of allViews) {
    await page.goto(`${url}/?league=LCS&year=2026&team=Team%20Liquid%20Alienware&view=${view}`)
    await waitForScreen(page)
    const current = page.locator('nav[aria-label="Main navigation"] a[aria-current="page"]')
    equal(await current.innerText(), label, `${label} navigation link is current on load`)
    await checkPageRules(page, view)
  }

  for (const { view, label } of allViews) {
    const link = page.locator('nav[aria-label="Main navigation"] a').filter({ hasText: label })
    await link.click()
    await waitForScreen(page)
    equal(new URL(page.url()).searchParams.get('view'), view, `${label} navigation updates view query`)
    equal(await page.locator('nav[aria-label="Main navigation"] a[aria-current="page"]').innerText(), label, `${label} navigation updates aria current`)
    equal(await page.locator('#team').inputValue(), defaultTeamName, `${label} navigation keeps shared filters`)
    await page.reload()
    await waitForScreen(page)
    equal(await page.locator('nav[aria-label="Main navigation"] a[aria-current="page"]').innerText(), label, `${label} view survives reload`)
  }
  const pairLink = page.getByRole('link', { name: 'Pair study', exact: true })
  equal(await pairLink.getAttribute('href'), '/pairs.html?view=claim&league=LCS&year=2026&team=Team%20Liquid%20Alienware&champion=Orianna', 'Pair study remains a normal link, and it keeps the team')
  const other = await browser.newPage()
  await other.goto(`${url}/?view=fearless&league=LCK&year=2025&team=T1`)
  await other.getByRole('link', { name: 'Pair study', exact: true }).click()
  await other.locator('#study').waitFor()
  check(/^There is no pair study of T1\. The studies cover .*LYON/.test(await other.locator('#no-study').innerText()), 'the pair study says when it has no study of the team')
  await other.locator('#study').selectOption({ index: 1 })
  equal(await other.locator('#no-study').count(), 0, 'the note goes when a study is chosen')
  await other.reload()
  await other.locator('#study').waitFor()
  equal(await other.locator('#study').evaluate((list) => list.selectedIndex), 1, 'the chosen study survives a reload')
  equal(await other.locator('.pair-back a').innerText(), '← Back to Fearless', 'the way back names the view that it opens')
  await other.locator('.pair-back a').click()
  await waitForScreen(other)
  equal(await other.locator('#team').inputValue(), 'T1', 'the way back keeps the team')
  equal(await other.locator('nav[aria-label="Main navigation"] a[aria-current="page"]').innerText(), 'Fearless', 'the way back keeps the view')
  await other.close()
  equal((await fetch(`${url}/pairs.html`)).status, 200, 'Pair study page is served')
  await checkFrames(browser, `${url}/?league=LCS&year=2026&team=Team%20Liquid%20Alienware`, '.metric-button', 'ledger-close none', 'metric-button solid')
  await checkFrames(browser, `${url}/pairs.html`, '#change', 'change none', 'change solid')
  await page.goto(`${url}/?league=LCS&view=unknown&year=2026&team=Team%20Liquid%20Alienware`)
  await waitForScreen(page)
  equal(await page.locator('nav[aria-label="Main navigation"] a[aria-current="page"]').innerText(), 'Table', 'unknown view falls back to Table')

  const errorsNow = errors.join('\n')
  check(!errors.length, `browser errors: ${errorsNow}`)
  console.log(`wide-views passed ${assertions} assertions; screenshots: ${allViews.map(({ path }) => `${folder}/${path}`).join(', ')}`)
} catch (error) {
  console.error(`wide-views failed after ${assertions} assertions`)
  throw error
} finally {
  await browser?.close()
  run.kill()
  await done
}