"""Prepare compact public draft counts from an authorized local GRID copy."""

import json
import os
import re
import sys
from collections import defaultdict
from pathlib import Path

from analysis.audit import shortlist
from analysis.drafts import load_all
from analysis.replay import collect
from analysis.wide import build_wide


REPOSITORY = Path(__file__).resolve().parent
EVENT_NAME = re.compile(r"^(?P<league>.+?) - (?P<split>.+?) (?P<year>\d{4})$")
NOTICE_PATH = REPOSITORY / "analysis" / "notice-template.md"


def _inside(path, parent):
    try:
        path.relative_to(parent)
    except ValueError:
        return False
    return True


def _data_directory(value, repository):
    if not value:
        raise ValueError("Set STL_DATA_DIR to the licensed starter data folder")
    data_dir = Path(value).expanduser().resolve()
    if _inside(data_dir, repository.resolve()):
        raise ValueError("STL_DATA_DIR must not be inside this repository")
    if not data_dir.is_dir():
        raise ValueError(f"STL_DATA_DIR is not a directory: {data_dir}")
    return data_dir


def _event_info(name):
    match = EVENT_NAME.fullmatch(str(name).strip())
    if match is None:
        raise ValueError(f"Event name does not end in a four digit year: {name}")
    return {
        "name": name,
        "league": match.group("league"),
        "year": int(match.group("year")),
        "split": match.group("split"),
    }


def _public_drafts(games):
    series_dates = {}
    for game in games:
        series_id = game["series_id"]
        series_dates.setdefault(series_id, game["date"])
    series_ids = sorted(series_dates, key=lambda value: (series_dates[value], value))
    series_indexes = {series_id: index for index, series_id in enumerate(series_ids)}

    teams = sorted(
        {
            game[key]
            for game in games
            for key in ("blue_team_name", "red_team_name")
        }
    )
    team_indexes = {team: index for index, team in enumerate(teams)}

    event_names = sorted({game["event"] for game in games})
    events = [_event_info(name) for name in event_names]
    event_indexes = {event["name"]: index for index, event in enumerate(events)}

    champions = sorted(
        {champion for game in games for _, _, champion in game["actions"]}
    )
    champion_indexes = {champion: index for index, champion in enumerate(champions)}
    ordered_games = sorted(
        games,
        key=lambda game: (
            series_indexes[game["series_id"]],
            0 if game["number"] is not None else 1,
            game["number"] if game["number"] is not None else game["started"] or "",
        ),
    )

    compact_games = []
    picked_in_file = defaultdict(set)
    for game in ordered_games:
        sides = {
            game["blue_team_id"]: "b",
            game["red_team_id"]: "r",
        }
        first_pick = next(
            (team_id for team_id, kind, _ in game["actions"] if kind == "pick"),
            None,
        )
        if first_pick not in sides:
            raise ValueError(f"Game in series {game['series_id']} has no first pick side")
        action_sides = "".join(sides[team_id] for team_id, _, _ in game["actions"])
        action_kinds = "".join("b" if kind == "ban" else "p" for _, kind, _ in game["actions"])
        action_champions = [
            champion_indexes[champion] for _, _, champion in game["actions"]
        ]
        winner = (
            team_indexes[game["blue_team_name"]]
            if game["winner"] == game["blue_team_id"]
            else team_indexes[game["red_team_name"]]
            if game["winner"] == game["red_team_id"]
            else -1
        )
        compact_games.append(
            {
                "s": series_indexes[game["series_id"]],
                "n": game["number"],
                "e": event_indexes[game["event"]],
                "d": game["date"],
                "p": game["patch"],
                "b": team_indexes[game["blue_team_name"]],
                "r": team_indexes[game["red_team_name"]],
                "w": winner,
                "f": sides[first_pick],
                "o": action_sides,
                "k": action_kinds,
                "a": action_champions,
            }
        )
        # Champions closed by a played game that is not a complete draft.
        earlier = picked_in_file[game["series_id"]]
        elsewhere = sorted(
            champion_indexes[champion]
            for champion in game["prior"] - earlier
            if champion in champion_indexes
        )
        if elsewhere:
            compact_games[-1]["x"] = elsewhere
        earlier.update(
            champion for _, kind, champion in game["actions"] if kind == "pick"
        )
    return {
        "version": 1,
        "champions": champions,
        "teams": teams,
        "events": events,
        "games": compact_games,
    }


def _write_json(path, value):
    payload = json.dumps(value, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    path.write_bytes(payload)


def _notice_text(series_count, games, pair_count, skipped):
    template = NOTICE_PATH.read_text(encoding="utf-8")
    dates = sorted(game["date"] for game in games if game["date"])
    first = dates[0] if dates else "not available"
    last = dates[-1] if dates else "not available"
    return (
        template.replace("{{SERIES}}", str(series_count))
        .replace("{{GAMES}}", str(len(games)))
        .replace("{{PAIRS}}", str(pair_count))
        .replace("{{SKIPPED}}", str(skipped))
        .replace("{{FIRST}}", first)
        .replace("{{LAST}}", last)
    )


def prepare(data_dir, output_dir=None, repository=None):
    """Prepare compact public files and a filled notice in the output folder."""
    repo = Path(repository).resolve() if repository is not None else REPOSITORY
    data = _data_directory(str(data_dir) if data_dir is not None else "", repo)
    output = Path(output_dir).resolve() if output_dir is not None else repo / "public-data"
    games, report = load_all(data)
    wide = build_wide(games)
    public = _public_drafts(games)
    previous_data_dir = os.environ.get("STL_DATA_DIR")
    os.environ["STL_DATA_DIR"] = str(data)
    try:
        pair_data = collect()
    finally:
        if previous_data_dir is None:
            os.environ.pop("STL_DATA_DIR", None)
        else:
            os.environ["STL_DATA_DIR"] = previous_data_dir
    pairs = {
        "version": 1,
        "kind": "public",
        "cards": shortlist(pair_data, scope=None, local_refs=False),
        "report": pair_data["report"],
    }
    wide["version"] = 1
    pairs_payload = json.dumps(
        pairs, separators=(",", ":"), ensure_ascii=False
    ).encode("utf-8")
    if len(pairs_payload) >= 100 * 1024:
        raise ValueError("Public pair study exceeds 100 KB")

    output.mkdir(parents=True, exist_ok=True)
    _write_json(output / "drafts.json", public)
    _write_json(output / "wide.json", wide)
    (output / "pairs.json").write_bytes(pairs_payload)
    (output / "DATA-NOTICE.md").write_text(
        _notice_text(
            report["series read"] + report["series that failed to read"],
            games,
            len(pairs["cards"]),
            report["skipped games that were not complete"],
        ),
        encoding="utf-8",
        newline="\n",
    )

    team_count = sum(len(scope["teams"]) for scope in wide["scopes"])
    row_count = sum(
        len(team["rows"])
        for scope in wide["scopes"]
        for team in scope["teams"]
    )
    return {
        "series": report["series read"] + report["series that failed to read"],
        "complete drafts": len(games),
        "scopes": len(wide["scopes"]),
        "teams": team_count,
        "rows": row_count,
    }


def main():
    try:
        summary = prepare(os.environ.get("STL_DATA_DIR"))
    except (OSError, ValueError, KeyError) as error:
        print(f"prepare_public: {error}", file=sys.stderr)
        return 2
    print(
        "series={series} complete drafts={complete drafts} scopes={scopes} "
        "teams={teams} rows={rows}".format(**summary)
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())