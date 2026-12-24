"""7.26 (Block 111): a stocktake that Home Assistant keeps – pause it, count together, finish it with a summary.

* #462 One open stocktake per place. It holds what should be there at the start and who checked what; every open page
  is told at once (`stocktake_subscribe`). Untouched for 30 days it goes away by itself.
* #463 What the rows book (shelf.py, `stocktake: <id>`) is remembered as `undo_id`: the summary lists expected →
  counted with the value of the difference, and the whole stocktake can be undone – entries changed since stay.
* #464 All compartments with the day of the last check, due ones first.

"Genuss / Hobby" areas only for those who may see them.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import datetime, timedelta
from typing import Any
import uuid

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DATA_STOCK, DOMAIN
from .devices import device_of
from .journal import _count, async_get_journal, journal_user
from .keys import product_key
from .places import norm_compartment, place_key
from .request_ids import REQUEST_ID, idempotent
from .singleton import async_singleton
from .storage_guard import load_guarded
from .tidy import DUE_AFTER_DAYS, async_mark_checked, place_name, stocktake_due, stored_items
from .weights import full_weights

DATA_STOCKTAKES = "stocktakes"
DATA_WS = "stocktakes_ws"
KEEP_OPEN_DAYS = 30
KEEP_DONE = 5
STATUSES = ("ok", "changed", "gone", "moved")
MAX_BOOKINGS = 1000


def _now() -> str:
    return dt_util.now().isoformat(timespec="seconds")


class Stocktakes:
    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._store: Store[dict[str, Any]] = Store(hass, 1, f"{DOMAIN}.stocktakes")
        self.open: dict[str, dict[str, Any]] = {}
        self.done: list[dict[str, Any]] = []  # newest first
        self._listeners: dict[str, set[Callable[[dict[str, Any]], None]]] = {}

    async def async_load(self) -> None:
        load_guarded(await self._store.async_load(), self._load_data, "stocktakes")

    def _load_data(self, data: dict[str, Any]) -> None:
        def good(take: Any) -> bool:
            return isinstance(take, dict) and isinstance(take.get("id"), str) and isinstance(take.get("items"), list) and isinstance(take.get("marks"), dict)

        self.open = {t["id"]: t for t in data.get("open", []) if good(t)}
        self.done = [t for t in data.get("done", []) if good(t)][:KEEP_DONE]
        self._prune()

    def _prune(self) -> None:
        cutoff = (dt_util.now() - timedelta(days=KEEP_OPEN_DAYS)).isoformat()
        self.open = {k: t for k, t in self.open.items() if str(t.get("changed") or "") >= cutoff}
        self.done = [t for t in self.done if str(t.get("finished") or "") >= cutoff][:KEEP_DONE]

    def save(self) -> None:
        self._prune()
        self._store.async_delay_save(lambda: {"open": list(self.open.values()), "done": self.done}, 2)

    # ----- one stocktake -----

    def items_at(self, area_id: str | None, compartment: str | None) -> list[dict[str, Any]]:
        """What should be there: a compartment, or the whole area without one."""
        wanted = place_key("", compartment)
        out = []
        for item in stored_items(self.hass):
            if (item["area_id"] or "") != (area_id or "") or (norm_compartment(compartment) and place_key("", item["compartment"]) != wanted):
                continue
            device = device_of(self.hass, item["cc"])
            if device:
                out.append({"device_id": device.id, **{k: item[k] for k in ("content", "kind", "amount", "unit", "area_id", "compartment")}})
        return out

    def start(self, area_id: str | None, compartment: str | None, user: Any) -> dict[str, Any]:
        """The open stocktake of this place, else a new one."""
        key = place_key(area_id, compartment)
        self._prune()
        take = next((t for t in self.open.values() if place_key(t["area_id"], t["compartment"]) == key), None)
        if take is None:
            take = {
                "id": uuid.uuid4().hex[:12], "area_id": area_id or "", "compartment": norm_compartment(compartment), "started": _now(), "changed": _now(),
                "by": user.name if user else None, "items": self.items_at(area_id, compartment), "marks": {}, "bookings": [],
            }
            self.open[take["id"]] = take
            self.save()
        return take

    def mark(self, take: dict[str, Any], marks: dict[str, dict[str, Any]], user: Any) -> None:
        for device_id, mark in marks.items():
            kept = {k: v for k, v in mark.items() if v is not None}
            if kept:
                take["marks"][device_id] = {**kept, "user": user.name if user else None, "user_id": user.id if user else None}
            else:
                take["marks"].pop(device_id, None)
        take["changed"] = _now()
        self.save()
        self.tell(take)

    def book(self, take_id: str, undo_id: str) -> None:
        """shelf.py: a row of this stocktake booked something."""
        if (take := self.open.get(take_id)) is not None:
            take["bookings"] = [*take["bookings"], undo_id][-MAX_BOOKINGS:]
            take["changed"] = _now()
            self.save()

    def drop(self, take: dict[str, Any], finished: bool) -> None:
        self.open.pop(take["id"], None)
        if finished:
            take["finished"] = _now()
            self.done.insert(0, take)
        self.save()
        self.tell(take, closed="finished" if finished else "discarded")
        self._listeners.pop(take["id"], None)

    def get(self, take_id: str) -> dict[str, Any] | None:
        return self.open.get(take_id) or next((t for t in self.done if t["id"] == take_id), None)

    # ----- for the pages -----

    def view(self, take: dict[str, Any]) -> dict[str, Any]:
        return {k: v for k, v in take.items() if k != "bookings"} | {"booked": len(take["bookings"])}

    def brief(self, take: dict[str, Any]) -> dict[str, Any]:
        areas = {a.id: a.name for a in _areas(self.hass)}
        checked = [m for m in take["marks"].values() if m.get("status")]
        return {
            **{k: take.get(k) for k in ("id", "area_id", "compartment", "started", "changed", "finished", "undone") if take.get(k) is not None},
            "place": place_name(areas.get(take["area_id"], ""), take["compartment"], self.hass.config.language or "en"),
            "total": len({i["device_id"] for i in take["items"]} | {d for d, m in take["marks"].items() if m.get("status")}),
            "checked": len(checked),
            "users": sorted({str(n) for n in (take.get("by"), *(m.get("user") for m in checked)) if n}, key=str.casefold),
        }

    @callback
    def subscribe(self, take_id: str, listener: Callable[[dict[str, Any]], None]) -> Callable[[], None]:
        listeners = self._listeners.setdefault(take_id, set())
        listeners.add(listener)
        return lambda: listeners.discard(listener)

    @callback
    def tell(self, take: dict[str, Any], closed: str | None = None) -> None:
        for listener in list(self._listeners.get(take["id"], ())):
            listener({"stocktake": self.view(take), **({"closed": closed} if closed else {})})

    # ----- the end -----

    async def async_summary(self, take: dict[str, Any]) -> dict[str, Any]:
        """Expected → counted, line by line from the journal; what was undone on the way is not in it."""
        journal = await async_get_journal(self.hass)
        await journal.async_flush()
        lines = [line for undo_id in take["bookings"] for r in journal.booking(undo_id) if not r.get("undone") and (line := self._line(r))]
        values = [line["value"] for line in lines if line.get("value") is not None]
        return {
            **self.brief(take),
            "lines": lines,
            "missing": round(-sum(v for v in values if v < 0), 2),
            "found": round(sum(v for v in values if v > 0), 2),
            "unpriced": sum(1 for line in lines if line.get("value") is None and line["kind"] != "moved"),
        }

    def _line(self, record: dict[str, Any]) -> dict[str, Any] | None:
        parts = record.get("parts") or []
        line = {"id": record["id"], "content": record["content"], "kind": record["kind"], "user": record.get("user")}
        if record["kind"] == "moved":
            to = record.get("to") or {}
            return {**line, "n": record.get("n"), "to": place_name(to.get("area") or "", to.get("compartment") or "", self.hass.config.language or "en")}
        counts = [sum(_count(p[side]) for p in parts) for side in ("before", "after")]
        unit = "g" if record.get("grams") else "ml" if record.get("ml") else ""
        if counts[0] == counts[1] or unit:
            held = [sum(((p[side] or {}).get("held") or [0])[0] for p in parts) for side in ("before", "after")]
            if held[0] == held[1]:
                return None
            known = next((h for p in parts for h in ((p["before"] or {}).get("held"), (p["after"] or {}).get("held")) if h), None)
            line |= {"before": held[0], "after": held[1], "unit": known[1] if known else unit}
        else:
            line |= {"before": counts[0], "after": counts[1], "unit": ""}
        value = self._worth(parts, bool(line["unit"]))
        return {**line, **({"value": value} if value is not None else {})}

    def _worth(self, parts: list[dict[str, Any]], measured: bool) -> float | None:
        """Price of a pack × what changed; None when the price (or the size of a pack) is not known."""
        from .consumption import price_of  # noqa: PLC0415 - avoids an import cycle
        stock = self.hass.data.get(DOMAIN, {}).get(DATA_STOCK)
        total = 0.0
        for part in parts:
            snap = part["before"] if (part["before"] or {}).get("content") else part["after"]
            product = (snap or {}).get("product") or {}
            price = price_of(product, (stock.prices if stock else {}).get(product_key((snap or {}).get("content") or "")))
            if price is None:
                return None
            if measured:
                size = full_weights(product, stock=stock, content=snap.get("content"), kind=snap.get("kind"))["values"].get("net")
                if not size:
                    return None
                had, has = (((part[side] or {}).get("held") or [0])[0] for side in ("before", "after"))
                total += price["price"] * (has - had) / float(size)
            else:
                total += price["price"] * (_count(part["after"]) - _count(part["before"])) / max(1, int(product.get("pack_size") or 1))
        return round(total, 2)

    async def async_undo(self, take: dict[str, Any]) -> dict[str, Any]:
        """Newest first; what was changed since stays as it is and is named."""
        journal = await async_get_journal(self.hass)
        await journal.async_flush()
        undone, kept = 0, []
        for undo_id in reversed(take["bookings"]):
            records = [r for r in journal.booking(undo_id) if not r.get("undone")]
            if not records:
                continue
            try:
                undone += len(await journal.async_undo_booking(undo_id))
            except HomeAssistantError:
                kept += [r["content"] for r in records]
        take["undone"] = _now()
        self.save()
        return {"undone": undone, "kept": sorted(set(kept), key=str.casefold)}


def _areas(hass: HomeAssistant) -> list[Any]:
    from homeassistant.helpers import area_registry as ar  # noqa: PLC0415

    return list(ar.async_get(hass).async_list_areas())


async def async_get_stocktakes(hass: HomeAssistant) -> Stocktakes:
    async def create() -> Stocktakes:
        takes = Stocktakes(hass)
        await takes.async_load()
        return takes

    return await async_singleton(hass, DATA_STOCKTAKES, create)


def places(hass: HomeAssistant, stock: Any, hidden: set[str], now: datetime) -> list[dict[str, Any]]:
    """#464: every compartment with content; due ones first (never checked, then the longest ago)."""
    found: dict[str, dict[str, Any]] = {}
    lang, today = hass.config.language or "en", now.date()
    for item in stored_items(hass):
        if item["area_id"] in hidden:
            continue
        key = place_key(item["area_id"], item["compartment"])
        place = found.setdefault(
            key, {"area_id": item["area_id"], "compartment": item["compartment"], "place": place_name(item["area"], item["compartment"], lang), "count": 0}
        )
        place["count"] += 1
    for key, place in found.items():
        last, days = stock.checked.get(key) or "", None
        if last and (day := dt_util.parse_date(last)):
            days = (today - day).days
        place |= {"last_checked": last if days is not None else None, "days": days, "due": days is None or days >= DUE_AFTER_DAYS}
    return sorted(found.values(), key=lambda p: (p["last_checked"] or "", p["place"].casefold()))


