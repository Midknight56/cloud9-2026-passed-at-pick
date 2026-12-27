# Outside check

Source: the public Leaguepedia record (table PicksAndBansS7, read through its Cargo API at https://lol.fandom.com/api.php). Written by someone else, not by this tool.

Which games: every 2026 LCS and LEC game in `public-data/drafts.json` (the LCS Promotion series are left out because the wiki pages used here do not cover them). No game was skipped.
A game matches when these 5 things are equal: the ban list of each side in order, the five picks of each side, and the winner.

Result: 419 of 419 games match on all 5 fields.

One more look, at the order of the picks: in 4 games the record lists another blue champion first than the game's own feed does (2026-01-19 Shifters vs Movistar KOI game 1; 2026-01-26 SK Gaming vs Karmine Corp Blue game 1; 2026-02-16 Natus Vincere vs Fnatic game 1; 2026-03-01 LYON vs Cloud9 Kia game 4). The team table does not use this order: it needs only which champions were gone before the first turn of the team.

| Event in the public record | Games compared | Equal on all 5 |
| --- | --- | --- |
| LCS/2026 Season/Lock-In | 56 | 56 |
| LCS/2026 Season/Spring Playoffs | 29 | 29 |
| LCS/2026 Season/Spring Season | 66 | 66 |
| LCS/2026 Season/Summer Playoffs | 15 | 15 |
| LCS/2026 Season/Summer Season | 17 | 17 |
| LEC/2026 Season/Spring Playoffs | 30 | 30 |
| LEC/2026 Season/Spring Season | 108 | 108 |
| LEC/2026 Season/Versus Playoffs | 33 | 33 |
| LEC/2026 Season/Versus Season | 65 | 65 |

Games that differ: none.

Ten of them with a link, so you can look by hand (the first ten by a SHA-256 hash of the game name):

| Game in this tool | Public record | Result | Fields equal |
| --- | --- | --- | --- |
| 2026-04-12 Team Vitality vs Shifters game 1 | [LEC/2026 Season/Spring Season](https://lol.fandom.com/wiki/LEC/2026_Season/Spring_Season) · Team Vitality vs Shifters | all 5 fields match | 5 of 5 |
| 2026-05-02 SK Gaming vs Team Vitality game 1 | [LEC/2026 Season/Spring Season](https://lol.fandom.com/wiki/LEC/2026_Season/Spring_Season) · SK Gaming vs Team Vitality | all 5 fields match | 5 of 5 |
| 2026-05-08 Movistar KOI vs GIANTX game 1 | [LEC/2026 Season/Spring Season](https://lol.fandom.com/wiki/LEC/2026_Season/Spring_Season) · Movistar KOI vs GIANTX | all 5 fields match | 5 of 5 |
| 2026-02-02 SK Gaming vs GIANTX game 1 | [LEC/2026 Season/Versus Season](https://lol.fandom.com/wiki/LEC/2026_Season/Versus_Season) · GIANTX vs SK Gaming | all 5 fields match | 5 of 5 |
| 2026-03-01 Cloud9 Kia vs LYON game 2 | [LCS/2026 Season/Lock-In](https://lol.fandom.com/wiki/LCS/2026_Season/Lock-In) · LYON (2024 American Team) vs Cloud9 | all 5 fields match | 5 of 5 |
| 2026-04-26 Natus Vincere vs Shifters game 3 | [LEC/2026 Season/Spring Season](https://lol.fandom.com/wiki/LEC/2026_Season/Spring_Season) · Natus Vincere vs Shifters | all 5 fields match | 5 of 5 |
| 2026-09-19 Cloud9 Kia vs LYON game 4 | [LCS/2026 Season/Summer Playoffs](https://lol.fandom.com/wiki/LCS/2026_Season/Summer_Playoffs) · LYON (2024 American Team) vs Cloud9 | all 5 fields match | 5 of 5 |
| 2026-02-22 Cloud9 Kia vs Sentinels game 3 | [LCS/2026 Season/Lock-In](https://lol.fandom.com/wiki/LCS/2026_Season/Lock-In) · Cloud9 vs Sentinels | all 5 fields match | 5 of 5 |
| 2026-02-08 LYON vs Disguised game 1 | [LCS/2026 Season/Lock-In](https://lol.fandom.com/wiki/LCS/2026_Season/Lock-In) · LYON (2024 American Team) vs Disguised | all 5 fields match | 5 of 5 |
| 2026-02-08 Team Heretics vs Karmine Corp game 1 | [LEC/2026 Season/Versus Season](https://lol.fandom.com/wiki/LEC/2026_Season/Versus_Season) · Karmine Corp vs Team Heretics | all 5 fields match | 5 of 5 |

The public record was read on 2026-12-18. Run `python tools/outside_check.py` to repeat it.
