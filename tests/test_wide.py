import unittest

from analysis.wide import build_wide
from tests.feed_fixture import draft_actions


def six_drafts():
    games = []
    for series_number in range(1, 4):
        series_id = f"series-{series_number}"
        prior = set()
        for game_number in (1, 2):
            gid = f"s{series_number}-g{game_number}"
            overrides = {0: "Ember", 12: "Quill"}
            if series_number == 1 and game_number == 1:
                overrides[6] = "Tide"
            actions = draft_actions(gid, "team-blue", "team-red", overrides)
            games.append(
                {
                    "series_id": series_id,
                    "event": "LCS - Split 1 2026",
                    "date": f"2026-01-{series_number * 2 + game_number:02d}",
                    "number": game_number,
                    "blue_team_id": "team-blue",
                    "blue_team_name": "Team Azure",
                    "red_team_id": "team-red",
                    "red_team_name": "Team Cinder",
                    "winner": None,
                    "actions": [list(action) for action in actions],
                    "prior": set(prior),
                }
            )
            prior.update(champion for _, kind, champion in actions if kind == "pick")
    return games


class WideCounts(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.result = build_wide(six_drafts())
        cls.scope = cls.result["scopes"][0]
        cls.teams = {team["team"]: team for team in cls.scope["teams"]}

    def row(self, team, champion):
        return next(row for row in self.teams[team]["rows"] if row["champion"] == champion)

    def test_early_ban_closes_the_champion_for_both_teams(self):
        blue = self.row("Team Azure", "Ember")
        red = self.row("Team Cinder", "Ember")
        self.assertEqual(blue["open"], 0)
        self.assertEqual(red["open"], 0)
        self.assertEqual(red["banned_against"], 6)

    def test_fearless_and_game_number_columns(self):
        row = self.row("Team Azure", "Tide")
        self.assertEqual(row["open1"], 3)
        self.assertEqual(row["picks1"], 1)
        self.assertEqual(row["openL"], 2)
        self.assertEqual(row["picksL"], 0)

    def test_late_ban_is_open_at_each_first_pick_turn(self):
        self.assertEqual(self.row("Team Azure", "Quill")["open"], 6)
        self.assertEqual(self.row("Team Cinder", "Quill")["open"], 6)

    def test_hand_counted_rows_and_pick_bound(self):
        blue_ember = self.row("Team Azure", "Ember")
        red_ember = self.row("Team Cinder", "Ember")
        blue_tide = self.row("Team Azure", "Tide")
        red_quill = self.row("Team Cinder", "Quill")
        self.assertEqual(
            (self.teams["Team Azure"]["games"], blue_ember["picks"],
             blue_ember["open"], blue_ember["banned_by"], blue_ember["banned_against"]),
            (6, 0, 0, 6, 0),
        )
        self.assertEqual(
            (self.teams["Team Cinder"]["games"], red_ember["picks"],
             red_ember["open"], red_ember["banned_by"], red_ember["banned_against"]),
            (6, 0, 0, 0, 6),
        )
        self.assertEqual(
            (blue_tide["picks"], blue_tide["open"], blue_tide["banned_by"],
             blue_tide["banned_against"]),
            (1, 5, 0, 0),
        )
        self.assertEqual(
            (red_quill["picks"], red_quill["open"], red_quill["banned_by"],
             red_quill["banned_against"]),
            (0, 6, 6, 0),
        )
        for team in self.scope["teams"]:
            for row in team["rows"]:
                self.assertLessEqual(row["picks"], row["open"])

    def test_unknown_game_number_only_contributes_to_total_columns(self):
        game = six_drafts()[0]
        game["number"] = None
        result = build_wide([game])
        team = next(team for team in result["scopes"][0]["teams"] if team["team"] == "Team Azure")
        row = next(row for row in team["rows"] if row["champion"] == "Tide")
        self.assertEqual((row["open"], row["picks"]), (1, 1))
        self.assertEqual((row["open1"], row["picks1"], row["openL"], row["picksL"]), (0, 0, 0, 0))


if __name__ == "__main__":
    unittest.main()