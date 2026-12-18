# Task 01: the draft reader and the wide table (prepare step)

Repo: this one (`passed-at-pick`). Branch: `task/01-prepare`. Python only. No browser, no TypeScript in this task.

## Goal

Add a prepare step that reads every League draft from the licensed starter data and writes two small files into `public-data/`:

- `public-data/drafts.json`: every complete draft, compact.
- `public-data/wide.json`: for each league and year, for each team, one row per champion the team ever had a chance to pick, with counts.

The command is `python prepare_public.py` (new file in the repo root). It reads the data folder from the environment variable `STL_DATA_DIR`. It refuses to run if `STL_DATA_DIR` is not set, or if it is inside this repo.

You write NEW modules. Do not import `analysis/replay.py`, `analysis/audit.py` or `analysis/sample.py`. Do not change them. The old pair study keeps working as it is.

## Files to create

1. `analysis/drafts.py`: the draft reader.
2. `analysis/wide.py`: the counting.
3. `prepare_public.py`: the command.
4. `tests/feed_fixture.py`: a helper that writes small fake feed files (zstd compressed JSON lines) into a temp folder.
5. `tests/test_drafts.py`, `tests/test_wide.py`, `tests/test_prepare_public.py`.
6. `public-data/DATA-NOTICE.md`: source (the Cloud9 x JetBrains hackathon GRID starter data, League of Legends), date range, series count, game count, what is NOT included (no raw feed files, no player data, no event ids, no timings), a line that the numbers are counts made by this tool. Fill the numbers from the real run in a later step. For now write the text with the placeholders `{{SERIES}}`, `{{GAMES}}`, `{{FIRST}}`, `{{LAST}}`; `prepare_public.py` fills them in when it runs.

## The feed format (read this, it is all you get)

Series list: `<STL_DATA_DIR>/lol/series.csv` with columns `series_id,event,stage,scheduled_start,teams,file`. `file` is a path under `STL_DATA_DIR`, for example `lol/events_2754338_grid.jsonl.zst`. Open it with `zstandard` (`ZstdDecompressor().stream_reader`) and read it line by line. Each line is one JSON object (use `orjson`) called an envelope: `{"id","correlationId","occurredAt","seriesId","sequenceNumber","events":[...]}`. Each event has `type`, `id`, `actor`, `target`, `seriesState`.

To save time, skip a line unless its raw bytes contain one of these: `picked-character`, `banned-character`, `started-game`, `team-won-game`, `grid-started-feed`.

Event types you use:

| Event type | What it means | Fields you read |
| --- | --- | --- |
| `grid-started-feed` | A new feed session starts | count sessions only |
| `series-started-game` | A game starts | `target.id` = game id. `target.state.sequenceNumber` = game number. `target.state.titleVersion.name` = patch (a string like `16.1`). `target.state.teams` = list of `{id, name, side}` with side `blue` or `red`. The envelope's `occurredAt` = start time |
| `series-!started-game` | The game start is undone | `target.id` = game id. Drop that game |
| `team-picked-character`, `team-banned-character` | A pick or a ban | `actor.id` = team id. `actor.state.name` and `actor.state.side`. `target.state.name` = champion name. The GAME id is `seriesState.games[-1].id` (the LAST item of the `games` list in that event). It is NOT `actor.state.game.id`; that field is the team id |
| `team-!picked-character`, `team-!banned-character` | An earlier pick or ban is undone | Same fields. Remove the latest earlier action of the same kind, same champion and same team in that game |
| `team-won-game` | The winner | `actor.id` = winning team id. `target.id` = game id |

Draft events come BEFORE `series-started-game` for the same game, so create the game record on the first draft action if it does not exist yet, and fill number, patch and teams when `series-started-game` arrives. Merge by game id. A game id can appear in two feed sessions: keep one record per game id, with the later non-empty values.

A draft is complete only if the game has exactly 20 actions after undoing. A complete draft in the real data has the pattern 6 bans, 6 picks, 4 bans, 4 picks (in 1,708 of 1,709 drafts). Do not reject the one that differs; keep it.

## What `analysis/drafts.py` must offer

- `read_series(path) -> dict`: returns `{"games": [ {gid, number, patch, started, teams: {team_id: {name, side}}, actions: [[team_id, "ban"|"pick", champion_name], ...], winner: team_id or None}, ... ]}` for one feed file, games in feed order, undone games removed.
- `load_all(data_dir, progress=None) -> (games, report)`: reads `series.csv`, reads every series (use `concurrent.futures.ProcessPoolExecutor`, at most 6 workers; the function that runs in a worker must be defined at module level), and returns a flat list of complete drafts plus a report `Counter` (series read, games seen, complete drafts, skipped games that were not complete, series that failed to read). Each returned game carries: series id, event name, scheduled date (`YYYY-MM-DD` from `scheduled_start`), game number, patch, blue team id and name, red team id and name, winner team id or None, the 20 actions, and a `prior` set: the champion names PICKED in earlier complete games of the same series by either team (Fearless). Order the games of a series by game number; if a number is missing, use the start time.
- A game with fewer than 2 teams that have a side, or whose two sides are not one `blue` and one `red`, is skipped and counted in the report as "no sides".

## What `analysis/wide.py` must offer

Definitions (these are fixed; copy them into the module docstring):

