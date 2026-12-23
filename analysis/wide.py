"""Count champion access for each team in each event league and year.

A team's first pick turn in a game is the position (0 to 19) of that team's
first pick action.

A champion is open for a team in a game when: it is not banned (by either
team) at a position before the team's first pick turn, AND it is not picked
(by either team) at a position before the team's first pick turn, AND it was
not picked by either team in an earlier played game of the same series
(prior). A played game with a missed ban is not a complete draft, but its
picks count here.

Every champion that appears anywhere in the data is a candidate. The
universe is the set of all champion names seen in any complete draft in all
leagues and years.

Picks for a team and champion: the number of games where the team picked it.
A champion a team picked is always open for that team, so picks <= open.

Banned_by: bans made by the team (any of its ban actions) of that champion
in its games. Banned_against: bans made by the OTHER team of that champion
in the team's games (any ban position).

Game 1 is game number 1 of the series. Later games are numbers 2 and up.
"""

import re
from collections import defaultdict


EVENT_NAME = re.compile(r"^(?P<league>.+?) - (?P<split>.+?) (?P<year>\d{4})$")


def _event_parts(event):
    match = EVENT_NAME.fullmatch(str(event).strip())
    if match is None:
        raise ValueError(f"Event name does not end in a four digit year: {event}")
    return match.group("league"), int(match.group("year")), match.group("split")


def _increment(counter, champion, field):
    counter.setdefault(champion, defaultdict(int))[field] += 1


def _is_game_one(number):
    return number == 1 or number == "1"


def _game_bucket(number):
    if _is_game_one(number):
        return "1"
    try:
        return "L" if int(number) >= 2 else None
    except (TypeError, ValueError):
        return None


def build_wide(games, league_of=None):
    """Build deterministic availability and pick counts for each league year."""
    del league_of  # The source event name defines the league in this format.
    groups = defaultdict(list)
    champions = set()

    for index, game in enumerate(games):
        league, year, _ = _event_parts(game["event"])
        groups[(league, year)].append((index, game))
        champions.update(action[2] for action in game["actions"])
    champions = sorted(champions)

    scopes = []
    for (league, year), indexed_games in sorted(groups.items()):
        team_stats = {}
        chronological_games = sorted(
            indexed_games,
            key=lambda item: (str(item[1].get("date") or ""), item[0]),
        )
        for _, game in chronological_games:
            team_ids = (str(game["blue_team_id"]), str(game["red_team_id"]))
            team_names = {
                team_ids[0]: game.get("blue_team_name") or team_ids[0],
                team_ids[1]: game.get("red_team_name") or team_ids[1],
            }
            number = game.get("number")
            game_bucket = _game_bucket(number)
            actions = game["actions"]
            team_turns = {}
            for position, (team_id, kind, _) in enumerate(actions):
                team_id = str(team_id)
                if kind == "pick" and team_id not in team_turns:
                    team_turns[team_id] = position
            first_pick_action = next(
                (
                    (position, str(team_id))
                    for position, (team_id, kind, _) in enumerate(actions)
                    if kind == "pick"
                ),
                None,
            )

            for team_id in team_ids:
                stats = team_stats.setdefault(
                    team_id,
                    {
                        "team": team_names[team_id],
                        "games": 0,
                        "games_first": 0,
                        "first_pick_games": 0,
                        "champions": defaultdict(lambda: defaultdict(int)),
                    },
                )
                stats["team"] = team_names[team_id]
                stats["games"] += 1
                if _is_game_one(number):
                    stats["games_first"] += 1
                if first_pick_action and first_pick_action[1] == team_id:
                    stats["first_pick_games"] += 1

            bans_by_team = defaultdict(set)
            picks_by_team = defaultdict(set)
            for team_id, kind, champion in actions:
                team_id = str(team_id)
                if kind == "ban":
                    bans_by_team[team_id].add(champion)
                elif kind == "pick":
                    picks_by_team[team_id].add(champion)

            for team_id in team_ids:
                stats = team_stats[team_id]
                counter = stats["champions"]
                other_id = team_ids[1] if team_id == team_ids[0] else team_ids[0]
                for champion in bans_by_team[team_id]:
                    _increment(counter, champion, "banned_by")
                for champion in bans_by_team[other_id]:
                    _increment(counter, champion, "banned_against")

                first_turn = team_turns.get(team_id)
                unavailable_before_turn = set()
                if first_turn is not None:
                    unavailable_before_turn = {
                        champion
                        for _, _, champion in actions[:first_turn]
                    }
                for champion in champions:
                    is_open = (
                        first_turn is not None
                        and champion not in unavailable_before_turn
                        and champion not in game.get("prior", set())
                    )
                    if is_open:
                        _increment(counter, champion, "open")
                        if game_bucket:
                            _increment(counter, champion, f"open{game_bucket}")
                for champion in picks_by_team[team_id]:
                    _increment(counter, champion, "picks")
                    if game_bucket:
                        _increment(counter, champion, f"picks{game_bucket}")

        teams = []
        for team_id, stats in sorted(
            team_stats.items(), key=lambda item: (item[1]["team"], item[0])
        ):
            rows = []
            for champion in champions:
                values = stats["champions"].get(champion, {})
                row = {
                    "champion": champion,
                    "open": values.get("open", 0),
                    "picks": values.get("picks", 0),
                    "open1": values.get("open1", 0),
                    "picks1": values.get("picks1", 0),
                    "openL": values.get("openL", 0),
                    "picksL": values.get("picksL", 0),
                    "banned_by": values.get("banned_by", 0),
                    "banned_against": values.get("banned_against", 0),
                }
                if row["open"] or row["banned_by"] or row["banned_against"]:
                    rows.append(row)
            teams.append(
                {
                    "team": stats["team"],
                    "games": stats["games"],
                    "games_first": stats["games_first"],
                    "first_pick_games": stats["first_pick_games"],
                    "rows": rows,
                }
            )
        scopes.append(
            {
                "league": league,
                "year": year,
                "games": sum(team["games"] for team in teams) // 2,
                "teams": teams,
            }
        )

    return {"scopes": scopes}