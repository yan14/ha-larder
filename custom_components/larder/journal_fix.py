"""7.26 (#478): once after the update – bookings before 7.25 that took the grams of a new pack for packs.

A new pack counted in g / ml was booked before its unit was known: 1000 g flour as 1000 packs, and the first take out
of it as 999 packs. The journal, the log and with them the spending are put right where it is certain; the number that
stood there before is kept (`was_n`).
"""

from __future__ import annotations

import logging
from typing import Any

from homeassistant.core import HomeAssistant

from .const import PACK_KINDS

_LOGGER = logging.getLogger(__name__)
MEASURED = {"grams": "g", "milliliters": "ml"}
MIN_AMOUNT = 5  # fewer "packs" are left alone


def _evidence(journal: Any) -> dict[str, tuple[str, float]]:
    """cc → (unit, largest amount) of every pack that is or was known to be counted in g / ml."""
    found: dict[str, tuple[str, float]] = {}
    snaps = [(cc, s) for cc, s in journal._known.items()]  # noqa: SLF001
    snaps += [(p["cc"], p.get(side)) for r in journal.records for p in r.get("parts") or [] for side in ("before", "after")]
    for cc, snap in snaps:
        if snap and snap.get("unit") in MEASURED and snap.get("kind") in PACK_KINDS:
            amount = float((snap.get("product") or {}).get("start_amount") or snap.get("amount") or snap.get("count") or 0)
            if cc not in found or amount > found[cc][1]:
                found[cc] = (snap["unit"], amount)
    return found


def _fixed(snap: dict[str, Any] | None, known: tuple[str, float] | None) -> dict[str, Any] | None:
    """The snapshot with its real unit, or None when there is nothing (certain) to correct."""
    if not snap or not known or not snap.get("content") or snap.get("kind") not in PACK_KINDS or snap.get("unit") not in (None, "portions"):
        return None
    count = float(snap.get("count") or 0)
    if count < MIN_AMOUNT or count < known[1]:
        return None  # it cannot have held less at first than later on
    return {**snap, "unit": known[0], "amount": count, "held": [count, MEASURED[known[0]]]}


async def async_fix_grams(hass: HomeAssistant, journal: Any) -> int:
    from .household import leisure_area_ids  # noqa: PLC0415 - avoids an import cycle
    from .leisure_log import async_get_leisure_log  # noqa: PLC0415
    from .spending import bought  # noqa: PLC0415

    journal.grams_fixed = True
    evidence = _evidence(journal)
    changed: list[dict[str, Any]] = []
    for record in journal.records:
        if record.get("undone") or record.get("kind") == "undo":
            continue
        parts, hit = [], False
        for part in record.get("parts") or []:
            new = {side: _fixed(part.get(side), evidence.get(part["cc"])) for side in ("before", "after")}
            hit = hit or any(new.values())
            parts.append({**part, **{side: snap for side, snap in new.items() if snap}})
        right = journal._record(parts, record["kind"]) if hit else None  # noqa: SLF001
        if right is None or right["n"] == record.get("n"):
            continue
        was = record.get("n")
        for key in ("grams", "ml"):
            record.pop(key, None)
        record.update({k: right[k] for k in ("kind", "n", "grams", "ml", "parts") if k in right})
        record["was_n"] = was
        changed.append(record)
    journal._save()  # noqa: SLF001
    if not changed:
        return 0
    log, leisure = await async_get_leisure_log(hass), leisure_area_ids(hass)
    ids = {r["id"] for r in changed}
    buys = {r["id"]: bought(r, leisure) for r in changed}
    entries = {e["id"]: e for e in log.entries if e.get("id") in ids}
    for record in changed:
        if entry := entries.get(record["id"]):
            for key in ("grams", "ml"):
                entry.pop(key, None)
            entry.update({"packs": record["n"], **{k: record[k] for k in ("grams", "ml") if record.get(k)}})
            if used := record.get("grams") or record.get("ml"):
                entry["used"] = [used, "g" if record.get("grams") else "ml"]
    had = {b.get("id") for b in log.buys}
    log.buys = sorted([b for b in log.buys if b.get("id") not in ids] + [b for i, rows in buys.items() if i in had for b in rows], key=lambda b: b["ts"])
    log.save()
    _LOGGER.info("Corrected %d bookings that counted grams as packs", len(changed))
    return len(changed)
