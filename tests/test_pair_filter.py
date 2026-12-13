"""Regression on invented drafts only. Keep the selected pair across buckets."""

import unittest
from unittest.mock import patch
from analysis import sample
from analysis.audit import shortlist


def two_pairs():
    with patch.object(sample, "shortlist", side_effect=lambda data: data):
        data = sample.sample_cases()
    rename = {"X": "P", "Y": "Q"}
    data["labels"].update(P="Quartz", Q="Kestrel")
    for game in data["games"]:
        if "S" not in game["teams"]:
            continue
        game["prior"] = {rename.get(k, k): v for k, v in game["prior"].items()}
        game["eligible"] = ["P", "Q"]
        game["order"] = [
            (kind, side, rename.get(c, c)) for kind, side, c in game["order"]
        ]
    return data


def summary(data, **scope):
    cases = shortlist(data, scope=scope)
    return [(c["team"], c["pair"]) for c in cases]


class RequestedPair(unittest.TestCase):
    def test_scope_survives_an_earlier_match(self):
        data = two_pairs()
        first = ("Northstar", ["Vesper", "Briarwood"])
        second = ("Southbank", ["Quartz", "Kestrel"])
        self.assertEqual(summary(data), [first, second])
        self.assertEqual(summary(data, champion="vesper", other="briarwood"), [first])
        self.assertEqual(summary(data, champion="briarwood", other="vesper"), [first])
        self.assertEqual(summary(data, champion="quartz"), [second])
        self.assertEqual(summary(data, champion="missing"), [])


if __name__ == "__main__":
    unittest.main()
