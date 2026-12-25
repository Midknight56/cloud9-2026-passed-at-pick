// Gallery pictures: real screens of the packaged build, and the film's own scenes for the facts. Run: node docs/film/gallery.mjs <outDir>
// Needs FILM_BUILD: the folder with the unpacked package (npm run demo makes the zip).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { serve, closeShot, phoneShot } from './lib.mjs'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const BUILD = process.env.FILM_BUILD
if (!BUILD) throw new Error('set FILM_BUILD to the folder of the unpacked package')
const OUT = process.argv[2]
fs.mkdirSync(path.join(OUT, 'gallery'), { recursive: true })   // the cover picture is made apart from this script
const server = await serve([BUILD, REPO], 19851), scenes = await serve([BUILD, REPO], 19852)   // the drawn scenes use a second origin: the app's offline worker answers every page on the first one
const base = 'http://127.0.0.1:19851/', scene = (query) => 'http://127.0.0.1:19852/docs/film/scene.html?s=' + query
const browser = await chromium.launch({ headless: true, args: ['--mute-audio', '--disable-gpu', '--hide-scrollbars'] })
const mk = async (w, h, scale) => (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale, reducedMotion: 'reduce' })).newPage()
const file = (name) => path.join(OUT, 'gallery', name)
const shot = (p, name) => p.screenshot({ path: file(name) })
const open = async (p, query = '') => { await p.goto(base + query); await p.locator('#finding-headline').waitFor(); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500) }
const team = (view, name, more = '') => `?view=${view}&league=LCS&year=2026&team=${encodeURIComponent(name)}${more}`

const p = await mk(1440, 810, 2)
await open(p); await shot(p, '01.png')                                                          // the biggest gap and the table
const d = await mk(1340, 754, 2)
await open(d); await d.locator('#table-wrap tbody tr:first-child .open-ticket').click(); await d.locator('#ledger[open]').waitFor(); await d.waitForTimeout(400); await d.evaluate(() => document.activeElement?.blur()); await shot(d, '02.png')   // the drafts behind a number
await open(p, team('fearless', 'Team Liquid Alienware')); await closeShot(p, file('03.png'), ['#finding-headline', '.fearless-view'], { down: true })   // Game 1, Games 2 and 3, Games 4 and 5
await open(p, team('banned', 'Shopify Rebellion')); await shot(p, '04.png')   // under-banned
await open(p, team('claim', 'Team Liquid Alienware')); await closeShot(p, file('05.png'), ['.claim-form', '.claim-ledgers'], { down: true })   // check a claim
await p.goto(base + 'pairs.html'); await p.waitForSelector('.ticket'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500); await closeShot(p, file('06.png'), ['.layout'], { down: true })   // pair study
await open(p, team('table', 'Cloud9 Kia', '&order=first')); await p.locator('#more-filters summary').click(); await p.waitForTimeout(300); await p.evaluate(() => document.activeElement?.blur()); await shot(p, '07.png')   // any team, first pick only
await open(p); await p.locator('.method summary').click(); await p.waitForTimeout(300); await p.evaluate(() => document.activeElement?.blur()); await closeShot(p, file('08.png'), ['#table-wrap tbody tr:nth-child(12)', '#toggle-all-rows', '.method'], { down: true })   // the end of the table and what counts as open
const s = await p.context().newPage(); await s.setViewportSize({ width: 1440, height: 810 })
const ready = async (f) => { await f.waitForSelector('#finding-headline'); await f.evaluate(() => document.fonts.ready) }
await phoneShot(s, file('09.png'), scene('none'), base, [
  async (f) => { await ready(f) },
  async (f) => { await ready(f); await f.evaluate(() => scrollTo(0, document.querySelector('#table-wrap tbody tr').getBoundingClientRect().top + scrollY - 14)) },
  async (f) => { await ready(f); await f.locator('#table-wrap tbody tr:first-child .open-ticket').click(); await f.locator('#ledger[open]').waitFor(); await f.evaluate(() => document.activeElement?.blur()) },
])
// pictures of the facts, from the film's own scenes: the outside check, the tools, the fault before and after
await s.emulateMedia({ reducedMotion: 'no-preference' })   // the scenes build themselves up, and that needs motion
for (const [name, query] of [['10.png', 'outside'], ['11.png', 'tools'], ['12.png', 'fault&fixed=1']]) { await s.goto(scene(query + '&still=1')); await s.waitForTimeout(3600); await shot(s, name) }
await browser.close(); server.close(); scenes.close()
console.log('ok')
