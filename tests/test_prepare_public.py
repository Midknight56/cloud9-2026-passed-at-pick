import json
import os
import unittest
from contextlib import redirect_stderr
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from analysis.sample import sample_cases
from prepare_public import main, prepare
from tests.feed_fixture import game_spec, write_feed


def has_id_key(value):
    if isinstance(value, dict):
        return "id" in value or any(has_id_key(item) for item in value.values())
    if isinstance(value, list):
        return any(has_id_key(item) for item in value)
    return False


def all_keys(value):
    if isinstance(value, dict):
        yield from value
        for item in value.values():
            yield from all_keys(item)
    elif isinstance(value, list):
        for item in value:
            yield from all_keys(item)


class PublicPreparation(unittest.TestCase):
    def test_outputs_are_valid_stable_and_only_contain_public_fields(self):
        with TemporaryDirectory() as tmp:
            temp_root = Path(tmp)
            data_dir = write_feed(
                temp_root / "licensed-data",
                [game_spec("game-a", event="LEC - LEC Versus 2026")],
            )
            output_dir = temp_root / "public-data"
            dataset = {"games": [], "labels": {}, "report": {"included series": 1}}
            card = sample_cases()[0]
            card["pair"] = ["Champion-game-a-6", "Champion-game-a-8"]
            with (
                patch("prepare_public.collect", return_value=dataset) as collect,
                patch("prepare_public.shortlist", return_value=[card]) as shortlist,
            ):
                prepare(data_dir, output_dir=output_dir)
                collect.assert_called_once_with()
                shortlist.assert_called_once_with(dataset, scope=None, local_refs=False)

            drafts_path = output_dir / "drafts.json"
            wide_path = output_dir / "wide.json"
            pairs_path = output_dir / "pairs.json"
            first_bytes = (drafts_path.read_bytes(), wide_path.read_bytes(), pairs_path.read_bytes())
            drafts = json.loads(first_bytes[0])
            wide = json.loads(first_bytes[1])
            pairs = json.loads(first_bytes[2])
            notice = (output_dir / "DATA-NOTICE.md").read_text(encoding="utf-8")
            with (
                patch("prepare_public.collect", return_value=dataset),
                patch("prepare_public.shortlist", return_value=[card]),
            ):
                prepare(data_dir, output_dir=output_dir)
            second_bytes = (drafts_path.read_bytes(), wide_path.read_bytes(), pairs_path.read_bytes())

            self.assertEqual(first_bytes, second_bytes)
            self.assertEqual(drafts["version"], 1)
            self.assertEqual(drafts["events"][0]["split"], "LEC Versus")
            self.assertEqual(wide["version"], 1)
            self.assertEqual(
                pairs,
                {
                    "version": 1,
                    "kind": "public",
                    "cards": [json.loads(json.dumps(card))],
                    "report": dataset["report"],
                },
            )
            self.assertLess(len(first_bytes[2]), 100 * 1024)
            self.assertFalse(any(key in {"match", "series_id", "game_id"} for key in all_keys(pairs)))
            self.assertTrue(set(pairs["cards"][0]["pair"]).issubset(drafts["champions"]))
            self.assertFalse(has_id_key(drafts))
            self.assertFalse(has_id_key(wide))
            self.assertNotIn("{{", notice)
            self.assertIn("Series: 1.", notice)
            self.assertIn("Games: 1 complete drafts.", notice)
            self.assertIn("Skipped: 0 games with a partial draft.", notice)
            self.assertIn("Pair study: 1 studies from LCS 2026 drafts.", notice)
            self.assertEqual(
                {path.name for path in output_dir.iterdir()},
                {"drafts.json", "wide.json", "pairs.json", "DATA-NOTICE.md"},
            )
            forbidden = {".zst", ".jsonl", ".parquet", ".sqlite", ".duckdb"}
            self.assertFalse(any(path.suffix.lower() in forbidden for path in output_dir.iterdir()))

    def test_a_later_game_names_the_champions_closed_by_a_game_outside_the_file(self):
        # Game 2 was played with a missed ban, so it is not a draft in the file.
        # Two of its picks are known champions: game 1 banned them.
        known = {0: "Champion-game-b-6", 1: "Champion-game-b-11"}
        specs = [
            game_spec("game-a", 1, overrides=known),
            game_spec("game-b", 2, undo_actions=[0], winner="red-team"),
            game_spec("game-c", 3),
        ]
        dataset = {"games": [], "labels": {}, "report": {"included series": 1}}
        with TemporaryDirectory() as tmp:
            output_dir = Path(tmp) / "public-data"
            with (
                patch("prepare_public.collect", return_value=dataset),
                patch("prepare_public.shortlist", return_value=[]),
            ):
                prepare(write_feed(Path(tmp) / "licensed-data", specs), output_dir=output_dir)
            drafts = json.loads((output_dir / "drafts.json").read_bytes())

        self.assertEqual([game["n"] for game in drafts["games"]], [1, 3])
        self.assertNotIn("x", drafts["games"][0])
        self.assertEqual(
            {drafts["champions"][index] for index in drafts["games"][1]["x"]},
            set(known.values()),
        )

    def test_command_fails_when_data_environment_variable_is_unset(self):
        with patch.dict(os.environ):
            os.environ.pop("STL_DATA_DIR", None)
            error = StringIO()
            with redirect_stderr(error):
                status = main()
        self.assertNotEqual(status, 0)
        self.assertIn("STL_DATA_DIR", error.getvalue())

    def test_command_fails_when_data_folder_is_inside_the_repository(self):
        repository = Path(__file__).resolve().parents[1]
        with patch.dict(os.environ, {"STL_DATA_DIR": str(repository / "tests")}):
            error = StringIO()
            with redirect_stderr(error):
                status = main()
        self.assertNotEqual(status, 0)
        self.assertIn("inside this repository", error.getvalue())


if __name__ == "__main__":
    unittest.main()