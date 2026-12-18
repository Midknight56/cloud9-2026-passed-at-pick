# Passed at Pick

## Judging criteria at a glance

| Criterion | What to try |
| --- | --- |
| Technological Implementation | [Replay](analysis/replay.py) reconciles 20 ordered draft actions against both completed lineups. [Classification](analysis/audit.py) accounts for both champions on the same games. |
| Design | Two tickets show the numerator, denominator and six outcomes. The game ledger explains every removal or choice. |
| Potential Impact | Review the handful of shared openings behind an apparent favorite and check a later pick before spending a ban. |
| Quality of the Idea | A missing choice and a choice the team declined answer different questions. Separating them can reverse the raw ordering. |
| Presentation | Switch denominators, inspect a pass and a removal, split Game 1 from later games and print the brief. |

## In short

Before interpreting a low opening pick count, ask how many times the team could actually have chosen that champion. An ordered draft ledger separates prior uses, bans and a rival opener from a real opening pass. Pin the records that change the question in the pair study.

For a Cloud9 coach in the League of Legends category. The main page shows team and champion counts from public draft data. The pair study at `/pairs.html` is an interactive practice exercise. A licensed participant can prepare private historical studies from the [official GRID starter](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter). Python handles analysis and local serving. TypeScript drives the interface. See the [workflow evidence](AI_SHOWCASE.md), [checks](docs/VERIFICATION.md) and [print example](docs/evidence/0.3.1/handout.pdf).

![Passed at Pick practice study](docs/evidence/0.3.1/desktop.png)

The optional desktop dispenser is a native SVG drawing. It stays out of the printed brief and narrow layouts. [View without the illustration](docs/evidence/0.3.1/no-illustration.png)

## One minute with the coach

