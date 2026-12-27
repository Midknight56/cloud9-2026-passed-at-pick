import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { performance } from 'node:perf_hooks'
import test from 'node:test'
import {
  claim,
  draftsBehind,
  fearless,
  gap,
  headline,
  leagueYears,
  parseDrafts,
  patchesIn,
  rate,
  iconSlug,
  spotlight,
  splitsIn,
  tableFor,
  teamsIn,
  underBanned,
  underBannedTeams,
  whatNext,
} from '../web/wide-core.js'

const root = new URL('../', import.meta.url)
const [draftsJson, wideJson] = await Promise.all([
  readFile(new URL('public-data/drafts.json', root), 'utf8'),
  readFile(new URL('public-data/wide.json', root), 'utf8'),
])
const realDrafts = parseDrafts(JSON.parse(draftsJson))
const wide = JSON.parse(wideJson)

const champions = [
  'Ember', 'Tide', 'Slate', 'Quartz', 'Cinder', 'Moss', 'Flint', 'Rook', 'Vale', 'Wren',
  'Yew', 'Zest', 'Quill', 'Lumen', 'Grove', 'Thistle', 'Poppy', 'Nimbus', 'Solace', 'Oriel',
]
const teams = ['Team Blue', 'Team Red']
const events = [
  { name: 'Test League Spring 2026', league: 'Test League', year: 2026, split: 'Spring' },
  { name: 'Test League Summer 2026', league: 'Test League', year: 2026, split: 'Summer' },
]

function makeGame({ s, n, e, d, b, r, w, f, actions }) {
  return {
    s,
    n,
    e,
    d,
    p: e === 0 ? '14.1' : '14.2',
    b,
    r,
    w,
    f,
    o: actions.map(([side]) => side).join(''),
    k: actions.map(([, kind]) => kind).join(''),
    a: actions.map(([, , champion]) => champions.indexOf(champion)),
  }
}

const tiny = parseDrafts({
  version: 1,
  champions,
  teams,
  events,
  games: [
    makeGame({
      s: 10, n: 1, e: 0, d: '2026-03-01', b: 0, r: 1, w: 0, f: 'b', actions: [
        ['r', 'b', 'Ember'], ['b', 'p', 'Tide'], ['r', 'p', 'Slate'], ['b', 'b', 'Moss'], ['r', 'b', 'Flint'],
        ['b', 'p', 'Quartz'], ['r', 'p', 'Cinder'], ['b', 'b', 'Wren'], ['r', 'b', 'Yew'], ['b', 'p', 'Rook'],
        ['r', 'p', 'Vale'], ['b', 'b', 'Lumen'], ['b', 'b', 'Quill'], ['r', 'p', 'Zest'], ['b', 'p', 'Oriel'],
        ['r', 'b', 'Grove'], ['b', 'b', 'Thistle'], ['r', 'p', 'Poppy'], ['b', 'p', 'Nimbus'], ['r', 'b', 'Solace'],
      ],
    }),
    makeGame({
      s: 10, n: 2, e: 0, d: '2026-03-02', b: 1, r: 0, w: -1, f: 'b', actions: [
        ['b', 'b', 'Tide'], ['b', 'p', 'Quill'], ['r', 'p', 'Ember'], ['b', 'b', 'Slate'], ['r', 'b', 'Quartz'],
        ['b', 'p', 'Moss'], ['r', 'p', 'Flint'], ['b', 'b', 'Cinder'], ['r', 'b', 'Rook'], ['b', 'p', 'Wren'],
        ['r', 'p', 'Yew'], ['b', 'b', 'Vale'], ['r', 'b', 'Zest'], ['b', 'p', 'Lumen'], ['r', 'p', 'Grove'],
        ['b', 'b', 'Oriel'], ['r', 'b', 'Poppy'], ['b', 'p', 'Thistle'], ['r', 'p', 'Solace'], ['b', 'b', 'Nimbus'],
      ],
    }),
    makeGame({
      s: 20, n: 1, e: 1, d: '2026-06-01', b: 0, r: 1, w: 1, f: 'r', actions: [
        ['b', 'b', 'Ember'], ['r', 'p', 'Oriel'], ['b', 'p', 'Tide'], ['r', 'b', 'Quartz'], ['b', 'b', 'Cinder'],
        ['r', 'p', 'Moss'], ['b', 'p', 'Flint'], ['r', 'b', 'Wren'], ['b', 'b', 'Yew'], ['r', 'p', 'Quill'],
        ['b', 'p', 'Lumen'], ['r', 'b', 'Grove'], ['b', 'p', 'Vale'], ['r', 'b', 'Nimbus'], ['b', 'p', 'Solace'],
        ['r', 'p', 'Poppy'], ['b', 'b', 'Rook'], ['r', 'b', 'Zest'], ['r', 'p', 'Slate'], ['r', 'b', 'Thistle'],
      ],
    }),
  ],
})

