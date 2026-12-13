"""Order and reconcile a local, licensed draft against completed games."""

from __future__ import annotations

import csv
import io
import os
import re
from collections import Counter
from pathlib import Path

import orjson
import zstandard

FORMAT = "ABABABABBAABBABABAAB"
PHASES = ["ban"] * 6 + ["pick"] * 6 + ["ban"] * 4 + ["pick"] * 4
ACTIONS = {"team-picked-character": "pick", "team-banned-character": "ban"}


def check_draft(actions, teams, prior):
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
        if not champ or champ in used or champ in prior:
            raise ValueError("unavailable champion")
        used.add(champ)
    for team, expected in teams.items():
        if {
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
                count = sum(e["type"] in ACTIONS for e in batch["events"])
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
    stack, end, labels, seen = {}, {}, {}, set()
    last_seq = 0
    for batch in envelopes(fn):
        if batch["seriesId"] != sid or batch["sequenceNumber"] <= last_seq:
            raise ValueError("sequence conflict")
        last_seq = batch["sequenceNumber"]
        for event in batch["events"]:
            if event["id"] in seen:
                continue
            seen.add(event["id"])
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
                cid = event["target"]["id"]
                labels[cid] = event["target"]["state"]["name"]
                stack.setdefault(states[0]["id"], []).append(
                    (ACTIONS[kind], event["actor"]["id"], cid)
                )
            if kind == "series-ended-game" and event["includesFullState"]:
                for game in event["seriesState"]["games"]:
                    if game["finished"]:
                        end[game["id"]] = game
    rows = []
    prior = {}
    for number, meta in enumerate(
        sorted(games, key=lambda m: int(m["game_number"])), 1
    ):
        gid = meta["game_id"]
        if int(meta["game_number"]) != number or gid not in end:
            raise ValueError("missing game")
        g = end[gid]
        full = sorted(g["draftActions"], key=lambda a: a["sequenceNumber"])
        if [a["sequenceNumber"] for a in full] != list(range(1, 21)):
            raise ValueError("incomplete action record")
        ordered = [(a["type"], a["drafter"]["id"], a["draftable"]["id"]) for a in full]
        if ordered != stack.get(gid):
            raise ValueError("event and final state disagree")
        teams = {
            t["id"]: [p["character"]["id"] for p in t["players"]] for t in g["teams"]
        }
        if set(teams) != {meta["team1_id"], meta["team2_id"]}:
            raise ValueError("team records disagree")
        first = check_draft(ordered, teams, prior)
        rows.append(
            {
                "series": sid,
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
