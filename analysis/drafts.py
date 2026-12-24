"""Read and reconcile draft actions from GRID series feeds."""

import csv
import io
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from datetime import date
from pathlib import Path

import orjson
import zstandard


INTERESTING = (
    b"picked-character",
    b"banned-character",
    b"started-game",
    b"team-won-game",
    b"grid-started-feed",
)


# The feed holds one LTA South game of 2 February 2025 under a placeholder name. Its five players
# are the five of LEVIATÁN, and the public result of that day is Isurus 1, LEVIATÁN 0.
PLACEHOLDER_TEAMS = {"TBD-1": "LEVIATÁN"}


def _text(value):
    if value is None or value == "":
        return None
    return str(value)


def _update_team(teams, team_id, state):
    if team_id is None:
        return
    team_id = str(team_id)
    current = teams.setdefault(team_id, {"name": None, "side": None})
    name = _text(state.get("name"))
    side = _text(state.get("side"))
    if name:
        current["name"] = name
    # A feed event can carry "none" before the sides are set. Keep only real sides.
    if side and side.casefold() in ("blue", "red"):
        current["side"] = side.casefold()


def _new_game(gid):
    return {
        "gid": gid,
        "number": None,
        "patch": None,
        "started": None,
        "teams": {},
        "actions": [],
        "winner": None,
        "_action_ids": [],
        "_seen_event_ids": set(),
    }


def _series_game_id(event):
    games = event.get("seriesState", {}).get("games", [])
    if not games:
        return None
    return _text(games[-1].get("id"))


def _number(value):
    if value is None or value == "":
        return None
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def read_series(path):
    """Return the reconciled games from one compressed GRID feed file."""
    games = {}
    removed = set()
    source = Path(path)

    with source.open("rb") as compressed:
        decompressor = zstandard.ZstdDecompressor()
        with decompressor.stream_reader(compressed) as reader:
            with io.BufferedReader(reader) as lines:
                for raw in lines:
                    if not any(token in raw for token in INTERESTING):
                        continue
                    envelope = orjson.loads(raw)
                    occurred_at = envelope.get("occurredAt")
                    for event in envelope.get("events", []):
                        event_type = event.get("type")
                        target = event.get("target") or {}
                        target_state = target.get("state") or {}

                        if event_type == "grid-started-feed":
                            continue

                        if event_type == "series-started-game":
                            gid = _text(target.get("id"))
                            if gid is None:
                                continue
                            if gid in removed:
                                removed.remove(gid)
                                games[gid] = _new_game(gid)
                            game = games.setdefault(gid, _new_game(gid))
                            number = _number(target_state.get("sequenceNumber"))
                            if number is not None:
                                game["number"] = number
                            title_version = target_state.get("titleVersion") or {}
                            patch = _text(title_version.get("name"))
                            if patch:
                                game["patch"] = patch
                            start = _text(occurred_at)
                            if start:
                                game["started"] = start
                            for team in target_state.get("teams", []):
                                _update_team(game["teams"], team.get("id"), team)
                            continue

                        if event_type == "series-!started-game":
                            gid = _text(target.get("id"))
                            if gid is not None:
                                games.pop(gid, None)
                                removed.add(gid)
                            continue

                        if event_type in (
                            "team-picked-character",
                            "team-banned-character",
                            "team-!picked-character",
                            "team-!banned-character",
                        ):
                            gid = _series_game_id(event)
                            if gid is None or gid in removed:
                                continue
                            game = games.setdefault(gid, _new_game(gid))
                            actor = event.get("actor") or {}
                            actor_state = actor.get("state") or {}
                            team_id = _text(actor.get("id"))
                            _update_team(game["teams"], team_id, actor_state)
                            event_id = _text(event.get("id"))
                            if event_id and event_id in game["_seen_event_ids"]:
                                continue
                            if event_id:
                                game["_seen_event_ids"].add(event_id)

                            champion = _text(target_state.get("name"))
                            if champion is None:
                                continue
                            kind = "pick" if "picked-character" in event_type else "ban"
                            if event_type.startswith("team-!"):
                                for index in range(len(game["actions"]) - 1, -1, -1):
                                    action = game["actions"][index]
                                    if action == [team_id, kind, champion]:
                                        game["actions"].pop(index)
                                        game["_action_ids"].pop(index)
                                        break
                            else:
                                action = [team_id, kind, champion]
                                if action not in game["actions"]:
                                    game["actions"].append(action)
                                    game["_action_ids"].append(event_id)
                            continue

                        if event_type == "team-won-game":
                            gid = _text(target.get("id"))
                            if gid is None or gid in removed:
                                continue
                            game = games.setdefault(gid, _new_game(gid))
                            winner = _text((event.get("actor") or {}).get("id"))
                            if winner:
                                game["winner"] = winner

    reconciled = []
    for game in games.values():
        game.pop("_action_ids", None)
        game.pop("_seen_event_ids", None)
        reconciled.append(game)
    return {"games": reconciled}


def _read_series_worker(path):
    return read_series(path)


def _scheduled_date(value):
    if not value:
        return ""
    text = str(value)
    try:
        if "T" in text:
            return date.fromisoformat(text.partition("T")[0]).isoformat()
        return date.fromisoformat(text[:10]).isoformat()
    except ValueError:
        return text[:10]


