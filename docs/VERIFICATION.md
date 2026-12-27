# Passed at Pick verification

These are the older records, one part for each version. Their counts were right for that version. The checks of the current version are in [RELEASE-0.5.0.md](RELEASE-0.5.0.md).

## 0.4.1

Run on 18 December 2026: `python -m unittest discover -s tests` (49 tests, 3 need the starter data), `npm run test:core` (7), `npm run test:wide` (63 assertions, includes the top 15 rows, print and a stylesheet check), `npm run test:views` (132), `npm run test:pairs` (real pair study: a real team name, no prohibited word, no console error), `npm run test:browser` (old pair study exercises on the fixture), `npm run demo` and `npm run test:package`. Outside check: 10 of 10 ([OUTSIDE-CHECK.md](OUTSIDE-CHECK.md)).

December 18, 2026 · Windows · Local checks

## 0.4.0

The main page opens on public draft data. The pair study remains at `/pairs.html` with its practice exercises.

| Check | Result |
| --- | --- |
| `python -m unittest discover -s tests` | 46 tests ran. 3 were skipped. |
| `npm run test:core` | 7 tests passed. |
| `npm run test:wide` | 39 browser assertions passed. |
| `npm run test:views` | 132 browser assertions passed. |
| `npm run test:browser` | Confidence, ledger and pair study checks passed. The run covered 31 damaged payloads, 36 damaged ledgers, 13 layouts and 7 axe scans. |
| Two direct `python package_demo.py` runs | Both produced `passed-at-pick-0.4.0.zip`, 177715 bytes, with the same SHA-256 `a74b62921aa9821a4e8ae4b372dcfb710b222f256ab9ab0599d73b379ef3ae31`. `npm run demo` also passed. |
| `npm run test:package` | The 17 file archive passed exact list and source byte checks. The extracted root passed the real data headline and ledger checks, mobile width and storage checks, and both pair study exercises. |
| `npm run evidence` | Saved the full page desktop picture and the 390 pixel picture. The pictures of [0.5.0](evidence/0.5.0/) replaced them. |
| Existing outside check | [The recorded result](OUTSIDE-CHECK.md) is 10 of 10 games matching on all 6 fields, checked December 18, 2026. |

## 0.3.1 practice release

The [invented ledger controls](../tests/ledger_cases.py) recompute every summary using the Python audit. A damaged draft can agree with every aggregate and still be impossible. The viewer must reject it before showing a ticket or printable brief. The controls include two games in one series, repeated game IDs across different series, a missing ordinal, two legal opening slots and a second-pick case in which only rival openers remove access.

| Check | Observed result |
| --- | --- |
| `npm.cmd test` | TypeScript compiled and 28 Python tests passed. |
| `npm.cmd run test:browser` | Headless Chromium 159.0.8154.6 passed both [practice studies](evidence/0.3.1/desktop.png), 13 layouts, doubled text, keyboard controls, retry and permission withdrawal. [Seven axe surfaces](evidence/0.3.1/accessibility.json) reported no violations. The browser accepted six Python confidence labels, rejected six reversed labels and blocked all 31 previous damaged payloads. |
| [Ledger checks](evidence/0.3.1/ledger-checks.json) | [The viewer tests](../tests/ledger.mjs) accepted seven valid ledgers and rejected another 36 damaged payloads. The invalid set includes 22 rows collapsed onto one source game, incorrect slot and ban ownership, impossible earlier uses, duplicate champion names and unsupported historical confidence. No broken study left a printable brief. |
| [Screen](evidence/0.3.1/rival-openers.png) and [paper](evidence/0.3.1/rival-openers.pdf) | With zero shared openings, the brief asks what prevented simultaneous access. It offers no empty shared-draft control. The tests also covered one and multiple shared openings, groups without passes, selections or removals, and later picks. PyMuPDF verified one portrait A4 page each for the rival-opener case, [Northstar](evidence/0.3.1/handout.pdf) and both packaged briefs, including [Southbank](evidence/0.3.1/Southbank-package.pdf). Text from the source and packaged Northstar sheets matched. |
| `npm.cmd run build` and `python package_demo.py` | Two runs produced the same `passed-at-pick-0.3.1-practice.zip` with 10 files and 18,641 bytes. SHA-256 `29ebceec02d2a873dfbffee3a92f00145eb2be58a953b5c3b897d058a284b7d2`. The 0.3.0 ZIP retained its original digest. |
| `npm.cmd run test:package` | Both exercises passed on the clean extraction in headless Chromium 159.0.8154.6. The checks covered simulated touch, three game groups, four pins, two A4 sheets, 404 recovery, missing and restored artwork, and zero stored browser data. The server closed after testing. |

All evidence here uses invented records. No licensed draft or identifying source reference is included. Physical-device checks and a human screen-reader session remain unverified.

December 13, 2026 · Windows · Local checks

