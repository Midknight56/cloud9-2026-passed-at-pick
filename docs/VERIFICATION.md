# Passed at Pick verification

December 13, 2026 · Windows · Local checks

## 0.2.0 practice release

Windows, headless Chromium 159.0.8154.6. All new studies, event streams and access-control simulations are invented. [Desktop](evidence/0.2.0/desktop.png) · [Open turns](evidence/0.2.0/comparison.png) · [Mobile](evidence/0.2.0/mobile.png) · [Four pins](evidence/0.2.0/four-pins.png) · [Axe results](evidence/0.2.0/accessibility.json)

| Check | Observed result |
| --- | --- |
| TypeScript build and `python -m unittest discover -s tests` | 28 passing Python tests. Included five red-first games, disabled champions in an invented list, retransmission, roster and sequence checks, co-selection, ties, insufficient samples, sensitivity to removing a series, opt-out, deadline and no-store headers in the restricted-mode simulation. |
| `npm.cmd run test:browser` | Both practice studies and 13 layouts passed. The checks include 320 and 390 px, both sides of 650, 1000 and 1100 px, 200% text, long names, rapid order changes, the 180 ms outline, keyboard focus, forced colors, reduced motion and seven axe surfaces with no reported violations. |
| Filters and validation | 36 named filters across three groups, all six either-champion outcomes, shared openings, clear, pins, second study, empty results and recovery. Independently checked the 10-game breakdown, 2/2 vs 4/8 and the 1/1 vs 2/3 and 2/5 splits. Damaged second cards, inconsistent counts, duplicate games and unsupported confidence stop the whole display. |
| Recovery | Blocked bundle, 503, delayed cases timeout, simulated return via pageshow, simulated 15-second clock advance, status timeout after returning to a visible tab, retry and failed redraw. The previous brief is removed. |
| `npm.cmd run demo` | Two builds from the same final inputs produced the identical ten-file `passed-at-pick-0.2.0-practice.zip`, 15,679 bytes. SHA-256 `841c832fa98902e37396f1468d31e334cdf7fe389882d998d9cc0d5fe4474c1a`. |
| `npm.cmd run test:package` | Verified extracted contents and served only the extracted directory at loopback port 9283. Two touch-simulated cases, denominator changes, all groups, four pins, print, missing art and 404 recovery passed. No service worker, browser storage, external requests or page exceptions. Verified port closure. |
| [Northstar brief](evidence/0.2.0/handout.pdf) · [Southbank brief](evidence/0.2.0/Southbank-package.pdf) | Checked the source print and both extracted-package prints with backgrounds disabled. PyMuPDF found one A4 portrait page each. All three included both denominators, practice label, exclusions, caution and S1 G1, S2 G2, S5 G2 and S8 G1. Northstar showed a later own pick. Southbank showed a later rival pick. No source game IDs appeared. |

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
