"""The ordered draft needs consecutive envelopes, even when later play has gaps."""

import json
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

import zstandard

from analysis.replay import envelopes


class SequenceBoundaries(unittest.TestCase):
    def check(self, numbers, kinds):
        with TemporaryDirectory() as tmp:
            path = Path(tmp) / "case.zst"
            with zstandard.open(path, "wb") as stream:
                for number, kind in zip(numbers, kinds, strict=True):
                    stream.write(
                        json.dumps(
                            {"sequenceNumber": number, "events": [{"type": kind}]}
                        ).encode()
                        + b"\n"
                    )
            return list(envelopes(path))

    def test_cannot_skip_during_a_draft(self):
        with self.assertRaisesRegex(ValueError, "inside draft"):
            self.check(
                [1, 2, 4], ["grid-started-feed", "team-banned-character", "tick"]
            )

    def test_cannot_skip_directly_into_a_draft(self):
        with self.assertRaisesRegex(ValueError, "at draft action"):
            self.check([1, 3], ["grid-started-feed", "team-banned-character"])

    def test_later_gaps_do_not_change_complete_choices(self):
        timeline = ["team-picked-character"] * 20
        result = self.check(
            [*range(1, 21), 29, 30], timeline + ["tick", "series-ended-game"]
        )
        self.assertEqual(len(result), 21)

    def test_decreasing_or_duplicate_sequence(self):
        with self.assertRaisesRegex(ValueError, "regression"):
            self.check([1, 1], ["tick", "tick"])
