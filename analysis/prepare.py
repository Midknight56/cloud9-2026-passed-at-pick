from .audit import shortlist
from .replay import collect


def build():
    result = collect()
    return {"kind":"historical", "cards":shortlist(result), "report":result["report"]}
