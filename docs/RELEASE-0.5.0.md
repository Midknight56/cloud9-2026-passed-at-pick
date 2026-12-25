# Passed at Pick 0.5.0

## Changes from 0.4.1

A new look for every screen: the Table look. Wine black and hot pink, one big champion, a ranked ledger.

The first screen opens on the champion with the biggest gap between how often a team picks it and how often it takes it when it is open, out of all champions with 10 or more open chances. It shows the portrait, the two rates as big numbers (they count up), the headline sentence, one dot for every open chance (a tick when the team picked it, a cross when it passed), Game 1 against later games, and the champions that rivals rarely ban. The ledger beside it has a portrait for every champion, two bars (raw rate and rate when open), the gap as a big number and the same counts as before. The Fearless, Under-banned and Check a claim screens and the draft dialog use the same look and portraits. The pair study page keeps its paper tickets and sits on the same wine black page, with the same two fonts.

The champion pictures are Riot's Data Dragon square icons, bundled in the app (156 files, 292 KB) so the app works offline. Playfair Display and DM Sans are bundled too (SIL Open Font License 1.1, `FONT-LICENSE.txt`). Nothing loads from the web.

The new look changes no number. Two things in the count did change, on December 23.

First, a game that was played with a missed ban is not a complete draft, so it is not in the tables. But its picks now close those champions for the later games of the series. 336 rows have a lower "open" count.

Second, one LTA South game stood under a placeholder name in the feed, as a team of its own. Its five players are the five of LEVIATÁN, so the game counts for LEVIATÁN now: 36 games, before 35. The tables have 11,231 rows. No other number changed.

Three smaller changes from the same day: a list of drafts in the Fearless view opens under the totals of its own games, the link of Check a claim holds the champion, and a champion that was never open says so in plain words. How they were found: [AIR-FAULT-HUNT.md](AIR-FAULT-HUNT.md).

A slow read of every screen gave plainer words: the headline says "they picked it 8 of 13 times", each title above a list of drafts is one plain phrase, and the note beside the pair study is made of full sentences. A count of one reads "1 time" and "1 game".

On December 24 a test opened the filters in every league and year. In one league the Split menu stood 18 pixels under the Patch menu, and no two menus touch now. The search finds Irelia in a browser set to Turkish too. The buttons of the pair study stand 12 pixels apart.

The same day the Under-banned page got a way on. Only 22 of 72 teams have a champion there. An empty page says now how many teams of that league and year have one, with a button for each of them.

In the engine of Safari, a long choice in a list made the pair study wider than a phone screen, so the page could slide sideways. Each list stays inside its own box now, and the cards of the Under-banned page fit a phone of 320 pixels. The letters keep their size when a phone lies on its side. Safari draws a list thinner than other browsers do. Each list has its full height there now. After a mouse press Safari put a frame around the part that has the focus; the frame waits for a key now, as in other browsers.

## Release package

File: `dist/passed-at-pick-0.5.0.zip` (the hash prints at the end of `npm run demo`).

## Tests

- Python discovery: run with `npm test`.
- Core: 13 passed (new: `spotlight` is the champion of the headline, `iconSlug`, every champion has a bundled portrait of the right kind and size, a champion used in a played game outside the file is not open).
- Wide flow (`npm run test:wide`): 175 assertions (new: the menus stay in place when "More filters" opens, the spotlight, 13 dots with 8 ticks, 62% when open, portraits, bundled fonts, no sideways scroll at 1920x1080, 1366x768 and 1280x720).
- Views (`npm run test:views`): 191 assertions, phone widths, the Under-banned list at 390, 360 and 320 pixels, 44 px controls, 16 px margins, no clipped headline, the totals above each list of drafts, the champion in the link of a claim, and the teams that an empty Under-banned page names.
- Package (`npm run test:package`): the archive holds the fonts, the pictures and the font license.
- Pictures of every main screen: `docs/evidence/0.5.0/` (`npm run evidence`).

## Known limits

The public data contains counts and round references, not raw match files. A small number of open chances is a lead, not proof.
