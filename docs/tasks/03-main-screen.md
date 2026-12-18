# Task 03: the main screen on real data (table, headline, filters, ledger)

Repo: this one (`passed-at-pick`). Branch: `task/03-screen` (the lead creates it from the merged task 02 before you start). TypeScript, HTML, CSS, one Python server edit, one browser test.

## Goal

The page that opens at `/` shows real League drafts from `public-data/`. The first thing a coach reads is the finding for one team. The old pair study moves to `/pairs.html` and keeps working unchanged. There is no server side secret and no network call outside the page's own origin.

## What to build

### 1. Server (`serve.py`)

- New routes (GET only, same security headers as now): `/pairs.html` (the old `web/index.html`), `/wide.js`, `/wide-core.js`, `/wide.css`, `/data/drafts.json` and `/data/wide.json`. The two data routes read `public-data/drafts.json` and `public-data/wide.json` from the repo and send `Content-Type: application/json; charset=utf-8`. Every other path still gives 404, including `/public-data/...`, `/serve.py` and `/analysis/...`.
- The existing `/cases`, `/status`, `/app.js`, `/style.css`, `/mark.svg`, `/dispenser.svg` keep working. `python serve.py` still starts the same way, with no flags needed.

### 2. Pages

- Copy the current `web/index.html` to `web/pairs.html` (title `Passed at Pick · Pair study`). Add one link at the top of it: `← Back to the team table` pointing to `/`. Do not change `src/app.ts`.
- Write a new `web/index.html`: title `Passed at Pick · Who passes on a champion?`, loads `/style.css`? NO. Load only `/wide.css` and `/wide.js` (a module). Keep the favicon and the Riot disclaimer footer text exactly as in the old file, with the version text `Passed at Pick 0.4.0 is a League of Legends coaching tool.` at the start.
- `web/wide.css`: the look for this page. Use the existing palette (background `#FCF8F7`, ink `#311B22`, accent `#A21149`), a newspaper serif for the headline and table text (a system serif stack such as `Georgia, 'Times New Roman', serif`; no web fonts), tabular numbers, a ruled ledger style (thin rules between rows, ticket stub notch on the open count badge using CSS only). Body text 16px or more. High contrast: every text and background pair must reach 4.5 to 1. Visible focus ring (2px accent outline with 2px offset) on every control.

### 3. The screen (`src/wide.ts`, compiled to `web/wide.js`, imports `./wide-core.js` which already exists)

Load `/data/drafts.json` and `/data/wide.json` with `fetch` (`cache: 'no-store'`), pass the first through `parseDrafts`. If a load fails show a plain message with a Retry button.

Layout, top to bottom:

