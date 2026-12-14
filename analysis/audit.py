"""One observation per team, champion and verified draft. No inferred winners."""

from collections import Counter, defaultdict
from fractions import Fraction
from itertools import combinations

CATEGORIES = ("prior", "own", "rival", "taken", "selected", "passed")


def classify(game, team, candidate):
    if candidate in game["prior"]:
        number, actor = game["prior"][candidate]
        detail = f"Game {number}"
        teams = game.get("teams", {})
        if len(teams) == 2 and team in teams and actor in teams:
            detail += " · Own team" if actor == team else " · Rival"
        return "prior", detail
    actions = game["order"]
    for index, (_, actor, champ) in enumerate(actions[:6], 1):
        if champ == candidate:
            return ("own" if team == actor else "rival"), f"Ban {index}"
    first = team == game["first"]
    i = 6 if first else 7
    end = 7 if first else 9
    if not first and actions[6][2] == candidate:
        return "taken", "Rival first pick"
    for n in range(i, end):
        if actions[n][2] == candidate:
            return "selected", f"Opening slot {n - i + 1}"
    for kind, who, champ in actions[end:]:
        if champ == candidate:
            if kind == "ban":
                return "passed", "Banned later"
            return "passed", "Selected later" if who == team else "Rival took later"
    if candidate not in game.get("eligible", ()):
        return "unknown", "No independent availability record"
    return "passed", "Unused"


def count(rows, idx):
    counts = Counter(r["outcomes"][idx][0] for r in rows)
    result = {key: counts[key] for key in CATEGORIES}
    assert sum(result.values()) == len(rows)
    result["open"] = counts["selected"] + counts["passed"]
    result["series"] = len(
        {r["s"] for r in rows if r["outcomes"][idx][0] in ("selected", "passed")}
    )
    return result


def direction(x, y):
    return (x > y) - (x < y)


def compare(rows):
    counts = [count(rows, i) for i in range(2)]
    common = Counter()
    for r in rows:
        a, b = [o[0] for o in r["outcomes"]]
        if {a, b} <= {"selected", "passed"}:
            common[
                "both"
                if a == b == "selected"
                else "neither"
                if a == b
                else "left"
                if a == "selected"
                else "right"
            ] += 1
    cond = (
        0
        if not all(c["open"] for c in counts)
        else direction(*(Fraction(c["selected"], c["open"]) for c in counts))
    )
    return (
        counts,
        {k: common[k] for k in ("left", "right", "both", "neither")},
        cond,
        direction(common["left"], common["right"]),
    )


def report(rows):
    counts, common, cond, pair = compare(rows)
    series = sorted(set(r["s"] for r in rows))
    decisive = {
        r["s"] for r in rows if {o[0] for o in r["outcomes"]} == {"selected", "passed"}
    }
    enough = all(c["open"] >= 10 and c["series"] >= 3 for c in counts)
    enough &= len(decisive) >= 3 and common["left"] + common["right"] >= 10
    stable = bool(
        enough
        and cond
        and pair == cond
        and all(
            compare([r for r in rows if r["s"] != sid])[2:] == (cond, pair)
            for sid in series
        )
    )
    return {
        "counts": counts,
        "common": common,
        "games": len(rows),
        "series": len(series),
        "robust": stable and all(r["independent"] for r in rows),
    }


def shortlist(dataset, limit=16, scope=None, *, local_refs=False):
    """Rank by common exposure, never by a change in direction.

    An action later in the same game establishes actual availability. Using
    only those cases selects for acted-on champions, so inference is disabled.
    """
    from .scope import accepts, inside

    buckets = defaultdict(list)
    for g in dataset["games"]:
        if not inside(scope, g["date"]):
            continue
        for tid, team in g["teams"].items():
            if not accepts(
                scope,
                team=team["name"],
                event=g["event"],
                patch=g["patch"],
                order="first" if tid == g["first"] else "second",
            ):
                continue
            key = (
                g["event"],
                g["patch"],
                tid,
                tuple(team["roster"]),
                tid == g["first"],
            )
            buckets[key].append(g)
    result = []
    for (event, patch, tid, roster, first), games in sorted(buckets.items()):
        if len(games) < 3 or len({g["number"] == 1 for g in games}) != 2:
            continue
        openings = sorted(
            {c for g in games for kind, who, c in g["order"][6:9] if who == tid}
        )
        best = None
        games.sort(key=lambda entry: (entry["date"], entry["series"], entry["number"]))
        lut = {
            s: i + 1 for i, s in enumerate(dict.fromkeys(g["series"] for g in games))
        }
        for x, y in combinations(openings, 2):
            names = dataset["labels"]
            if not (
                accepts(scope, champion=names[x], other=names[y])
                or accepts(scope, champion=names[y], other=names[x])
            ):
                continue
            rows, unresolved = [], []
            for g in games:
                outcomes = [classify(g, tid, c) for c in [x, y]]
                if any(k == "unknown" for k, _ in outcomes):
                    unresolved.append(g["number"])
                    continue
                row = {
                    "s": lut[g["series"]],
                    "n": g["number"],
                    "side": g["teams"][tid]["side"],
                    "outcomes": outcomes,
                    "independent": all(c in g.get("eligible", ()) for c in [x, y]),
                }
                # Study ordinals can change when the date range or bucket changes.
                # Only authorized local preparation includes a source lookup.
                if local_refs:
                    row["match"] = {
                        "seriesId": g["series"],
                        "gameId": g["game_id"],
                        "date": g["date"],
                    }
                rows.append(row)
            first_rows = [r for r in rows if r["n"] == 1]
            later = [r for r in rows if r["n"] != 1]
            if not first_rows or not later:
                continue
            summaries = [report(selected) for selected in (rows, first_rows, later)]
            if min(c["open"] for sub in summaries for c in sub["counts"]) < 1:
                continue
            keys = {k for r in rows for k, _ in r["outcomes"]}
            if not ({"passed", "selected"} <= keys and (keys - {"passed", "selected"})):
                continue
            score = (
                sum(summaries[0]["common"].values()),
                min(v["open"] for v in summaries[0]["counts"]),
                len(rows),
            )
            if best is not None and score <= best[0]:
                continue
            best = (
                score,
                {
                    "team": games[0]["teams"][tid]["name"],
                    "event": event,
                    "patch": patch,
                    "role": "First pick" if first else "Second pick",
                    "dates": [games[0]["date"], games[-1]["date"]],
                    "pair": [dataset["labels"][x], dataset["labels"][y]],
                    "rows": rows,
                    "unresolved": unresolved,
                    "scopes": summaries,
                    "roster": len(roster),
                },
            )
        if best:
            result.append(best)
    result.sort(key=lambda item: item[0], reverse=True)
    return [item for _, item in result[:limit]]
