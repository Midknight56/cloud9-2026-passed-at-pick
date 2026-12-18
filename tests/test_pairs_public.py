import json
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
PAIRS_PATH = ROOT / "public-data" / "pairs.json"
DRAFTS_PATH = ROOT / "public-data" / "drafts.json"


def keys(value):
    if isinstance(value, dict):
        yield from value
        for item in value.values():
            yield from keys(item)
    elif isinstance(value, list):
        for item in value:
            yield from keys(item)


@unittest.skipUnless(PAIRS_PATH.is_file(), "public pair file is not prepared")
class PublicPairs(unittest.TestCase):
    def test_public_pairs_are_compact_and_reference_known_champions(self):
        content = PAIRS_PATH.read_bytes()
        pairs = json.loads(content)
        drafts = json.loads(DRAFTS_PATH.read_bytes())
        self.assertEqual(pairs["version"], 1)
        self.assertEqual(pairs["kind"], "public")
        self.assertLess(len(content), 100 * 1024)
        self.assertGreaterEqual(len(pairs["cards"]), 7)
        self.assertTrue({"match", "series_id", "game_id"}.isdisjoint(keys(pairs)))
        champions = set(drafts["champions"])
        for card in pairs["cards"]:
            self.assertEqual(len(card["pair"]), 2)
            self.assertTrue(set(card["pair"]).issubset(champions))


if __name__ == "__main__":
    unittest.main()