// Passed at Pick film. Run: node docs/film/film.mjs   (needs dist/passed-at-pick-<version>.zip from npm run demo)
// Output goes outside git, next to the repos folder: cloud9-2026-films/passed-at-pick
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { serve, openFilm, say, click, moveTo, show, top, sleep, finishFilm, words } from './lib.mjs'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = process.env.FILM_OUT || path.join(REPO, '..', '..', 'cloud9-2026-films', 'passed-at-pick')
const VERSION = JSON.parse(fs.readFileSync(path.join(REPO, 'package.json'), 'utf8')).version
const ZIP = path.join(REPO, 'dist', `passed-at-pick-${VERSION}.zip`)
const BUILD = path.join(OUT, 'build')
const PORT = 19841
if (os.freemem() < 8 * 2 ** 30) throw new Error('Less than 8 GB of free memory: wait before filming.')
fs.rmSync(BUILD, { recursive: true, force: true })
fs.mkdirSync(BUILD, { recursive: true })
const unzip = spawnSync('unzip', ['-o', '-q', ZIP, '-d', BUILD], { encoding: 'utf-8' })
if (unzip.status !== 0) throw new Error('unzip failed: ' + unzip.stderr)

const log = fs.readFileSync(path.join(REPO, 'docs/JETBRAINS-LOG.md'), 'utf8').split('\n').filter((l) => l.startsWith('| 2026'))
const hunt = fs.readFileSync(path.join(REPO, 'docs/AIR-FAULT-HUNT.md'), 'utf8').split('\n').findIndex((l) => l.startsWith('## The fault it fixed')) + 1   // the fault and the failing test, not the wide table above them
const tasks = log.filter((l) => l.includes('| Junie task (')).length
const reviews = log.filter((l) => l.includes('| Junie review (') && !/read only the loose fault report|nothing to read/.test(l)).length   // a run that read no code does not count
const pace = (html) => words(html) / 2.4 + 0.9   // seconds for one caption: spoken at a calm pace with a short pause

const server = await serve([BUILD], PORT)
const server2 = await serve([REPO], PORT + 1)
const base = `http://127.0.0.1:${PORT}`
const viewer = (file, extra = '') => `http://127.0.0.1:${PORT + 1}/docs/film/viewer.html?file=${encodeURIComponent(file)}${extra}`
const what = (text) => '&what=' + encodeURIComponent(text)
const film = await openFilm({ outDir: OUT, viewport: { width: 1920, height: 1080 }, scale: 1 })
const { page } = film
page.setDefaultTimeout(8000)
await film.start()
await page.goto(base + '/')
await page.waitForSelector('#finding-headline')
await sleep(0.4)

async function beat(html, action = async () => {}, min = pace(html)) {
  const t = Date.now() / 1000
  await say(film, html)
  await action()
  const left = min - (Date.now() / 1000 - t)
  if (left > 0) await sleep(left)
}
const pick = async (selector, label, ms = 900) => {
  await moveTo(film, selector, ms)
  await sleep(0.25)
  const { x, y } = await moveTo(film, selector, 50)
  await page.evaluate(([x, y]) => window.__film.ring(x, y), [x, y])
  await page.locator(selector).selectOption({ label })
  await sleep(0.5)
}
const nav = async (label) => { await top(film, 450); await click(film, `nav[aria-label="Main navigation"] a:has-text("${label}")`, { ms: 900 }); await page.waitForSelector('#finding-headline, h1') }

