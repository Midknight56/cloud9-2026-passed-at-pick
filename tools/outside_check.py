"""Compare 10 drafts with the public Leaguepedia record and write docs/OUTSIDE-CHECK.md.

Run: python tools/outside_check.py   (needs a network connection, reads public-data/drafts.json)
The public record is Leaguepedia's PicksAndBansS7 table, read through its Cargo API.
"""

import hashlib
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
API = "https://lol.fandom.com/api.php"
FIELDS = (
    "Team1,Team2,SwitchedSides,Winner,OverviewPage,N_GameInMatch,GameId,"
    + ",".join(f"Team{t}Ban{n}" for t in (1, 2) for n in range(1, 6))
    + ","
    + ",".join(f"Team{t}Pick{n}" for t in (1, 2) for n in range(1, 6))
)


def key(name):
    text = re.sub(r"[^a-z0-9]", "", str(name).lower())
    return "nunu" if text.startswith("nunu") else text


def get(url):
    """One request, retried after a pause when the wiki answers with a rate limit."""
    for attempt in range(8):
        request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        answer = json.load(urllib.request.urlopen(request, timeout=60))
        if "cargoquery" in answer:
            return answer["cargoquery"]
        time.sleep(40 * (attempt + 1))
    raise RuntimeError("The public record kept refusing: " + json.dumps(answer)[:200])


def fetch(league):
    cache = REPO / "test-results" / f"leaguepedia-{league}-2026.json"
    if cache.exists():
        return json.loads(cache.read_text(encoding="utf-8"))
    rows, offset = [], 0
    while True:
        params = {
            "action": "cargoquery", "format": "json", "tables": "PicksAndBansS7",
            "fields": FIELDS, "where": f"OverviewPage LIKE '{league}/2026%'",
            "limit": "500", "offset": str(offset),
        }
        part = [r["title"] for r in get(API + "?" + urllib.parse.urlencode(params))]
        rows += part
        if len(part) < 500:
            cache.parent.mkdir(exist_ok=True)
            cache.write_text(json.dumps(rows), encoding="utf-8")
            return rows
        offset += 500


def our_games(data):
    names, champions = data["teams"], data["champions"]
    for game in data["games"]:
        event = data["events"][game["e"]]
        if event["year"] != 2026 or event["league"] not in ("LCS", "LEC") or "Promotion" in event["split"]:
            continue
        side = {"b": [], "r": []}
        bans = {"b": [], "r": []}
        picks = {"b": [], "r": []}
        for who, kind, champ in zip(game["o"], game["k"], game["a"]):
            (bans if kind == "b" else picks)[who].append(champions[champ])
        yield {
            "id": f'{game["d"]} {names[game["b"]]} vs {names[game["r"]]} game {game["n"]}',
            "league": event["league"], "bans": bans, "picks": picks,
            "winner": "b" if game["w"] == game["b"] else "r" if game["w"] == game["r"] else "?",
            "teams": (names[game["b"]], names[game["r"]]), "s": game["s"], "n": game["n"],
        }


def main():
    data = json.loads((REPO / "public-data" / "drafts.json").read_text(encoding="utf-8"))
    public = {}
    for league in ("LCS", "LEC"):
        for row in fetch(league):
            champs = frozenset(
                key(row[f"Team{t}{k}{n}"]) for t in (1, 2) for k in ("Ban", "Pick") for n in range(1, 6)
                if row.get(f"Team{t}{k}{n}")
            )
            public[champs] = row
    ours = sorted(our_games(data), key=lambda g: hashlib.sha256(g["id"].encode()).hexdigest())
    lines, matched, checked = [], 0, 0
    for game in ours:
        if checked == 10:
            break
        champs = frozenset(key(c) for side in "br" for c in game["bans"][side] + game["picks"][side])
        row = public.get(champs)
        checked += 1
        if row is None:
            lines.append(f'| {game["id"]} | not found | no game with these 20 champions | 0 of 6 |')
            continue
        # The wiki lists teams in match order. SwitchedSides "1" means Team1 played red in this game.
        blue, red = ("2", "1") if row.get("SwitchedSides") == "1" else ("1", "2")
        want = {
            "bans blue": [key(row[f"Team{blue}Ban{n}"]) for n in range(1, 6)],
            "bans red": [key(row[f"Team{red}Ban{n}"]) for n in range(1, 6)],
            "picks blue": sorted(key(row[f"Team{blue}Pick{n}"]) for n in range(1, 6)),
            "picks red": sorted(key(row[f"Team{red}Pick{n}"]) for n in range(1, 6)),
            "first pick blue": key(row[f"Team{blue}Pick1"]),
            "winner": "b" if row["Winner"] == blue else "r",
        }
        have = {
            "bans blue": [key(c) for c in game["bans"]["b"]],
            "bans red": [key(c) for c in game["bans"]["r"]],
            "picks blue": sorted(key(c) for c in game["picks"]["b"]),
            "picks red": sorted(key(c) for c in game["picks"]["r"]),
            "first pick blue": key(game["picks"]["b"][0]),
            "winner": game["winner"],
        }
        ok = [name for name in want if want[name] == have[name]]
        bad = [name for name in want if want[name] != have[name]]
        matched += not bad
        page = "https://lol.fandom.com/wiki/" + urllib.parse.quote(row["OverviewPage"].replace(" ", "_"), safe="/_")
        lines.append(
            f'| {game["id"]} | [{row["OverviewPage"]}]({page}) · {row["Team1"]} vs {row["Team2"]} | '
            f'{"all 6 fields match" if not bad else "differs: " + ", ".join(bad)} | {len(ok)} of 6 |'
        )
    out = [
        "# Outside check",
        "",
        "Source: the public Leaguepedia record (table PicksAndBansS7, read through its Cargo API at https://lol.fandom.com/api.php). Written by someone else, not by this tool.",
        "",
        "How the 10 games were picked: all 2026 LCS and LEC games in `public-data/drafts.json` (the LCS Promotion series are left out because the wiki pages used here do not cover them), sorted by a SHA-256 hash of the game name, first 10. No game was skipped.",
        "A game matches when these 6 things are equal: the ban list of each side in order, the five picks of each side, the first pick of the blue side, and the winner.",
        "",
        f"Result: {matched} of {checked} games match on all 6 fields.",
        "",
        "| Game in this tool | Public record | Result | Fields equal |",
        "| --- | --- | --- | --- |",
        *lines,
        "",
        f"Checked on {__import__('datetime').date.today().isoformat()}. Run `python tools/outside_check.py` to repeat it.",
    ]
    (REPO / "docs" / "OUTSIDE-CHECK.md").write_text("\n".join(out) + "\n", encoding="utf-8")
    print(f"{matched} of {checked} match")
    return 0 if checked == 10 and matched == 10 else 1


if __name__ == "__main__":
    sys.exit(main())