test('counts early and late bans, same series closure, game buckets, and filters', () => {
  const table = tableFor(tiny, { league: 'Test League', year: 2026, team: 'Team Blue' })
  assert.equal(table.games, 3)

  const row = (champion) => table.rows.find((item) => item.champion === champion)
  assert.deepEqual(
    [row('Ember').open, row('Ember').picks, row('Ember').bannedBy, row('Ember').bannedAgainst],
    [1, 1, 1, 1],
  )
  assert.deepEqual(
    [row('Quill').open, row('Quill').picks, row('Quill').open1, row('Quill').openL, row('Quill').bannedBy],
    [2, 0, 2, 0, 1],
  )
  assert.deepEqual(
    [row('Tide').open, row('Tide').picks, row('Tide').open1, row('Tide').picks1, row('Tide').openL, row('Tide').picksL],
    [2, 2, 2, 2, 0, 0],
  )
  for (const championRow of table.rows) assert.ok(championRow.picks <= championRow.open)
  assert.deepEqual(draftsBehind(table, 'Ember', 'open').map((game) => game.index), [1])
  const redTable = tableFor(tiny, { league: 'Test League', year: 2026, team: 'Team Red' })
  assert.deepEqual(draftsBehind(redTable, 'Ember', 'open').map((game) => game.index), [1])
  assert.deepEqual(draftsBehind(table, 'Quill', 'open').map((game) => game.index), [0, 2])
  assert.deepEqual(draftsBehind(redTable, 'Quill', 'open').map((game) => game.index), [0, 1, 2])

  assert.equal(tableFor(tiny, { league: 'Test League', year: 2026, team: 'Team Blue', side: 'r' }).games, 1)
  assert.equal(tableFor(tiny, { league: 'Test League', year: 2026, team: 'Team Blue', order: 'first' }).games, 1)
  assert.equal(tableFor(tiny, { league: 'Test League', year: 2026, team: 'Team Blue', order: 'second' }).games, 2)
  assert.equal(tableFor(tiny, { league: 'Test League', year: 2026, team: 'Team Blue', side: 'b', order: 'second' }).games, 1)
  assert.deepEqual(
    tableFor(tiny, { league: 'Test League', year: 2026, team: 'Team Blue', split: 'Summer' }).byGame.map((game) => game.index),
    [2],
  )
  assert.deepEqual(leagueYears(tiny), [{ league: 'Test League', year: 2026, games: 3 }])
  assert.deepEqual(teamsIn(tiny, 'Test League', 2026), ['Team Blue', 'Team Red'])
  assert.deepEqual(splitsIn(tiny, 'Test League', 2026), ['Spring', 'Summer'])
  assert.deepEqual(patchesIn(tiny, 'Test League', 2026), ['14.1', '14.2'])
  assert.deepEqual(tableFor(tiny, { league: 'Test League', year: 2026, team: 'No Team' }), {
    team: 'No Team', games: 0, rows: [], byGame: [],
  })
})

