import json
import os
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
DRAFTS_PATH = ROOT / "public-data" / "drafts.json"
WIDE_PATH = ROOT / "public-data" / "wide.json"
RUN_REAL_TOTALS = bool(os.environ.get("STL_DATA_DIR")) and DRAFTS_PATH.is_file()


@unittest.skipUnless(RUN_REAL_TOTALS, "requires prepared licensed GRID data")
class RealDataTotals(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.drafts = json.loads(DRAFTS_PATH.read_text(encoding="utf-8"))
        cls.wide = json.loads(WIDE_PATH.read_text(encoding="utf-8"))

    def event(self, game):
        return self.drafts["events"][game["e"]]

    def test_total_and_2025_first_pick_sides(self):
        games = self.drafts["games"]
        self.assertEqual(len(games), 1709)
        year_2025 = [game for game in games if game["d"].startswith("2025-")]
        self.assertEqual(sum(game["f"] == "b" for game in year_2025), 1268)
        self.assertEqual(sum(game["f"] == "r" for game in year_2025), 0)

    def test_league_2026_first_pick_sides(self):
        for league, expected in (
            ("LCS", {"b": 66, "r": 139}),
            ("LEC", {"b": 137, "r": 99}),
        ):
            games = [
                game
                for game in self.drafts["games"]
                if self.event(game)["league"] == league
                and self.event(game)["year"] == 2026
            ]
            self.assertEqual(
                {side: sum(game["f"] == side for game in games) for side in ("b", "r")},
                expected,
            )

    def test_named_lcs_rows(self):
        scope = next(
            scope
            for scope in self.wide["scopes"]
            if scope["league"] == "LCS" and scope["year"] == 2026
        )
        expected = (
            ("Team Liquid Alienware", "Orianna", 56, 8, 13, 13),
            ("LYON", "Varus", 59, 6, 11, 23),
            ("Cloud9 Kia", "Orianna", 75, 9, 17, 15),
        )
        for team_name, champion, games, picks, opened, banned_against in expected:
            team = next(team for team in scope["teams"] if team["team"] == team_name)
            row = next(row for row in team["rows"] if row["champion"] == champion)
            self.assertEqual(
                (team["games"], row["picks"], row["open"], row["banned_against"]),
                (games, picks, opened, banned_against),
            )


if __name__ == "__main__":
    unittest.main()