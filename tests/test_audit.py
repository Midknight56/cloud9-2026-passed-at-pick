import unittest
from datetime import datetime, timezone
from pathlib import Path
from tempfile import TemporaryDirectory

from analysis.sample import sample_cases
from serve import outside, payload, scope_allowed


class ReleaseGate(unittest.TestCase):
    def test_deadline(self):
        self.assertTrue(
            scope_allowed(datetime(2027, 2, 3, 22, 59, 59, tzinfo=timezone.utc))
        )
        self.assertFalse(
            scope_allowed(datetime(2027, 2, 3, 23, 0, tzinfo=timezone.utc))
        )
        with self.assertRaises(ValueError):
            outside("web/study.json")

    def test_withdrawal(self):
        from unittest.mock import patch

        with (
            TemporaryDirectory() as tmp,
            patch("serve.scope_allowed", return_value=True),
        ):
            case = Path(tmp) / "example.json"
            case.write_bytes(b"first")
            self.assertEqual(payload(case, b"fallback"), b"first")
            case.with_suffix(".stop").touch()
            self.assertEqual(payload(case, b"fallback"), b"fallback")
        self.assertEqual(payload(None, b"fixture"), b"fixture")


from analysis.audit import classify, report
from analysis.replay import FORMAT, PHASES, check_draft


class Draft(unittest.TestCase):
    def setUp(self):
        self.a = [
            (kind, actor, str(i)) for i, (kind, actor) in enumerate(zip(PHASES, FORMAT))
        ]
        self.teams = {
            k: [c for typ, who, c in self.a if typ == "pick" and who == k] for k in "AB"
        }
        self.g = {"first": "A", "order": self.a, "prior": {"prev": [1, "B"]}}

    def test_replay(self):
        self.assertEqual(check_draft(self.a, self.teams, set()), "A")
        for actions, prior in (
            (self.a, {"7"}),
            (self.a[::-1], set()),
            (self.a[:-1], set()),
            ([self.a[0]] + self.a[:-1], set()),
        ):
            with self.assertRaises(ValueError):
                check_draft(actions, self.teams, prior)

    def test_actions(self):
        for champ, expected in (
            ("prev", "prior"),
            ("1", "own"),
            ("0", "rival"),
            ("6", "taken"),
            ("7", "selected"),
            ("8", "selected"),
            ("9", "passed"),
            ("12", "passed"),
            ("17", "passed"),
            ("unseen", "unknown"),
        ):
            self.assertEqual(classify(self.g, "B", champ)[0], expected)
        self.assertEqual(
            classify({**self.g, "eligible": ["unseen"]}, "B", "unseen"),
            ("passed", "Unused"),
        )
        self.assertEqual(classify(self.g, "A", "7"), ("passed", "Rival took later"))

    def test_co_selection(self):
        rows = [
            {
                "s": i,
                "independent": True,
                "outcomes": [("selected", "1"), ("selected", "2")],
            }
            for i in range(30)
        ]
        result = report(rows)
        self.assertEqual(result["common"]["both"], 30)
        self.assertFalse(result["robust"])

    def test_case(self):
        cards = sample_cases()
        self.assertEqual(len(cards), 2)
        for case in cards:
            a, b = case["scopes"][0]["counts"]
            self.assertEqual(
                (a["selected"], a["open"], b["selected"], b["open"]), (2, 2, 4, 8)
            )
            self.assertFalse(case["scopes"][0]["robust"])

    def test_leave_out_and_bias(self):
        rows = [
            {
                "s": i,
                "independent": True,
                "outcomes": [("selected", "1"), ("passed", "2")],
            }
            for i in range(15)
        ]
        self.assertTrue(report(rows)["robust"])
        rows[-1]["independent"] = False
        self.assertFalse(report(rows)["robust"])
        for r in rows:
            r["s"] = 1
        self.assertFalse(report(rows)["robust"])