# ---------- WebSocket ----------


def _hidden(hass: HomeAssistant, connection: websocket_api.ActiveConnection) -> set[str]:
    from .household import leisure_allowed, leisure_area_ids  # noqa: PLC0415 - avoids an import cycle

    return set() if leisure_allowed(hass, connection.user) else leisure_area_ids(hass)


async def _find(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any], only_open: bool = True) -> tuple[Stocktakes, dict[str, Any] | None]:
    takes = await async_get_stocktakes(hass)
    take = takes.open.get(msg["stocktake"]) if only_open else takes.get(msg["stocktake"])
    if take is None or take["area_id"] in _hidden(hass, connection):
        connection.send_error(msg["id"], "not_found", "no such stocktake")
        return takes, None
    return takes, take


def _command(name: str, **fields: Any) -> Callable[[Any], Any]:
    schema = {vol.Required("type"): f"{DOMAIN}/{name}", vol.Optional("request_id"): REQUEST_ID}
    if name not in ("stocktake_start", "stocktake_places"):
        schema[vol.Required("stocktake")] = vol.All(str, vol.Length(min=1, max=64))
    schema.update({vol.Optional(k): v for k, v in fields.items()})

    def decorate(func: Any) -> Any:
        return websocket_api.websocket_command(schema)(idempotent(websocket_api.async_response(journal_user(func))))

    return decorate


