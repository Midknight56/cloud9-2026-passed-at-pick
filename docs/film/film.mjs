// Passed at Pick film. Run: node docs/film/film.mjs   (needs dist/passed-at-pick-<version>.zip from npm run demo)
// Output goes outside git, next to the repos folder: cloud9-2026-films/passed-at-pick
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { serve, openFilm, openApp, openScene, say, click, choose, moveTo, show, top, zoomTo, zoomOut, sleep, finishFilm, words } from './lib.mjs'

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

const pace = (html) => words(html) / 2.25 + 0.95   // seconds for one caption: spoken at a calm pace with a short pause

const server = await serve([BUILD, REPO], PORT)
// The drawn scenes use a second origin: the app's offline worker would answer every page on the first one with the app.
const server2 = await serve([BUILD, REPO], PORT + 1)
const base = `http://127.0.0.1:${PORT}`
const scene = (query) => `http://127.0.0.1:${PORT + 1}/docs/film/scene.html?s=${query}`   // pictures of the facts, in the app's own colours. The numbers come from the repo's files
const film = await openFilm({ outDir: OUT, key: '#ff7aa8' })
const { page } = film
page.setDefaultTimeout(8000)
await openScene(film, scene('none'))
await film.start()
await sleep(0.2)

// One beat: show the caption, run the action, then wait until the spoken line has had its time.
async function beat(html, action = async () => {}, min = pace(html)) {
  const t = Date.now() / 1000
  await say(film, html)
  await action()
  const left = min - (Date.now() / 1000 - t)
  if (left > 0) await sleep(left)
}
// Each view is a page of its own: press its link, wait for the new page, then lift the cover.
const view = async (label) => {
  await top(film, 400); await page.evaluate(() => { window.__oldPage = true })
  await click(film, `nav[aria-label="Main navigation"] a:has-text("${label}")`, { ms: 800 })
  await page.waitForFunction(() => !window.__oldPage && document.querySelector('#finding-headline'))
  await page.evaluate(() => { const c = document.documentElement.classList; c.add('film-in'); c.remove('film-wait') }); await sleep(0.3)
}
const row = (name, cell) => `#table-wrap tbody tr:has-text("${name}") > :nth-child(${cell})`   // 2 picked, 3 when open, 4 gap, 7 rival bans, 8 own bans

