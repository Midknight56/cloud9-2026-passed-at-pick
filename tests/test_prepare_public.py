import json
import os
import unittest
from contextlib import redirect_stderr
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from prepare_public import main, prepare
from tests.feed_fixture import game_spec, write_feed


def has_id_key(value):
    if isinstance(value, dict):
        return "id" in value or any(has_id_key(item) for item in value.values())
    if isinstance(value, list):
        return any(has_id_key(item) for item in value)
    return False


class PublicPreparation(unittest.TestCase):
    def test_outputs_are_valid_stable_and_only_contain_public_fields(self):
        with TemporaryDirectory() as tmp:
            temp_root = Path(tmp)
            data_dir = write_feed(
                temp_root / "licensed-data",
                [game_spec("game-a", event="LEC - LEC Versus 2026")],
            )
            output_dir = temp_root / "public-data"
            prepare(data_dir, output_dir=output_dir)

            drafts_path = output_dir / "drafts.json"
            wide_path = output_dir / "wide.json"
            first_bytes = (drafts_path.read_bytes(), wide_path.read_bytes())
            drafts = json.loads(first_bytes[0])
            wide = json.loads(first_bytes[1])
            notice = (output_dir / "DATA-NOTICE.md").read_text(encoding="utf-8")
            prepare(data_dir, output_dir=output_dir)
            second_bytes = (drafts_path.read_bytes(), wide_path.read_bytes())

            self.assertEqual(first_bytes, second_bytes)
            self.assertEqual(drafts["version"], 1)
            self.assertEqual(drafts["events"][0]["split"], "LEC Versus")
            self.assertEqual(wide["version"], 1)
            self.assertFalse(has_id_key(drafts))
            self.assertFalse(has_id_key(wide))
            self.assertNotIn("{{", notice)
            self.assertIn("Series: 1.", notice)
            self.assertIn("Games: 1 complete drafts.", notice)
            self.assertEqual(
                {path.name for path in output_dir.iterdir()},
                {"drafts.json", "wide.json", "DATA-NOTICE.md"},
            )
            forbidden = {".zst", ".jsonl", ".parquet", ".sqlite", ".duckdb"}
            self.assertFalse(any(path.suffix.lower() in forbidden for path in output_dir.iterdir()))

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