"""Order and reconcile a local, licensed draft against completed games."""

from __future__ import annotations

import csv
import io
import os
import re
from collections import Counter
from hashlib import sha256
from pathlib import Path

import orjson
import zstandard

FORMAT = "ABABABABBAABBABABAAB"
PHASES = ["ban"] * 6 + ["pick"] * 6 + ["ban"] * 4 + ["pick"] * 4
ACTIONS = {"team-picked-character": "pick", "team-banned-character": "ban"}


def check_draft(actions, teams, prior, *, disabled=()):
    """Require a complete ordered pro draft and reconcile both final rosters."""
    if len(actions) != 20 or len(teams) != 2:
        raise ValueError("incomplete draft")
    first = actions[0][1]
    if first not in teams:
        raise ValueError("invalid drafter")
    second = next(t for t in teams if t != first)
    used = set()
    for (kind, team, champ), order, expected in zip(
        actions, FORMAT, PHASES, strict=True
    ):
        if (kind, team) != (expected, first if order == "A" else second):
            raise ValueError("order conflict")
        if not champ or champ in used or champ in prior or champ in disabled:
            raise ValueError("unavailable champion")
        used.add(champ)
    for team, expected in teams.items():
        if len(expected) != 5 or {
            champ for kind, who, champ in actions if kind == "pick" and who == team
        } != set(expected):
            raise ValueError("final roster disagreement")
    return first


def folder():
    path = os.environ.get("STL_DATA_DIR")
    if not path:
        raise ValueError("Set STL_DATA_DIR to the licensed starter.")
    root = Path(path).resolve()
    if root.is_relative_to(Path(__file__).resolve().parents[1]):
        raise ValueError("Keep match files outside this project.")
    return root


def table(path):
    with (folder() / path).open(encoding="utf-8-sig", newline="") as src:
        yield from csv.DictReader(src)


def envelopes(file):
    with file.open("rb") as raw, zstandard.ZstdDecompressor().stream_reader(raw) as z:
        header = re.compile(rb'"sequenceNumber"\s*:\s*(\d+)')
        previous = 0
        in_draft = 0
        action_ids = set()
        for line in io.BufferedReader(z, 1 << 19):
            number = header.search(line, 0, 500)
            if not number or int(number[1]) <= previous:
                raise ValueError("sequence regression")
            current = int(number[1])
            gap = current != previous + 1
            previous = current
            if gap and in_draft:
                raise ValueError("gap inside draft")
            if any(
                m in line
                for m in (
                    b"picked-character",
                    b"banned-character",
                    b"ended-game",
                    b"!started-game",
                    b"started-feed",
                    b"ended-feed",
                )
            ):
                batch = orjson.loads(line)
                count = 0
                for event in batch["events"]:
                    if event["type"] not in ACTIONS:
                        continue
                    # A retransmission must not move the next draft boundary.
                    if "id" in event:
                        if event["id"] in action_ids:
                            continue
                        action_ids.add(event["id"])
                    count += 1
                if gap and count:
                    raise ValueError("gap at draft action")
                in_draft = (in_draft + count) % 20
                yield batch


