import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { chromium } from 'playwright'

/** Runs in the page. Lists the main numbers ("8 of 13", "13 times", "Games 2 and 3") that a line break parts in two. */
function tornNumbers(selector) {
  const torn = []
  for (const box of document.querySelectorAll(selector)) {
    if (!box.checkVisibility()) continue
    const letters = []
    const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT)
    for (let text = walk.nextNode(); text; text = walk.nextNode()) for (let i = 0; i < text.data.length; i += 1) letters.push([text, i])
    const line = letters.map(([text, i]) => text.data[i]).join('')
    const top = ([text, i]) => {
      const range = document.createRange()
      range.setStart(text, i)
      range.setEnd(text, i + 1)
      return range.getBoundingClientRect().top
    }
    for (const found of line.matchAll(/\d[\d,]* (?:picked )?of \d[\d,]*|Games \d and \d|\d+ (?:games|times|chances)\b/gu)) {
      if (Math.abs(top(letters[found.index]) - top(letters[found.index + found[0].length - 1])) > 9) torn.push(found[0].trim())
    }
  }
  return torn
}

const require = createRequire(import.meta.url)
const minimumMemory = 6 * 1024 * 1024 * 1024
if (os.freemem() < minimumMemory) {
  console.error(`Not enough free memory for the browser test: ${Math.floor(os.freemem() / 1024 / 1024)} MB available, 6144 MB required.`)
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
const failedRequests = []
let serverErrors = ''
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
    run.stderr.on('data', (data) => { serverErrors += data.toString() })
    run.once('exit', (code) => {
      clearTimeout(timer)
      reject(Error(`Server exited before starting with code ${code}: ${serverErrors}`))
    })
  })

  equal((await fetch(`${url}/pairs.html`)).status, 200, 'pair study route is available')
  const favicon = await fetch(`${url}/favicon.ico`)
  equal(favicon.status, 200, 'favicon route is available')
  check(/image\/x-icon/i.test(favicon.headers.get('content-type') || ''), 'favicon has image/x-icon content type')
  for (const file of ['drafts.json', 'wide.json']) {
    const response = await fetch(`${url}/data/${file}`)
    equal(response.status, 200, `${file} route is available`)
    check(/application\/json;\s*charset=utf-8/i.test(response.headers.get('content-type') || ''), `${file} has JSON content type`)
    check(/no-store/i.test(response.headers.get('cache-control') || ''), `${file} is not cached`)
    check(await response.json(), `${file} contains JSON`)
  }
  for (const path of ['/public-data/drafts.json', '/serve.py', '/analysis/wide.py']) {
    equal((await fetch(`${url}${path}`)).status, 404, `${path} is not served`)
  }

  browser = await chromium.launch({ headless: true, args: ['--disable-gpu', '--mute-audio'] })
  const page = await browser.newPage({ viewport: { width: 1440, height: 950 }, reducedMotion: 'reduce' })
  page.on('pageerror', (error) => errors.push(error.stack || error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`)
  })
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== url) errors.push(`external request: ${request.url()}`)
  })
  // A champion picture dropped by a redraw while it loads is not a failure. Anything else is.
  page.on('requestfailed', (request) => {
    if (/\/c-[a-z0-9]+\.webp$/u.test(request.url()) && request.failure()?.errorText === 'net::ERR_ABORTED') return
    failedRequests.push(`${request.url()}: ${request.failure()?.errorText}`)
  })
  await page.addInitScript({ path: require.resolve('axe-core/axe.min.js') })
  await page.goto(`${url}/`)
  await page.getByRole('heading', { level: 1 }).waitFor({ timeout: 10000 })
  await page.locator('#table-wrap tbody tr').first().waitFor({ timeout: 10000 })
  const visibleTableRows = () => page.locator('#table-wrap tbody tr').evaluateAll((rows) => rows.filter((row) => {
    const style = getComputedStyle(row)
    const rect = row.getBoundingClientRect()
    return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0
  }).length)
  const totalTableRows = await page.locator('#table-wrap tbody tr').count()
  check(totalTableRows > 15, `default table has ${totalTableRows} rows`)
  equal(await visibleTableRows(), 15, 'default table shows exactly the top 15 rows')
  // The Table look (0.5.0): one big champion, the open chances as dots, portraits in the ledger, bundled fonts
  equal((await page.locator('.spotlight .spot-name').textContent()).trim(), 'Orianna', 'the spotlight names the biggest gap')
  equal(await page.locator('.spotlight .dot').count(), 13, 'one dot per open chance')
  equal(await page.locator('.spotlight .dot.picked').count(), 8, 'eight picked')
  equal((await page.locator('.rate.open b').textContent()).trim(), '62%', 'the rate when open')
  check((await page.locator('.spotlight img.champ').first().getAttribute('src')).endsWith('/c-orianna.webp'), 'the big portrait is the bundled file')
  check(await page.locator('#table-wrap tbody tr:first-child img.champ').evaluate((image) => image.complete && image.naturalWidth === 72), 'a ledger row shows its portrait')
  const lookFonts = await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter((face) => face.status === 'loaded').map((face) => face.family) })
  check(lookFonts.includes('Playfair Display') && lookFonts.includes('DM Sans'), `bundled fonts load: ${lookFonts}`)
  equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor !== 'rgb(255, 255, 255)' && getComputedStyle(document.querySelector('.brand')).backgroundColor), 'rgb(255, 61, 127)', 'the brand tab is hot pink')
  for (const [width, height] of [[1920, 1080], [1366, 768], [1280, 720]]) {
    const desk = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
    await desk.goto(`${url}/`)
    await desk.locator('#finding-headline').waitFor()
    equal(await desk.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0, `no sideways scroll at ${width}x${height}`)
    const gap = await desk.evaluate(() => document.querySelector('.table-tools select').getBoundingClientRect().left - document.querySelector('#find-champion').getBoundingClientRect().right)
    check(gap >= 12, `the search box and the Show menu are 12 px apart at ${width}x${height}, measured ${gap}`)
    const cut = await desk.evaluate(() => { const box = document.querySelector('.table-tools select'); const need = box.cloneNode(true); need.style.width = 'max-content'; need.style.position = 'absolute'; box.after(need); const short = need.getBoundingClientRect().width - box.getBoundingClientRect().width; need.remove(); return short })
    check(cut <= 0.5, `the Show menu fits its longest choice at ${width}x${height}, short by ${cut}`)
    check(await desk.evaluate((h) => document.querySelector('.spot-name').getBoundingClientRect().bottom < h, height), `the biggest gap is on the first screen at ${width}x${height}`)
    await desk.screenshot({ path: `test-results/look-${width}.png` })
    await desk.close()
  }
  // A press on More filters opens the panel under the row. The menus and the button itself stay where they are.
  for (const width of [320, 390, 641, 768, 900, 1024, 1280, 1440, 1920]) {
    const row = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' })
    await row.goto(`${url}/`)
    await row.locator('#finding-headline').waitFor()
    await row.evaluate(async () => { await document.fonts.ready })
    const places = () => row.locator('.control-row > label select, #more-filters summary').evaluateAll((all) => all.map((one) => Math.round(one.getBoundingClientRect().top)))
    const before = await places()
    await row.locator('#more-filters summary').click()
    deepEqual(await places(), before, `no menu moves when the filter panel opens at ${width} pixels wide`)
    const panel = await row.evaluate(() => {
      const [line, box] = ['.control-row', '.filter-grid'].map((name) => document.querySelector(name).getBoundingClientRect())
      return { side: Math.max(Math.abs(box.left - line.left), Math.abs(box.right - line.right)), above: box.top - document.querySelector('#more-filters summary').getBoundingClientRect().bottom }
    })
    check(panel.side <= 1 && panel.above >= 8, `the filter panel is as wide as the row and stands under it at ${width} pixels wide, measured ${JSON.stringify(panel)}`)
    await row.close()
  }
  // The filter panel: the split menu is as wide as its longest name, so every league and year is opened once
  for (const width of [390, 1024, 1440]) {
    const panel = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' })
    await panel.goto(`${url}/`)
    await panel.locator('#finding-headline').waitFor()
    await panel.locator('#more-filters summary').click()
    const names = (id) => panel.locator(`${id} option`).evaluateAll((all) => all.map((one) => one.value))
    const tight = []
    for (const league of await names('#league')) {
      await panel.locator('#league').selectOption(league)
      for (const year of await names('#year')) {
        await panel.locator('#year').selectOption(year)
        tight.push(...await panel.evaluate((scope) => {
          const boxes = [...document.querySelectorAll('.controls select, .controls summary')].map((part) => [part.id || 'More filters', part.getBoundingClientRect()])
          return boxes.flatMap(([one, a], index) => boxes.slice(index + 1).flatMap(([two, b]) => {
            const side = Math.max(a.left, b.left) - Math.min(a.right, b.right)
            const above = Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom)
            return Math.max(side, above) < 11.5 ? [`${scope}: ${one} and ${two} ${Math.max(side, above).toFixed(1)} px`] : []
          }))
        }, `${league} ${year}`))
      }
    }
    deepEqual(tight, [], `the filter menus stand 12 px apart in every league and year at ${width} px`)
    await panel.close()
  }
  for (const width of [1100, 1349, 1350, 1366, 1440, 1536, 1620, 1799, 1800]) {
    const laptop = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' })
    await laptop.goto(`${url}/`)
    await laptop.locator('#finding-headline').waitFor()
    const table = await laptop.evaluate(async () => {
      await document.fonts.ready
      const box = document.querySelector('#table-wrap')
      const broken = [...box.querySelectorAll('td .metric-button, td .none')].filter((cell) => {
        const text = document.createRange()
        text.selectNodeContents(cell)
        return cell.offsetParent && (new Set([...text.getClientRects()].map((line) => Math.round(line.top))).size > 1 || cell.scrollWidth > cell.clientWidth + 1)
      }).map((cell) => cell.textContent.trim())
      return { hidden: box.scrollWidth - box.clientWidth, broken, card: document.querySelector('.spotlight').scrollWidth - document.querySelector('.spotlight').clientWidth }
    })
    equal(table.hidden, 0, `every table column is in view at ${width} pixels wide`)
    deepEqual(table.broken, [], `every table number stays on one line at ${width} pixels wide`)
    equal(table.card, 0, `the big card holds its text at ${width} pixels wide`)
    await laptop.close()
  }
  // On a phone and on a tablet each champion is a block. No number of the table is outside the screen, and each has its name.
  for (const width of [320, 344, 360, 375, 390, 411, 430, 640, 641, 768, 820, 899]) {
    const small = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion: 'reduce', hasTouch: true })
    await small.goto(`${url}/`)
    await small.locator('#finding-headline').waitFor()
    const seen = await small.evaluate(async () => {
      await document.fonts.ready
      const box = document.querySelector('#table-wrap')
      const area = box.getBoundingClientRect()
      const cells = [...box.querySelectorAll('thead th, tbody tr:not(.extra) > *')]
      const outside = cells.filter((cell) => { const text = document.createRange(); text.selectNodeContents(cell); return [...text.getClientRects()].some((line) => line.right > area.right + 1 || line.left < area.left - 1) }).map((cell) => cell.textContent.trim())
      const row = [...box.querySelectorAll('tbody tr:first-child > *')]
      const boxes = row.map((cell) => cell.getBoundingClientRect())
      const crossed = boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1))
      const torn = [...box.querySelectorAll('tbody tr:not(.extra) .metric-button, tbody tr:not(.extra) .none')].filter((cell) => { const text = document.createRange(); text.selectNodeContents(cell); return new Set([...text.getClientRects()].map((line) => Math.round(line.top))).size > 1 }).map((cell) => cell.textContent.trim())
      return { sideways: box.scrollWidth - box.clientWidth, outside, crossed: crossed.length, torn, names: row.slice(1).map((cell) => getComputedStyle(cell, '::before').content), team: Math.round(document.querySelector('.spot-name').getBoundingClientRect().bottom) }
    })
    deepEqual([seen.sideways, seen.outside, seen.crossed, seen.torn], [0, [], 0, []], `every number of the table is in view at ${width} pixels wide`)
    deepEqual(seen.names, ['"Picked"', '"When open"', '"Gap"', '"Game 1"', '"Later games"', '"Rival bans"', '"Own bans"'], `every number has its name beside it at ${width} pixels wide`)
    if (width >= 360 && width <= 430) check(seen.team < 844, `the champion with the biggest gap is on the first screen of a phone ${width} pixels wide, measured ${seen.team}`)
    await small.close()
  }
  // The games behind a number and the games of a claim: on a phone each game is a block with its names, so the result is in view.
  const games = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', hasTouch: true })
  for (const width of [320, 360, 390, 430, 640, 768, 899]) {
    await games.setViewportSize({ width, height: 844 })
    for (const where of ['claim', 'table']) {
      await games.goto(`${url}/?view=${where}`)
      await games.locator('#finding-headline').waitFor()
      if (where === 'table') await games.locator('#table-wrap .metric-button').first().click()
      const seen = await games.evaluate(async (where) => {
        await document.fonts.ready
        return [...document.querySelectorAll(where === 'table' ? '#ledger .ledger-wrap' : '.claim-table-wrap')].map((box) => {
          const area = box.getBoundingClientRect()
          const cells = [...box.querySelectorAll('tbody td')]
          return {
            sideways: box.scrollWidth - box.clientWidth,
            outside: cells.filter((cell) => { const text = document.createRange(); text.selectNodeContents(cell); return [...text.getClientRects()].some((line) => line.right > area.right + 1 || line.left < area.left - 1) }).length,
            names: [...box.querySelectorAll('tbody tr:first-child td')].map((cell) => getComputedStyle(cell, '::before').content.replaceAll('"', '')).join(', '),
          }
        })
      }, where)
      const six = 'Date, Against, Game, Side, Pick order, Result'
      deepEqual(seen, (where === 'table' ? [`${six}, This champion`] : [six, `${six}, What came next`]).map((names) => ({ sideways: 0, outside: 0, names })), `every game of the ${where} view shows its result at ${width} pixels wide`)
    }
  }
  await games.close()
  // The main count stays on one line: in the headline, in a checked claim and in the title of the drafts behind a number.
  const torn = []
  for (const width of [320, 360, 390, 768, 900, 1024, 1366, 1440, 1920]) {
    const screen = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' })
    const look = async (where) => {
      await screen.evaluate(() => document.fonts.ready)
      const found = await screen.evaluate(tornNumbers, '#finding-headline, .claim-sentence, #ledger-title, .spot-id p')
      if (found.length) torn.push(`${where} ${width}: ${found.join(', ')}`)
    }
    await screen.goto(`${url}/`)
    await screen.locator('#finding-headline').waitFor()
    await look('table')
    await screen.locator('#table-wrap [data-ledger="open"]').first().click()
    await look('drafts')
    await screen.goto(`${url}/?view=claim`)
    await screen.locator('.claim-sentence').waitFor()
    await look('claim')
    await screen.close()
  }
  deepEqual(torn, [], 'no count is parted by a line break')
  // Every number of the table opens the drafts behind it, and so does a press on the champion.
  const leadRow = page.locator('#table-wrap tbody tr').first()
  equal(await leadRow.locator('td').evaluateAll((cells) => cells.filter((cell) => !cell.querySelector('button')).length), 0, 'every number of a row is a button')
  const behind = async (press, words, rows) => {
    await press.click()
    await page.locator('#ledger[open]').waitFor()
    const title = await page.locator('#ledger-title').innerText()
    check(words.test(title), `the title says ${words}: ${title}`)
    equal(await page.locator('#ledger-body tr').count(), rows, `${words} has ${rows} drafts`)
    await page.keyboard.press('Escape')
    await page.locator('#ledger').waitFor({ state: 'hidden' })
  }
  await behind(leadRow.locator('th'), /Orianna · Picked 8 times in 13 chances$/, 13)
  await behind(leadRow.locator('td').nth(2).locator('button'), /Orianna · Picked 8 times in 13 chances$/, 13)
  await behind(leadRow.locator('td').nth(3).locator('button'), /Orianna · Picked 5 times in 6 chances · Game 1$/, 6)
  await behind(leadRow.locator('td').nth(4).locator('button'), /Orianna · Picked 3 times in 7 chances · Games 2 to 5$/, 7)
  const caption = await page.locator('#table-wrap caption').innerText()
  check(/^Champions that Team Liquid Alienware picked at least once\. Open: /.test(caption), `the line above the table says which champions it holds: ${caption}`)
  check(/ Press a number to see its drafts\.$/.test(caption), `the line above the table says what to press, in the words of the page: ${caption}`)
  check(/10 or more open chances/.test(await page.locator('.finding-note').innerText()), 'the note says which champions can lead the page')
  const showAll = page.getByRole('button', { name: `Show all ${totalTableRows}`, exact: true })
  equal(await showAll.count(), 1, 'show all button reports the filtered row count')
  await showAll.click()
  equal(await visibleTableRows(), totalTableRows, 'show all reveals every row')
  equal(new URL(page.url()).searchParams.get('all'), '1', 'show all is saved in the URL')
  await page.reload()
  await page.locator('#finding-headline').waitFor()
  equal(await visibleTableRows(), totalTableRows, 'reload preserves show all')
  equal(await page.getByRole('button', { name: 'Show the top 15', exact: true }).count(), 1, 'button offers the top 15 view')
  await page.getByRole('button', { name: 'Picked', exact: true }).click()
  equal(new URL(page.url()).searchParams.get('all'), '1', 'sorting preserves show all')
  const championName = (await page.locator('#table-wrap tbody tr').first().locator('th,td').first().innerText()).trim()
  await page.locator('#find-champion').fill(championName)
  equal(new URL(page.url()).searchParams.get('all'), '1', 'search preserves show all')
  equal(await visibleTableRows(), 1, 'search filters the full table')
  equal(await page.locator('#toggle-all-rows').count(), 0, 'no expansion button appears for 15 or fewer rows')
  await page.locator('#find-champion').fill('')
  equal(await visibleTableRows(), totalTableRows, 'clearing search restores the full table')
  // In Turkish a small I is another letter. A browser in that language must find Irelia and Ivern too, in any spelling of the letters.
  const turkish = await browser.newPage({ viewport: { width: 1440, height: 950 }, reducedMotion: 'reduce', locale: 'tr-TR' })
  await turkish.goto(`${url}/`)
  await turkish.locator('#show-minimum').selectOption('all')
  for (const champion of ['irelia', 'Ivern', 'IRELIA']) {
    await turkish.locator('#find-champion').fill(champion)
    equal((await turkish.locator('#table-wrap tbody tr').first().innerText()).trim().split(/\s/)[0].toLowerCase(), champion.toLowerCase(), `a browser in Turkish finds ${champion}`)
  }
  await turkish.close()
  await page.locator('#show-minimum').selectOption('5')
  equal(new URL(page.url()).searchParams.get('all'), '1', 'row filter preserves show all')
  await page.locator('#show-minimum').selectOption('picked')
  await page.getByRole('button', { name: 'Show the top 15', exact: true }).click()
  equal(await visibleTableRows(), 15, 'top 15 button hides rows again')
  await page.emulateMedia({ media: 'print' })
  equal(await visibleTableRows(), totalTableRows, 'print shows every row while the table is collapsed')
  equal(await page.locator('#toggle-all-rows').evaluate((button) => getComputedStyle(button).display), 'none', 'print hides the expansion button')
  await page.emulateMedia({ media: null })
  equal(await visibleTableRows(), 15, 'screen view remains collapsed after printing')
  equal(new URL(page.url()).searchParams.get('all'), null, 'top 15 state is removed from the URL')
  await page.getByRole('button', { name: `Show all ${totalTableRows}`, exact: true }).click()
  // The stylesheet must parse and apply: a broken block leaves the page with no styles.
  const styled = await page.evaluate(() => {
    const heading = getComputedStyle(document.querySelector('h1'))
    return { rules: [...document.styleSheets].reduce((sum, sheet) => sum + sheet.cssRules.length, 0), font: heading.fontFamily, size: parseFloat(heading.fontSize), color: heading.color }
  })
  check(styled.rules > 50, `stylesheet parsed with ${styled.rules} rules`)
  check(/Playfair Display/.test(styled.font) && styled.size >= 22 && styled.color === 'rgb(255, 240, 245)', `headline has its own style: ${JSON.stringify(styled)}`)
  equal(
    (await page.getByRole('heading', { level: 1 }).innerText()).trim(),
    'Team Liquid Alienware picked Orianna in 14% of games. When it was open, they picked it 8 of 13 times.',
    'default finding headline',
  )
  const orianna = page.getByRole('row').filter({ hasText: 'Orianna' })
  check(await orianna.count() === 1, 'Orianna row appears once')
  check((await orianna.innerText()).includes('8 of 13'), 'Orianna open count is displayed')
  check((await orianna.innerText()).includes('62%'), 'Orianna open rate is displayed')
  await page.screenshot({ path: `${folder}/main-1440.png`, fullPage: true })
  const openCount = orianna.getByRole('button', { name: /8 of 13/ })
  await openCount.click()
  const dialog = page.getByRole('dialog')
  await dialog.waitFor({ state: 'visible' })
  check((await dialog.locator('h2').innerText()).includes('13'), 'ledger title includes the clicked count')
  equal(await dialog.locator('tbody tr').count(), 13, 'ledger has 13 games')
  equal(await dialog.getByRole('cell', { name: 'Picked', exact: true }).count(), 8, 'ledger has eight picked outcomes')
  equal(await dialog.getByRole('cell', { name: /^Passed\. (Rival picked it|Rival banned it|They banned it|Nobody took it)$/ }).count(), 5, 'ledger has five passed outcomes, and each says what came next')
  await page.evaluate(() => window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }))
    .then((result) => check(!result.violations.some((item) => ['serious', 'critical'].includes(item.impact)), `dialog axe violations: ${JSON.stringify(result.violations)}`))
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'hidden' })
  equal(await page.evaluate(() => document.activeElement?.textContent?.trim()), (await openCount.innerText()).trim(), 'Escape returns focus to the opened count')

  const axePage = await page.evaluate(() => window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }))
  check(!axePage.violations.some((item) => ['serious', 'critical'].includes(item.impact)), `page axe violations: ${JSON.stringify(axePage.violations)}`)

  await page.locator('#team').selectOption({ label: 'Cloud9 Kia' })
  await page.locator('#finding-headline').waitFor()
  check((await page.getByRole('heading', { level: 1 }).innerText()).includes('Cloud9 Kia'), 'team change updates finding')
  equal(new URL(page.url()).searchParams.get('team'), 'Cloud9 Kia', 'team change updates query')
  await page.reload()
  equal(await page.locator('#team').inputValue(), 'Cloud9 Kia', 'reload preserves team selection')
  const lcsTeams = await page.locator('#team option').allTextContents()
  await page.locator('#league').selectOption('LEC')
  await page.locator('#year').selectOption('2026')
  const lecTeams = await page.locator('#team option').allTextContents()
  check(JSON.stringify(lecTeams) !== JSON.stringify(lcsTeams), 'league selection changes the available teams')
  check(!errors.length, `browser errors: ${errors.join('\n')}`)
  check(!failedRequests.length, `failed requests: ${failedRequests.join('\n')}`)

  await page.goto(`${url}/`)
  await page.locator('#finding-headline').waitFor()
  const firstChampion = async () => (await page.locator('tbody tr').first().locator('th,td').first().innerText()).trim()
  const initialChampion = await firstChampion()
  const pickedHeader = page.getByRole('button', { name: 'Picked', exact: true })
  await pickedHeader.click()
  const pickedColumn = pickedHeader.locator('xpath=..')
  const ascendingSort = await pickedColumn.getAttribute('aria-sort')
  const ascendingChampion = await firstChampion()
  await pickedHeader.click()
  const descendingSort = await pickedColumn.getAttribute('aria-sort')
  const descendingChampion = await firstChampion()
  check(initialChampion !== ascendingChampion || ascendingChampion !== descendingChampion, 'sorting changes the first row')
  check(ascendingSort !== descendingSort, 'sort direction toggles')

  const visibleText = await page.locator('body').innerText()
  check(!/invented|practice|sample|demo|simulated/i.test(visibleText), 'visible text has none of the prohibited words')
  check(!/\s-\s|\p{L}\s*[–—]\s*\p{L}/u.test(visibleText), 'visible text has no dash between words')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(100)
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
    return {
      width: document.documentElement.scrollWidth,
      buttons,
      overlaps,
      h1: { height: h1Rect.height, scrollHeight: h1.scrollHeight, clientHeight: h1.clientHeight },
      main: { left: main.left, right: main.right },
      wrapperScrolls: document.querySelector('.table-wrap').scrollWidth > document.querySelector('.table-wrap').clientWidth,
    }
  })
  check(mobile.width <= 390, `mobile page scroll width is ${mobile.width}`)
  check(mobile.buttons.every((button) => button.height >= 44), 'every visible button is at least 44 pixels tall')
  deepEqual(mobile.overlaps, [], 'visible buttons do not overlap within a row')
  check(mobile.h1.clientHeight === mobile.h1.scrollHeight, `mobile headline is not clipped: ${JSON.stringify(mobile.h1)}`)
  check(mobile.main.left >= 16 && mobile.main.right <= 374, 'mobile content keeps 16 pixel side margins')
  check(!mobile.wrapperScrolls, 'the mobile table needs no sideways scroll')
  check(!errors.length, `browser errors: ${errors.join('\n')}`)
  check(!failedRequests.length, `failed requests: ${failedRequests.join('\n')}`)
  console.log(`wide-flow passed ${assertions} assertions; screenshot: ${folder}/main-1440.png`)
} catch (error) {
  console.error(`wide-flow failed after ${assertions} assertions`)
  throw error
} finally {
  await browser?.close()
  run.kill()
  await done
}