# Task 05: version 0.4.0 release package and evidence picture

Repo: this one (`passed-at-pick`). Branch: `task/05-release` (the lead creates it from the merged task 04). Python, JavaScript, Markdown. Do not change `src/`, `analysis/`, `serve.py` or `web/wide*.{js,css}`.

## Goal

A static release package for version 0.4.0 that opens on real data from any plain web server (no Python, no secret, no network call outside its own origin), a test that opens the extracted package in a browser, and one full page picture of the main screen.

## What to do

1. **Version.** Change `0.3.1` to `0.4.0` in `package.json`, `package-lock.json` (the root package entry only), `README.md` where it names the current version, and the footer text of `web/pairs.html`. Do not rewrite old version history in `docs/STATUS.md` or `docs/VERIFICATION.md`; add a new section at the top of each titled `0.4.0` (see step 5).
2. **Package.** Rewrite `package_demo.py` so `python package_demo.py` writes `dist/passed-at-pick-0.4.0.zip` (the name comes from `package.json`, no `-practice`). It stays deterministic (fixed zip timestamps, sorted names, same bytes on every run). The archive holds exactly these files: `index.html`, `pairs.html`, `wide.js`, `wide-core.js`, `wide.css`, `app.js`, `style.css`, `mark.svg`, `dispenser.svg`, `data/drafts.json`, `data/wide.json`, `DATA-NOTICE.md` (from `public-data/DATA-NOTICE.md`), `cases`, `status`, `_headers`, `LICENSE`, `THIRD-PARTY-NOTICES.md`. `cases` and `status` serve the pair study page only (as today: the existing practice cards, status `{"kind":"practice"}`). The page scripts fetch `/data/drafts.json` and `/data/wide.json`, so the `data/` folder paths must match what `src/wide.ts` fetches. `_headers` keeps `no-store` and the CSP. The script refuses to run if `public-data/drafts.json` or `public-data/wide.json` is missing, or if a file in the list is missing. Keep the build script's output line (name and sha256). Update the `npm run demo` script only if its name or arguments need to change.
3. **Package check.** Rewrite `tests/check_package.py` and `tests/package.mjs`: extract the archive into a temp folder under `test-results/0.4.0/`, check the exact file list, check that each web file equals the one in `web/` and each data file equals the one in `public-data/` byte for byte, then serve the extracted folder with a plain static server on `127.0.0.1:9283` (as now) and in Playwright (headless, `--mute-audio`, no window) check: the page at `/` shows the headline `Team Liquid Alienware picked Orianna in 14% of games. When it was open: 8 of 13.`; a click on the `8 of 13` button in the Orianna row opens a ledger of 13 rows; at 390 by 844 the page has no horizontal scroll; no request leaves the origin; no `pageerror`; the page text matches none of `/invented|practice|sample|demo|simulated/i`; `/pairs.html` still runs the pair study exercises that `package.mjs` ran on `/` before (keep that part of the old test, only change its URL to `/pairs.html`). No cookie, local storage or service worker is created by `/`. The `npm run test:package` script keeps its name.
4. **Evidence picture.** New `tests/evidence.mjs` and script `"evidence": "npm run build && node tests/evidence.mjs"`. It starts `serve.py` on a free port, opens `/` at 1440 pixels wide (headless, no window), waits for the table, and saves a FULL PAGE picture to `docs/evidence/0.4.0/main-screen.png`, and a second one at 390 wide to `docs/evidence/0.4.0/main-screen-390.png`. Run it and commit the two pictures. The pictures must show the headline, the controls and the first rows of the table (the table lists champions with at least one pick by default after task 04).
5. **Records.** Add a `0.4.0` section at the top of `docs/STATUS.md` (what changed: real data on the main screen, wide table, pair study moved to its own page, public data files) and `docs/VERIFICATION.md` (the checks that ran and their results: counts of tests from your own runs, the outside check result from `docs/OUTSIDE-CHECK.md`, the package hash). Plain short sentences, no dashes between words, no claims you did not run.

## Tests

- `python -m unittest discover -s tests`, `npm run test:core`, `npm run test:wide`, `npm run test:views`, `npm run test:browser`, `npm run demo`, `npm run test:package` and `npm run evidence` all pass in one go from a clean `dist/` and `test-results/`.
- Run `python package_demo.py` twice and check the sha256 is the same.

## Done when

- The above pass. Report the archive name, size and sha256, and the two picture paths.
- Only these files change: `package.json`, `package-lock.json`, `README.md`, `web/pairs.html`, `package_demo.py`, `tests/check_package.py`, `tests/package.mjs`, `tests/evidence.mjs`, `docs/STATUS.md`, `docs/VERIFICATION.md`, `docs/evidence/0.4.0/*.png`, `docs/tasks/`. The zip in `dist/` is not committed.
