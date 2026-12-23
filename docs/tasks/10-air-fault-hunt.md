# Task 10: a fault hunt through JetBrains Air

## Goal

Passed at Pick is finished and its tests pass. Find one real fault that the tests do not catch. Prove it with a test that fails. Then fix it with the smallest change that is right.

A real fault is one that a League of Legends coach who prepares a draft can meet in normal use, or with a small mistake. A style point is not a fault.

## Where to look

1. The word "open": a champion banned by either team, already picked, or used in an earlier game of a Fearless series.
2. Claims with very small numbers, 0 chances, a champion never seen, first pick only, a filter that leaves no game.
3. Share links: an unknown league, year or team, a team with the same short name in two leagues, a filter that the view does not know.
4. Order and ties in the table, the under-banned list and the big card. The card, the table and the drafts behind a number must agree.
5. The numbers: count two headline figures again from `public-data/` with your own small script. Compare with what the functions in `src/` return.

## Steps

1. Read `README.md` first, then the code. Read a file once.
2. Write down up to 8 possible faults. Give the file, the line and how a person would meet each one.
3. Check each one with a short script or an existing function. Say true or false. Do not guess.
4. Take the true one with the worst effect. Write the test first, in the style of the tests beside it. Run it and see it fail.
5. Fix the fault. Run the test again and see it pass.
6. Run the fast tests: `npm run build`, then `node --test tests/wide-core.test.mjs` and `python -m unittest discover -s tests`.

## Rules

- Do not change colours, sizes, positions or the look of a screen. If the worst fault is one of those, report it and take the next one.
- Do not change a number in `public-data/`. If a number is wrong, report it.
- No new dependency. No network. No commit, no push, no branch change.
- Change as few files as you can. Keep the old tests green.
- If every possible fault is false, change nothing and say so. An honest "nothing found" is a good result.

## Report

Write `AIR-REPORT.md` in the top folder of this copy. It holds: the table of possible faults (place, how to meet it, true or false, how it was checked), the fault that was fixed, the failing test output, the change in one or two sentences, and the last line of every test run.
