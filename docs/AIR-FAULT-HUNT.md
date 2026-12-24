# A fault hunt with JetBrains Air

23 December 2026. A coding agent ran inside JetBrains Air (the command line tool) in its own copy of this repo. Its whole brief was one page: [the task file](tasks/10-air-fault-hunt.md). All tests were green before it began. The job: find one real fault that the tests miss, prove it with a test that fails, then fix it. The run took 2.4 minutes.

## What it looked at

| # | Where | How a coach meets it | Real? | What happened then |
| --- | --- | --- | --- | --- |
| 1 | Fearless view | Click the number beside a champion. The list holds 5 drafts, but its heading says "Picked, 8 of 56 games". | Yes | Fixed in this run |
| 2 | Data step | A game with a missed ban is not a complete draft, so it is skipped. Its picks then do not close champions for the later games. | Not settled in the run | True. Fixed later that day, see below |
| 3 | Check a claim | Pick a champion and share the link. The other person sees another champion. | Yes | Fixed by Junie, [task 11](tasks/11-claim-link.md) |
| 4 | Table | Search for a champion the team never picked. The default filter says "No champions match these filters". | As designed | The filter shows picked champions by default |
| 5 | Check a claim | A champion was never open. The page says "0% of games. When it was open: 0 of 0". | Weak words | Fixed by Junie, task 11 |
| 6 | Links | A link with an unknown team opens the default team. | As designed | The page still works |
| 7 | First screen | On a tie, the big card and the table name different champions. | No | Both orders compared for 60 teams. No difference |
| 8 | The numbers | The Orianna counts of Team Liquid Alienware are wrong. | No | Counted again from the drafts: 8 picks, 13 open, 56 games. The same |

## The fault it fixed

Every number opens the drafts behind it. In the Fearless view the drafts were right, but the heading above them used the numbers of the whole season. A coach could read 8 picks in Game 1 when there were 5. Now the heading counts the same games as the list.

## The open question

Row 2 needed the source data, and the copy for the Air run did not have it. The lead counted it the same day. 27 played games have a missed ban. They are not complete drafts, so the tables skip them. But their picks still close champions for the rest of the series.

In 32 later games, 320 champions counted as open when they were not. The teams picked none of the 320 again, so the rule is right. Now those picks close the champions. 336 of the 11,387 rows that the tables had then have a lower "open" count. No other number changed, and the example on the first screen is the same.

## The test failed first

```text
wide-views failed after 45 assertions
AssertionError [ERR_ASSERTION]: Game 1 ledger title counts that bucket only:
Team Liquid Alienware · Orianna · Picked, 8 of 56 games · Game 1
```

## How the result was checked

- The fix was taken out again: the new test fails. With the fix back, every test passes.
- Junie fixed rows 3 and 5, with the tests first.
- Junie then reviewed that branch and found no defect.
- The data fix has four tests. Three of them failed first. Python and TypeScript count all 11,387 rows again, and they agree.