## 0.3.0 practice release

Windows · Headless Chromium 159.0.8154.6. This build updates the illustration and responsive layout from commit `d2d4dad`. The study calculation and invented cases are unchanged. [Desktop](evidence/0.3.0/desktop.png) · [Open turns](evidence/0.3.0/comparison.png) · [Mobile](evidence/0.3.0/mobile.png) · [Without artwork](evidence/0.3.0/no-illustration.png)

| Check | Observed result |
| --- | --- |
| `npm.cmd test` | TypeScript compiled and 28 Python tests passed. |
| `npm.cmd run test:browser` | Both exercises, 13 layouts, both sides of the 1100 px artwork threshold, doubled text, keyboard, permission withdrawal and retry passed. All six correct confidence flags were accepted and all six opposite flags rejected. All 31 damaged payloads were blocked. [Seven axe scans](evidence/0.3.0/accessibility.json) reported no violations. |
| Painting and fallback | [The browser check](../tests/artwork.mjs) decodes the SVG, verifies clearance around the title and button, and compares the rendered slot with its cleared background. The dispenser is hidden on phones, in forced colors and on paper. |
| `python package_demo.py` after the build | Two runs produced matching ten-file `passed-at-pick-0.3.0-practice.zip` archives. 17,018 bytes. SHA-256 `e8ae6984ae170edafd2395af024607949de8dd3d82650f57d24fec16d22caa06`. |
| `npm.cmd run test:package` | A clean extraction served both exercises on loopback. Simulated touch, three game groups, four pins, 404 recovery, missing illustration and its restoration passed. With the image blocked, both open-turn fractions still updated correctly. No browser storage, page errors or external requests. Verified shutdown. |
| [Northstar](evidence/0.3.0/handout.pdf) and [Southbank](evidence/0.3.0/Southbank-package.pdf) | PyMuPDF confirmed one A4 portrait page for the source PDF and both package PDFs. Their text and rendered pixels matched the 0.2.0 sheets. The prior ZIP still matches the hash below. |

All records were invented. Physical devices, a human screen-reader session, licensed replay and publication were outside this check.

## 0.2.0 practice release

Windows, headless Chromium 159.0.8154.6. All new studies, event streams and access-control simulations are invented. [Desktop](evidence/0.2.0/desktop.png) · [Open turns](evidence/0.2.0/comparison.png) · [Mobile](evidence/0.2.0/mobile.png) · [Four pins](evidence/0.2.0/four-pins.png) · [Axe results](evidence/0.2.0/accessibility.json)

| Check | Observed result |
| --- | --- |
| TypeScript build and `python -m unittest discover -s tests` | 28 passing Python tests. Included five red-first games, disabled champions in an invented list, retransmission, roster and sequence checks, co-selection, ties, insufficient samples, sensitivity to removing a series, opt-out, deadline and no-store headers in the restricted-mode simulation. |
| `npm.cmd run test:browser` | Both practice studies and 13 layouts passed. The checks include 320 and 390 px, both sides of 650, 1000 and 1100 px, 200% text, long names, rapid order changes, the 180 ms outline, keyboard focus, forced colors, reduced motion and seven axe surfaces with no reported violations. |
| Filters and validation | 36 named filters across three groups, all six either-champion outcomes, shared openings, clear, pins, second study, empty results and recovery. Independently checked the 10-game breakdown, 2/2 vs 4/8 and the 1/1 vs 2/3 and 2/5 splits. Damaged second cards, inconsistent counts, duplicate games and unsupported confidence stop the whole display. |
| Recovery | Blocked bundle, 503, delayed cases timeout, simulated return via pageshow, simulated 15-second clock advance, status timeout after returning to a visible tab, retry and failed redraw. The previous brief is removed. |
| `npm.cmd run demo` | Two builds from the same final inputs produced the identical ten-file `passed-at-pick-0.2.0-practice.zip`, 15,714 bytes. SHA-256 `738bfcb55ee8bef21f44aa47e728ff839713e2f98622d241072d7f8145164251`. |
| `npm.cmd run test:package` | Verified extracted contents and served only the extracted directory at loopback port 9283. Two touch-simulated cases, denominator changes, all groups, four pins, print, missing art and 404 recovery passed. No service worker, browser storage, external requests or page exceptions. Verified port closure. |
| [Northstar brief](evidence/0.2.0/handout.pdf) · [Southbank brief](evidence/0.2.0/Southbank-package.pdf) | Checked the source print and both extracted-package prints with backgrounds disabled. PyMuPDF found one A4 portrait page each. All three included both denominators, practice label, exclusions, caution and S1 G1, S2 G2, S5 G2 and S8 G1. Northstar showed a later own pick. Southbank showed a later rival pick. No source game IDs appeared. |

### Confidence label regression

