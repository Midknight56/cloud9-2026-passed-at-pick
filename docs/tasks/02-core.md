# Task 02: the counting core in TypeScript (no screen yet)

Repo: this one (`passed-at-pick`). Branch: `task/02-core` (already created). TypeScript only. One new source file, `src/wide-core.ts`, which compiles to `web/wide-core.js` (see `tsconfig.json`: `rootDir src`, `outDir web`). Do not edit `src/app.ts`, `web/index.html`, `web/app.js`, `serve.py` or anything under `analysis/`.

## Goal

A pure module (no DOM, no fetch) that reads the files in `public-data/` and answers every question the main screen will ask. A second counting path written in TypeScript must agree with the Python tables in `public-data/wide.json` on every number. That agreement is the main test.

## Data (already in `public-data/`)

`drafts.json`: `{version, champions: [names], teams: [names], events: [{name, league, year, split}], games: [...]}`. Each game: `s` series index, `n` game number in the series, `e` event index, `d` date `YYYY-MM-DD`, `p` patch, `b` blue team index, `r` red team index, `w` winner team index or -1, `f` the side that had the first pick (`"b"` or `"r"`), `o` a 20 letter string: the side (`b` or `r`) of the team that made each action, `k` a 20 letter string: `b` for a ban and `p` for a pick at each position, `a` the 20 champion indexes in draft order.

`wide.json`: `{version, scopes: [{league, year, games, teams: [{team, games, games_first, first_pick_games, rows: [{champion, open, picks, open1, picks1, openL, picksL, banned_by, banned_against}]}]}]}`. Rows are only present when `open`, `banned_by` or `banned_against` is above 0. Teams in this file are named by their latest name.

## Definitions (copy into the module comment)

- A team's side in a game is `b` if its index equals `b`, else `r`.
- The team's **first pick turn** is the first position `i` where `k[i] === 'p'` and `o[i]` equals the team's side.
- A champion is **open** for the team in the game when: no position before the first pick turn holds it (a ban or a pick, by either team), and no earlier game of the SAME series (same `s`, smaller `n`) has it as a pick by either team. Only complete drafts exist in the file, so use only the games in the file for the "earlier games" set. Every champion in `champions` is a candidate.
- `picks`: the team picked it in this game. `bannedBy`: the team banned it. `bannedAgainst`: the other team banned it. Bans count at any position.
- Game 1 = `n === 1`. Later = `n >= 2`.
- Pick order of the team in the game: `first` when `f` equals the team's side, else `second`.

## Exports of `src/wide-core.ts`

```ts
export interface Drafts { champions: string[]; teams: string[]; events: EventInfo[]; games: Game[] }
export function parseDrafts(value: unknown): Drafts          // throws Error with a clear message on a bad file
export interface Filters { league: string; year: number; team: string; split?: string; patch?: string; side?: 'b' | 'r'; order?: 'first' | 'second' }
export interface Row { champion: string; open: number; picks: number; open1: number; picks1: number; openL: number; picksL: number; bannedBy: number; bannedAgainst: number }
export interface TeamTable { team: string; games: number; rows: Row[]; byGame: GameEntry[] }
export interface GameEntry { index: number; date: string; opponent: string; number: number; side: 'b' | 'r'; order: 'first' | 'second'; result: 'W' | 'L' | '?'; picked: string[]; firstPickTurn: number }
export function tableFor(d: Drafts, f: Filters): TeamTable      // rows sorted by champion name; includes a row only when open, bannedBy or bannedAgainst is above 0
export function leagueYears(d: Drafts): { league: string; year: number; games: number }[]      // sorted by league, then year
export function teamsIn(d: Drafts, league: string, year: number): string[]                    // sorted
export function splitsIn(d: Drafts, league: string, year: number): string[]
export function patchesIn(d: Drafts, league: string, year: number): string[]
export function rate(n: number, d: number): string               // one decimal rounding: rate(8, 56) is "14%"; whole percent without decimals; "no chances" when d is 0
export function gap(row: Row, games: number): number            // open rate minus raw rate, in percentage points as a number (open 0 gives 0)
export function headline(t: TeamTable, minOpen?: number): string | null   // default minOpen 10
export function underBanned(t: TeamTable, opts?: { minOpen?: number; minRate?: number; maxBanShare?: number }): Row[]
export function fearless(d: Drafts, f: Filters): FearlessView
export function claim(t: TeamTable, champion: string): Claim | null
export function draftsBehind(t: TeamTable, champion: string, measure: 'open' | 'picks' | 'passed' | 'bannedAgainst' | 'bannedBy'): GameEntry[]
```

