# Task 04: the Fearless view, the under-banned list and the claim check

Repo: this one (`passed-at-pick`). Branch: `task/04-views` (the lead creates it from the merged task 03 before you start). TypeScript, CSS and browser tests. Read `src/wide.ts`, `src/wide-core.ts`, `web/wide.css` and `tests/wide-flow.mjs` first. Do not change `src/wide-core.ts` unless a test shows a fault in it (then say so in your answer).

## Goal

Three more views on the main page, in the same look, sharing the same controls (League, Year, Team, More filters). The nav becomes: `Table`, `Fearless`, `Under-banned`, `Check a claim`, `Pair study` (the last one is still a link to `/pairs.html`). The current view is kept in the URL query as `view=table|fearless|banned|claim` (default `table`) and read on load. An unknown value gives the table.

## Views

1. **Fearless** (`fearless(drafts, filters)` from the core): an `<h1>` of the form `What <Team> takes in Game 1, and what is left later.` Three columns (Game 1, Games 2 and 3, Games 4 and 5). Each column shows the number of games, the five most picked champions with their pick counts (each count is a button that opens the ledger for those games, the same dialog as on the table view), and the line `<x> of their five most picked champions were closed on average` using `closedTopFive`. A column with 0 games says `No games in this filter` and nothing else. Under the columns, one plain sentence that the data gives: `Game 1 uses <n> different champions in <games> games. Games 4 and 5 use <m> different champions in <games> games.` (compute the distinct champions inside this view from the buckets' top lists only if you also keep them; otherwise compute from `byGame`; the numbers must be exact, so use `byGame`).
2. **Under-banned** (`underBanned(table)` from the core): an `<h1>` `Champions <Team> takes when open, that rivals rarely ban.` A list (ordered) of rows: champion, `picked <picks> of <open> when open · <rate>`, `banned against in <n> of <games> games`. Each row has a button `Show the drafts` opening the ledger (open measure). When the list is empty the h1 stays and a line says `No champion passes the filter: at least 8 open chances, picked in 40% of them, banned in at most 15% of games.` (the numbers come from the same constants the core uses).
3. **Check a claim**: a form with a `Champion` select (all champions with a row) and an output region (`aria-live="polite"`) that shows `claim(table, champion).sentence` in large type, then `passed` as `Passed <n> times when open`, and two ledgers inline (not a dialog): `Picked in` and `Passed in`, each a table of games (date, against, game number, side, order, result). The default champion is the one in the headline. If a champion has no row, the output says `<Team> never had a chance to pick <Champion> in this filter.`
All three views read the same filters. A change of a control redraws the current view and keeps the focus on the control. Reading `view` from the query must not depend on the order of other parameters.

## Rules for words and layout (same as task 03)

- No visible text with `invented`, `practice`, `sample`, `demo`, `simulated`, and no dashes between words.
- Buttons 44px high or more, 12px apart, inside 16px of the screen edge. At 390px width nothing scrolls sideways except the table wrappers.
- Axe: zero serious or critical issues on every view.

## Tests (write FIRST; they fail before the code exists)

Extend `tests/wide-flow.mjs` (or add `tests/wide-views.mjs` and a script `"test:views": "npm run build && node tests/wide-views.mjs"`; if you add a file, keep `test:wide` working):

1. Default Team Liquid Alienware, LCS 2026: `?view=claim` shows the sentence `Team Liquid Alienware picked Orianna in 14% of games. When it was open: 8 of 13.`, `Passed 5 times when open`, a `Picked in` table of 8 rows and a `Passed in` table of 5 rows.
2. Claim for a champion with no row gives the `never had a chance` sentence (pick one from the champion list that the team has no row for: compute it in the test from `/data/wide.json`).
3. `?view=fearless`: three columns; the three game counts add up to the team's games in the filter (compare with `/data/wide.json` `games`); each pick count button opens a dialog whose row count equals the number.
4. `?view=banned`: every listed row satisfies the three rules in the core (`open >= 8`, `picks/open >= 0.4`, `bannedAgainst/games <= 0.15`), checked from `/data/wide.json`. Switch Team to one that gives an empty list (find one in the test from the data) and check the empty sentence.
5. Nav: each link changes `view` in the URL and the `aria-current` of the nav; a reload keeps the view; `Pair study` is a normal link to `/pairs.html`.
6. The word checks, the 390px layout checks and the axe checks of task 03 run on each of the four views.
7. Old tests still pass: `npm run test:core`, `npm run test:wide`, `npm run test:browser`, `python -m unittest discover -s tests`.

## Done when

- All of the above pass. Report the assertion counts and one screenshot path per view at 1440 wide, saved to `test-results/view-<name>-1440.png` (not committed).
- Only `src/wide.ts`, `web/wide.js` (compiled), `web/wide.css`, `web/index.html` (nav only), `tests/`, `package.json` (scripts) and `docs/tasks/` change.

## Extra change on the Table view (do it first, with its test)

The default table lists champions the team never picked (`0 of 56`), which is noise. Change the `Show` select to these options: `Picked at least once` (default), `5 or more open chances`, `10 or more open chances`, `Every row`. The default keeps rows with `picks >= 1`. Update the task 03 test where it depends on the old default (the Orianna row and the sort test must still pass; the first sorted row by Gap for the default page is Orianna). Add a check that no row in the default table shows `0 of` in the `Picked` column.