def _series_sort_key(row):
    return _scheduled_date(row.get("scheduled_start")), str(row.get("series_id", ""))


def _game_sort_key(game):
    number = game.get("number")
    if number is not None:
        return 0, number
    return 1, game.get("started") or ""


def _team_sides(game):
    sided = {
        team_id: team
        for team_id, team in game["teams"].items()
        if team.get("side")
    }
    if len(sided) == 1 and len(game["teams"]) == 2:
        # One side is known, so the other team has the opposite side.
        (known_id, known), = sided.items()
        other_id = next(team_id for team_id in game["teams"] if team_id != known_id)
        sided[other_id] = {**game["teams"][other_id], "side": "red" if known["side"] == "blue" else "blue"}
    if len(sided) != 2:
        return None
    blue = [team_id for team_id, team in sided.items() if team["side"] == "blue"]
    red = [team_id for team_id, team in sided.items() if team["side"] == "red"]
    if len(blue) != 1 or len(red) != 1:
        return None
    return blue[0], red[0]


def _resolve_feed(data_root, value):
    feed = Path(value)
    if not feed.is_absolute():
        feed = data_root / feed
    feed = feed.resolve()
    root = data_root.resolve()
    if feed != root and root not in feed.parents:
        raise ValueError("Series feed path is outside STL_DATA_DIR")
    return feed


def _use_real_teams(games):
    """Give a game that stands under a placeholder name to its real team."""
    sides = ("blue", "red")
    ids = {game[f"{side}_team_name"]: game[f"{side}_team_id"] for game in games for side in sides}
    for game in games:
        for side in sides:
            real = PLACEHOLDER_TEAMS.get(game[f"{side}_team_name"])
            if real not in ids:
                continue
            old, new = game[f"{side}_team_id"], ids[real]
            game[f"{side}_team_id"], game[f"{side}_team_name"] = new, real
            game["actions"] = [
                (new if team == old else team, kind, champion)
                for team, kind, champion in game["actions"]
            ]
            if game["winner"] == old:
                game["winner"] = new


def load_all(data_dir, progress=None):
    """Load complete, sided drafts and their same-series Fearless history."""
    root = Path(data_dir).resolve()
    index_path = root / "lol" / "series.csv"
    with index_path.open("r", newline="", encoding="utf-8-sig") as file:
        series_rows = sorted(csv.DictReader(file), key=_series_sort_key)

    report = Counter(
        {
            "series read": 0,
            "games seen": 0,
            "complete drafts": 0,
            "skipped games that were not complete": 0,
            "series that failed to read": 0,
            "no sides": 0,
        }
    )
    if not series_rows:
        return [], report

    feeds = []
    for row in series_rows:
        try:
            feeds.append(_resolve_feed(root, row["file"]))
        except (KeyError, TypeError, ValueError):
            feeds.append(None)

    worker_count = min(6, len(series_rows))
    loaded = []
    with ProcessPoolExecutor(max_workers=worker_count) as executor:
        futures = [
            executor.submit(_read_series_worker, str(feed)) if feed is not None else None
            for feed in feeds
        ]
        for index, (row, future) in enumerate(zip(series_rows, futures)):
            if future is None:
                report["series that failed to read"] += 1
                loaded.append((row, None))
            else:
                try:
                    result = future.result()
                except Exception:
                    report["series that failed to read"] += 1
                    loaded.append((row, None))
                else:
                    report["series read"] += 1
                    loaded.append((row, result))
            if progress is not None:
                progress(index + 1, len(series_rows))

    complete = []
    for row, result in loaded:
        if result is None:
            continue
        series_id = str(row.get("series_id", ""))
        event_name = row.get("event", "")
        scheduled = _scheduled_date(row.get("scheduled_start"))
        earlier_picks = set()
        for raw_game in sorted(result["games"], key=_game_sort_key):
            report["games seen"] += 1
            actions = raw_game["actions"]
            if len(actions) != 20:
                report["skipped games that were not complete"] += 1
                # A played game with a missed ban still closes its picks (Fearless).
                # A draft without a winner was stopped, so it closes nothing.
                if raw_game["winner"]:
                    earlier_picks.update(
                        champion for _, kind, champion in actions if kind == "pick"
                    )
                continue
            sides = _team_sides(raw_game)
            if sides is None:
                report["no sides"] += 1
                # The picks still close those champions for later games (Fearless).
                earlier_picks.update(
                    champion for _, kind, champion in actions if kind == "pick"
                )
                continue

            blue_id, red_id = sides
            teams = raw_game["teams"]
            game = {
                "series_id": series_id,
                "event": event_name,
                "date": scheduled,
                "number": raw_game["number"],
                "started": raw_game["started"],
                "patch": raw_game["patch"],
                "blue_team_id": blue_id,
                "blue_team_name": teams[blue_id].get("name") or blue_id,
                "red_team_id": red_id,
                "red_team_name": teams[red_id].get("name") or red_id,
                "winner": raw_game["winner"],
                "actions": actions,
                "prior": set(earlier_picks),
            }
            complete.append(game)
            report["complete drafts"] += 1
            earlier_picks.update(
                champion for _, kind, champion in actions if kind == "pick"
            )

    _use_real_teams(complete)
    return complete, report
