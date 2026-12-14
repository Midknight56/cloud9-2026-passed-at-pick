"""Replay only invented events, including retransmissions and bad final states."""

import json
import unittest
from copy import deepcopy
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

import zstandard

from analysis import replay


SOURCE = {"series_id": "sample", "file": "sample.zst", "event": "Practice"}


def game(number):
    gid = f"g{number}"
    meta = {
        "game_id": gid, "game_number": str(number), "session_valid": "True",
        "session": "1", "finished": "True", "patch": "Practice",
        "started_at": "2026-04-02", "team1_id": "A", "team2_id": "B",
    }
    actions, events = [], []
    players = {"A": [], "B": []}
    for i, (kind, actor) in enumerate(zip(replay.PHASES, replay.FORMAT, strict=True)):
        champion = f"{gid}-{i}"
        actions.append({
            "sequenceNumber": i + 1, "type": kind,
            "drafter": {"id": actor}, "draftable": {"id": champion},
        })
        if kind == "pick":
            players[actor].append({
                "id": actor + str(len(players[actor])), "character": {"id": champion}
            })
        events.append({
            "id": f"{gid}-event-{i}",
            "type": "team-picked-character" if kind == "pick" else "team-banned-character",
            "actor": {"id": actor},
            "target": {"id": champion, "state": {"name": champion}},
            "seriesState": {"games": [{"id": gid, "draftActions": [actions[-1]]}]},
        })
    final = {
        "id": gid, "finished": True, "draftActions": actions,
        "teams": [
            {"id": t, "name": t, "players": players[t], "side": side}
            for t, side in (("A", "red"), ("B", "blue"))
        ],
    }
    events.append({
        "id": gid + "-end", "type": "series-ended-game", "includesFullState": True,
        "seriesState": {"games": [final]},
    })
    return meta, events, final


def read(games, events):
    with TemporaryDirectory() as tmp, patch.object(replay, "folder", return_value=Path(tmp)):
        with zstandard.open(Path(tmp) / SOURCE["file"], "wb") as output:
            for i, event in enumerate(events, 1):
                # A later gameplay gap is fine once all 20 distinct actions arrived.
                number = i + int(event["type"] == "series-ended-game" and i == len(events))
                batch = {"seriesId": "sample", "sequenceNumber": number, "events": [event]}
                output.write(json.dumps(batch).encode() + b"\n")
        return replay.load_series(SOURCE, games)[0]


class SeriesIntegrity(unittest.TestCase):
    def test_exact_retransmission_keeps_order_and_history(self):
        first, events, _ = game(1)
        second, later, _ = game(2)
        events.insert(1, deepcopy(events[0]))
        rows = read([second, first], events + later)
        self.assertEqual([r["number"] for r in rows], [1, 2])
        self.assertEqual(
            [(r["series"], r["game_id"], r["date"]) for r in rows],
            [("sample", "g1", "2026-04-02"), ("sample", "g2", "2026-04-02")],
        )
        self.assertEqual(len(rows[1]["prior"]), 10)
        self.assertEqual(rows[0]["first"], "A")

    def test_same_event_id_with_different_ban_is_a_conflict(self):
        meta, events, _ = game(1)
        conflict = deepcopy(events[0])
        conflict["target"]["id"] = "changed"
        events.insert(1, conflict)
        with self.assertRaisesRegex(ValueError, "conflicting event ID"):
            read([meta], events)

    def test_complete_game_blocks_cannot_interleave(self):
        first, events, _ = game(1)
        second, later, _ = game(2)
        for stream in (
            events[:1] + later + events[1:],
            events[:-1] + later[:1] + events[-1:] + later[1:],
            events[:-2] + events[-1:] + events[-2:-1] + later,
        ):
            with self.subTest(event=stream[1]["id"]), self.assertRaisesRegex(ValueError, "game"):
                read([first, second], stream)

    def test_retransmission_during_the_next_game_does_not_reopen_a_game(self):
        first, events, final = game(1)
        second, later, _ = game(2)
        later.insert(1, deepcopy(events[0]))
        later[-1]["seriesState"]["games"].insert(0, deepcopy(final))
        rows = read([first, second], events + later)
        self.assertEqual([len(row["order"]) for row in rows], [20, 20])

    def test_metadata_must_match_every_draft_and_completion_in_order(self):
        first, events, _ = game(1)
        second, later, _ = game(2)
        for metadata, stream in (
            ([first], events + later),
            ([first, second], events),
            ([first, second], events + later[:-1]),
            ([first, second], events + later[-1:]),
            ([first, second], later + events),
            ([first, first], events),
        ):
            with self.subTest(count=len(stream)), self.assertRaisesRegex(ValueError, "game"):
                read(metadata, stream)

    def test_repeated_or_missing_player_ids_are_rejected(self):
        for replacement in ("A0", "B0", ""):
            meta, events, final = game(1)
            final["teams"][0]["players"][-1]["id"] = replacement
            with self.subTest(player=replacement), self.assertRaisesRegex(ValueError, "player IDs"):
                read([meta], events)

    def test_an_extra_slot_does_not_disappear_during_set_comparison(self):
        meta, events, final = game(1)
        lineup = final["teams"][0]["players"]
        lineup.append(deepcopy(lineup[0]))
        with self.assertRaisesRegex(ValueError, "roster size"):
            read([meta], events)
