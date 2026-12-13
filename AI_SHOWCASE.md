# Passed at Pick | Audit the order before calculating a rate

## The obstacle

The first sort function used the same short name as an outer game loop. Reading a long chain of draft filters made it hard to tell whether the date, series and game number came from the right record. PyCharm highlighted the ambiguity. The stronger test was whether the team’s actual opening action still agreed with the reconstructed history.

## How the work was divided

The task was to implement the approved Passed at Pick design, test its assumptions independently and prepare the judge path. PyCharm 2026.3.1 analyzed the Python code. WebStorm 2026.3.1 examined the TypeScript source. Both used their command-line inspection tools on separate source snapshots. No licensed match archive or prepared study was included in the inspection projects.

I changed the sort key to name its own entry. WebStorm also highlighted a terse assignment in the Game 1 filter. That handler now converts the selected scope explicitly. A separate data check found missing sequence numbers in later match play. The reader tests the action boundary and the full draft for gaps and reconciles all 20 actions with the final teams.

## What changed and how to check it

The December 13 inspection at 17:01:43 reported one shadowed name. A fresh analysis pass at 17:04:47 produced no problem records. Tightening the draft check reclassified three rejected series earlier in the import. The same 54 series qualified and all seven study cards remained identical. In a separate direct source check, 22 accepted games and 440 ordered actions matched, including four games numbered three or higher.

Read the [implementation](analysis/audit.py), [regression test](tests/test_sequences.py), [inspection profile](.idea/inspectionProfiles/Contest.xml) and [verification notes](docs/VERIFICATION.md). See the [dated inspection index](docs/INSPECTIONS.json) and [Windows inspection launcher](scripts/inspect.ps1). The index records the tool, start time, area, diagnostic line numbers and hash of each private completion log. The line numbers refer to each original inspection snapshot. The command sequence in the [README](README.md) reproduces the practice exercise and tests. An editor user can inspect the analysis folder in PyCharm and the src folder in WebStorm with the same Contest profile. The recorded findings apply to the dated snapshots and can change with tool versions.

## Limits of the evidence

The code review, cold use and recorded test actions were automated. No human test of the finished product is recorded. No time saving, player endorsement or competitive result was measured. Historical checks ran locally in deterministic code. The practice exercise uses invented data.
