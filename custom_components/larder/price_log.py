"""7.36 (#494): every price you paid, for years – with the store and the size of the pack.

The short history in the product view (`Stock.price_history`, the last 12 changes) stays as it is. This log is a file of
its own, because the file of the stock is written after every booking and must not grow with the years. One entry per
day, store and size, only when something is different from the entry before (of the same store).
"""

from __future__ import annotations

from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers.json import json_dumps
from homeassistant.helpers.storage import Store
from homeassistant.util.json import json_loads

from .const import DOMAIN
from .keys import store_key
from .storage_guard import load_guarded

STORAGE_KEY = f"{DOMAIN}.prices"
SAVE_DELAY = 60  # seconds; at the latest when Home Assistant stops
MAX_PER_PRODUCT = 400
FIELDS = ("day", "price", "store", "package", "pieces")  # as they are stored: one short line per price


def _entry(line: Any) -> dict[str, Any] | None:
    try:
        values = json_loads(line)
        out = {k: v for k, v in zip(FIELDS, values, strict=False) if v is not None}
        return out if isinstance(out["day"], str) and float(out["price"]) > 0 else None
    except (KeyError, TypeError, ValueError):
        return None


def _line(entry: dict[str, Any]) -> str:
    values = [entry.get(k) for k in FIELDS]
    while values[-1] is None:
        values.pop()
    return json_dumps(values)


class PriceLog:
    def __init__(self, hass: HomeAssistant) -> None:
        self._store: Store[dict[str, Any]] = Store(hass, 1, STORAGE_KEY)
        self.prices: dict[str, list[dict[str, Any]]] = {}  # product → prices, the oldest first
        self._write_due = False

    async def async_load(self, known: dict[str, list[dict[str, Any]]]) -> None:
        """`known`: the short history up to 7.35, taken over the first time."""
        data = await self._store.async_load()
        if data is not None:
            load_guarded(data, self._load_data, "prices")
            return
        self.prices = {
            k: [{f: p[f] for f in ("day", "price", "store") if p.get(f)} for p in rows if isinstance(p.get("day"), str) and p.get("price")]
            for k, rows in known.items()
        }
        self.prices = {k: v for k, v in self.prices.items() if v}
        if self.prices:
            self._save()

    def _load_data(self, data: dict[str, Any]) -> None:
        read = {str(k): [e for line in v if (e := _entry(line))] for k, v in (data.get("prices") or {}).items() if isinstance(v, list)}
        self.prices = {k: v for k, v in read.items() if v}

    def _data(self) -> dict[str, Any]:
        self._write_due = False
        return {"prices": {k: [_line(e) for e in v] for k, v in self.prices.items()}}

    def _save(self) -> None:
        if not self._write_due:  # a second call would put the writing off
            self._write_due = True
            self._store.async_delay_save(self._data, SAVE_DELAY)

    def add(self, key: str, day: str, price: float, store: str | None = None, package: str | None = None, pieces: int | None = None) -> None:
        entry = {"day": day, "price": price}
        if store:
            entry["store"] = store
        if package := " ".join(str(package or "").split())[:40]:
            entry["package"] = package
        if pieces and int(pieces) > 1:
            entry["pieces"] = int(pieces)

        def same(other: dict[str, Any], *fields: str) -> bool:
            return store_key(other.get("store")) == store_key(store) and all(other.get(f) == entry.get(f) for f in fields)

        rows = self.prices.get(key, [])
        # the last one of a day counts (a price typed in wrong and corrected)
        rows = [r for r in rows if not (r["day"] == day and same(r, "package", "pieces"))]
        last = next((r for r in reversed(rows) if same(r)), None)
        if last is None or not same(last, "price", "package", "pieces"):
            rows.append(entry)
        if rows != self.prices.get(key, []):
            self.prices[key] = rows[-MAX_PER_PRODUCT:]
            self._save()