await beat('In Game 5 at Worlds 2025, <b>40 champions were closed</b>. T1\'s jungler picked Dr. Mundo, with <b>no practice since 2021</b>.', async () => { await openScene(film, scene('story')) }, 9.2)
await beat('Passed at Pick is for <b>League coaches</b>. Which champions does a team take <b>when it can</b>? A raw pick rate hides that.', async () => {
  await openApp(film, base + '/', '#finding-headline'); await moveTo(film, '.rate.raw', 1300); await sleep(1.8); await moveTo(film, '.rate.open', 900)
})
await beat('Team Liquid picked Orianna in <b>14 percent</b> of games. When she was open, they took her <b>8 times in 13</b>.', async () => {
  await zoomTo(film, '.spot-rates', 1.5, 900, 0.36, 'left'); await moveTo(film, '.rate.raw b', 700); await sleep(2.2); await moveTo(film, '.rate.open b', 800)
})
await beat('Rivals banned her in <b>13</b> games, and the team banned her itself in <b>15</b>. That is no pass.', async () => {
  await zoomOut(film, 500); await zoomTo(film, '#table-wrap tbody tr >> nth=0', 1.5, 900, 0.36); await moveTo(film, row('Orianna', 7), 800, 0, 14); await sleep(1.7); await moveTo(film, row('Orianna', 8), 700, 0, 14); await sleep(1.5); await zoomOut(film, 400); await moveTo(film, row('Orianna', 3) + ' button', 700)
})
await beat('<b>Press a number</b> and its drafts open. Here are the 13: <b>eight picked, five passed</b>.', async () => {
  await sleep(0.4); await click(film, row('Orianna', 3) + ' button', { ms: 200 }); await moveTo(film, 'dialog[open] tbody tr >> nth=0 >> :nth-child(7)', 700, 60, 0); await moveTo(film, 'dialog[open] tbody tr >> nth=12 >> :nth-child(7)', 1500, 60, 0)
}, 8)
await beat('<b>Open</b> means: at this team\'s first turn, nobody had banned it, picked it, or used it earlier in the series.', async () => {
  await click(film, 'dialog[open] button:has-text("Close")', { ms: 600 }); await show(film, '.method', 800, 330); await click(film, '.method summary', { ms: 600 }); await zoomTo(film, '.method p >> nth=0', 1.45, 900, 0.34, 'left')
})
await beat('The table ranks champions by the gap. Jarvan IV: 16 percent of games, <b>43 percent when open</b>.', async () => {
  await zoomOut(film, 400); await top(film, 500); await zoomTo(film, row('Jarvan IV', 1) + ' >> xpath=..', 1.5, 900, 0.4); await moveTo(film, row('Jarvan IV', 2), 600, 0, 14); await sleep(1.3); await moveTo(film, row('Jarvan IV', 3), 700, 0, 14)
})
await beat('Now Cloud9 Kia. Filter by <b>pick order</b>: with first pick, it took Orianna in <b>6 of 11</b> chances.', async () => {
  await zoomOut(film, 400); await choose(film, '#team', 'Cloud9 Kia', 700); await click(film, '#more-filters summary', { ms: 600 }); await zoomTo(film, '#order', 1.5, 700, 0.5, 'left'); await choose(film, '#order', 'First pick', 600); await sleep(1.2); await zoomOut(film, 400); await zoomTo(film, '.spot-rates', 1.4, 800, 0.42, 'left'); await moveTo(film, '.rate.open b', 600)
}, 9)
await beat('Fearless Draft bars a champion once it is used in a series.', async () => {
  await openApp(film, base + '/', '#finding-headline'); await view('Fearless'); await sleep(0.8); await moveTo(film, '.fearless-column >> nth=0 >> li >> nth=0', 700, -40, 6)
})
await beat('By Games 4 and 5, on average, <b>4 of Team Liquid\'s 5 favorites</b> are closed.', async () => {
  await zoomTo(film, '.fearless-column >> nth=2', 1.32, 900, 0.45); await moveTo(film, '.fearless-column >> nth=2 >> .fearless-closed', 900, 0, 16)
})
await beat('Then they turn to <b>Lucian and Naafiri</b>.', async () => { await moveTo(film, '.fearless-column >> nth=2 >> li >> nth=0', 800, -40, 6); await sleep(1); await moveTo(film, '.fearless-column >> nth=2 >> li >> nth=1', 500, -40, 6) }, 5)
await beat('Under-banned shows what rivals leave open. Shopify Rebellion took Rumble <b>6 of 10</b> times when it could.', async () => {
  await zoomOut(film, 400); await view('Under-banned'); await choose(film, '#team', 'Shopify Rebellion', 700); await zoomTo(film, '.under-banned-row', 1.35, 800, 0.55, 'left'); await moveTo(film, '.under-banned-row p >> nth=0', 600, 60, 4)
})
await beat('Check a claim before you spend a ban: they picked Rumble in 6 drafts, and passed in 4. You see <b>what came next</b>.', async () => {
  await zoomOut(film, 400); await view('Check a claim'); await moveTo(film, '.claim-ledger >> nth=0 >> tbody tr >> nth=5', 700); await sleep(1.2); await zoomTo(film, '.claim-ledger >> nth=1', 1.45, 900, 0.5); await moveTo(film, '.claim-ledger >> nth=1 >> tbody tr >> nth=3', 800)
})
await beat('The pair study asks about two champions at once. Xayah and Rakan were both open in only <b>2 of 8 games</b>.', async () => {
  await zoomOut(film, 300); await openApp(film, base + '/pairs.html', '#study'); await moveTo(film, '.ticket >> nth=0', 900); await sleep(2.6); await zoomTo(film, '.ticket >> nth=0 >> p:has-text("removed before")', 1.5, 900, 0.5); await moveTo(film, '.ticket >> nth=0 >> p:has-text("removed before")', 700, 0, 14)
})
await beat('In the other six, the team had used both <b>in Game 1</b>. So that was no pass.', async () => {
  await zoomOut(film, 400); await show(film, '.ledger', 900, 30); await zoomTo(film, '.ledger tbody tr >> nth=2', 1.05, 700, 0.42, 'left'); await moveTo(film, '.ledger tbody tr >> nth=0 >> :nth-child(3)', 600); await moveTo(film, '.ledger tbody tr >> nth=3 >> :nth-child(4)', 1200)
})
await beat('We checked <b>419</b> LCS and LEC drafts of 2026 against the public <b>Leaguepedia</b> record. <b>All 419 match.</b>', async () => { await openScene(film, scene('outside')) }, 8.8)
await beat('<b>Junie</b> wrote 8 pieces, each from its own task file. <b>PyCharm</b> finds nothing in the counting code. Then <b>JetBrains Air</b> found three real faults.', async () => { await openScene(film, scene('tools')) }, 9.8)
await beat('One of the three: Air pressed the 5 beside Orianna. The list showed 5 drafts, but its heading said <b>8 of 56 games</b>.', async () => { await openScene(film, scene('fault')) }, 10.8)
await beat('The new test was red first. Now it is green, and the heading says <b>5 of 19 games</b>.', async () => { await openScene(film, scene('fault&fixed=1')) }, 8.4)
await beat('Passed at Pick counts a pass only when the champion was <b>open</b>.', async () => {
  await openApp(film, base + '/', '#finding-headline'); await zoomTo(film, '.spot-id', 1.25, 1100, 0.3, 'left'); await moveTo(film, '.rate.open b', 900)
})
await sleep(1.2)
const r = await finishFilm(film, OUT)
console.log(JSON.stringify(r, null, 1))
fs.copyFileSync(path.join(OUT, 'take.srt'), path.join(REPO, 'docs/film/captions.srt'))
server.close(); server2.close()
