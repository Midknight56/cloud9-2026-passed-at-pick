# How Passed at Pick was built

An AI lane lead planned and reviewed the work. Junie, JetBrains' coding agent on the free Junie Lite tier, wrote the first version of each task. PyCharm and WebStorm inspected the code. JetBrains Air ran a fault hunt on the finished code. This page says who did what, and where the proof is.

## The problem that nearly hid a bug

The first goal was to count, for every team and champion, how often the champion was really open at the team's first pick. That needs every complete draft from the real match data, read in the right order, with undone actions removed.

Junie's reader passed its own tests and kept 1,699 drafts. A separate research script had counted 1,709. The 10 missing drafts had a team whose side was sent as the word "none" in one feed event. The reader let that word overwrite the real side "blue", so the game was dropped as having no sides. The lane lead found the gap by comparing the totals, changed the reader to ignore a side that is not blue or red, and wrote a test that sends exactly that event. The test fails without the fix. [Reader](analysis/drafts.py) · [Test](tests/test_drafts.py) · [Real totals test](tests/test_real_totals.py)

## Who did what

| Step | Done by | Proof |
| --- | --- | --- |
| Task files. All but the release task name the tests to write first | AI lane lead | [docs/tasks](docs/tasks) |
| First version of the code for each task (8 tasks, about 107 minutes of Junie time) | Junie (Junie Lite) | [docs/JETBRAINS-LOG.md](docs/JETBRAINS-LOG.md) |
| Review of the changes (6 Junie reviews) | Junie review | the same log |
| Faults fixed by hand (7 log rows) | AI lane lead | the same log, rows marked "by hand" |
| Fault hunt on the finished code (1 run, 2.4 minutes) | A coding agent inside JetBrains Air | [docs/AIR-FAULT-HUNT.md](docs/AIR-FAULT-HUNT.md) |
| Code inspection of `analysis` and `src` | PyCharm 2026.3.1 and WebStorm 2026.3.1 | [docs/INSPECTIONS.json](docs/INSPECTIONS.json) |
| Rules Junie follows in this repo | Written by the lane lead | [.junie/guidelines.md](.junie/guidelines.md) |

## Two mistakes that were caught

A Junie review of the reader noticed that picks from a complete draft with no usable sides were not added to the Fearless history of the next games. Those champions would then look open when they were not. The fix keeps those picks in the history. A Junie review of the main screen reported that a filtered headline used a different ranking than the counting code, so the page could name another champion than the data supports. The headline now comes straight from the counting code. [Counting code](src/wide-core.ts)

The lane lead looked at the first screenshot of the table and saw that the champions never picked came first. The "gap" column had been built as the share of games where the champion was open and not picked. It is now the open pick rate minus the raw pick rate, as described in the task, and the test that had copied the wrong formula was corrected. [Test](tests/wide-core.test.mjs)

## A fault hunt with JetBrains Air

On 23 December, with every test green, a coding agent ran inside JetBrains Air. Its brief was one page: find one real fault that the tests miss, prove it with a test that fails, then fix it. It checked 8 possible faults in 2.4 minutes. The worst one: a list of 5 drafts in the Fearless view had the heading "8 of 56 games". Its report also left one question open, because its copy of the repo had no source data: do the picks of a skipped game close champions for the next games? The lead counted it the same day. In 32 later games they did not. Now they do. Junie fixed two more faults on the list, and its review found no defect in them. [The table, the failing test and the fix](docs/AIR-FAULT-HUNT.md)

## What the IDE checks found

PyCharm and WebStorm ran headless on the same Contest profile. The first PyCharm run on `analysis` reported redundant parentheses and one unclear sentence. They were fixed and the next run reported nothing. WebStorm reports 25 findings, all on text inside template strings: 21 on HTML attributes and 4 on CSS selectors. They are not defects in the rendered page, which the browser tests check with axe.

## Limits

These checks show that the software does what its tests say. They do not show that a coach saves time or that a decision improves a result. The outside check compared 419 drafts with the public Leaguepedia record and all 419 matched on picks, bans, sides and winner.
