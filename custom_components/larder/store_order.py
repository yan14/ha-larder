"""The order of the sections in a store, learned from ticking off (7.18, #418).

While a store is chosen, Larder notes in which order the sections are ticked off (only the sections, no products, the
last 8 trips per store). When at least three trips agree that another order fits better, the Shopping page suggests it.
Nothing changes without a yes; the order set by hand stays possible. A no forgets the trips.
"""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .const import DOMAIN
from .journal import journal_user
from .keys import store_key

MAX_TRIPS = 8
MAX_TICKS = 150
MIN_TRIPS = 3
PAUSE = timedelta(hours=3)  # a later tick belongs to the next trip


def note_tick(store: dict[str, Any], section: str, now: datetime | None = None) -> None:
    """One item of a section was ticked off in this store."""
    now = now or dt_util.now()
    trips = store.setdefault("trips", [])
    last = dt_util.parse_datetime(str(trips[-1].get("last") or "")) if trips else None
    if last is None or now - last > PAUSE:
        trips.append({"last": now.isoformat(timespec="seconds"), "ticks": []})
        del trips[:-MAX_TRIPS]
    trip = trips[-1]
    trip["last"] = now.isoformat(timespec="seconds")
    if len(trip["ticks"]) < MAX_TICKS:
        trip["ticks"].append(section)


def _walked(ticks: list[str]) -> list[str]:
    """The sections of a trip in the order they were walked – by the middle of their ticks, so one forgotten item
    fetched at the end does not move its whole section."""
    at: dict[str, list[int]] = {}
    for n, section in enumerate(ticks):
        at.setdefault(section, []).append(n)
    return sorted(at, key=lambda s: sorted(at[s])[(len(at[s]) - 1) // 2])


def suggest_order(trips: list[dict[str, Any]], order: list[str]) -> dict[str, Any] | None:
    """{"order": all sections, "sections": the learned ones in their new order, "trips": n} or None."""
    walks = [w for t in trips if len(w := [s for s in _walked(t.get("ticks") or []) if s in order and s != "other"]) >= 2]
    if len(walks) < MIN_TRIPS:
        return None
    before: dict[tuple[str, str], int] = {}
    for walk in walks:
        for i, a in enumerate(walk):
            for b in walk[i + 1:]:
                before[(a, b)] = before.get((a, b), 0) + 1

    def wins(a: str, b: str) -> int:
        """1: a clearly comes first (three trips at least, twice as often as the other way round), -1: b, 0: open."""
        x, y = before.get((a, b), 0), before.get((b, a), 0)
        return 1 if x >= MIN_TRIPS and x >= 2 * y else -1 if y >= MIN_TRIPS and y >= 2 * x else 0

    rank = {s: n for n, s in enumerate(order)}
    seen = [s for s in order if any(s in walk for walk in walks)]
    if not any(wins(b, a) == 1 for i, a in enumerate(seen) for b in seen[i + 1:]):
        return None  # nothing clearly contradicts the order there is
    learned: list[str] = []
    left = list(seen)
    while left:
        # next: a section nothing left clearly has to come before; the present order decides between several
        free = [s for s in left if not any(wins(o, s) == 1 for o in left if o != s)] or left
        nxt = min(free, key=lambda s: rank[s])
        learned.append(nxt)
        left.remove(nxt)

    def against(sequence: list[str]) -> int:
        return sum(before.get((b, a), 0) for i, a in enumerate(sequence) for b in sequence[i + 1:])

    if learned == seen or against(learned) >= against(seen):
        return None
    slots = iter(learned)
    return {"order": [next(slots) if s in seen else s for s in order], "sections": learned, "trips": len(walks)}


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/store_order_answer",
        vol.Required("store"): vol.All(str, vol.Length(min=1, max=60)),
        vol.Required("accept"): bool,
    }
)
@websocket_api.async_response
@journal_user
async def ws_store_order_answer(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    from .sections import merge_order, section_order  # noqa: PLC0415
    from .stock_data import async_get_stock  # noqa: PLC0415

    stock = await async_get_stock(hass)
    store = stock.stores.get(store_key(msg["store"]))
    if store is None:
        connection.send_error(msg["id"], "not_found", "unknown store")
        return
    general = section_order(hass)
    order = merge_order(store["order"], general) if store.get("order") else general
    found = suggest_order(store.get("trips") or [], order)
    if msg["accept"] and found:
        store["order"] = found["order"]
    elif not msg["accept"]:
        store.pop("trips", None)
    stock.save_now()
    connection.send_result(msg["id"], {"order": store.get("order") or order})
