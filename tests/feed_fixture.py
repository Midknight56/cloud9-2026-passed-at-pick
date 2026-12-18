"""Write small GRID shaped feeds for tests without retaining source data."""

import csv
from collections import defaultdict
from pathlib import Path

import orjson
import zstandard


def draft_actions(gid, blue_id="blue-team", red_id="red-team", overrides=None):
    overrides = overrides or {}
    actions = []
    teams_by_position = (
        blue_id,
        red_id,
        blue_id,
        red_id,
        blue_id,
        red_id,
        blue_id,
        red_id,
        red_id,
        blue_id,
        blue_id,
        red_id,
        red_id,
        blue_id,
        red_id,
        blue_id,
        red_id,
        blue_id,
        blue_id,
        red_id,
    )
    for position in range(20):
        kind = "ban" if position < 6 or 12 <= position < 16 else "pick"
        team_id = teams_by_position[position]
        champion = overrides.get(position, f"Champion-{gid}-{position}")
        actions.append((team_id, kind, champion))
    return actions


def game_spec(
    gid,
    number=1,
    *,
    series_id="series-1",
    event="LCS - Split 1 2026",
    scheduled_start="2026-01-24T12:00:00Z",
    patch="16.1",
    blue_id="blue-team",
    red_id="red-team",
    blue_name="Team Azure",
    red_name="Team Cinder",
    sides=("blue", "red"),
    actions=None,
    overrides=None,
    start_first=True,
    undo_actions=(),
    undo_start=False,
    winner=None,
):
    teams = [
        {"id": blue_id, "name": blue_name, "side": sides[0]},
        {"id": red_id, "name": red_name, "side": sides[1]},
    ]
    return {
        "gid": gid,
        "number": number,
        "patch": patch,
        "started": scheduled_start,
        "series_id": series_id,
        "event": event,
        "scheduled_start": scheduled_start,
        "teams": teams,
        "actions": actions if actions is not None else draft_actions(
            gid, blue_id, red_id, overrides
        ),
        "start_first": start_first,
        "undo_actions": list(undo_actions),
        "undo_start": undo_start,
        "winner": winner,
    }


def write_feed(directory, game_specs):
    """Write one compressed feed per series and its ``lol/series.csv`` index."""
    root = Path(directory)
    lol = root / "lol"
    lol.mkdir(parents=True, exist_ok=True)

    grouped = defaultdict(list)
    for spec in game_specs:
        grouped[spec["series_id"]].append(spec)

    rows = []
    for series_id, specs in grouped.items():
        filename = f"events_{series_id}_grid.jsonl.zst"
        relative_file = Path("lol") / filename
        rows.append(
            {
                "series_id": series_id,
                "event": specs[0]["event"],
                "stage": "Split 1",
                "scheduled_start": specs[0]["scheduled_start"],
                "teams": "Team Azure,Team Cinder",
                "file": relative_file.as_posix(),
            }
        )

        sequence = 0

        def append_event(stream, spec, event_type, *, occurred_at=None, actor=None,
                         target=None, series_state=None):
            nonlocal sequence
            sequence += 1
            envelope = {
                "id": f"envelope-{series_id}-{sequence}",
                "correlationId": f"correlation-{series_id}",
                "occurredAt": occurred_at or spec["started"],
                "seriesId": series_id,
                "sequenceNumber": sequence,
                "events": [
                    {
                        "type": event_type,
                        "id": f"event-{series_id}-{sequence}",
                        "actor": actor or {},
                        "target": target or {},
                        "seriesState": series_state or {},
                    }
                ],
            }
            stream.write(orjson.dumps(envelope) + b"\n")

        with zstandard.open(lol / filename, "wb") as stream:
            append_event(stream, specs[0], "grid-started-feed")
            for spec in specs:
                if spec["start_first"]:
                    _started_event(append_event, stream, spec)
                for action_index, action in enumerate(spec["actions"]):
                    _action_event(append_event, stream, spec, action)
                    if action_index in spec["undo_actions"]:
                        _action_event(append_event, stream, spec, action, undone=True)
                if not spec["start_first"]:
                    _started_event(append_event, stream, spec)
                if spec["winner"] is not None:
                    append_event(
                        stream,
                        spec,
                        "team-won-game",
                        actor={"id": spec["winner"]},
                        target={"id": spec["gid"]},
                    )
                if spec["undo_start"]:
                    append_event(
                        stream,
                        spec,
                        "series-!started-game",
                        target={"id": spec["gid"]},
                    )

    with (lol / "series.csv").open("w", newline="", encoding="utf-8") as file:
        writer = csv.DictWriter(
            file,
            fieldnames=[
                "series_id",
                "event",
                "stage",
                "scheduled_start",
                "teams",
                "file",
            ],
        )
        writer.writeheader()
        writer.writerows(rows)
    return root


def _started_event(append_event, stream, spec):
    append_event(
        stream,
        spec,
        "series-started-game",
        occurred_at=spec["started"],
        target={
            "id": spec["gid"],
            "state": {
                "sequenceNumber": spec["number"],
                "titleVersion": {"name": spec["patch"]},
                "teams": spec["teams"],
            },
        },
    )


def _action_event(append_event, stream, spec, action, undone=False):
    team_id, kind, champion = action
    team = next(team for team in spec["teams"] if team["id"] == team_id)
    event_kind = "picked" if kind == "pick" else "banned"
    event_type = f"team-{'!' if undone else ''}{event_kind}-character"
    append_event(
        stream,
        spec,
        event_type,
        actor={
            "id": team_id,
            "state": {
                "name": team["name"],
                "side": team["side"],
                "game": {"id": team_id},
            },
        },
        target={"id": champion, "state": {"name": champion}},
        series_state={"games": [{"id": spec["gid"]}]},
    )