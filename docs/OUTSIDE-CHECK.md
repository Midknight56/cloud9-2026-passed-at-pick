# Outside check

Source: the public Leaguepedia record (table PicksAndBansS7, read through its Cargo API at https://lol.fandom.com/api.php). Written by someone else, not by this tool.

How the 10 games were picked: all 2026 LCS and LEC games in `public-data/drafts.json` (the LCS Promotion series are left out because the wiki pages used here do not cover them), sorted by a SHA-256 hash of the game name, first 10. No game was skipped.
A game matches when these 6 things are equal: the ban list of each side in order, the five picks of each side, the first pick of the blue side, and the winner.

Result: 10 of 10 games match on all 6 fields.

| Game in this tool | Public record | Result | Fields equal |
| --- | --- | --- | --- |
| 2026-04-12 Team Vitality vs Shifters game 1 | [LEC/2026 Season/Spring Season](https://lol.fandom.com/wiki/LEC/2026_Season/Spring_Season) · Team Vitality vs Shifters | all 6 fields match | 6 of 6 |
| 2026-05-02 SK Gaming vs Team Vitality game 1 | [LEC/2026 Season/Spring Season](https://lol.fandom.com/wiki/LEC/2026_Season/Spring_Season) · SK Gaming vs Team Vitality | all 6 fields match | 6 of 6 |
| 2026-05-08 Movistar KOI vs GIANTX game 1 | [LEC/2026 Season/Spring Season](https://lol.fandom.com/wiki/LEC/2026_Season/Spring_Season) · Movistar KOI vs GIANTX | all 6 fields match | 6 of 6 |
| 2026-02-02 SK Gaming vs GIANTX game 1 | [LEC/2026 Season/Versus Season](https://lol.fandom.com/wiki/LEC/2026_Season/Versus_Season) · GIANTX vs SK Gaming | all 6 fields match | 6 of 6 |
| 2026-03-01 Cloud9 Kia vs LYON game 2 | [LCS/2026 Season/Lock-In](https://lol.fandom.com/wiki/LCS/2026_Season/Lock-In) · LYON (2024 American Team) vs Cloud9 | all 6 fields match | 6 of 6 |
| 2026-04-26 Natus Vincere vs Shifters game 3 | [LEC/2026 Season/Spring Season](https://lol.fandom.com/wiki/LEC/2026_Season/Spring_Season) · Natus Vincere vs Shifters | all 6 fields match | 6 of 6 |
| 2026-09-19 Cloud9 Kia vs LYON game 4 | [LCS/2026 Season/Summer Playoffs](https://lol.fandom.com/wiki/LCS/2026_Season/Summer_Playoffs) · LYON (2024 American Team) vs Cloud9 | all 6 fields match | 6 of 6 |
| 2026-02-22 Cloud9 Kia vs Sentinels game 3 | [LCS/2026 Season/Lock-In](https://lol.fandom.com/wiki/LCS/2026_Season/Lock-In) · Cloud9 vs Sentinels | all 6 fields match | 6 of 6 |
| 2026-02-08 LYON vs Disguised game 1 | [LCS/2026 Season/Lock-In](https://lol.fandom.com/wiki/LCS/2026_Season/Lock-In) · LYON (2024 American Team) vs Disguised | all 6 fields match | 6 of 6 |
| 2026-02-08 Team Heretics vs Karmine Corp game 1 | [LEC/2026 Season/Versus Season](https://lol.fandom.com/wiki/LEC/2026_Season/Versus_Season) · Karmine Corp vs Team Heretics | all 6 fields match | 6 of 6 |

Checked on 2026-12-18. Run `python tools/outside_check.py` to repeat it.