await beat('Passed at Pick is for <b>League coaches</b>. Team Liquid Alienware picked Orianna in 14 percent of games.', async () => {
  await moveTo(film, '#finding-headline', 1500, 380, 40)
})
await beat('But when she was open, they took her <b>8 times in 13</b>.', async () => {
  await click(film, 'tr:has-text("Orianna") button:has-text("8 of 13")', { ms: 1400 })
})
await beat('A raw pick rate hides that. A champion may be banned, or already used in the series.', async () => { await sleep(1.0) })
await beat('Here are the 13 drafts: eight picked, five passed.', async () => { await sleep(1.0) }, 6)
await beat('Every number in the table opens its drafts: picks, chances, and bans by both teams.', async () => {
  await click(film, 'dialog[open] button:has-text("Close")', { ms: 800 })
  await click(film, 'tr:has-text("Orianna") td:nth-child(7) button', { ms: 1200 }); await sleep(1.2)
})
await beat('Why does it matter? Fearless Draft bars a champion once it is used in a series.', async () => {
  await click(film, 'dialog[open] button:has-text("Close")', { ms: 700 })
  await moveTo(film, 'th:has-text("Rival bans")', 1300)
})
await beat('The table lists every champion with the same two rates side by side.', async () => {
  await page.goto(base + '/'); await page.waitForSelector('#finding-headline'); await moveTo(film, 'th:has-text("Picked")', 1200)
})
await beat('Open means not banned, not picked before the team\'s first pick, and not used earlier in the series.', async () => {
  await show(film, 'details:has-text("How to read this")', 1000, 360); await click(film, 'details:has-text("How to read this") summary', { ms: 900 })
}, 8.2)
await beat('The table ranks champions by the gap between the two rates.', async () => {
  await top(film, 800); await moveTo(film, 'th:has-text("Gap")', 1100); await sleep(0.4); await moveTo(film, 'tr:has-text("Jarvan IV") td >> nth=3', 1100)
})
await beat('Same screen for any team. Here is <b>Cloud9 Kia</b>.', async () => {
  await pick('#team', 'Cloud9 Kia'); await sleep(0.8)
})
await beat('Filter by side, or by first or second pick.', async () => {
  await click(film, '#more-filters summary', { ms: 900 }); await pick('#order', 'First pick')
}, 6)
await pick('#order', 'Any')
await beat('The Fearless view shows what a team takes in Game 1, and what it turns to in Games 4 and 5.', async () => {
  await nav('Fearless'); await sleep(1.0); await moveTo(film, 'h2:has-text("Games 4 and 5"), h3:has-text("Games 4 and 5")', 1400).catch(() => {})
}, 8.4)
await beat('Click any count to see its drafts. Here, what Cloud9 Kia took in Games 2 and 3.', async () => {
  await click(film, 'button >> nth=7', { ms: 1200 }).catch(() => {}); await sleep(1.5)
  await click(film, 'dialog[open] button:has-text("Close")', { ms: 800 }).catch(() => {})
})
await beat('Under-banned lists champions that a team takes when open and rivals rarely ban. Here: Rumble.', async () => {
  await nav('Under-banned'); await pick('#team', 'Shopify Rebellion'); await sleep(0.8)
})
await beat('Check a claim before you spend a ban: pick a champion and read the numbers.', async () => {
  await nav('Check a claim'); await sleep(0.6)
  await show(film, 'h2:has-text("Picked in"), h3:has-text("Picked in")', 1100, 200)
})
await beat('Pick another champion and the sentence and both lists change at once.', async () => {
  await top(film, 500); await moveTo(film, '#claim-champion', 900); await page.locator('#claim-champion').selectOption({ index: 1 }); await sleep(1.0)
  await show(film, 'h2:has-text("Picked in"), h3:has-text("Picked in")', 1000, 200); await sleep(0.8)
})
await beat('The pair study asks the same question about two champions at once, on real LCS drafts.', async () => {
  await page.goto(base + '/pairs.html'); await page.waitForSelector('#study'); await sleep(0.8)
}, 7.6)
await beat('It shows who passed and who lost access, with the drafts behind each count.', async () => {
  await moveTo(film, '.ticket >> nth=0', 1200); await show(film, '.ticket >> nth=0', 900, 100)
}, 7.2)
await beat('We checked 10 drafts against the public Leaguepedia record. <b>All 10 match.</b>', async () => {
  await page.goto(viewer('docs/OUTSIDE-CHECK.md', '&from=1&to=20' + what('a record written by others')))
})
await beat('Counted twice, in Python and TypeScript. All <b>11,231 rows</b> agree.', async () => {
  await page.goto(base + '/'); await page.waitForSelector('#finding-headline'); await show(film, 'th:has-text("Own bans")', 1000, 300); await sleep(0.6)
}, 7)
await beat('<b>Junie</b>, the JetBrains agent, wrote the first version of each task.', async () => {
  await page.goto(viewer('docs/tasks/03-main-screen.md', '&from=1&to=24' + what('one task file')))
})
await beat('One run: tests first, then the code.', async () => {
  await page.goto(viewer('docs/film/junie-run.txt', '&from=1&to=28' + what('the real console log of one run')))
})
await beat(`Every run is logged: <b>${tasks} tasks</b>, ${reviews} reviews. Rules live in the repo.`, async () => {
  await page.goto(viewer('docs/JETBRAINS-LOG.md', '&from=1&to=24' + what('the tool log'))); await sleep(2.6)
  await page.goto(viewer('.junie/guidelines.md', '&from=1&to=7' + what('rules for the agent')))
})
await beat('<b>JetBrains Air</b> hunted for a fault our tests had missed. It found one, and fixed it.', async () => {
  await page.goto(viewer('docs/AIR-FAULT-HUNT.md', `&from=${hunt}&to=${hunt + 21}` + what('the fault hunt')))
}, 6.6)
await beat('PyCharm and WebStorm checked the code.', async () => {
  await page.goto(viewer('docs/film/inspections.txt', what('JetBrains code checks')))
})
await beat('Passed at Pick counts a pass only when the champion was open.', async () => {
  await page.goto(base + '/'); await page.waitForSelector('#finding-headline'); await sleep(0.4)
})
await sleep(1.2)
const r = await finishFilm(film, OUT)
console.log(JSON.stringify(r, null, 1))
fs.copyFileSync(path.join(OUT, 'take.srt'), path.join(REPO, 'docs/film/captions.srt'))
server.close(); server2.close()
