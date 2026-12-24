import unittest
from tempfile import TemporaryDirectory

from analysis.drafts import load_all, read_series
from tests.feed_fixture import draft_actions, game_spec, write_feed


class DraftReader(unittest.TestCase):
    def test_reads_game_id_from_series_state_and_late_start_metadata(self):
        spec = game_spec("game-a", start_first=False)
        with TemporaryDirectory() as tmp:
            root = write_feed(tmp, [spec])
            result = read_series(root / "lol" / "events_series-1_grid.jsonl.zst")

        self.assertEqual(len(result["games"]), 1)
        game = result["games"][0]
        self.assertEqual(game["gid"], "game-a")
        self.assertEqual(game["number"], 1)
        self.assertEqual(game["patch"], "16.1")
        self.assertEqual(game["teams"]["blue-team"], {"name": "Team Azure", "side": "blue"})
        self.assertEqual(game["teams"]["red-team"], {"name": "Team Cinder", "side": "red"})
        self.assertEqual(game["actions"][0], ["blue-team", "ban", "Champion-game-a-0"])

    def test_side_value_none_is_ignored_and_the_other_side_is_inferred(self):
        spec = game_spec("game-a", sides=("blue", "none"))
        with TemporaryDirectory() as tmp:
            root = write_feed(tmp, [spec])
            games, report = load_all(root)

        self.assertEqual(len(games), 1)
        self.assertEqual(games[0]["blue_team_id"], "blue-team")
        self.assertEqual(games[0]["red_team_id"], "red-team")
        self.assertEqual(report["no sides"], 0)

    def test_undoing_a_ban_leaves_an_incomplete_game(self):
        spec = game_spec("game-a", undo_actions=[0])
        with TemporaryDirectory() as tmp:
            root = write_feed(tmp, [spec])
            raw = read_series(root / "lol" / "events_series-1_grid.jsonl.zst")
            games, report = load_all(root)

        self.assertEqual(len(raw["games"][0]["actions"]), 19)
        self.assertEqual(games, [])
        self.assertEqual(report["skipped games that were not complete"], 1)

    def test_undoing_game_start_removes_the_game(self):
        spec = game_spec("game-a", undo_start=True)
        with TemporaryDirectory() as tmp:
            root = write_feed(tmp, [spec])
            result = read_series(root / "lol" / "events_series-1_grid.jsonl.zst")

        self.assertEqual(result["games"], [])

    def test_repeated_feed_session_merges_one_game_with_later_values(self):
        first = game_spec("game-a", blue_name="Old Azure", patch="16.1")
        later = game_spec("game-a", blue_name="New Azure", patch="16.2")
        with TemporaryDirectory() as tmp:
            root = write_feed(tmp, [first, later])
            result = read_series(root / "lol" / "events_series-1_grid.jsonl.zst")

        self.assertEqual(len(result["games"]), 1)
        self.assertEqual(len(result["games"][0]["actions"]), 20)
        self.assertEqual(result["games"][0]["patch"], "16.2")
        self.assertEqual(result["games"][0]["teams"]["blue-team"]["name"], "New Azure")

    def test_prior_contains_only_picks_from_earlier_complete_games(self):
        first_actions = draft_actions("game-a")
        second_actions = draft_actions("game-b")
        specs = [
            game_spec("game-a", 1, actions=first_actions),
            game_spec("game-b", 2, actions=second_actions),
        ]
        with TemporaryDirectory() as tmp:
            games, _ = load_all(write_feed(tmp, specs))

        earlier_picks = {champion for _, kind, champion in first_actions if kind == "pick"}
        self.assertEqual(len(games), 2)
        self.assertEqual(games[0]["prior"], set())
        self.assertEqual(games[1]["prior"], earlier_picks)
        earlier_bans = {champion for _, kind, champion in first_actions if kind == "ban"}
        self.assertTrue(earlier_bans.isdisjoint(games[1]["prior"]))

    def test_a_played_game_with_a_missed_ban_still_closes_its_picks(self):
        specs = [
            game_spec("game-a", 1),
            game_spec("game-b", 2, undo_actions=[0], winner="blue-team"),
            game_spec("game-c", 3),
        ]
        with TemporaryDirectory() as tmp:
            games, report = load_all(write_feed(tmp, specs))

        self.assertEqual([game["number"] for game in games], [1, 3])
        self.assertEqual(report["skipped games that were not complete"], 1)
        picks = {
            champion
            for gid in ("game-a", "game-b")
            for _, kind, champion in draft_actions(gid)
            if kind == "pick"
        }
        self.assertEqual(games[1]["prior"], picks)

    def test_a_draft_without_a_winner_closes_nothing(self):
        specs = [game_spec("game-a", 1, undo_actions=[0]), game_spec("game-b", 2)]
        with TemporaryDirectory() as tmp:
            games, _ = load_all(write_feed(tmp, specs))

        self.assertEqual([game["number"] for game in games], [2])
        self.assertEqual(games[0]["prior"], set())

    def test_a_game_under_a_placeholder_name_goes_to_its_real_team(self):
        specs = [
            game_spec("game-a", series_id="s1", blue_id="other", blue_name="TBD-1", winner="other"),
            game_spec("game-b", series_id="s2", red_id="lev", red_name="LEVIATÁN"),
        ]
        with TemporaryDirectory() as tmp:
            games, _ = load_all(write_feed(tmp, specs))

        first = games[0]
        self.assertEqual((first["blue_team_id"], first["blue_team_name"]), ("lev", "LEVIATÁN"))
        self.assertEqual(first["winner"], "lev")
        self.assertEqual({team for team, _, _ in first["actions"]}, {"lev", "red-team"})

    def test_games_with_invalid_sides_are_counted_and_skipped(self):
        spec = game_spec("game-a", sides=("blue", "blue"))
        with TemporaryDirectory() as tmp:
            games, report = load_all(write_feed(tmp, [spec]))

        self.assertEqual(games, [])
        self.assertEqual(report["no sides"], 1)


if __name__ == "__main__":
    unittest.main()