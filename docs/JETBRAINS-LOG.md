# JetBrains tool log

| Date | Tool | Task | Branch | Result | Minutes |
| --- | --- | --- | --- | --- | --- |
| 2026-12-18 11:48 | Junie task (Junie Lite) | pap-01-prepare | task/01-prepare | finished | 9 |
| 2026-12-18 11:56 | Junie review (Junie Lite) | pap-01-review | task/01-prepare | finished | 3.7 |
| 2026-12-18 12:13 | Junie task (Junie Lite) | pap-02-core | task/02-core | finished | 16.1 |
| 2026-12-18 12:31 | Junie task (Junie Lite) | pap-03-screen | task/03-screen | finished | 15.4 |
| 2026-12-18 12:40 | Junie review (Junie Lite) | pap-03-review | task/03-screen | finished | 4.6 |
| 2026-12-18 12:58 | Junie task (Junie Lite) | pap-04-views | task/04-views | finished | 17.3 |
| 2026-12-18 13:04 | Junie review (Junie Lite) | pap-04-review | task/04-views | finished | 3 |
| 2026-12-18 13:20 | Junie task (Junie Lite) | pap-05-release | task/05-release | finished | 15.1 |
| 2026-12-18 | lane lead, by hand | pap-01 fixes: side value "none" ignored, other side inferred; data notice template moved to analysis/notice-template.md; pick or ban kinds added to drafts.json; Fearless history keeps picks of side-less games | task/01-prepare | tests green, 1,709 drafts | n/a |
| 2026-12-18 | lane lead, by hand | pap-02 and pap-03 fixes: gap formula (open rate minus raw rate), headline taken from the core, headline ignores rows with no pick | task/03-screen | tests green | n/a |
| 2026-12-18 | lane lead, by hand | outside check script and story draft | task/03-screen | 10 of 10 games match | n/a |
| 2026-12-18 | lane lead, by hand | inspection fixes: redundant parentheses, wording, error path in wide.ts | default branch | PyCharm analysis: 0 findings | n/a |
| 2026-12-18 | PyCharm 2026.3.1 inspect (headless) | analysis folder, Contest profile | default branch | 0 findings | 1 |
| 2026-12-18 | WebStorm 2026.3.1 inspect (headless) | src folder, Contest profile | default branch | 19 HTML findings inside template strings (known false positives, see VERIFICATION.md) | 1 |
| 2026-12-18 14:06 | Junie task (Junie Lite) | pap-06-pairs | task/06-pairs | finished | 26.3 |
| 2026-12-18 14:16 | Junie review (Junie Lite) | pap-06-review | task/06-pairs | finished | 5.4 |
| 2026-12-18 | lane lead, by hand | 0.4.1: fixture wording in app.ts, stylesheet check, README and workflow story from the log | default branch | tests green | n/a |
| 2026-12-18 | PyCharm 2026.3.1 inspect (headless) | analysis folder, Contest profile, fresh index | default branch | 0 findings | 1 |
| 2026-12-18 | WebStorm 2026.3.1 inspect (headless) | src folder, Contest profile | default branch | 20 HTML findings inside template strings | 1 |
| 2026-12-19 11:24 | Junie task (Junie Lite) | pp-09-fonts-test | task/look-050 | finished | 1.4 |
| 2026-12-19 11:28 | Junie review (Junie Lite) | pp-look-review | task/look-050 | finished | 2.2 |
| 2026-12-19 12:20 | lane lead, by hand | Table look 0.5.0: spotlight card with dots, ledger with portraits and bars, fonts and pictures bundled (tools/bundle_icons.py); `spotlight` and `iconSlug` written test first | task/look-050 | done | - |
| 2026-12-19 12:09 | PyCharm 2026.3.1 inspect (analysis) | Contest profile, fresh index, final 0.5.0 code | main | 0 problems | 1 |
| 2026-12-19 12:11 | WebStorm 2026.3.1 inspect (src) | Contest profile, fresh index, final 0.5.0 code | main | 24 findings: template string noise; no defect | 1 |
| 2026-12-23 10:20 | JetBrains Air (command line tool, one coding agent) | docs/tasks/10-air-fault-hunt.md: 8 possible faults checked; the worst one fixed with a test that failed first: a list of drafts in the Fearless view opened under season totals | air-hunt | finished | 2.4 |
| 2026-12-23 10:39 | Junie task (Junie Lite) | pp-11-claim-link | air-hunt | finished | 6.1 |
| 2026-12-23 10:55 | Junie review (Junie Lite) | pp-11-review | air-hunt | finished; it read only the loose fault report, not the change | 2.1 |
| 2026-12-23 11:02 | Junie review (Junie Lite) | pp-11b-review | air-hunt | finished; nothing to read, because all changes were committed | 0.7 |
| 2026-12-23 11:05 | Junie review (Junie Lite) | pp-11c-review | air-hunt | finished; it read the whole branch: no defect found | 1.9 |
| 2026-12-23 11:32 | lane lead, by hand | the last open point of task 10: 27 played games have a missed ban, so they are not complete drafts, and their picks did not close champions for the later games. None of the 320 champions they closed was picked again. Now they close, with four tests, three of them failed first. 336 of 11,387 rows have a lower open count; no other column changed | air-hunt | done | - |
| 2026-12-23 12:19 | PyCharm 2026.3.1 inspect (analysis) | Contest profile, fresh index, code after the fault hunt | air-hunt | 0 problems | 0.5 |
| 2026-12-23 12:19 | WebStorm 2026.3.1 inspect (src) | Contest profile, fresh index, code after the fault hunt | air-hunt | 24 findings: text inside template strings; no defect | 0.8 |
| 2026-12-23 14:23 | lane lead, by hand | the main count ("8 of 13") is never parted by a line break in the headline, in a checked claim and in the title of the drafts, checked at nine screen widths with a test that failed first | whole-counts | done | - |
| 2026-12-24 04:27 | lane lead, by hand | in the LTA Cross-Conference the Split menu stood 18 pixels under the Patch menu. A new test opens every league and year at three widths and failed first. The search finds Irelia in a browser set to Turkish, and the buttons of the pair study stand 12 pixels apart, both with a test that failed first | menus | done | - |
| 2026-12-24 05:07 | WebStorm 2026.3.1 inspect (src) | Contest profile, fresh index, code of December 24 | menus | 24 findings: text inside template strings; no defect | 0.7 |
| 2026-12-24 06:12 | lane lead, by hand | the Under-banned page was a dead end for 50 of 72 teams: one sentence and nothing to press. It says now how many teams of the same league and year have an entry, and a press opens that team. The list of teams equals the table that the Python code makes, in every league and year | teams-with-one | done | - |
| 2026-12-24 06:16 | WebStorm 2026.3.1 inspect (src) | Contest profile, fresh index, code of December 24 | teams-with-one | 24 findings, the same as before: text inside template strings; no defect | 0.8 |
| 2026-12-24 17:06 | lane lead, by hand | in the engine of Safari the hidden end of a long choice in a list counted as page width. The pair study was 151 pixels wider than a phone of 390 pixels. Each list paints only inside its own box now. The cards of the Under-banned page fit a phone of 320 pixels, 9 pixels too wide before. Both with a test that failed first, and measured in the engine of Safari at 320 and 390 pixels | safari-width | done | - |
| 2026-12-24 17:38 | lane lead, by hand | Safari on an iPhone can make letters bigger by itself when the phone lies on its side. The table and the pair study ask it to leave them at their size. The boxes have letters of 16 pixels, so the page does not zoom when a finger opens one. The new checks in tests/pairs-public.mjs failed first | iphone-boxes | done | - |
| 2026-12-24 19:17 | lane lead, by hand | we opened the page in Safari on a Mac and on a simulated iPhone. Safari ignores the inner space and the smallest height of a list, so the lists were thinner there than in other browsers. Each list has a set height now. After a mouse press Safari also put a frame around the part that has the focus, as if a key had moved there. The frame waits for a key now, as in other browsers. The new checks in tests/wide-views.mjs and tests/pairs-public.mjs put both habits of Safari on the page and failed first | safari-shapes | done | - |
| 2026-12-25 00:12 | lane lead, by hand | a blind check: the tool was used and its texts were read with no knowledge of the project, and we checked each remark in the code. On a phone the table showed only its first number, so each champion is a block there now and all seven numbers are in view. Gap, Game 1 and Later games open their drafts too, and so does a press on the champion. The table says which champions it holds and what open and gap mean. The two ban columns are named Rival bans and Own bans. The link to the pair study keeps the team. A test checks that a pick is never counted without an open chance. The new checks in tests/wide-flow.mjs, tests/wide-views.mjs, tests/pairs-public.mjs and tests/flows.mjs failed first | blind-fixes | done | - |
| 2026-12-25 01:16 | PyCharm 2026.3.1 inspect (analysis) | Contest profile, fresh index, code of December 25 | blind-fixes | 0 findings | 2.0 |
| 2026-12-25 01:19 | WebStorm 2026.3.1 inspect (src) | Contest profile, fresh index, code of December 25 | blind-fixes | 25 findings: one more of the same kind, text inside template strings; no defect | 1.9 |
| 2026-12-25 03:37 | lane lead, by hand | a second blind check, by a reader of the code. The browser test of the old exercises now also reads the console: only the two loads that the test breaks on purpose may write an error. The README says which numbers open the drafts and how much memory the browser tests need | blind-fixes | done | - |
| 2026-12-25 09:57 | lane lead, by hand | the button "More filters" moved the three menus beside it, by up to 157 pixels on a wide screen. The panel now opens in a row of its own under the menus, and no menu moves (test first, at nine widths from 320 to 1920 pixels) | blind-fixes | done | - |
| 2026-12-25 09:49 | WebStorm 2026.3.1 inspect (src) | Contest profile, fresh index, code of 9:48 AM on December 25 | blind-fixes | 25 findings, the same as before: text inside template strings; no defect | 1.5 |
| 2026-12-25 10:03 | lane lead, by hand | the film and the gallery pictures are new. The film opens on a real Game 5 of the 2025 World Championship with 40 champions closed, and it shows the fault that the fault hunt found, before and after, in place of pages of text. The film recorder starts again by itself when the browser sends no picture. The evidence pictures show today's page | blind-fixes | done | - |
| 2026-12-25 10:52 | lane lead, by hand | second take of the film: a caption said that every number opens its drafts, and the gap and a zero do not. It now says that you press a number and its drafts open | blind-fixes | done | - |
| 2026-12-25 14:04 | lane lead, by hand | Third take of the film: its own sentences for the tools and the fix, and the pair study with its new labels. 2 minutes 55 seconds, 20 captions, each one checked against its picture | blind-fixes | done | - |
