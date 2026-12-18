"""Invented drafts and series only. Exercise chronology, audit and withdrawal."""
import json
import os
import unittest
from datetime import datetime, timezone
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from unittest.mock import patch

from analysis.audit import CATEGORIES, classify, report
from analysis.replay import check_draft
from analysis.sample import sample_cases
import serve
from serve import scope_allowed
from test_replay_integrity import game, read


class Production(unittest.TestCase):
    def test_red_first_five_games_and_disables(self):
        series = [game(i) for i in range(1, 6)]
        rows = read([m for m, _, _ in series], [e for _, events, _ in series for e in events])
        self.assertEqual([len(r["prior"]) for r in rows], [0, 10, 20, 30, 40])
        last = rows[-1]
        self.assertEqual(last["teams"][last["first"]]["side"], "red")
        self.assertEqual(classify(last, "A", "g4-6"), ("prior", "Game 4 · Own team"))
        self.assertEqual(classify(last, "B", "g4-6"), ("prior", "Game 4 · Rival"))
        actions = last["order"]
        lineups = {t: [c for k, a, c in actions if a == t and k == "pick"] for t in "AB"}
        self.assertEqual(check_draft(actions, lineups, last["prior"], disabled=["other"]), "A")
        for champ in ("g5-6", "g5-8", "g5-0"):
            with self.assertRaisesRegex(ValueError, "unavailable"):
                check_draft(actions, lineups, last["prior"], disabled=[champ])
        with self.assertRaisesRegex(ValueError, "roster"):
            check_draft(actions, {**lineups, "A": lineups["B"]}, last["prior"])

    def test_ticket_breakdown_and_shared_openings(self):
        first, second = sample_cases()
        overall, opening, later = first["scopes"]
        for counter, expected in zip(overall["counts"], [(4, 1, 3, 0, 2, 0), (0, 1, 1, 0, 4, 4)]):
            self.assertEqual(tuple(counter[k] for k in CATEGORIES), expected)
        for group, open_counts in [(opening, [1, 3]), (later, [1, 5])]:
            self.assertEqual(sum(group["common"].values()), 1)
            self.assertEqual([c["open"] for c in group["counts"]], open_counts)
            self.assertEqual(group["games"], 5)
        self.assertEqual(first["rows"][0]["outcomes"][1], ("passed", "Selected later"))
        self.assertEqual(second["rows"][0]["outcomes"][1], ("passed", "Rival took later"))

    def test_strict_confidence_and_ties(self):
        def row(series, reverse=False):
            choices = [("selected", "Opening"), ("passed", "Unused")]
            return {"s": series, "independent": True, "outcomes": choices[::-1] if reverse else choices}

        good = [row(i % 3) for i in range(10)]
        self.assertTrue(report(good)["robust"])
        self.assertFalse(report(good[:9])["robust"])
        self.assertFalse(report([])["robust"])
        self.assertFalse(report(good + [row(i, True) for i in range(10)])["robust"])
        # The lead disappears without a single series.
        self.assertFalse(report(good + [row(i, True) for i in range(3, 9)])["robust"])
        one_extra = [row(i) for i in range(12)]
        one_extra[-1]["independent"] = False
        self.assertFalse(report(one_extra)["robust"])

    def test_loopback_restricted_headers_and_withdrawal(self):
        class ProbeServer(ThreadingHTTPServer):
            def serve_forever(instance):
                runner = Thread(target=super().serve_forever)
                runner.start()
                try:
                    for expected in ("historical", "practice"):
                        for path in ("/status", "/cases"):
                            with self.subTest(path=path, expected=expected):
                                conn = HTTPConnection(*instance.server_address, timeout=3)
                                try:
                                    conn.request("GET", path, headers={"Host": "127.0.0.1:0"})
                                    res = conn.getresponse()
                                    self.assertEqual(res.status, 200)
                                    self.assertIn("no-store", res.headers["Cache-Control"])
                                    self.assertEqual(json.loads(res.read())["kind"], expected)
                                finally:
                                    conn.close()
                        source.with_suffix(".stop").touch(exist_ok=True)
                finally:
                    instance.shutdown()
                    runner.join()

        with TemporaryDirectory() as tmp:
            source = Path(tmp) / "synthetic.json"
            source.write_text(json.dumps({"kind": "historical", "cards": sample_cases()}))
            with (
                patch.object(serve, "ThreadingHTTPServer", ProbeServer),
                patch.object(serve, "scope_allowed", return_value=True),
                patch("sys.argv", ["serve.py", "--source", str(source), "--fixture", "--port", "0"]),
            ):
                serve.run()

    def test_environment_withdrawal(self):
        with patch.dict(os.environ, STL_STOP="1"):
            self.assertFalse(scope_allowed(datetime(2026, 11, 30, tzinfo=timezone.utc)))
