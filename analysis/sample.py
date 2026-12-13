"""Practice drafts with invented teams, roles and champions."""

from .audit import shortlist


def sample_cases():
    games = []
    for s in range(2):
        for i in range(10):
            t = "N" if not s else "S"
            who = "R"
            teams = {
                t: {
                    "name": "Northstar" if not s else "Southbank",
                    "side": "red" if i % 2 else "blue",
                    "roster": list("ABCDE"),
                },
                who: {
                    "name": "Guest",
                    "side": "blue" if i % 2 else "red",
                    "roster": list("FGHIJ"),
                },
            }
            first = who if s else t
            second = t if s else who
            ids = [f"d{i}_{k}" for k in range(20)]
            # X was available and selected twice. Y was open eight times.
            prior = {}
            if i in (0, 1):
                ids[7 if s else 6] = "X"
            elif i in (2, 3, 4, 5):
                prior["X"] = [1, who]
            elif i == 6:
                ids[1 if s else 0] = "X"
            else:
                ids[0 if s else 1] = "X"
            if i in (2, 3, 6, 7):
                ids[7 if s else 6] = "Y"
            elif i in (8, 9):
                ids[3 if i == 8 else 2] = "Y"
            elif i in (0, 4):
                ids[17 if s else 18] = "Y"
            order = [
                (
                    "ban" if k < 6 or 12 <= k < 16 else "pick",
                    first if a == "A" else second,
                    ids[k],
                )
                for k, a in enumerate("ABABABABBAABBABABAAB")
            ]
            games.append(
                {
                    "series": str(i),
                    "number": 2 if 1 <= i <= 5 else 1,
                    "event": "Practice series",
                    "date": f"2026-05-{i + 10}",
                    "teams": teams,
                    "patch": "Practice",
                    "first": first,
                    "prior": prior,
                    "order": order,
                    "eligible": ["X", "Y"],
                }
            )
    return shortlist(
        {
            "games": games,
            "labels": {
                "X": "Vesper",
                "Y": "Briarwood",
                **{
                    f"d{i}_{k}": f"Reserve {i}.{k}"
                    for i in range(10)
                    for k in range(20)
                },
            },
        }
    )