@_command("stocktake_start", area_id=vol.Any(None, str), compartment=vol.All(str, vol.Length(max=80)))
async def ws_start(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if (msg.get("area_id") or "") in _hidden(hass, connection):
        connection.send_error(msg["id"], "not_found", "no such place")
        return
    takes = await async_get_stocktakes(hass)
    connection.send_result(msg["id"], {"stocktake": takes.view(takes.start(msg.get("area_id"), msg.get("compartment") or "", connection.user))})


_MARKS = {str: {vol.Optional("status"): vol.Any(None, vol.In(STATUSES)), vol.Optional("counted"): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=0, max=99999)))}}


@_command("stocktake_mark", marks=_MARKS)
async def ws_mark(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    takes, take = await _find(hass, connection, msg)
    if take is not None:
        takes.mark(take, msg.get("marks") or {}, connection.user)
        connection.send_result(msg["id"], {"booked": len(take["bookings"])})


@_command("stocktake_finish")
async def ws_finish(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    takes, take = await _find(hass, connection, msg)
    if take is None:
        return
    from .stock_data import async_get_stock  # noqa: PLC0415

    now = dt_util.now()
    # every compartment that was looked at counts as checked, an empty one too
    checked = {(i["area_id"], i["compartment"]) for i in take["items"]} or {(take["area_id"], take["compartment"])}
    for area_id, compartment in checked:
        await async_mark_checked(hass, area_id, compartment, now.date())
    summary = await takes.async_summary(take)
    takes.drop(take, True)
    connection.send_result(msg["id"], {**summary, "due": stocktake_due(hass, await async_get_stock(hass), now.date())})


@_command("stocktake_summary")
async def ws_summary(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    takes, take = await _find(hass, connection, msg, only_open=False)
    if take is not None:
        connection.send_result(msg["id"], await takes.async_summary(take))


@_command("stocktake_undo")
async def ws_undo(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """For those who counted, and administrators."""
    takes, take = await _find(hass, connection, msg, only_open=False)
    if take is None:
        return
    user = connection.user
    journal = await async_get_journal(hass)
    who = {m.get("user_id") for m in take["marks"].values()} | {r.get("user_id") for b in take["bookings"] for r in journal.booking(b)}
    if not (user and (user.is_admin or user.id in who)):
        connection.send_error(msg["id"], "unauthorized", "only for those who counted")
        return
    connection.send_result(msg["id"], await takes.async_undo(take))


@_command("stocktake_discard")
async def ws_discard(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Closes it without a summary; what was booked stays booked."""
    takes, take = await _find(hass, connection, msg)
    if take is not None:
        takes.drop(take, False)
        connection.send_result(msg["id"], {})


@_command("stocktake_places")
async def ws_places(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    from .stock_data import async_get_stock  # noqa: PLC0415

    hidden = _hidden(hass, connection)
    takes = await async_get_stocktakes(hass)
    connection.send_result(
        msg["id"],
        {
            "places": places(hass, await async_get_stock(hass), hidden, dt_util.now()),
            "open": [takes.brief(t) for t in takes.open.values() if t["area_id"] not in hidden],
            "done": [takes.brief(t) for t in takes.done if t["area_id"] not in hidden],
        },
    )


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/stocktake_subscribe", vol.Required("stocktake"): str})
@websocket_api.async_response
async def ws_subscribe(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    takes, take = await _find(hass, connection, msg)
    if take is None:
        return

    @callback
    def send(data: dict[str, Any]) -> None:
        connection.send_message(websocket_api.event_message(msg["id"], data))

    connection.subscriptions[msg["id"]] = takes.subscribe(take["id"], send)
    connection.send_result(msg["id"])
    send({"stocktake": takes.view(take)})


@callback
def async_setup_stocktakes(hass: HomeAssistant) -> None:
    if hass.data.setdefault(DOMAIN, {}).get(DATA_WS):
        return
    hass.data[DOMAIN][DATA_WS] = True
    for command in (ws_start, ws_mark, ws_finish, ws_summary, ws_undo, ws_discard, ws_places, ws_subscribe):
        websocket_api.async_register_command(hass, command)
