"""Produce invented cases with identical outcomes and different availability proof."""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from analysis.audit import report
from analysis.sample import sample_cases


def case(independent):
    card = sample_cases()[0]
    rows = []
    for game in (1, 2):
        for i in range(11):
            # Ten decisive shared openings in each group. Eight favor the left
            # champion. The eleventh draft has a removal before the turn.
            pair = [("selected", "Opening slot 1"), ("passed", "Rival took later")]
            if i == 10:
                pair[1] = ("rival", "Ban 2")
            elif i >= 8:
                pair.reverse()
            rows.append(
                dict(s=len(rows) + 1, n=game, side="blue", independent=independent, outcomes=pair)
            )
    card["rows"] = rows
    card["scopes"] = [report(group) for group in (rows, rows[:11], rows[11:])]
    return dict(kind="practice", cards=[card], report={})


if __name__ == "__main__":
    print(json.dumps([case(True), case(False)]))
