# Task 11: a Check a claim link holds the champion

The fault hunt of task 10 found two more faults in Check a claim. Fix both in `src/wide.ts`. Small changes only: no new colour, size or position, no new dependency, no change in `public-data/`.

## Fault 1: the link does not hold the champion

`queryForView` writes league, year, team and the filters into the address, but not the champion of Check a claim. A person who opens the link sees another champion.

1. For the view `claim`, `queryForView` also writes `champion=<name>` when a champion is set. The other views do not write it.
2. When the page loads, read `champion` from the address. Use it when `drafts.champions` holds that exact name. For an unknown name use today's default.
3. A change of the champion writes the new address, as the other filters do.
4. The link of the Check a claim tab holds the champion too, because it uses the same function.

## Fault 2: weak words when the champion was never open

With 0 open chances the page says "picked Wukong in 0% of games. When it was open: 0 of 0." In `claimMarkup`, when `claimResult.open` is 0, show the sentence that the page already uses for no row: `<team> never had a chance to pick <champion> in this filter.` Show no lists under it.

## Tests first. Show each one fail, then make it pass

All in `tests/wide-views.mjs`, in the style of the checks beside them:

1. Open `?view=claim&league=LCS&year=2026&team=Team%20Liquid%20Alienware&champion=Rumble`. The picker shows Rumble and the sentence names Rumble.
2. Choose another champion with an apostrophe in its name, for example Kai'Sa. The address holds it. Open that address in a new page: the picker shows the same champion.
3. `champion=Nobody` gives the default champion, Orianna for that team.
4. Find in the real data, with `tableFor`, a team and champion with a row and 0 open chances. The page shows the "never had a chance" sentence. If the data has no such row, say so in the test output and check the function with a small made table in `tests/wide-core.test.mjs`.

## Done when

`npm run build`, then `node --test tests/wide-core.test.mjs`, `npm run test:views` and `npm run test:wide` pass. Do not commit. Do not run git.
