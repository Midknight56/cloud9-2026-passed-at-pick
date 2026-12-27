export interface EventInfo {
  name: string
  league: string
  year: number
  split: string
}

export interface Game {
  s: number
  n: number
  e: number
  d: string
  p: string
  b: number
  r: number
  w: number
  f: 'b' | 'r'
  o: string
  k: string
  a: number[]
  x: number[]
}

export interface Drafts {
  champions: string[]
  teams: string[]
  events: EventInfo[]
  games: Game[]
}

export interface Filters {
  league: string
  year: number
  team: string
  split?: string
  patch?: string
  side?: 'b' | 'r'
  order?: 'first' | 'second'
}

export interface Row {
  champion: string
  open: number
  picks: number
  open1: number
  picks1: number
  openL: number
  picksL: number
  bannedBy: number
  bannedAgainst: number
}

export interface GameEntry {
  index: number
  date: string
  opponent: string
  number: number
  side: 'b' | 'r'
  order: 'first' | 'second'
  result: 'W' | 'L' | '?'
  picked: string[]
  firstPickTurn: number
}

export interface TeamTable {
  team: string
  games: number
  rows: Row[]
  byGame: GameEntry[]
}

export interface FearlessView {
  buckets: {
    label: 'Game 1' | 'Games 2 and 3' | 'Games 4 and 5'
    games: number
    top: { champion: string; picks: number }[]
    closedTopFive: number
  }[]
}

export interface Claim {
  sentence: string
  picked: number
  open: number
  games: number
  passed: number
}

/*
Definitions:
- A team's side in a game is `b` if its index equals `b`, else `r`.
- The team's **first pick turn** is the first position `i` where `k[i] === 'p'` and `o[i]` equals the team's side.
- A champion is **open** for the team in the game when: no position before the first pick turn holds it (a ban or a pick, by either team), and no earlier game of the SAME series (same `s`, smaller `n`) has it as a pick by either team. The file holds complete drafts only. A played game with a missed ban is not in the file, so the later games of that series name its picks in `x`. Every champion in `champions` is a candidate.
- `picks`: the team picked it in this game. `bannedBy`: the team banned it. `bannedAgainst`: the other team banned it. Bans count at any position.
- Game 1 = `n === 1`. Later = `n >= 2`.
- Pick order of the team in the game: `first` when `f` equals the team's side, else `second`.
*/

type RecordValue = Record<string, unknown>
type Measure = 'open' | 'picks' | 'passed' | 'bannedAgainst' | 'bannedBy'

interface GameMeasures {
  open: Set<number>
  picks: Set<number>
  bannedAgainst: Set<number>
  bannedBy: Set<number>
}

interface TableMeasures {
  byGame: Map<number, GameMeasures>
  championIndexes: Map<string, number>
}

interface Counts {
  open: number
  picks: number
  open1: number
  picks1: number
  openL: number
  picksL: number
  bannedBy: number
  bannedAgainst: number
}

const tableMeasures = new WeakMap<TeamTable, TableMeasures>()

function isRecord(value: unknown): value is RecordValue {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function requireRecord(value: unknown, label: string): RecordValue {
  if (!isRecord(value)) throw new Error(`${label} must be an object`)
  return value
}

function requireString(value: unknown, label: string): string {
  if (typeof value !== 'string') throw new Error(`${label} must be a string`)
  return value
}

function requireInteger(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) throw new Error(`${label} must be an integer`)
  return value
}