- A team's **first pick turn** in a game is the position (0 to 19) of that team's first `pick` action.
- A champion is **open** for a team in a game when: it is not banned (by either team) at a position before the team's first pick turn, AND it is not picked (by either team) at a position before the team's first pick turn, AND it was not picked by either team in an earlier complete game of the same series (`prior`).
- Every champion that appears anywhere in the data is a candidate. The universe is the set of all champion names seen in any complete draft in all leagues and years.
- `picks` for a team and champion: the number of games where the team picked it. A champion a team picked is always open for that team, so `picks <= open`.
- `banned_by`: bans made by the team (any of its ban actions) of that champion in its games. `banned_against`: bans made by the OTHER team of that champion in the team's games (any ban position).
- Game 1 means game number 1 of the series. Later means game number 2 or more.

Function `build_wide(games, league_of=None) -> dict`:

- Group games by (league, year). League is the part of the event name before ` - ` (for example `LCS`, `LEC`, `LCK`, `LTA North`, `LTA South`, `LTA Cross-Conference`). Year is the four digits at the end of the event name.
- Return `{"scopes": [ {"league", "year", "games": <int>, "teams": [ {"team": <name>, "games": <int>, "games_first": <int games that were game 1>, "first_pick_games": <int games where this team had first pick>, "rows": [ {"champion", "open", "picks", "open1", "picks1", "openL", "picksL", "banned_by", "banned_against"} ] } ] } ] }`.
- Only emit a row when `open > 0` or `banned_by > 0` or `banned_against > 0`. Sort rows by champion name. Sort teams by name, scopes by league then year.
- Team name: use the most recent name seen for that team id. Group by team id, not by name.

## What `prepare_public.py` writes

`public-data/drafts.json`, compact JSON (`separators=(",", ":")`, `ensure_ascii=False`, UTF-8):

```
{"version": 1,
 "champions": [sorted names],
 "teams": [names, sorted],
 "events": [{"name": "LCS - Split 1 2026", "league": "LCS", "year": 2026, "split": "Split 1"}],
 "games": [{"s": series index, "n": game number, "e": event index, "d": "2026-01-24", "p": "16.1",
            "b": blue team index, "r": red team index, "w": winner team index or -1,
            "f": "b" or "r" (the side that had the first pick),
            "o": a 20 character string, one letter per action, "b" or "r" for the side of the team that acted,
            "a": [20 champion indexes]}]}
```

`s` is a running number starting at 0 in the order of the series by date then series id. Games are sorted by series index then game number. `split` is the part of the event name after ` - ` without the year. For `LEC - LEC Versus 2026` the split is `LEC Versus`.

`public-data/wide.json`: the output of `build_wide`, plus `"version": 1`.

Both files are written with the same bytes every run (sorted, no timestamps). Print one summary line: number of series, complete drafts, scopes, teams, rows.

## Tests to write FIRST (they must fail before the code exists)

Use fake feeds from `tests/feed_fixture.py` (a function that takes a list of game specs and writes a `.jsonl.zst` file and a `series.csv` into a temp folder). The fixture builds events exactly as in the table above. Use invented team and champion names in the tests only.

1. `test_drafts.py`:
   - a game id is read from `seriesState.games[-1].id`, even when `actor.state.game.id` holds a different value;
   - draft events that come before `series-started-game` still give the game its number, patch and teams;
   - a `team-!banned-character` event removes the earlier ban, and a game that then has 19 actions is not complete;
   - a `series-!started-game` removes the game;
   - `prior` holds the picks (not the bans) of earlier games in the same series, by both teams;
   - a game whose teams are both `blue` is skipped and counted.
2. `test_wide.py` (hand counted set of 6 drafts, three series, two teams, all numbers written out in the test as literals):
   - a champion banned at position 0 in every game has `open == 0` for both teams and a non-zero `banned_against`;
   - a champion picked in game 1 of a series has `open == 0` in game 2 of that series (Fearless) and the game 1 and later columns split right;
   - a champion banned at position 12 (after both teams' first pick turn, in the second ban phase) is still open at the first pick turn;
   - `picks <= open` for every row;
   - raw numbers: `games`, `picks`, `open`, `banned_by`, `banned_against` equal the hand counts for at least 4 named rows.
3. `test_prepare_public.py`: run the prepare function on a fake data folder and check the two files exist, are valid JSON, are identical on a second run, contain no key named `id`, and that `git`-style forbidden extensions are not written. Also: it exits with an error when `STL_DATA_DIR` is unset, and when it points inside the repo.
4. `tests/test_real_totals.py`: skipped (`unittest.skipUnless`) when `STL_DATA_DIR` is not set or `public-data/drafts.json` is missing. When it runs, it reads `public-data/drafts.json` and `public-data/wide.json` and checks these facts about the real data:
   - 1,709 games in total; 1,268 games in 2025 where the first pick side is `b` and none where it is `r`;
   - LCS 2026: first pick from blue 66 games, from red 139; LEC 2026: first pick from blue 137, from red 99;
   - Team Liquid Alienware, LCS 2026, Orianna: 56 games, `picks` 8, `open` 13, `banned_against` 13;
   - LYON, Varus: 59 games, picks 6, open 11, banned_against 23;
   - Cloud9 Kia, Orianna: 75 games, picks 9, open 20, banned_against 15.

## Done when

- `python -m unittest discover -s tests` passes (the real totals test may be skipped).
- `python prepare_public.py` is a working command (the lead runs it on the real data).
- No file outside `analysis/`, `tests/`, `prepare_public.py`, `public-data/DATA-NOTICE.md` and `docs/tasks/` changed.
- `git ls-files | grep -Ei '\.(zst|jsonl|parquet|sqlite|duckdb)$'` prints nothing. Test fixtures are written to a temp folder at run time and are not committed.
- Public text (the notice file) has short plain sentences and no dashes between words.
