"""Check compatibility of two saved local ping runs before calculating changes."""

from desktop.engine.analysis import number

SETTINGS = ("caseName", "network", "profile", "perRound", "timeout", "rounds", "interval")
METRICS = ("Median_ms", "Loss_pct", "Jitter_ms")


def compare_reports(data: dict) -> dict:
    """Rows are paired by the dashboard so a static page can also show both sides."""
    before, after = data["before"], data["after"]
    pairs = data["pairs"]
    if not isinstance(pairs, list) or len(pairs) > 720:
        raise ValueError("Invalid pair count")
    reasons = []
    if before["stage"] != "Before" or after["stage"] != "AfterDirect":
        reasons.append("wrongStage")
    if not before.get("started") or not after.get("started"):
        reasons.append("missingContext")
    elif before["started"] >= after["started"]:
        reasons.append("wrongOrder")
    if any(run["state"] != "completeRun" for run in (before, after)):
        reasons.append("incompletePair")
    if any(run.get("resumed") for run in (before, after)):
        reasons.append("resumedPair")
    if any(before[key] != after[key] for key in SETTINGS):
        reasons.append("changedPlan")
    if not pairs or any(not left or not right for left, right in pairs):
        reasons.append("changedTargets")

    differences = []
    for left, right in pairs:
        changes = {}
        if not reasons and eligible(left, right):
            for field in METRICS:
                old, new = number(left.get(field)), number(right.get(field))
                if old is not None and new is not None:
                    changes[field] = round(new - old, 2)
        differences.append(changes)
    return {"reasons": reasons, "differences": differences}


def eligible(left: dict, right: dict) -> bool:
    return (
        left.get("Status") == right.get("Status") == "MEASURED"
        and bool(left.get("IPv4"))
        and all(left[key] == right[key] for key in ("Target", "IPv4", "Round"))
    )