function requireNames(value: unknown, label: string): string[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be a list`)
  const names = value.map((name, index) => requireString(name, `${label}[${index}]`))
  if (names.some((name) => name.length === 0)) throw new Error(`${label} names must not be empty`)
  if (new Set(names).size !== names.length) throw new Error(`${label} names must be unique`)
  return names
}

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0
}

function parseEvent(value: unknown, index: number): EventInfo {
  const event = requireRecord(value, `events[${index}]`)
  return {
    name: requireString(event.name, `events[${index}].name`),
    league: requireString(event.league, `events[${index}].league`),
    year: requireInteger(event.year, `events[${index}].year`),
    split: requireString(event.split, `events[${index}].split`),
  }
}

function parseGame(value: unknown, index: number, drafts: { champions: string[]; teams: string[]; events: EventInfo[] }): Game {
  const game = requireRecord(value, `games[${index}]`)
  const s = requireInteger(game.s, `games[${index}].s`)
  const n = requireInteger(game.n, `games[${index}].n`)
  const e = requireInteger(game.e, `games[${index}].e`)
  const d = requireString(game.d, `games[${index}].d`)
  const p = requireString(game.p, `games[${index}].p`)
  const b = requireInteger(game.b, `games[${index}].b`)
  const r = requireInteger(game.r, `games[${index}].r`)
  const w = requireInteger(game.w, `games[${index}].w`)
  const f = game.f
  const o = requireString(game.o, `games[${index}].o`)
  const k = requireString(game.k, `games[${index}].k`)

  if (e < 0 || e >= drafts.events.length) throw new Error(`games[${index}].e is outside the events list`)
  if (b < 0 || b >= drafts.teams.length || r < 0 || r >= drafts.teams.length || b === r) {
    throw new Error(`games[${index}] has an invalid team index`)
  }
  if (w !== -1 && (w < 0 || w >= drafts.teams.length)) throw new Error(`games[${index}].w is outside the teams list`)
  if (f !== 'b' && f !== 'r') throw new Error(`games[${index}].f must be b or r`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new Error(`games[${index}].d must use YYYY-MM-DD`)
  if (o.length !== 20) throw new Error(`games[${index}].o must contain exactly 20 characters`)
  if (k.length !== 20) throw new Error(`games[${index}].k must contain exactly 20 characters`)
  if (![...o].every((side) => side === 'b' || side === 'r')) throw new Error(`games[${index}].o may contain only b or r`)
  if (![...k].every((kind) => kind === 'b' || kind === 'p')) throw new Error(`games[${index}].k may contain only b or p`)
  const championIndexes = (list: unknown[], label: string): number[] => list.map((champion, position) => {
    const championIndex = requireInteger(champion, `${label}[${position}]`)
    if (championIndex < 0 || championIndex >= drafts.champions.length) {
      throw new Error(`${label}[${position}] has a champion index outside the champions list`)
    }
    return championIndex
  })
  if (!Array.isArray(game.a) || game.a.length !== 20) throw new Error(`games[${index}].a must contain exactly 20 champion indexes`)
  const a = championIndexes(game.a, `games[${index}].a`)
  if (game.x !== undefined && !Array.isArray(game.x)) throw new Error(`games[${index}].x must be a list of champion indexes`)
  const x = championIndexes(game.x ?? [], `games[${index}].x`)

  return { s, n, e, d, p, b, r, w, f, o, k, a, x }
}

export function parseDrafts(value: unknown): Drafts {
  const source = requireRecord(value, 'Draft data')
  const champions = requireNames(source.champions, 'champions')
  const teams = requireNames(source.teams, 'teams')
  if (!Array.isArray(source.events)) throw new Error('events must be a list')
  const events = source.events.map(parseEvent)
  if (!Array.isArray(source.games)) throw new Error('games must be a list')

  const partial = { champions, teams, events }
  const games = source.games.map((game, index) => parseGame(game, index, partial))
  return { champions, teams, events, games }
}

function priorPicks(drafts: Drafts): Map<number, Set<number>> {
  const bySeries = new Map<number, { game: Game; index: number }[]>()
  drafts.games.forEach((game, index) => {
    const games = bySeries.get(game.s) ?? []
    games.push({ game, index })
    bySeries.set(game.s, games)
  })

  const priorByIndex = new Map<number, Set<number>>()
  for (const games of bySeries.values()) {
    games.sort((left, right) => left.game.n - right.game.n || left.index - right.index)
    const pickedBefore = new Set<number>()
    let cursor = 0
    while (cursor < games.length) {
      const currentNumber = games[cursor].game.n
      let end = cursor + 1
      while (end < games.length && games[end].game.n === currentNumber) end += 1
      for (let position = cursor; position < end; position += 1) {
        priorByIndex.set(games[position].index, new Set([...pickedBefore, ...games[position].game.x]))
      }
      for (let position = cursor; position < end; position += 1) {
        const { game } = games[position]
        for (let action = 0; action < 20; action += 1) {
          if (game.k[action] === 'p') pickedBefore.add(game.a[action])
        }
      }
      cursor = end
    }
  }
  return priorByIndex
}

// The compact source omits team IDs, so these scope specific names retain the verified public table grouping.
const teamAliasesByScope = new Map<string, Map<string, string>>([
  [JSON.stringify(['LCK', 2025]), new Map([
    ['HANJIN BRION', 'OKSavingsBank BRION'],
    ['KIWOOM DRX', 'DRX'],
  ])],
  [JSON.stringify(['LEC', 2025]), new Map([
    ['MAD Lions KOI', 'Movistar KOI'],
  ])],
  [JSON.stringify(['LTA North', 2025]), new Map([
    ['Team Liquid Honda', 'Team Liquid'],
  ])],
  [JSON.stringify(['LTA South', 2025]), new Map([
    ['Fluxo', 'Fluxo W7M'],
    ['Isurus Estral', 'Isurus'],
    ['Leviatán Esports', 'LEVIATÁN'],
  ])],
])

function teamNameInScope(name: string, league: string, year: number): string {
  return teamAliasesByScope.get(JSON.stringify([league, year]))?.get(name) ?? name
}

function teamIndexesInScope(drafts: Drafts, league: string, year: number): Map<string, Set<number>> {
  const indexes = new Map<string, Set<number>>()
  drafts.teams.forEach((name, index) => {
    const canonicalName = teamNameInScope(name, league, year)
    const group = indexes.get(canonicalName) ?? new Set<number>()
    group.add(index)
    indexes.set(canonicalName, group)
  })
  return indexes
}

function selectedGames(
  drafts: Drafts,
  filters: Filters,
  teamIndexes: Set<number> | undefined,
): { game: Game; index: number; side: 'b' | 'r' }[] {
  const result: { game: Game; index: number; side: 'b' | 'r' }[] = []
  if (!teamIndexes) return result
  drafts.games.forEach((game, index) => {
    const event = drafts.events[game.e]
    if (event.league !== filters.league || event.year !== filters.year) return
    if (filters.split !== undefined && event.split !== filters.split) return
    if (filters.patch !== undefined && game.p !== filters.patch) return
    const side = teamIndexes.has(game.b)
      ? 'b'
      : teamIndexes.has(game.r)
        ? 'r'
        : null
    if (side === null) return
    if (filters.side !== undefined && side !== filters.side) return
    const order = game.f === side ? 'first' : 'second'
    if (filters.order !== undefined && order !== filters.order) return
    result.push({ game, index, side })
  })
  return result
}

function countGameMeasures(game: Game, side: 'b' | 'r', prior: Set<number>, championCount: number): GameMeasures & { firstPickTurn: number; picked: number[] } {
  let firstPickTurn = -1
  for (let position = 0; position < 20; position += 1) {
    if (game.k[position] === 'p' && game.o[position] === side) {
      firstPickTurn = position
      break
    }
  }

  const unavailableBefore = new Set<number>()
  for (let position = 0; position < firstPickTurn; position += 1) unavailableBefore.add(game.a[position])
  const open = new Set<number>()
  if (firstPickTurn >= 0) {
    for (let champion = 0; champion < championCount; champion += 1) {
      if (!unavailableBefore.has(champion) && !prior.has(champion)) open.add(champion)
    }
  }

  const otherSide = side === 'b' ? 'r' : 'b'
  const picks = new Set<number>()
  const bannedBy = new Set<number>()
  const bannedAgainst = new Set<number>()
  const picked: number[] = []
  for (let position = 0; position < 20; position += 1) {
    const champion = game.a[position]
    if (game.k[position] === 'p' && game.o[position] === side) {
      if (!picks.has(champion)) picked.push(champion)
      picks.add(champion)
    } else if (game.k[position] === 'b') {
      if (game.o[position] === side) bannedBy.add(champion)
      else if (game.o[position] === otherSide) bannedAgainst.add(champion)
    }
  }
  return { open, picks, bannedBy, bannedAgainst, firstPickTurn, picked }
}

function gameBucket(number: number): '1' | 'L' | null {
  if (number === 1) return '1'
  if (number >= 2) return 'L'
  return null
}

function entryFor(
  drafts: Drafts,
  game: Game,
  index: number,
  side: 'b' | 'r',
  measures: ReturnType<typeof countGameMeasures>,
  teamNames: string[],
): GameEntry {
  const teamIndex = side === 'b' ? game.b : game.r
  const opponentIndex = side === 'b' ? game.r : game.b
  return {
    index,
    date: game.d,
    opponent: teamNames[opponentIndex],
    number: game.n,
    side,
    order: game.f === side ? 'first' : 'second',
    result: game.w === -1 ? '?' : game.w === teamIndex ? 'W' : game.w === opponentIndex ? 'L' : '?',
    picked: measures.picked.map((championIndex) => drafts.champions[championIndex]),
    firstPickTurn: measures.firstPickTurn,
  }
}

export function tableFor(drafts: Drafts, filters: Filters): TeamTable {
  const teamIndexes = teamIndexesInScope(drafts, filters.league, filters.year)
  const allGames = selectedGames(drafts, filters, teamIndexes.get(filters.team))
  const teamNames = drafts.teams.map((name) => teamNameInScope(name, filters.league, filters.year))
  const priorByIndex = priorPicks(drafts)
  const values: Counts[] = drafts.champions.map(() => ({
    open: 0,
    picks: 0,
    open1: 0,
    picks1: 0,
    openL: 0,
    picksL: 0,
    bannedBy: 0,
    bannedAgainst: 0,
  }))
  const measuresByIndex = new Map<number, GameMeasures>()
  const byGame: GameEntry[] = []

  for (const { game, index, side } of allGames) {
    const measures = countGameMeasures(game, side, priorByIndex.get(index) ?? new Set<number>(), drafts.champions.length)
    const bucket = gameBucket(game.n)
    for (const champion of measures.open) {
      values[champion].open += 1
      if (bucket === '1') values[champion].open1 += 1
      if (bucket === 'L') values[champion].openL += 1
    }
    for (const champion of measures.picks) {
      values[champion].picks += 1
      if (bucket === '1') values[champion].picks1 += 1
      if (bucket === 'L') values[champion].picksL += 1
    }
    for (const champion of measures.bannedBy) values[champion].bannedBy += 1
    for (const champion of measures.bannedAgainst) values[champion].bannedAgainst += 1
    measuresByIndex.set(index, measures)
    byGame.push(entryFor(drafts, game, index, side, measures, teamNames))
  }

  byGame.sort((left, right) => compareText(left.date, right.date) ||
    drafts.games[left.index].s - drafts.games[right.index].s ||
    left.number - right.number || left.index - right.index)

  const rows = drafts.champions
    .map((champion, index) => ({ champion, ...values[index] }))
    .filter((row) => row.open > 0 || row.bannedBy > 0 || row.bannedAgainst > 0)
    .sort((left, right) => compareText(left.champion, right.champion))
  const table: TeamTable = { team: filters.team, games: allGames.length, rows, byGame }
  tableMeasures.set(table, {
    byGame: measuresByIndex,
    championIndexes: new Map(drafts.champions.map((champion, index) => [champion, index])),
  })
  return table
}

export function leagueYears(drafts: Drafts): { league: string; year: number; games: number }[] {
  const counts = new Map<string, { league: string; year: number; games: number }>()
  for (const game of drafts.games) {
    const event = drafts.events[game.e]
    const key = `${event.league}\u0000${event.year}`
    const scope = counts.get(key) ?? { league: event.league, year: event.year, games: 0 }
    scope.games += 1
    counts.set(key, scope)
  }
  return [...counts.values()].sort((left, right) => compareText(left.league, right.league) || left.year - right.year)
}

function teamsForGames(drafts: Drafts, games: Game[], league: string, year: number): string[] {
  const names = new Set<string>()
  for (const game of games) {
    names.add(teamNameInScope(drafts.teams[game.b], league, year))
    names.add(teamNameInScope(drafts.teams[game.r], league, year))
  }
  return [...names].sort(compareText)
}

function gamesInScope(drafts: Drafts, league: string, year: number): Game[] {
  return drafts.games.filter((game) => {
    const event = drafts.events[game.e]
    return event.league === league && event.year === year
  })
}

export function teamsIn(drafts: Drafts, league: string, year: number): string[] {
  return teamsForGames(drafts, gamesInScope(drafts, league, year), league, year)
}

export function splitsIn(drafts: Drafts, league: string, year: number): string[] {
  const splits = new Set<string>()
  for (const game of gamesInScope(drafts, league, year)) splits.add(drafts.events[game.e].split)
  return [...splits].sort(compareText)
}

export function patchesIn(drafts: Drafts, league: string, year: number): string[] {
  return [...new Set(gamesInScope(drafts, league, year).map((game) => game.p))].sort(compareText)
}

export function rate(n: number, d: number): string {
  if (d === 0) return 'no chances'
  return `${Math.floor((n * 100) / d + 0.5)}%`
}

export function gap(row: Row, games: number): number {
  if (row.open === 0 || games === 0) return 0
  // Open rate (picks of open chances) minus raw rate (picks of games), in percentage points.
  return (row.picks * 100) / row.open - (row.picks * 100) / games
}

/** The row the headline is about: the biggest gap between the raw rate and the rate when open. */
export function spotlight(table: TeamTable, minOpen = 10): Row | null {
  return table.rows
    .filter((row) => row.open >= minOpen && row.picks > 0)
    .sort((left, right) => gap(right, table.games) - gap(left, table.games) ||
      right.open - left.open || compareText(left.champion, right.champion))[0] ?? null
}

/** A count with its noun: "1 time", "13 times". */
export function countOf(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}

function finding(table: TeamTable, row: Row): string {
  return `${table.team} picked ${row.champion} in ${rate(row.picks, table.games)} of games. When it was open, they picked it ${row.picks} of ${countOf(row.open, 'time')}.`
}

export function headline(table: TeamTable, minOpen = 10): string | null {
  const best = spotlight(table, minOpen)
  return best && finding(table, best)
}

/** The name of a champion's bundled picture file is c-<slug>.webp. */
export function iconSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/gu, '')
}

export function underBanned(
  table: TeamTable,
  opts: { minOpen?: number; minRate?: number; maxBanShare?: number } = {},
): Row[] {
  const minOpen = opts.minOpen ?? 8
  const minRate = opts.minRate ?? 0.4
  const maxBanShare = opts.maxBanShare ?? 0.15
  if (table.games === 0) return []
  return table.rows
    .filter((row) => row.open >= minOpen && row.picks / row.open >= minRate && row.bannedAgainst / table.games <= maxBanShare)
    .sort((left, right) => right.picks / right.open - left.picks / left.open || compareText(left.champion, right.champion))
}

/** The teams of the same league and year that have an under-banned champion, with the same filters. */
export function underBannedTeams(
  drafts: Drafts,
  filters: Filters,
  opts: { minOpen?: number; minRate?: number; maxBanShare?: number } = {},
): { team: string; champions: string[] }[] {
  return teamsIn(drafts, filters.league, filters.year)
    .map((team) => ({ team, champions: underBanned(tableFor(drafts, { ...filters, team }), opts).map((row) => row.champion) }))
    .filter((entry) => entry.champions.length > 0)
}

function indexForChampion(drafts: Drafts, champion: string): number {
  return drafts.champions.indexOf(champion)
}

export function fearless(drafts: Drafts, filters: Filters): FearlessView {
  const table = tableFor(drafts, filters)
  const priorByIndex = priorPicks(drafts)
  const pickedTotals = new Map<string, number>()
  for (const game of table.byGame) {
    for (const champion of game.picked) pickedTotals.set(champion, (pickedTotals.get(champion) ?? 0) + 1)
  }
  const topFive = [...pickedTotals]
    .sort(([leftName, leftPicks], [rightName, rightPicks]) => rightPicks - leftPicks || compareText(leftName, rightName))
    .slice(0, 5)
    .map(([champion]) => champion)

  const groups: { label: FearlessView['buckets'][number]['label']; matches: (number: number) => boolean }[] = [
    { label: 'Game 1', matches: (number) => number === 1 },
    { label: 'Games 2 and 3', matches: (number) => number === 2 || number === 3 },
    { label: 'Games 4 and 5', matches: (number) => number === 4 || number === 5 },
  ]
  return {
    buckets: groups.map(({ label, matches }) => {
      const bucketGames = table.byGame.filter((game) => matches(game.number))
      const picks = new Map<string, number>()
      let closed = 0
      for (const game of bucketGames) {
        for (const champion of game.picked) picks.set(champion, (picks.get(champion) ?? 0) + 1)
        const prior = priorByIndex.get(game.index) ?? new Set<number>()
        closed += topFive.reduce((count, champion) => count + (prior.has(indexForChampion(drafts, champion)) ? 1 : 0), 0)
      }
      const top = [...picks]
        .sort(([leftName, leftPicks], [rightName, rightPicks]) => rightPicks - leftPicks || compareText(leftName, rightName))
        .slice(0, 5)
        .map(([champion, count]) => ({ champion, picks: count }))
      return {
        label,
        games: bucketGames.length,
        top,
        closedTopFive: bucketGames.length === 0 ? 0 : Math.round((closed / bucketGames.length) * 10) / 10,
      }
    }),
  }
}

export function claim(table: TeamTable, champion: string): Claim | null {
  const row = table.rows.find((candidate) => candidate.champion === champion)
  if (!row) return null
  return {
    sentence: finding(table, row),
    picked: row.picks,
    open: row.open,
    games: table.games,
    passed: row.open - row.picks,
  }
}

// A pass is no answer alone: did the rival take the champion, or did nobody want it?
export function whatNext(drafts: Drafts, entry: GameEntry, champion: string): string {
  const game = drafts.games[entry.index]
  const at = game.a.findIndex((index) => drafts.champions[index] === champion)
  if (at < 0) return 'Nobody took it'
  if (game.k[at] === 'p') return 'Rival picked it'
  return game.o[at] === entry.side ? 'They banned it' : 'Rival banned it'
}

export function draftsBehind(table: TeamTable, champion: string, measure: Measure): GameEntry[] {
  if (!table.rows.some((row) => row.champion === champion)) return []
  const details = tableMeasures.get(table)
  const championIndex = details?.championIndexes.get(champion)
  if (!details || championIndex === undefined) return []
  const target = new Set<number>()
  for (const game of table.byGame) {
    const measures = details.byGame.get(game.index)
    if (!measures) continue
    const included = measure === 'passed'
      ? measures.open.has(championIndex) && !measures.picks.has(championIndex)
      : measures[measure].has(championIndex)
    if (included) target.add(game.index)
  }
  return table.byGame.filter((game) => target.has(game.index))
}