- `headline`: among rows with `open >= minOpen`, the one with the largest `gap` (ties: more `open`, then name). Returns exactly the form `"<Team> picked <Champion> in 14% of games. When it was open: 8 of 13."` (percent of `picks` over team games, whole percent, rounded half up). If no row qualifies, return null.
- `underBanned` (defaults `minOpen` 8, `minRate` 0.4, `maxBanShare` 0.15): rows where `open >= minOpen`, `picks / open >= minRate` and `bannedAgainst / games <= maxBanShare`; sorted by `picks / open` descending, then name.
- `fearless(d, f)` returns `{ buckets: [{label: 'Game 1' | 'Games 2 and 3' | 'Games 4 and 5', games: number, top: {champion: string, picks: number}[] /* up to 5, by picks desc then name */, closedTopFive: number /* average count, one decimal, of the team's five most picked champions in the whole filtered scope that were closed (picked earlier in the series) in games of this bucket */}] }`.
- `claim(t, champion)`: `{ sentence, picked: number, open: number, games: number, passed: number }` where the sentence is `"<Team> picked <Champion> in 14% of games. When it was open: 8 of 13."`, and `passed = open - picks`. Returns null when the champion has no row.
- `draftsBehind(..., 'passed')` = games where the champion was open and not picked; `'open'` = games where it was open; `'picks'` = games where the team picked it; `'bannedAgainst'` / `'bannedBy'` the games with those bans. `byGame` holds one entry per game of the team in scope, sorted by date, then series index, then number.
- A filter on `split` matches the event's `split`; `patch` matches `p`; `side` and `order` restrict the team's games. `Filters.team` is the team's name. An unknown team gives a table with 0 games and no rows.

## Tests (write them FIRST; they must fail before the code)

New test file `tests/wide-core.test.mjs` (node:test, `import` the compiled `../web/wide-core.js`). Add scripts to `package.json`: `"test:core": "npm run build && node --test tests/wide-core.test.mjs"`. Do not change the existing `test` script.

1. Hand built tiny `Drafts` object (2 series, 3 games, invented names, every expected number written as a literal): a champion banned at position 0 has `open` 0 for both teams; a champion banned at position 12 (after the first pick turn of both teams) is still open at the first pick turn; a champion picked in game 1 is closed in game 2 of the same series, and the Game 1 and Later columns split right; `picks <= open` on every row; `side` and `order` filters keep the right games; `rate`, `gap`, `headline` and `claim` give the exact strings.
2. Cross check against Python (reads `public-data/drafts.json` and `public-data/wide.json` from disk): for EVERY scope and EVERY team in `wide.json`, `tableFor(drafts, {league, year, team})` has the same `games` and the same rows (same champions, same 9 numbers each, same order) as `wide.json`. Teams are matched by name. If a team name appears twice in one scope in `wide.json`, report it and fail with a clear message.
3. Named real rows (literals): Team Liquid Alienware, LCS 2026, Orianna: games 56, picks 8, open 13, bannedAgainst 13; `headline` for that table starts with `"Team Liquid Alienware picked"`; Cloud9 Kia, Orianna: picks 9, open 20, games 75.
4. `parseDrafts` throws on: a missing `games` list, an `o` string that is not 20 characters, a champion index outside the list.
5. Speed: `tableFor` for one team of the largest scope runs in under 150 ms (measure with `performance.now()`, assert under 500 ms to avoid flaky runs).

## Done when

- `npm run test:core` passes. Existing `python -m unittest discover -s tests` still passes.
- No change outside `src/wide-core.ts`, `tests/wide-core.test.mjs`, `package.json` (scripts only), `docs/tasks/`. The compiled `web/wide-core.js` is committed with it, like `web/app.js`.
- No dashes between words in any user visible string. Do not add any word like "sample", "demo" or "invented" to a user visible string.