test('a pass says what the draft did with the champion next', () => {
  const next = (team, champion) => {
    const table = tableFor(tiny, { league: 'Test League', year: 2026, team })
    return draftsBehind(table, champion, 'passed').map((game) => [game.index, whatNext(tiny, game, champion)])
  }
  assert.deepEqual(next('Team Blue', 'Quill'), [[0, 'They banned it'], [2, 'Rival picked it']])
  assert.deepEqual(next('Team Red', 'Quill'), [[0, 'Rival banned it']])
  const table = tableFor(realDrafts, { league: 'LCS', year: 2026, team: 'Team Liquid Alienware' })
  assert.deepEqual(draftsBehind(table, 'Orianna', 'passed').map((game) => [game.date, game.number, whatNext(realDrafts, game, 'Orianna')]), [
    ['2026-02-20', 3, 'Rival picked it'], ['2026-04-19', 2, 'Rival picked it'], ['2026-07-26', 2, 'Rival banned it'],
    ['2026-09-27', 1, 'Nobody took it'], ['2026-09-27', 2, 'Rival picked it'],
  ])
})

test('a champion used in a played game outside the file is not open', () => {
  const later = { ...tiny.games[2], s: 30, n: 3, e: 0 }
  const source = { version: 1, champions, teams, events, games: [later] }
  const filters = { league: 'Test League', year: 2026, team: 'Team Blue' }
  const open = (drafts, champion) => tableFor(drafts, filters).rows.find((row) => row.champion === champion)?.open ?? 0
  const poppy = champions.indexOf('Poppy')
  assert.equal(open(parseDrafts(source), 'Poppy'), 1)
  assert.equal(open(parseDrafts({ ...source, games: [{ ...later, x: [poppy] }] }), 'Poppy'), 0)
  assert.throws(() => parseDrafts({ ...source, games: [{ ...later, x: [99] }] }), /games\[0\]\.x\[0\]/)
  assert.throws(() => parseDrafts({ ...source, games: [{ ...later, x: 'Poppy' }] }), /games\[0\]\.x/)
})

test('formats rates and claims, and ranks the headline by gap', () => {
  const table = tableFor(tiny, { league: 'Test League', year: 2026, team: 'Team Blue' })
  const ember = table.rows.find((row) => row.champion === 'Ember')
  const quill = table.rows.find((row) => row.champion === 'Quill')
  assert.equal(rate(8, 56), '14%')
  assert.equal(rate(1, 8), '13%')
  assert.equal(rate(0, 0), 'no chances')
  assert.equal(gap(ember, table.games), 100 - 100 / 3)
  assert.equal(gap(quill, table.games), 0)
  assert.equal(gap({ champion: 'Closed', open: 0, picks: 0, open1: 0, picks1: 0, openL: 0, picksL: 0, bannedBy: 0, bannedAgainst: 0 }, 3), 0)
  assert.equal(headline(table), null)
  assert.equal(headline(table, 3), 'Team Blue picked Flint in 67% of games. When it was open, they picked it 2 of 3 times.')
  assert.deepEqual(claim(table, 'Ember'), {
    sentence: 'Team Blue picked Ember in 33% of games. When it was open, they picked it 1 of 1 time.',
    picked: 1,
    open: 1,
    games: 3,
    passed: 0,
  })
  assert.equal(claim(table, 'Unknown'), null)
  assert.deepEqual(
    underBanned(table, { minOpen: 1, minRate: 1, maxBanShare: 0.34 }).map((row) => row.champion),
    ['Ember', 'Oriel', 'Tide'],
  )
})

