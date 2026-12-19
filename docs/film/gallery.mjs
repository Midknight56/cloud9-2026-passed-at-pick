// Gallery pictures and thumbnail: real screens of the built app. Run: node docs/film/gallery.mjs <outDir>
// Pictures 10, 11 and 12 (outside check, tool log, a task file) are file views made by the film kit and are kept as they are.
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'

const OUT = process.argv[2]
fs.mkdirSync(path.join(OUT, 'gallery'), { recursive: true })
const port = 19861
const server = spawn(process.env.PYTHON_EXE || 'python', ['serve.py', '--port', String(port)], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
const base = `http://127.0.0.1:${port}`
for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break } catch { await new Promise((r) => setTimeout(r, 200)) } }
const browser = await chromium.launch({ headless: true, args: ['--mute-audio', '--disable-gpu'] })
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce' })
const page = await context.newPage()
const shot = (name, options = {}) => page.screenshot({ path: path.join(OUT, 'gallery', name), ...options })
const open = async (query = '') => { await page.goto(`${base}/${query}`); await page.locator('#finding-headline').waitFor(); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(500) }
const team = (view, name) => `?view=${view}&league=LCS&year=2026&team=${encodeURIComponent(name)}`
try {
  await open(); await shot('01.png')                                                     // the biggest gap, the dots and the ledger
  await page.locator('#table-wrap tbody tr:first-child .open-ticket').click(); await page.locator('#ledger[open]').waitFor(); await page.waitForTimeout(300); await shot('02.png')   // the drafts behind a number
  await page.locator('#ledger-close').click()
  await open(team('fearless', 'Team Liquid Alienware')); await shot('03.png')            // fearless
  await open(team('banned', 'Shopify Rebellion')); await shot('04.png')                  // under-banned
  await open(team('claim', 'Team Liquid Alienware')); await shot('05.png')               // check a claim
  await page.goto(`${base}/pairs.html`); await page.waitForSelector('.ticket'); await page.waitForTimeout(500); await shot('06.png')   // pair study
  await open(`?view=table&league=LCS&year=2026&team=${encodeURIComponent('Cloud9 Kia')}&order=first`); await shot('07.png') // any team, first pick only
  await open(); await page.locator('#toggle-all-rows').click(); await page.locator('#table-wrap').scrollIntoViewIfNeeded(); await page.evaluate(() => scrollTo(0, 560)); await page.waitForTimeout(300); await shot('08.png')   // every row
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce' })
  const q = await phone.newPage()
  await q.goto(`${base}/`); await q.locator('#finding-headline').waitFor(); await q.evaluate(() => document.fonts.ready); await q.waitForTimeout(600)
  await q.screenshot({ path: path.join(OUT, 'gallery', '09.png') })
  const wide = await browser.newContext({ viewport: { width: 1620, height: 1080 }, reducedMotion: 'reduce' })
  const t = await wide.newPage()
  await t.goto(`${base}/`); await t.locator('#finding-headline').waitFor(); await t.evaluate(() => document.fonts.ready); await t.waitForTimeout(600)
  await t.screenshot({ path: path.join(OUT, 'thumbnail.png') })
  console.log('ok')
} finally {
  await browser.close()
  server.kill()
}