1. **Header**: mark and name `Passed at Pick`. A nav of links: `Table` (current), `Pair study` (to `/pairs.html`). The Fearless, Under-banned and Check a claim views come in the next task: leave no link for them yet.
2. **Controls** (one row that wraps): `League` select, `Year` select, `Team` select (names from `teamsIn`, sorted; Cloud9 Kia first when it is in the scope). A `More filters` fold (`<details>`) holds `Split`, `Patch`, `Side` (Any, Blue, Red) and `Pick order` (Any, First pick, Second pick). Defaults: LCS, 2026, Team Liquid Alienware. A control change redraws at once and updates the URL query (`?league=LCS&year=2026&team=...&split=...`); the page reads the query on load, and ignores an unknown value.
3. **Headline**: an `<h1>` holding `headline(table)` (the default page reads `Team Liquid Alienware picked Orianna in 14% of games. When it was open: 8 of 13.`). Under it one small line: `<N> games of <Team> in <League> <Year> · picks counted at the team's first pick turn`. If `headline` is null, the h1 reads `<Team> has too few open chances for a finding in this filter.`
4. **Table** inside a scroll wrapper with a caption `Every champion this team had a chance to pick`. Columns: `Champion`, `Picked` (`8 of 56 · 14%`), `When open` (`8 of 13 · 62%`, shown in the accent colour on a ticket badge), `Gap` (open rate minus raw rate, in points, `+48`), `Game 1` (`picks1 of open1`), `Later games` (`picksL of openL`), `Banned against`, `Banned by`. Default sort: `Gap` descending, among rows with `open` of at least 5 (a select `Show` offers `5 or more open chances`, `10 or more`, `Every row`; default 5). Column headers are buttons that sort; the current sort has `aria-sort`. A text box `Find a champion` filters rows. All numbers in the `Picked`, `When open`, `Banned against` and `Banned by` columns are buttons. A click opens the ledger.
5. **Ledger** (`<dialog>`): title `<Team> · <Champion> · <what the number counted>`; a table of the games behind that number (`draftsBehind`) with `Date`, `Against`, `Game` (series game number), `Side`, `Pick order`, `Result`, `This champion` (`Picked`, `Passed`, `Banned`, `Closed`). Close button, Escape closes, focus returns to the button that opened it. The row count in the title equals the number clicked.
6. **How to read this** (`<details>`): the careful wording lives here and nowhere else: what open means (not banned or picked before the team's first pick turn, and not picked earlier in the series because of Fearless Draft), that picks are counted by team and champion, that a small number of open chances is a lead, not proof, and the data source line from `public-data/DATA-NOTICE.md` (games, dates).

No text on this page may contain the words `invented`, `practice`, `sample`, `demo` or `simulated`. No dashes between words in any visible string (use a comma, a colon or a middle dot). Plain short sentences.

### 4. Layout rules (measured by the test)

- Every control and button: at least 44px tall, text and icon inside with 8px padding, 12px or more between neighbours in a row.
- Nothing wider than the viewport. At 390px width the table scrolls inside its wrapper and the page itself has no horizontal scroll. Controls stack in one column. The `<h1>` wraps and is not cut.
- Content stays 16px or more inside the screen edge.

## Tests (write them FIRST; they fail before the code exists)

1. `tests/wide-flow.mjs` (Playwright, headless, `--mute-audio`, no window; copy the server start pattern from `tests/flows.mjs`): start `serve.py` on a free port, then
   - GET checks: `/pairs.html` 200; `/data/drafts.json` and `/data/wide.json` 200 with JSON content type and `Cache-Control` containing `no-store`; `/public-data/drafts.json`, `/serve.py`, `/analysis/wide.py` 404.
   - Page at 1440 by 950: h1 text equals `Team Liquid Alienware picked Orianna in 14% of games. When it was open: 8 of 13.`; the Orianna row shows `8 of 13` and `62%`; clicking the `8 of 13` button opens a dialog with the title containing `13` and a table of exactly 13 rows of which exactly 8 say `Picked` and 5 say `Passed`; Escape closes it and focus is back on that button.
   - Change `Team` to `Cloud9 Kia`: the h1 changes and the URL query holds `team=Cloud9%20Kia`; reload keeps it. Change League to `LEC` and Year to 2026: the team list changes, the page does not error.
   - Sort: click `Picked` header twice and check the first row changes and `aria-sort` toggles.
   - No `pageerror`, no console error, no request to another origin.
   - The visible text never matches `/invented|practice|sample|demo|simulated/i` (exclude the footer disclaimer if needed), and has no ` - ` or an em or en dash between words.
   - At 390 by 844: `document.documentElement.scrollWidth <= 390`; every visible button has height of at least 44px; no two visible buttons in the same row overlap; the h1 is fully visible.
   - Axe (`axe-core`, already in `package.json`): zero violations of impact serious or critical on the page and on the open dialog.
2. Old tests: `tests/flows.mjs` must go to `/pairs.html` instead of `/` and keep passing (change only the navigation URL and anything that asserts on the root page title). `python -m unittest discover -s tests` still passes.
3. Add scripts to `package.json`: `"test:wide": "npm run build && node tests/wide-flow.mjs"`. Do not change `test`, `test:browser`.

Memory rule: before launching the browser read free memory with `os.freemem()` and exit with a message if under 6 GB.

## Done when

- `npm run test:wide`, `npm run test:browser` and `python -m unittest discover -s tests` and `npm run test:core` all pass.
- Only these files change: `serve.py`, `web/index.html`, `web/pairs.html`, `web/wide.css`, `web/wide.js` (compiled), `src/wide.ts`, `tests/wide-flow.mjs`, `tests/flows.mjs` (navigation only), `package.json` (scripts only), `docs/tasks/`.
- Report the number of assertions and the screenshot path of the main screen at 1440 wide, saved to `test-results/main-1440.png` (not committed).
