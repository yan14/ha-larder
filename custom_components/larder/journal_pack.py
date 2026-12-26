"""7.36 (#491): the bookings of the journal, stored small.

A booking keeps how every entry looked before and after it – with everything known about the product, twice. In a real
household 3,000 bookings were 3.8 MB, written again after every booking. Here each booking becomes one line of text:
"after" only says what differs from "before", and what is empty is left out. `unpack(pack(record)) == record`, always.
"""

from __future__ import annotations

from typing import Any

from homeassistant.helpers.json import json_dumps
from homeassistant.util.json import json_loads

# keys that every booking / snapshot has and that are often empty: only named (under "-") when they are missing
_RECORD = ("user_id", "user", "from", "to")
_SNAP = (
    "device_id", "name", "unit", "held", "area_id", "best_before", "filled_at",
)
GONE = "-"  # names of keys that are not there
SAME = "="  # "after" as the difference to "before"
PRODUCT = "product"


def _slim(data: dict[str, Any], often: tuple[str, ...]) -> dict[str, Any]:
    out = {k: v for k, v in data.items() if v is not None or k not in often}
    if missing := [k for k in often if k not in data]:
        out[GONE] = missing
    return out


def _full(data: dict[str, Any], often: tuple[str, ...]) -> dict[str, Any]:
    out = dict(data)
    missing = out.pop(GONE, ())
    for key in often:
        if key not in out and key not in missing:
            out[key] = None
    return out


def _alike(a: Any, b: Any) -> bool:
    return type(a) is type(b) and a == b


def _diff(old: dict[str, Any], new: dict[str, Any]) -> dict[str, Any]:
    out = {k: v for k, v in new.items() if k not in old or not _alike(old[k], v)}
    if gone := [k for k in old if k not in new]:
        out[GONE] = gone
    return out


def _apply(old: dict[str, Any], diff: dict[str, Any]) -> dict[str, Any]:
    gone = diff.get(GONE, ())
    return {**{k: v for k, v in old.items() if k not in gone}, **{k: v for k, v in diff.items() if k != GONE}}


def _pack_part(part: dict[str, Any]) -> dict[str, Any]:
    out = dict(part)
    before, after = part.get("before"), part.get("after")
    if isinstance(before, dict):
        out["before"] = _slim(before, _SNAP)
    if isinstance(after, dict):
        if isinstance(before, dict):
            changed = _diff(before, after)
            if isinstance(changed.get(PRODUCT), dict) and isinstance(before.get(PRODUCT), dict):
                changed[PRODUCT] = _diff(before[PRODUCT], after[PRODUCT])
            out["after"] = {SAME: changed}
        else:
            out["after"] = _slim(after, _SNAP)
    return out


def _unpack_part(part: dict[str, Any]) -> dict[str, Any]:
    out = dict(part)
    before, after = part.get("before"), part.get("after")
    if isinstance(before, dict):
        before = out["before"] = _full(before, _SNAP)
    if isinstance(after, dict):
        if SAME in after:
            changed = dict(after[SAME])
            if isinstance(changed.get(PRODUCT), dict) and isinstance(before.get(PRODUCT), dict):
                changed[PRODUCT] = _apply(before[PRODUCT], changed[PRODUCT])
            out["after"] = _apply(before, changed)
        else:
            out["after"] = _full(after, _SNAP)
    return out


def pack(record: dict[str, Any]) -> str:
    out = _slim(record, _RECORD)
    if isinstance(record.get("parts"), list):
        out["parts"] = [_pack_part(p) if isinstance(p, dict) else p for p in record["parts"]]
    return json_dumps(out)


def unpack(line: str) -> dict[str, Any] | None:
    """The booking, or None when the line is broken."""
    try:
        record = _full(json_loads(line), _RECORD)  # type: ignore[arg-type]
        if isinstance(record.get("parts"), list):
            record["parts"] = [_unpack_part(p) if isinstance(p, dict) else p for p in record["parts"]]
    except (AttributeError, KeyError, TypeError, ValueError):
        return None
    return record