def load_series(source, games):
    sid = source["series_id"]
    if (
        sid == "2885343"
        or not games
        or any(
            g["session_valid"] != "True"
            or g["session"] != "1"
            or g["finished"] != "True"
            or not g["patch"]
            for g in games
        )
    ):
        raise ValueError("unverified game or session")
    fn = (folder() / source["file"]).resolve()
    if not fn.is_relative_to(folder()):
        raise ValueError("source path")
    games = sorted(games, key=lambda m: int(m["game_number"]))
    expected_games = [g["game_id"] for g in games]
    if not all(expected_games) or len(set(expected_games)) != len(games) or len(games) > 5:
        raise ValueError("invalid game list")
    stack, end, labels, seen = {}, {}, {}, {}
    last_seq = 0
    for batch in envelopes(fn):
        if batch["seriesId"] != sid or batch["sequenceNumber"] <= last_seq:
            raise ValueError("sequence conflict")
        last_seq = batch["sequenceNumber"]
        for event in batch["events"]:
            # Compare the entire event without retaining every full state in memory.
            event_id = event.get("id")
            if not event_id:
                raise ValueError("missing event ID")
            digest = sha256(orjson.dumps(event, option=orjson.OPT_SORT_KEYS)).digest()
            if event_id in seen:
                if seen[event_id] != digest:
                    raise ValueError("conflicting event ID")
                continue
            seen[event_id] = digest
            kind = event["type"]
            if kind in (
                "team-!picked-character",
                "team-!banned-character",
                "series-!started-game",
                "series-!ended-game",
            ):
                raise ValueError("draft reversal")
            if kind in ACTIONS:
                states = [
                    g for g in event["seriesState"]["games"] if g.get("draftActions")
                ]
                if len(states) != 1:
                    raise ValueError("unresolved game")
                gid = states[0]["id"]
                # Only the next unfinished game may contribute new draft actions.
                if len(end) >= len(games) or gid != expected_games[len(end)]:
                    raise ValueError("draft actions out of game order")
                cid = event["target"]["id"]
                labels[cid] = event["target"]["state"]["name"]
                stack.setdefault(gid, []).append(
                    (ACTIONS[kind], event["actor"]["id"], cid)
                )
            if kind == "series-ended-game" and event["includesFullState"]:
                for game in event["seriesState"]["games"]:
                    if game["finished"]:
                        gid = game["id"]
                        # Later snapshots can include games that already finished.
                        if gid not in end and (
                            len(end) >= len(games)
                            or gid != expected_games[len(end)]
                            or len(stack.get(gid, ())) != 20
                        ):
                            raise ValueError("game finished out of order")
                        end[gid] = game
    if list(stack) != expected_games or set(end) != set(expected_games):
        raise ValueError("metadata and draft games disagree")
    rows = []
    prior = {}
    for number, meta in enumerate(games, 1):
        gid = meta["game_id"]
        if int(meta["game_number"]) != number:
            raise ValueError("missing game")
        g = end[gid]
        full = sorted(g["draftActions"], key=lambda a: a["sequenceNumber"])
        if [a["sequenceNumber"] for a in full] != list(range(1, 21)):
            raise ValueError("incomplete action record")
        ordered = [(a["type"], a["drafter"]["id"], a["draftable"]["id"]) for a in full]
        if ordered != stack.get(gid):
            raise ValueError("event and final state disagree")
        if len(g["teams"]) != 2 or any(len(t["players"]) != 5 for t in g["teams"]):
            raise ValueError("invalid roster size")
        players = {p.get("id") for t in g["teams"] for p in t["players"]}
        if len(players) != 10 or not all(players):
            raise ValueError("invalid player IDs")
        teams = {
            t["id"]: [p["character"]["id"] for p in t["players"]] for t in g["teams"]
        }
        if set(teams) != {meta["team1_id"], meta["team2_id"]}:
            raise ValueError("team records disagree")
        first = check_draft(ordered, teams, prior)
        rows.append(
            {
                "series": sid,
                "game_id": gid,
                "number": number,
                "date": meta["started_at"][:10],
                "event": source["event"],
                "patch": meta["patch"],
                "order": ordered,
                "prior": prior.copy(),
                "first": first,
                "teams": {
                    t["id"]: {
                        "roster": sorted(p["id"] for p in t["players"]),
                        "name": t["name"],
                        "side": t["side"],
                    }
                    for t in g["teams"]
                },
            }
        )
        for typ, team, cid in ordered:
            if typ == "pick":
                prior[cid] = [number, team]
    return rows, labels


def collect():
    games = {}
    for m in table("meta/games.csv"):
        if m["title"] == "lol":
            games.setdefault(m["series_id"], []).append(m)
    report = Counter()
    series, names = [], {}
    for s in table("lol/series.csv"):
        if not s["event"].startswith("LCS - Split ") or "2026" not in s["event"]:
            report["outside target competition"] += 1
            continue
        try:
            rows, champions = load_series(s, games.get(s["series_id"], []))
        except ValueError as exc:
            report[str(exc)] += 1
            continue
        names.update(champions)
        series.extend(rows)
        report["included series"] += 1
    return {"games": series, "labels": names, "report": dict(report)}
