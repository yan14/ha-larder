"""Stored data that is old or broken does not stop the start (6.34, #334).

Every store of Larder reads its file in `_load_data`. `load_guarded` hands it the data, but first
- drops elements of a dict or list whose type does not fit the others (a `None` among the containers, a text among
  the minimums …),
- and if reading still fails, leaves out one key after the other until it works – then puts back every key that does
  not break it. What was left out is named in the log (a warning); everything else is kept.

Before 6.34 a single broken entry could stop Larder from starting.
"""

from __future__ import annotations

from collections import Counter
from collections.abc import Callable
import logging
from typing import Any

_LOGGER = logging.getLogger(__name__)


def _same_kind(values: list[Any]) -> tuple[type, list[bool]] | None:
    kinds = Counter(type(v) for v in values)
    if len(kinds) < 2:
        return None
    main = kinds.most_common(1)[0][0]
    return main, [type(v) is main or (main in (int, float) and type(v) in (int, float)) for v in values]


def _clean(data: Any, name: str) -> dict[str, Any]:
    if not isinstance(data, dict):
        if data is not None:
            _LOGGER.warning("Larder: %s is not readable (%s) – starting empty", name, type(data).__name__)
        return {}
    out: dict[str, Any] = {}
    for key, value in data.items():
        if isinstance(value, dict) and value:
            check = _same_kind(list(value.values()))
            if check and check[0] in (dict, list):
                kept = {k: v for (k, v), ok in zip(value.items(), check[1], strict=True) if ok}
                _LOGGER.warning("Larder: %s/%s – %d broken entries skipped", name, key, len(value) - len(kept))
                value = kept
        elif isinstance(value, list) and value:
            check = _same_kind(value)
            if check and check[0] in (dict, list, str):
                kept_list = [v for v, ok in zip(value, check[1], strict=True) if ok]
                _LOGGER.warning("Larder: %s/%s – %d broken entries skipped", name, key, len(value) - len(kept_list))
                value = kept_list
        out[key] = value
    return out


def load_guarded(raw: Any, load: Callable[[dict[str, Any]], None], name: str) -> None:
    """Read `raw` with `load`; broken parts are skipped with a log line instead of stopping the start."""
    data = _clean(raw, name)
    try:
        load(data)
        return
    except Exception:  # noqa: BLE001 - find what breaks it below
        _LOGGER.debug("Larder: %s – reading failed, looking for the broken part", name, exc_info=True)
    dropped: list[str] = []
    remaining = dict(data)
    for key in list(data):
        remaining.pop(key)
        dropped.append(key)
        try:
            load(remaining)
            break
        except Exception:  # noqa: BLE001, S112 - try without the next key too
            continue
    else:
        load({})
        _LOGGER.warning("Larder: %s could not be read – starting empty", name)
        return
    # put back what does not break it – whole, or the entries that are fine on their own
    skipped: list[str] = []
    for key in list(dropped):
        trial = {**remaining, key: data[key]}
        if _loads(load, trial):
            remaining = trial
            continue
        value = data[key]
        if isinstance(value, list) and value:
            good: Any = [v for v in value if _loads(load, {**remaining, key: [v]})]
        elif isinstance(value, dict) and value:
            good = {k: v for k, v in value.items() if _loads(load, {**remaining, key: {k: v}})}
        else:
            good = None
        if good and _loads(load, {**remaining, key: good}):
            remaining = {**remaining, key: good}
            skipped.append(f"{key} ({len(value) - len(good)} of {len(value)} entries)")
        else:
            skipped.append(key)
    load(remaining)
    _LOGGER.warning("Larder: %s – skipped broken parts: %s", name, ", ".join(skipped))


def _loads(load: Callable[[dict[str, Any]], None], data: dict[str, Any]) -> bool:
    try:
        load(data)
    except Exception:  # noqa: BLE001
        return False
    return True