test('names every team that has an under-banned champion, as the Python table does', () => {
  const opts = { minOpen: 8, minRate: 0.4, maxBanShare: 0.15 }
  let found = 0
  for (const scope of wide.scopes) {
    const expected = scope.teams
      .filter((team) => team.rows.some((row) => row.open >= 8 && row.picks / row.open >= 0.4 && row.banned_against / team.games <= 0.15))
      .map((team) => team.team).sort()
    const entries = underBannedTeams(realDrafts, { league: scope.league, year: scope.year, team: scope.teams[0].team }, opts)
    assert.deepEqual(entries.map((entry) => entry.team).sort(), expected, `${scope.league} ${scope.year}`)
    assert.ok(entries.every((entry) => entry.champions.length > 0))
    found += entries.length
  }
  assert.ok(found >= 10, `${found} teams have an entry`)
  assert.deepEqual(underBannedTeams(realDrafts, { league: 'LCS', year: 2026, team: 'Team Liquid Alienware' }, opts), [
    { team: 'Dignitas', champions: ['Rumble'] },
    { team: 'Shopify Rebellion', champions: ['Rumble'] },
  ])
  assert.deepEqual(underBannedTeams(realDrafts, { league: 'LCS', year: 2026, team: '', split: 'no such split' }, opts), [])
})

test('returns game references and fearless buckets', () => {
  const table = tableFor(tiny, { league: 'Test League', year: 2026, team: 'Team Blue' })
  const quillOpen = draftsBehind(table, 'Quill', 'open')
  assert.deepEqual(quillOpen.map((game) => game.index), [0, 2])
  assert.deepEqual(draftsBehind(table, 'Quill', 'passed').map((game) => game.index), [0, 2])
  assert.deepEqual(draftsBehind(table, 'Ember', 'picks').map((game) => game.index), [1])
  assert.deepEqual(draftsBehind(table, 'Ember', 'bannedAgainst').map((game) => game.index), [0])
  assert.deepEqual(draftsBehind(table, 'Ember', 'bannedBy').map((game) => game.index), [2])
  assert.deepEqual(
    [table.byGame[0].number, table.byGame[0].side, table.byGame[0].order, table.byGame[0].result, table.byGame[0].firstPickTurn],
    [1, 'b', 'first', 'W', 1],
  )

  assert.deepEqual(fearless(tiny, { league: 'Test League', year: 2026, team: 'Team Blue' }), {
    buckets: [
      {
        label: 'Game 1', games: 2,
        top: [
          { champion: 'Tide', picks: 2 }, { champion: 'Flint', picks: 1 },
          { champion: 'Lumen', picks: 1 }, { champion: 'Nimbus', picks: 1 }, { champion: 'Oriel', picks: 1 },
        ],
        closedTopFive: 0,
      },
      {
        label: 'Games 2 and 3', games: 1,
        top: [
          { champion: 'Ember', picks: 1 }, { champion: 'Flint', picks: 1 },
          { champion: 'Grove', picks: 1 }, { champion: 'Solace', picks: 1 }, { champion: 'Yew', picks: 1 },
        ],
        closedTopFive: 1,
      },
      { label: 'Games 4 and 5', games: 0, top: [], closedTopFive: 0 },
    ],
  })
})

test('recalculates every Python wide table row from the draft actions', () => {
  for (const scope of wide.scopes) {
    const seenTeams = new Set()
    for (const expected of scope.teams) {
      assert.ok(!seenTeams.has(expected.team), `Duplicate team ${JSON.stringify(expected.team)} in ${scope.league} ${scope.year}`)
      seenTeams.add(expected.team)
      const actual = tableFor(realDrafts, {
        league: scope.league,
        year: scope.year,
        team: expected.team,
      })
      assert.equal(actual.games, expected.games, `${scope.league} ${scope.year} ${expected.team} games`)
      assert.deepEqual(
        actual.rows.map((row) => [
          row.champion, row.open, row.picks, row.open1, row.picks1, row.openL, row.picksL,
          row.bannedBy, row.bannedAgainst,
        ]),
        expected.rows.map((row) => [
          row.champion, row.open, row.picks, row.open1, row.picks1, row.openL, row.picksL,
          row.banned_by, row.banned_against,
        ]),
        `${scope.league} ${scope.year} ${expected.team} rows`,
      )
    }
  }
})

