"""Synthetic ledgers. Recompute all summaries even for impossible draft actions."""
import json
from copy import deepcopy

from confidence_cases import case
from analysis.audit import report
from analysis.sample import sample_cases


def row(series, game, left, right):
    return dict(s=series, n=game, side="red", independent=True, outcomes=[left, right])


def study(rows, *, second=False):
    card = sample_cases()[int(second)]
    card["rows"] = rows
    return {"kind": "practice", "report": {}, "cards": [card]}


def summarize(data):
    card = data["cards"][0]
    rows = card["rows"]
    card["scopes"] = [
        report(group) for group in (
            rows, [r for r in rows if r["n"] == 1], [r for r in rows if r["n"] > 1]
        )
    ]
    return data


def source(data):
    data = deepcopy(data)
    data["kind"] = "historical"
    for r in data["cards"][0]["rows"]:
        r["independent"] = False
        r["match"] = dict(seriesId=f'a{r["s"]}', gameId=f'b{r["n"]}', date="2026-05-11")
    return data


def examples():
    picked = ("selected", "Opening slot 1")
    second = ("selected", "Opening slot 2")
    taken = ("taken", "Rival first pick")
    passed = ("passed", "Rival took later")
    prior = ("prior", "Game 1 · Own team")
    # No common openings and no first-phase bans or prior uses.
    openers = study([
        row(1, 1, taken, picked), row(2, 1, picked, taken),
        row(3, 2, taken, passed), row(4, 2, passed, taken),
    ], second=True)
    both = deepcopy(openers)
    both["cards"][0]["rows"].append(row(5, 1, second, picked))
    # Source game IDs are scoped to their series. Study ordinal 2 was excluded.
    observed = source(study([
        row(1, 1, picked, ("passed", "Selected later")), row(1, 2, prior, prior),
        row(3, 1, ("own", "Ban 1"), ("rival", "Ban 2")),
        row(3, 2, ("passed", "Banned later"), picked),
        row(4, 2, ("prior", "Game 1"), passed),
    ]))
    observed["cards"][0]["unresolved"] = [1]
    controls = dict(openers=openers, doublePick=both, observed=observed, limited=source(case(False)))
    # One shared Game 1 followed by Game 2s with no shared openings.
    # Each first-game pair needs a different prompt. None has a removal.
    for name, choices in {
        "twoSlots": (picked, second),
        "twoPasses": (("passed", "Banned later"), ("passed", "Unused")),
        "selectionPass": (picked, passed),
    }.items():
        controls[name] = study([
            row(1, 1, *choices),
            row(2, 2, taken, picked), row(3, 2, passed, taken),
        ], second=True)
    invalid = {}

    def change(name, base=observed):
        data = invalid[name] = deepcopy(base)
        return data["cards"][0]["rows"]

    change("duplicate game ID")[1]["match"]["gameId"] = "b1"
    change("one ordinal labels two series")[1]["match"]["seriesId"] = "a7"
    change("two ordinals label one series")[4]["match"].update(seriesId="a1", gameId="b7")
    change("one series uses two ordinals with different games")[1]["s"] = 6
    change("duplicate game number")[3]["match"].update(seriesId="a1", gameId="b7")
    change("date outside study")[2]["match"]["date"] = "2026-05-20"
    change("impossible date")[2]["match"]["date"] = "2026-02-30"
    change("unsupported independent evidence")[0]["independent"] = True
    change("unobserved pass")[0]["outcomes"][1] = ("passed", "Unused")
    for collapsed in (True, False):
        rows = change(f"collapsed source, independent={collapsed}", source(case(False)))
        for r in rows:
            r["match"].update(seriesId="a", gameId="b")
            r["independent"] = collapsed
    for r in change("inflated confidence", source(case(False))):
        r["independent"] = True
    change("first team gets a second slot")[0]["outcomes"][0] = second
    change("missing slot two", both)[4]["outcomes"][0] = picked
    change("double rival opener", openers)[0]["outcomes"][1] = taken
    change("first team loses to opener")[0]["outcomes"][0] = taken
    change("first team sees prior in game one")[2]["outcomes"][0] = prior
    change("wrong prior actor")[1]["outcomes"][1] = ("prior", "Game 1 · Rival")
    change("future prior")[4]["outcomes"][0] = ("prior", "Game 2 · Rival")
    change("earlier pick reused")[1]["outcomes"][0] = picked
    change("expired ban marked prior")[3]["outcomes"][0] = prior
    change("first ban belongs to the wrong team")[2]["outcomes"][0] = ("rival", "Ban 1")
    change("second team owns odd ban", openers)[0]["outcomes"][0] = ("own", "Ban 3")
    change("duplicate ban")[2]["outcomes"][0] = ("rival", "Ban 2")
    change("seventh ban")[2]["outcomes"][0] = ("own", "Ban 7")
    change("unrecognized later outcome")[3]["outcomes"][0] = ("passed", "Ban 1")
    change("slot in place of opener", openers)[0]["outcomes"][0] = picked[0], "Rival first pick"
    return {
        "controls": {k: summarize(v) for k, v in controls.items()},
        "invalid": {k: summarize(v) for k, v in invalid.items()},
    }


if __name__ == "__main__":
    print(json.dumps(examples()))
