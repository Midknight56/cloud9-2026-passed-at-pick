import assert from 'node:assert/strict'
import os from 'node:os'
import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import { createServer } from 'node:net'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { chromium } from 'playwright'

const root = fileURLToPath(new URL('../', import.meta.url))
const minimumMemory = 8 * 1024 * 1024 * 1024
if (os.freemem() < minimumMemory) {
  throw new Error(`Not enough free memory for the evidence browser: ${Math.floor(os.freemem() / 1024 / 1024)} MB available, 8192 MB required.`)
}

const probe = createServer()
await new Promise((resolve, reject) => {
  probe.once('error', reject)
  probe.listen(0, '127.0.0.1', resolve)
})
const port = probe.address().port
await new Promise((resolve, reject) => probe.close((error) => error ? reject(error) : resolve()))

const origin = `http://127.0.0.1:${port}`
const server = spawn(process.env.PYTHON_EXE || 'python', ['serve.py', '--port', String(port)], {
  cwd: root,
  windowsHide: true,
  stdio: ['ignore', 'ignore', 'pipe'],
})
const serverDone = new Promise((resolve) => server.once('exit', resolve))
const pause = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds))
const waitForServer = async () => {
  const deadline = Date.now() + 10000
  let serverErrors = ''
  server.stderr.on('data', (data) => { serverErrors += data.toString() })
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error(`The preview server exited with ${server.exitCode}: ${serverErrors}`)
    try {
      const response = await fetch(origin)
      if (response.ok) return
    } catch {
      await pause(100)
    }
  }
  throw new Error(`The preview server did not start: ${serverErrors}`)
}

let browser
const errors = []
const externalRequests = []
try {
  await waitForServer()
  browser = await chromium.launch({ headless: true, args: ['--disable-gpu', '--mute-audio'] })
  const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1440, height: 1000 } })
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== origin) externalRequests.push(request.url())
  })
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === origin) return route.continue()
    return route.abort()
  })

  await page.goto(origin + '/')
  await page.locator('#app tbody tr').first().waitFor({ timeout: 15000 })
  assert.equal(
    (await page.locator('#finding-headline').innerText()).trim(),
    'Team Liquid Alienware picked Orianna in 14% of games. When it was open, they picked it 8 of 13 times.',
  )
  assert.ok(await page.locator('#league').isVisible())
  assert.ok(await page.locator('#team').isVisible())

  const version = JSON.parse(await fs.readFile(join(root, 'package.json'), 'utf8')).version
  const directory = join(root, 'docs', 'evidence', version)
  await fs.mkdir(directory, { recursive: true })
  const shot = async (name, options = {}) => { await page.waitForTimeout(500); await page.screenshot({ path: join(directory, `${name}.png`), ...options }) }
  await page.setViewportSize({ width: 1920, height: 1080 })
  await shot('main-screen-1920')
  await shot('main-screen-1920-full', { fullPage: true })
  for (const [width, height] of [[1440, 900], [1366, 768], [1280, 720]]) {
    await page.setViewportSize({ width, height })
    await shot(`main-screen-${width}`)
  }
  await page.setViewportSize({ width: 1920, height: 1080 })
  for (const [name, view] of [['fearless', 'fearless'], ['under-banned', 'banned'], ['claim', 'claim']]) {
    await page.goto(`${origin}/?view=${view}&league=LCS&year=2026&team=Team%20Liquid%20Alienware`)
    await page.locator('#finding-headline').waitFor()
    await shot(`${name}-1920`)
  }
  await page.goto(`${origin}/pairs.html`)
  await page.locator('.ticket').first().waitFor()
  await shot('pair-study-1920')
  await page.goto(`${origin}/`)
  await page.locator('#app tbody tr').first().waitFor()
  await page.locator('.metric-button.open-ticket').first().click()
  await page.locator('#ledger[open]').waitFor()
  await shot('ledger-1920')
  await page.locator('#ledger-close').click()
  await page.setViewportSize({ width: 390, height: 844 })
  assert.ok((await page.locator('#app tbody tr').count()) > 0)
  const mobileWidth = await page.evaluate(() => document.documentElement.scrollWidth)
  assert.ok(mobileWidth <= 390, `The main page scrolls horizontally at 390 pixels: ${mobileWidth}`)
  await shot('main-screen-390', { fullPage: true })
  assert.deepEqual(errors, [])
  assert.deepEqual(externalRequests, [])
  console.log('Evidence pictures saved in docs/evidence/' + version)
} finally {
  await browser?.close()
  if (server.exitCode === null) server.kill()
  await serverDone
}