test('a pick is never counted without an open chance, in any row', () => {
  let rows = 0
  for (const scope of wide.scopes) {
    for (const team of scope.teams) {
      for (const row of team.rows) {
        rows += 1
        assert.ok(row.picks <= row.open && row.picks1 <= row.open1 && row.picksL <= row.openL, `${scope.league} ${scope.year} ${team.team} ${row.champion}`)
      }
    }
  }
  assert.equal(rows, 11231)
})

test('matches named LCS rows', () => {
  const liquid = tableFor(realDrafts, { league: 'LCS', year: 2026, team: 'Team Liquid Alienware' })
  const orianna = liquid.rows.find((row) => row.champion === 'Orianna')
  assert.deepEqual([liquid.games, orianna.picks, orianna.open, orianna.bannedAgainst], [56, 8, 13, 13])
  assert.ok(headline(liquid).startsWith('Team Liquid Alienware picked'))

  const cloud9 = tableFor(realDrafts, { league: 'LCS', year: 2026, team: 'Cloud9 Kia' })
  const cloud9Orianna = cloud9.rows.find((row) => row.champion === 'Orianna')
  assert.deepEqual([cloud9.games, cloud9Orianna.picks, cloud9Orianna.open], [75, 9, 17])
})

test('rejects malformed draft data with useful errors', () => {
  const fixture = {
    version: 1,
    champions,
    teams,
    events,
    games: tiny.games,
  }
  const missingGames = { ...fixture }
  delete missingGames.games
  assert.throws(() => parseDrafts(missingGames), /games/i)

  const badOrder = structuredClone(fixture)
  badOrder.games[0].o = 'b'.repeat(19)
  assert.throws(() => parseDrafts(badOrder), /20/)

  const badChampion = structuredClone(fixture)
  badChampion.games[0].a[0] = champions.length
  assert.throws(() => parseDrafts(badChampion), /champion/i)
})

test('recalculates a team in the largest scope within the performance budget', () => {
  const largest = wide.scopes.reduce((best, scope) => scope.games > best.games ? scope : best)
  const team = largest.teams[0].team
  const start = performance.now()
  const table = tableFor(realDrafts, { league: largest.league, year: largest.year, team })
  const elapsed = performance.now() - start
  assert.equal(table.games, largest.teams[0].games)
  assert.ok(elapsed < 500, `tableFor took ${elapsed.toFixed(1)} ms`)
})
test('spotlight is the champion the headline talks about', () => {
  const table = tableFor(tiny, { league: 'Test League', year: 2026, team: 'Team Blue' })
  assert.equal(spotlight(table), null)
  assert.equal(spotlight(table, 3).champion, 'Flint')
  assert.ok(headline(table, 3).includes(spotlight(table, 3).champion))
  const liquid = tableFor(realDrafts, { league: 'LCS', year: 2026, team: 'Team Liquid Alienware' })
  const best = spotlight(liquid)
  assert.equal(best.champion, 'Orianna')
  assert.deepEqual([best.picks, best.open], [8, 13])
  assert.ok(headline(liquid).includes('Orianna'))
})

test('iconSlug names the bundled champion picture file', () => {
  assert.equal(iconSlug('Orianna'), 'orianna')
  assert.equal(iconSlug("Kai'Sa"), 'kaisa')
  assert.equal(iconSlug('Jarvan IV'), 'jarvaniv')
  assert.equal(iconSlug('Renata Glasc'), 'renataglasc')
  assert.equal(iconSlug('Nunu & Willump'), 'nunuwillump')
})

test('every champion in the drafts has a bundled portrait of the right kind and size', async () => {
  for (const name of realDrafts.champions) {
    const bytes = await readFile(new URL(`web/c-${iconSlug(name)}.webp`, root))
    assert.equal(bytes.subarray(0, 4).toString('latin1'), 'RIFF', name)
    assert.ok(bytes.length < 9000, `${name} stays small`)
  }
})