The compiled app at `fb341d9` accepted a damaged low-confidence flag even when all independent checks passed. The new check compares the full boolean in both directions. [Two synthetic cases](../tests/confidence_cases.py) use the Python report as the expected result. Each has 22 drafts, ten decisive shared openings per game group, a stable 8–2 split in each and one removal per group. Only the availability evidence changes. With independent eligibility the result is consistent in all three scopes. With only observed availability it remains limited in all three. The browser accepted all six correct labels and blocked all six opposite labels before enabling print. The full run rejected 31 damaged payloads. The extracted package check passed both practice cases again. All six retained screenshots and the axe report matched byte for byte. PyMuPDF confirmed unchanged text and rendered pixels in the two retained briefs.

A separate seeded check (seed 71803) generated 500 invented reports with zero to 30 series and one to five drafts per series. The compiled TypeScript agreed with Python for 237 consistent and 263 limited reports and rejected all 500 reversed flags. The six fixed cases above run with the regular browser suite.

The SVG is original decorative linework. The brief is silent and prints without the illustration. No new historical replay, physical-device or human screen-reader session, video or publication is claimed. Earlier results and recordings below refer to older builds.

## Judging review of 4822983

The two tickets now select one champion. The combined menu can still show outcomes for either champion. **Both open** shows the two shared decisions in the Northstar exercise. Local historical briefs preserve a date and two source identifiers. Rebuild older historical files to use this version. Practice packages exclude those identifiers.

All 23 Python tests passed. The local replay preserved all existing classifications and counts for 145 drafts. An independent reconstruction matched the updated rows for seven studies, including their source references. The film shows the previous filter controls.

## Independent review of `532757d` and follow-up tests

The reader requires a complete, ordered draft for each game and ten distinct players across the two teams. It ignores identical retransmissions, rejects conflicting copies and rejects overlapping drafts. Seven new tests use invented event streams. The stricter rules kept the same 145 accepted drafts and seven studies.

A malformed later study could leave an earlier handout available to print. The app now checks each card before showing the first one. A failed redraw clears the view and offers Retry. Browser tests exercised both failures and the successful recovery. The tests covered 2 invented cases, five layouts and doubled desktop text. The private historical view also passed a separate local run. The recorded demo predates these corrections.

## Practice and interaction

The automated read explained the raw ordering, the revised denominators and why only two openings allow a direct comparison. Vesper was removed eight times, four from prior use and four from bans. The test switches scope, shows passes, pins a game and prints the brief. A boundary test checks the gap before a choice, an interior omission, a later unrelated gap and a sequence regression.

The first implementation was checked in at `925a05f`. Subsequent changes added local context filters, access checks and presentation refinements. The reviewed build passed 22 Python tests. A prior pick now names the game and the selecting side where both teams are verified. A separate test covers an unknown actor. Additional checks cover accessible champion names and saving a row at doubled text on a 320-pixel viewport. A two-pair fixture guards against a filter being overwritten after the first matching roster. The [browser script](../tests/flows.mjs) checks 2 practice cases in a clean headless Chromium page. Browser checks include the main flow, live control changes, five screen widths down to 320 pixels, desktop text at 200%, keyboard focus, retry after a simulated 503, blocked source files, page errors and unexpected external requests. The initial practice view also runs selected WCAG A and AA rules through axe. These checks do not establish full accessibility conformance.

Compare the [desktop screenshot](evidence/desktop.png), [narrow view](evidence/mobile.png) and [A4 handout](evidence/handout.pdf). These files use invented records. The private browser run checks access interruption and never saves match screenshots.

## Historical checks

The starter lists 745 series. There were 677 outside the selected LCS events. The 68 candidates gave 54 accepted series, eight draft order conflicts, three gaps at a draft action, two incorrect roster sizes and one unverified session. The archive has 18 flagged League series in all. The multi-session record is excluded. Checks on ordering catch problems before assigning a candidate to a bucket.

The independent calculation replayed 2,900 actions in 145 retained drafts. It agreed on the seven studies and 21 scope summaries. A separate source check matched 22 completed drafts and 440 ordered actions. The sample included both side orders and four drafts numbered three or higher. There was no independent champion eligibility table. All historical cards keep the restriction on preference claims.

Counts in this record document ingestion and testing. No feed, player record, raw replay, downloadable historical study or public match finding is included. A test of a licensed local view does not establish permission to show that view publicly.

## Tools and review

See [workflow evidence](../AI_SHOWCASE.md). The source snapshots used the [Contest inspection profile](../.idea/inspectionProfiles/Contest.xml). WebStorm also emitted HTML and inline style diagnostics at interpolated string boundaries. The browser suite checks the rendered output, with a separate check on each practice page for missing values. A diagnostic is not automatically evidence of a user-visible bug.

The independent readings are automated exercises. The project has no measured human completion time or coaching outcome. No external demo, public upload or contest status follows from these tests.
