# Passed at Pick | Audit the order before calculating a rate

## The obstacle

The first sort function used the same short name as an outer game loop. Reading a long chain of draft filters made it hard to tell whether the date, series and game number came from the right record. PyCharm highlighted the ambiguity. The stronger test was whether the team’s actual opening action still agreed with the reconstructed history.

## How the work was divided

The task was to implement the Passed at Pick design, test its assumptions independently and prepare the judge path. PyCharm 2026.3.1 analyzed the Python code. WebStorm 2026.3.1 examined the TypeScript source. Both used their command-line inspection tools on separate source snapshots. No licensed match archive or prepared study was included in the inspection projects.

The sort key now names its own entry. WebStorm also flagged a compact assignment in the Game 1 filter. The handler now converts the selected scope explicitly. The draft reader separately checks for missing actions and reconciles all 20 actions with the completed lineups.

## What changed and how to check it

PyCharm reported one shadowed name at 17:01:43 on December 13. The 17:04:47 and 17:37:42 analysis reports list none. WebStorm flagged the assignment at 17:23:37. It cleared in the 17:35:15 report, which still lists four HTML findings. The [sequence tests](tests/test_sequences.py) check ordering independently. The [verification record](docs/VERIFICATION.md) describes the draft replay and comparison checks.

Read the [implementation](analysis/audit.py), [regression test](tests/test_sequences.py), [inspection profile](.idea/inspectionProfiles/Contest.xml) and [verification notes](docs/VERIFICATION.md). See the [dated inspection index](docs/INSPECTIONS.json) and [Windows inspection launcher](scripts/inspect.ps1). The index records the tool, start time, area, diagnostic line numbers and hash of each private completion log. The line numbers refer to each original inspection snapshot. The command sequence in the [README](README.md) reproduces the practice exercise and tests. An editor user can inspect the analysis folder in PyCharm and the src folder in WebStorm with the same Contest profile. The recorded findings apply to the dated snapshots and can change with tool versions.

## Limits of the evidence

The code review, first-use exercise and recorded tests were automated. They measure software behavior. They provide no evidence of time saved by a human coach, player endorsement or any change in match results. Historical checks used local code. The practice exercise uses invented examples.
