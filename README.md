# Passed at Pick

At the 2025 League of Legends World Championship, T1 and Anyone's Legend were tied after four games. In this format, called Fearless Draft, a champion that was picked once is closed to both teams for the rest of the series, so 40 champions were gone. In Game 5, T1's jungler Oner picked Dr. Mundo. He had never practiced the champion since it was remade in 2021, and he read its abilities while the draft was running. T1 won the series 3 to 2. ([Spilled, on Oner's interview](https://spilled.gg/t1s-oner-admits-read-dr-mundos-abilities-draft-worlds-quarterfinals-game-5-asked-coach-runes))

Team Liquid Alienware picked Orianna in 14% of its LCS 2026 games. When she was open, they took her 8 times in 13. A raw pick rate hides this: in a Fearless Draft series a champion can be banned, or already used in an earlier game, and then the team had no chance to pick her. Passed at Pick counts a pass only when the champion was open, for every team and champion in the real match data.

![Team table on real data](docs/evidence/0.5.0/main-screen-1920.png)

## Judging criteria at a glance

**Technological Implementation.** The counting rule exists twice, once in Python and once in TypeScript, and both must give the same numbers. [analysis/wide.py](analysis/wide.py) builds the tables from 1,709 complete drafts. [src/wide-core.ts](src/wide-core.ts) recounts every one of the 11,231 team and champion rows from the draft actions, and a test compares them ([tests/wide-core.test.mjs](tests/wide-core.test.mjs)). The data step is tested against hand counted drafts and against the real totals ([tests/test_wide.py](tests/test_wide.py), [tests/test_real_totals.py](tests/test_real_totals.py)). The work used Junie, JetBrains Air, PyCharm and WebStorm: see [the tool log](docs/JETBRAINS-LOG.md), [the task files](docs/tasks), [the fault hunt in Air](docs/AIR-FAULT-HUNT.md) and [the inspection results](docs/INSPECTIONS.json).

**Design.** The first screen is a finding in one sentence, then a table of the champions the team picked. It is sorted by the gap between how often the team picked a champion and how often it did when the champion was open. A number in the table opens the drafts behind it. Four views share one set of filters: the table, Fearless, Under-banned and Check a claim. The browser tests check the 390 pixel phone width, print, keyboard use, no outside requests and axe accessibility scans ([tests/wide-flow.mjs](tests/wide-flow.mjs), [tests/wide-views.mjs](tests/wide-views.mjs)).

**Potential Impact.** A coach scouting an opponent sees which champions the team really passes on, which it takes far more often when it can, and whether rivals leave one of those open. The Fearless view shows what a team takes in Game 1 and what it turns to in Games 4 and 5. The pair study at `/pairs.html` runs the same idea on pairs of champions in real LCS 2026 drafts.

**Quality of the Idea.** A missing choice and a choice the team declined answer different questions. Counting only the chances the team really had can reverse the raw order. The rule behind it stands in [the league's own post](https://lolesports.com/en-US/news/lol-esports-in-2025).

**Presentation.** Open the page: the headline is the finding. Click `8 of 13` to see the 13 drafts, with 8 picked and 5 passed. The [outside check](docs/OUTSIDE-CHECK.md) compares 419 LCS and LEC drafts of 2026 with the public Leaguepedia record: all 419 match.

## Try it

**Live page:** <https://passed-at-pick.pages.dev/> (no login). **Film, 2:58:** <https://youtu.be/4RPDrMkaGvA>. **Download:** <https://github.com/Midknight56/cloud9-2026-passed-at-pick/releases/latest>

You need Python 3.12 and Node.js 24.

```powershell
npm ci
npm run build
python serve.py
```

Open http://127.0.0.1:9183/. Stop the server with Ctrl+C. `npm run demo` builds `dist/passed-at-pick-0.5.0.zip`, a static site you can serve from any folder. `npm run test:package` checks it from a clean folder.

## Data

`public-data/` holds counts and ordered picks and bans made from the Cloud9 x JetBrains hackathon GRID starter data (LCS, LEC, LCK and LTA, 2025 and 2026). It holds no raw feed files, event ids, timings or player names. A game that was played with a missed ban is not a complete draft, so it is not counted. Its picks still close those champions for the later games of the series. [Data notice](public-data/DATA-NOTICE.md). To rebuild it from the starter data:

```powershell
python -m pip install -r requirements.txt
$env:STL_DATA_DIR = "path\to\the\starter\data"
python prepare_public.py
```

## Tests

Install the parts once:

```powershell
python -m pip install -r requirements.txt
npm ci
npx playwright install chromium
```

| Command | What it checks |
| --- | --- |
| `python -m unittest discover -s tests` | the data step, the pair study and the real totals |
| `npm run test:core` | the TypeScript counting against every row of the Python tables |
| `npm run test:wide` | the table screen in a headless browser |
| `npm run test:views` | the Fearless, Under-banned and claim views |
| `npm run test:pairs` | the pair study on real drafts |
| `npm run test:browser` | the pair study exercises on the fixture studies |
| `npm run demo`, then `npm run test:package` | the static package from a clean folder |

Most browser tests need 6 to 8 GB of free memory. With less, they stop and say so.

## Tools

Built with Python, TypeScript and Node. JetBrains tools: Junie wrote the first version of each task, a coding agent in JetBrains Air ran [a fault hunt](docs/AIR-FAULT-HUNT.md), PyCharm and WebStorm inspected the code with the [Contest profile](.idea/inspectionProfiles/Contest.xml), and the [guidelines Junie follows](.junie/guidelines.md) are in the repo. How the work was done, with the proof: [AI_SHOWCASE.md](AI_SHOWCASE.md).

Passed at Pick isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.

[MIT license](LICENSE) · [Third party notices](THIRD-PARTY-NOTICES.md)
