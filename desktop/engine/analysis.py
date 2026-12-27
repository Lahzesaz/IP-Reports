"""Calculate report metrics from recorded observations, without network access."""

import math
import re
from statistics import mean, median


def number(value: object) -> float | None:
    if isinstance(value, bool):
        return None
    try:
        result = float(value)
    except (TypeError, ValueError, OverflowError):
        return None
    return result if math.isfinite(result) and result >= 0 else None


def ping_summary(samples: list) -> dict:
    """A timeout breaks adjacency and never contributes a latency value."""
    if len(samples) > 100:
        raise ValueError("Too many samples in one round")
    replies = sorted(value for value in samples if value is not None)
    if any(type(value) is not int or not 0 <= value <= 65535 for value in replies):
        raise ValueError("Invalid reply time")
    changes = [
        abs(second - first)
        for first, second in zip(samples, samples[1:])
        if first is not None and second is not None
    ]
    return {
        "Ping_sent": len(samples),
        "Ping_received": len(replies),
        "Loss_pct": round(100 * (len(samples) - len(replies)) / len(samples), 2)
        if samples else None,
        "Median_ms": median(replies) if replies else None,
        "P95_ms": replies[math.ceil(0.95 * len(replies)) - 1] if replies else None,
        "Jitter_ms": round(mean(changes), 2) if changes else None,
    }


def quality(row: dict) -> dict:
    """Match the original weighting and return coverage even without a score."""
    latency = number(row.get("Median_ms"))
    jitter = number(row.get("Jitter_ms"))
    loss = number(row.get("Loss_pct"))
    sent = number(row.get("Ping_sent")) or 0
    if (row.get("Status") != "MEASURED" or number(row.get("Local_errors"))
            or (latency is not None and latency <= 1)):
        return {"Score": None, "Coverage_pct": 0}

    parts = []
    if loss is not None and loss <= 100 and sent >= 5 and sent.is_integer():
        parts.append((25, 100 - loss))
        if latency is not None:
            parts.append((20, max(0, 100 - max(0, latency - 50) / 3)))
        if jitter is not None:
            parts.append((15, max(0, 100 - jitter * 2)))

    ratio = re.fullmatch(r"([0-9]{1,9})/([0-9]{1,9})", str(row.get("TCP443", "")))
    if ratio:
        opened, attempts = map(int, ratio.groups())
        if attempts >= 2 and opened <= attempts:
            parts.append((40, 100 * opened / attempts))

    coverage = sum(weight for weight, _ in parts)
    score = None
    if coverage >= 65:
        score = round(sum(weight * value for weight, value in parts) / coverage, 1)
    return {"Score": score, "Coverage_pct": coverage}


def analyze(rows: list) -> list[dict]:
    if not isinstance(rows, list) or len(rows) > 500:
        raise ValueError("Invalid report batch")
    results = []
    for row in rows:
        if not isinstance(row, dict):
            raise ValueError("Invalid report row")
        samples = row.get("samples")
        if samples is not None and not isinstance(samples, list):
            raise ValueError("Invalid samples")
        summary = ping_summary(samples) if samples is not None else {}
        results.append(summary | quality(row | summary))
    return results
