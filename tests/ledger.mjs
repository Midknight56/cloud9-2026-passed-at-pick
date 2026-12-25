import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { writeFile } from 'node:fs/promises'

// Run only against intercepted, invented payloads in the practice suite.
export async function checkLedger({ page, url, cases, folder }) {
  const { controls, invalid } = JSON.parse(execFileSync(process.env.PYTHON_EXE || 'python',
    ['tests/ledger_cases.py'], { windowsHide: true, encoding: 'utf8' }))
  const corrupt = (name, edit) => {
    const payload = structuredClone(cases)
    edit(payload.cards[0])
    invalid[name] = payload
  }
  corrupt('same champion twice', (c) => { c.pair[1] = 'Vesper' })
  corrupt('normalized duplicate', (c) => { c.pair[1] = '  ＶesPER ' })
  corrupt('internal space duplicate', (c) => { c.pair = ['Red  Oak', 'Red\u00a0Oak'] })
  corrupt('inconsistent outcome detail', (c) => { c.rows[0].outcomes[0][1] = 'Rival took later' })
  corrupt('unknown order', (c) => { c.role = 'Third pick' })
  corrupt('unknown side', (c) => { c.rows[0].side = 'first' })
  corrupt('small roster', (c) => { c.roster = 4 })
  corrupt('large roster', (c) => { c.roster = 6 })
  corrupt('inverted range', (c) => { c.dates.reverse() })
  const open = async (name, data, expected) => {
    await page.route('**/cases', (route) => route.fulfill({ json: data }))
    await page.goto(url)
    await page.locator('#study, #retry').waitFor({ timeout: 5000 })
    assert.equal(await page.locator('#study').count(), Number(expected), name)
    await page.unroute('**/cases')
  }
  await page.route('**/status', (route) => route.fulfill({ json: { kind: 'historical' } }))
  const firstGamePrompts = {
    twoSlots: 'Check which opening slot each champion filled.',
    twoPasses: 'Check why each opening counts as a pass.',
    selectionPass: 'Compare a pick with a pass.',
  }
  for (const [name, data] of Object.entries(controls)) {
    await open(name, data, true)
    if (data.kind === 'historical') {
      assert.match(await page.locator('.hero').innerText(), /Observed removals only/)
      assert.match(await page.locator('.warning').innerText(), /limited or unstable/)
    }
    if (name === 'doublePick') assert.equal(data.cards[0].scopes[0].common.both, 1)
    if (firstGamePrompts[name]) {
      await page.locator('#s1').click()
      assert.equal(await page.locator('#both-open').innerText(), 'Show shared draft')
      assert.equal(await page.locator('#result-count').innerText(), '1 of 1 game')
      assert.equal(await page.locator('.panel h2').innerText(), '1 game in 1 series')
      for (const media of ['print', null]) {
        await page.emulateMedia({ media })
        const brief = await page.locator('.brief').innerText()
        assert.ok(brief.includes(firstGamePrompts[name]), name)
        assert.ok(brief.includes('Review 1 shared opening separately.'))
        assert.equal(brief.includes('A later pick still counts'), name === 'selectionPass')
        assert.doesNotMatch(brief, /Compare a removal|save a denial|1 drafts saved|pinned/)
      }
    }
    if (name === 'limited') {
      for (const [group, openings] of [[0, 20], [1, 10], [2, 10]]) {
        await page.locator('#s' + group).click()
        assert.equal(await page.locator('#both-open').innerText(), 'Show shared drafts')
        for (const media of ['print', null]) {
          await page.emulateMedia({ media })
          assert.ok((await page.locator('.brief').innerText()).includes('Review ' + openings + ' shared openings separately.'))
        }
      }
    }
    if (name === 'openers') {
      assert.doesNotMatch(await page.locator('footer').innerText(), /historical/i)
      await page.setViewportSize({ width: 1280, height: 880 })
      const question = 'No shared openings here. What kept Vesper and Briarwood from being available together?'
      for (const scope of [1, 2, 0]) {
        await page.locator('#s' + scope).click()
        assert.equal(await page.locator('#both-open, #filter option[value="both"]').count(), 0)
        for (const media of ['print', null]) {
          await page.emulateMedia({ media })
          const brief = await page.locator('.brief').innerText()
          assert.equal(await page.locator('.brief h2').innerText(), question)
          assert.ok(brief.includes('At most one of the two was available'))
          assert.doesNotMatch(brief, /Review 0|save a denial|bans or prior picks/)
          assert.equal(brief.includes('A later pick still counts'), scope !== 1)
          assert.equal(brief.includes('Compare a removal with a pass'), scope !== 1)
          assert.equal(brief.includes('Check what removed each unavailable champion'), scope === 1)
        }
      }
      await page.locator('#pick-1-1').check()
      await page.locator('#pick-3-2').check()
      assert.match(await page.locator('.pinned-draft').first().innerText(), /Rival first pick/)
      await page.locator('.brief').screenshot({ path: folder + '/rival-openers.png' })
      await page.emulateMedia({ media: 'print' })
      assert.equal(await page.locator('.brief h2').innerText(), question)
      const pdf = await page.pdf({ path: folder + '/rival-openers.pdf', format: 'A4' })
      assert.equal(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length, 1)
      await page.emulateMedia({ media: null })
      await page.setViewportSize({ width: 320, height: 640 })
    }
  }
  await page.unroute('**/status')
  for (const [name, data] of Object.entries(invalid)) {
    await open(name, data, false)
    assert.equal(await page.locator('#print, .ledger, .brief').count(), 0, name)
  }
  const report = { controls: Object.keys(controls), rejected: Object.keys(invalid) }
  await writeFile(folder + '/ledger-checks.json', JSON.stringify(report, null, 2) + '\n')
  console.log('PASS', report.controls.length, 'ledger controls and', report.rejected.length, 'damaged drafts blocked')
}
