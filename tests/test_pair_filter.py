"""Regression on invented drafts only. Keep the selected pair across buckets."""

import unittest
from unittest.mock import patch
from analysis import prepare, sample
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
    def test_source_reference_survives_renumbering_and_stays_local(self):
        data = two_pairs()
        data["report"] = {}
        for i, game in enumerate(data["games"]):
            game["game_id"] = f"game-{i}"
            game["series"] = f"series-{i}"
        earlier = dict(
            data["games"][0], game_id="extra", series="earlier", date="2026-05-09"
        )
        data["games"].append(earlier)
        with patch.object(prepare, "collect", return_value=data):
            all_games = prepare.build({"team": "northstar"})
            clipped = prepare.build({"team": "northstar", "start": "2026-05-10"})
        first = all_games["cards"][0]["rows"][1]
        second = clipped["cards"][0]["rows"][0]
        self.assertNotEqual(first["s"], second["s"])
        self.assertEqual(first["match"], second["match"])
        self.assertEqual(
            first["match"],
            {"seriesId": "series-0", "gameId": "game-0", "date": "2026-05-10"},
        )
        for study in shortlist(data) + sample.sample_cases():
            for row in study["rows"]:
                self.assertTrue({"match", "seriesId", "gameId", "date"}.isdisjoint(row))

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