On Windows with Python 3.12 installed, double-click **run.cmd** or run the command below from the project folder. Go to [the main table](http://127.0.0.1:9183/) or [the pair study](http://127.0.0.1:9183/pairs.html). Ctrl+C in the server window stops it. The pair study works offline with the checked-in JavaScript and the standard Python library. It needs no sign-in or match archive.

```powershell
python serve.py
```

1. With Northstar on first pick, Briarwood appears four times in ten verified games. Vesper appears twice. These are invented teaching records.
2. Choose **Was it still available?** Vesper moves to 2/2 open turns. Briarwood moves to 4/8. Only two games had both open.
3. Click **Passed** on Vesper’s ticket. The ledger shows zero. Choose **Either champion · Passed** in the dropdown to see all four passes. Save S1 G1 for the later pick. Select **Vesper · Rival ban** and save S8 G1 for the removal.
4. Click **Show shared drafts** or choose **Both open** to inspect the two openings. Try **Game 1** and **Games 2–5**. The later sample has only Game 2. Vesper stays at 1/1 and Briarwood changes from 2/3 to 2/5. Each group has one shared opening.
5. Return to **All games**, add S2 G2 and S5 G2, and choose **Print brief**. Two shared openings give too little evidence to infer a preference. Switch to Southbank for the rival's later pick in S1 G1.

Ticket counts filter only the named champion. Click the same count again to clear it. Changing game groups clears the filter. The brief keeps all pins in the current group, even when a filter hides a row. Return to **All games** to include every pin. Changing studies or resetting clears pins.

## How it works

### Check the ledger first

Version 0.4.0 checks both champion names, the five-player roster, pick order, side, date range, ban ownership, opening slots and earlier picks. In each local historical study a series number must identify exactly one source series and vice versa. Game IDs and game numbers must each be unique within that series. The same game ID can occur in a different series. Excluded drafts can leave gaps in the numbering.

The interface recounts every outcome and shared choice by game group before displaying any study. It checks the confidence label in both directions, including stability after each series is removed. The historical preparation has no separate eligibility list. A claim of independent availability or an unobserved pass in that mode blocks display. If the checks disagree, the old brief disappears and Retry becomes available.

When there are no shared openings, the brief asks what prevented simultaneous access. In this [invented example](docs/evidence/0.3.1/rival-openers.pdf), the rival took one champion first in every game. The same question appears [on screen](docs/evidence/0.3.1/rival-openers.png). Shared-draft controls appear only when the selected game group contains a shared opening. The brief suggests comparing a pass with a removal only when both occur in that group.

### Reconstruct one complete draft at a time

Use 2026 LCS split records. Check that every game in the series is complete and in order. Reconcile the event stream with the final draft and both lineups. The first picking team comes from the actions, regardless of side. A gap at or inside an ordered draft invalidates the series. Unrelated later gameplay may have skipped sequence numbers. The event and the final-state draft still have to agree.

Apply Full Fearless across both teams. Picks from earlier completed games are unavailable and bans expire after each game. The ledger names the earlier game and uses Own team or Rival when the selecting side is verified. Replay six opening bans, then the first pick, then the other team’s opening pair. Keep the one-pick and two-pick roles separate. The first applicable outcome is used earlier, own ban, rival ban, rival opener, selected or passed. A later pick is still a pass on this opening turn.

### Use the same games for both champions

The raw denominator includes all verified games for the pair. The conditional denominator for each champion contains selections plus passes. When both were available the pair counts distinguish either champion alone, both or neither. Group by event, patch, roster, team and opening role. Check Game 1 and later games separately. Select for shared coverage before looking at which champion leads.

Historical cases are an observed-removals audit. An actual action in the recorded draft can establish access but also selects for champions that teams acted on. Without independent eligibility evidence the tool excludes ambiguous games. It does not assign unobserved passes or make preference recommendations. Even with a verified pool, the strict direction rule requires ten opportunities per champion and ten one-sided shared choices, each across three series, with the same direction after removing each series.

## Reproduce the build

Tested with Python 3.12.10, Node.js 24.19.0 and npm 11.17.0. Use the locked versions in the two dependency files. Installing dependencies and a browser may require internet access. Run these PowerShell commands from the project root.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
$env:Path = (Resolve-Path .venv\Scripts).Path + ";" + $env:Path
npm.cmd ci --ignore-scripts
npx.cmd playwright install chromium
npm.cmd test
npm.cmd run test:browser
npm.cmd run demo
npm.cmd run test:package
```

The archive `dist/passed-at-pick-0.4.0.zip` contains the main page, the pair study, public data files, the license and third-party notices. Extract it to an empty folder and serve the folder at the root of a local origin with `python -m http.server 9283 --bind 127.0.0.1`. Then open [the main page](http://127.0.0.1:9283/) or [the pair study](http://127.0.0.1:9283/pairs.html). It has no private mode. Do not serve the project or data directory with a general web server.

## Prepare an authorized local study

Only eligible participants who have read and accepted the [GRID license](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter/blob/main/LICENSE.md) should use this section. Point `STL_DATA_DIR` at the separately obtained starter. Keep all inputs and outputs outside repositories, sync folders and public servers. Use the same environment as above. These commands assume the starter is already in your private working area.

```powershell
$study = Join-Path $env:LOCALAPPDATA 'Cloud9Contest2026'
$env:STL_DATA_DIR = Join-Path $study 'grid'
$file = Join-Path $study 'passed-at-pick-local.json'
python serve.py --prepare $file
python serve.py --source $file
```

The local server listens on 127.0.0.1. If no case qualifies it stops before writing a new file. Use a new output path for a different study. Optional `--start YYYY-MM-DD` and `--end YYYY-MM-DD` are inclusive. Repeated `--where field=value` options match the source label ignoring case. Quote terms containing spaces. Available fields are `event`, `patch`, `team`, `order`, `champion`, `other`. Example filters for a smaller preparation are `--where order=first`. Coverage requirements still apply.

Rebuild older local studies with `--prepare` to include match references. The study selector includes the event, date range and study number. Use the source series ID, game number, start date and game ID on each row or pinned brief to locate the same draft across studies. The printed brief includes these details for pinned drafts. Study numbers can change after preparation. Practice and the public archive omit the source references.

The private results are for local contest use only. Closing the browser does not erase a prepared file. To disable it, put an empty `passed-at-pick-local.stop` file beside it. A stopped server can also be started with `STL_STOP=1`. Private access closes at 23:00 UTC on February 3, 2027, or sooner if permission ends. An open view checks every 15 seconds and when visible again. Respect any earlier termination. Do not retain screenshots, copies or printouts past permission. Review the [notices](THIRD-PARTY-NOTICES.md) for rights and scope.
