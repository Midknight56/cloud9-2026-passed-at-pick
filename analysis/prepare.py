from .audit import shortlist
from .replay import collect


def build(scope=None):
    result = collect()
    return {
        "kind": "historical",
        "cards": shortlist(result, scope=scope, local_refs=True),
        "report": result["report"],
    }
