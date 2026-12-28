"""6.16 (#262): journal of all bookings – put away, eaten, thrown away, moved, opened – of the last 30 days.

Larder does not log in every place that changes the stock. It watches its own entities instead (contents,
count, compartment and the area of the device), the way Home Assistant reports them, and compares what an
entry looked like before and after a change. That catches every way in: the dashboard, the card, the
device page, automations and services.

* Changes that belong together (one WebSocket command: a receipt, a move that splits a pack) are collected
  in a *scope* and become one entry per product. Without a scope the changes of one entry within a few
  seconds are one booking.
* The person comes from the scope (the WebSocket connection) or from the context of the state change.
* What the stock alone cannot tell (eaten or thrown away, cooked) the operation names in its scope.
* **Undo** (administrators) restores the entries of one booking as they were before – as long as nothing
  has changed them since. Consumption and history records of the booking are taken back as well.
"""

from __future__ import annotations

import asyncio
from collections.abc import Awaitable, Callable, Iterator
from contextlib import contextmanager
from contextvars import ContextVar
from datetime import date, datetime, timedelta
import functools
import logging
import time
from typing import Any
import uuid

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.const import EVENT_HOMEASSISTANT_STARTED, EVENT_STATE_CHANGED, STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import CoreState, Event, HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import area_registry as ar, device_registry as dr, entity_registry as er
from homeassistant.helpers.event import async_call_later
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import CONF_CC, DATA_STOCK, DISPOSABLE_KINDS, DOMAIN, PACK_KINDS, larder_id
from .devices import cc_of_device, device_of, entry_of
from .entity import kind_of
from .entries import entity_id_of
from .errors import send_error
from .journal_pack import pack, unpack
from .keys import product_key
from .measure import Worked, async_get_measure
from .request_ids import REQUEST_ID, idempotent
from .singleton import async_singleton
from .storage_guard import load_guarded
from .weights import held_amount

_LOGGER = logging.getLogger(__name__)

DATA_JOURNAL = "journal"
DATA_WS = "journal_ws_registered"
STORAGE_KEY = f"{DOMAIN}.journal"
STORAGE_VERSION = 1
KEEP_DAYS = 30
MAX_RECORDS = 3000
SAVE_DELAY = 60  # seconds: bookings of one minute are written together (at the latest when Home Assistant stops)
SETTLE = 2.0  # seconds: changes of one entry within this time are one booking
WATCHED = ("content", "portions", "compartment")
KINDS = ("added", "taken", "eaten", "thrown", "cooked", "moved", "opened", "transfer", "removed")  # removed (7.19.1): it was never there
TAKING = ("eaten", "thrown", "cooked")
PRODUCT_KEYS = (
    "brand", "package", "ean", "kcal_100g", "kcal_portion", "nutrients", "nutri_score", "allergens", "source",
    "opened", "price", "value", "value_initial", "price_source", "store", "pack_size", "piece", "pao", "table",
    "tare", "gross", "net", "weights_entered", "left", "start_amount",  # 7.16: undo brings weights and what was left back
)
# attributes of the content that count as a change of the stock (7.16: also what is left and the weights)
WATCHED_ATTRS = ("opened", "left", "tare", "gross", "net")

_SCOPE: ContextVar[dict[str, Any] | None] = ContextVar("larder_journal_scope", default=None)


async def after_events() -> None:
    """7.38.1: before a `journal_scope`. Newer versions of Home Assistant deliver what changes during an event only after
    it. Whatever an event started – an automation, a tap on a notification – would then book outside its scope: without
    the person, without an undo. One turn of the event loop later that event is over."""
    await asyncio.sleep(0)


@contextmanager
def journal_scope(kind: str | None = None, user_id: str | None = None, via: str | None = None, note: str | None = None) -> Iterator[dict[str, Any]]:
    """Changes made inside belong to one booking (per product); `kind` names what happened.

    6.21 (#304): `via="automation"` marks bookings made by a Larder action (automation, script, NFC, Assist).
    7.16 (#429): `note` says what it was for ("Mix: Summer evening").
    """
    outer = _SCOPE.get() or {}
    scope = {
        "group": outer.get("group") or uuid.uuid4().hex[:12],
        "kind": kind or outer.get("kind"),
        "user_id": user_id or outer.get("user_id"),
        "via": via or outer.get("via"),
        "note": note or outer.get("note"),
    }
    token = _SCOPE.set(scope)
    try:
        yield scope
    finally:
        _SCOPE.reset(token)


def undo_id_of(booked: list[dict[str, Any]]) -> str | None:
    """7.23 (#440): what `larder.undo` and the button in a push need for these bookings."""
    if not booked:
        return None
    return booked[0]["id"] if len(booked) == 1 else booked[0].get("batch")


def scope_user_id() -> str | None:
    """7.8: the person of the booking going on (WebSocket user, Assist, action) – None outside a scope."""
    return (_SCOPE.get() or {}).get("user_id")


def journal_user(
    func: Callable[[HomeAssistant, websocket_api.ActiveConnection, dict[str, Any]], Awaitable[None]],
) -> Callable[[HomeAssistant, websocket_api.ActiveConnection, dict[str, Any]], Awaitable[None]]:
    """Decorator for WebSocket handlers: what the command changes is one booking by this person."""

    @functools.wraps(func)
    async def wrapper(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
        started = time.monotonic()
        with journal_scope(user_id=connection.user.id if connection.user else None):
            work = Worked(func(hass, connection, msg))  # 7.36 (#491): working and waiting apart
            await work
        async_get_measure(hass).note(msg["type"].split("/", 1)[-1], time.monotonic() - started, work.seconds)  # 7.30 (#475)

    return wrapper


def _count(snap: dict[str, Any] | None) -> int:
    """Packs or pieces in an entry (0 when empty or gone; an entry without a count is one)."""
    if not snap or not snap.get("content"):
        return 0
    if snap.get("unit") not in (None, "pieces", "portions"):
        return 1
    return max(1, int(snap.get("count") or 0))


def _used(parts: list[dict[str, Any]]) -> tuple[float, str] | None:
    """7.16: how much g / ml a booking took (None when that is not known for every entry, or nothing was taken)."""
    total, unit = 0.0, None
    for part in parts:
        before, after = part["before"] or {}, part["after"] or {}
        had = before.get("held") if before.get("content") else [0, None]
        has = after.get("held") if after.get("content") else [0, None]
        if not had or not has:
            return None
        for amount in (had, has):
            if amount[1] and unit and amount[1] != unit:
                return None
            unit = unit or amount[1]
        total += had[0] - has[0]
    return (round(total, 1), unit) if unit and total > 0.04 else None


def _place(snap: dict[str, Any] | None) -> tuple[str | None, str]:
    return ((snap or {}).get("area_id") or None, (snap or {}).get("compartment") or "")


class Journal:
    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self.records: list[dict[str, Any]] = []
        self._known: dict[str, dict[str, Any] | None] = {}  # cc → last snapshot
        self._pending: dict[str, dict[str, Any]] = {}  # group → {"ccs": {cc: before}, "kind", "user_id", "cancel"}
        self._watching = False
        self._seq = 0
        self._lines: dict[str, str] = {}  # id → the booking as it is stored (journal_pack.py), as long as nothing changed it
        self._write_due = False
        self.grams_fixed = False  # 7.26 (#478): see journal_fix.py

    def _next_seq(self) -> int:
        self._seq += 1
        return self._seq

    async def async_load(self) -> None:
        load_guarded(await self._store.async_load(), self._load_data, "journal")  # 6.34 (#334)

    def _load_data(self, data: dict[str, Any]) -> None:
        """Read the stored data (also old or broken data, see storage_guard)."""
        self.records = [r for r in data.get("records", []) if isinstance(r, dict)]  # up to 7.35
        for line in data.get("lines", []):
            if isinstance(line, str) and (record := unpack(line)) is not None:
                self.records.append(record)
                if record.get("id"):
                    self._lines[record["id"]] = line
        if data.get("records"):
            self._save()  # 7.37.1: make the big file of 7.35 and before small now, not with the next booking
        self.grams_fixed = bool(data.get("grams_fixed"))
        self._seq = max((int(r.get("seq") or 0) for r in self.records), default=0)
        self._prune()

    def _save(self, only_new: bool = False) -> None:
        """7.36 (#491): at most once a minute. `only_new`: bookings were added, none of the older ones was changed."""
        if not only_new:
            self._lines.clear()
        if self._write_due:
            return  # a second call would put the writing off
        self._write_due = True
        self._store.async_delay_save(self._data, SAVE_DELAY)

    def _data(self) -> dict[str, Any]:
        self._write_due = False
        lines, self._lines = self._lines, {}
        out = []
        for record in self.records:
            line = lines.get(record["id"]) if record.get("id") else None
            line = line or pack(record)
            if record.get("id"):
                self._lines[record["id"]] = line
            out.append(line)
        # "records" stays empty: an older version of Larder then starts with an empty journal instead of a broken one
        return {"records": [], "lines": out, "grams_fixed": self.grams_fixed}

    def _prune(self) -> None:
        cutoff = (dt_util.now() - timedelta(days=KEEP_DAYS)).isoformat()
        self.records = [r for r in self.records if str(r.get("ts", "")) >= cutoff][-MAX_RECORDS:]

    # ----- watching -----

    @callback
    def async_start(self) -> None:
        if self._watching:
            return
        self._watching = True
        hass = self.hass
        hass.bus.async_listen(EVENT_STATE_CHANGED, self._state_changed)
        hass.bus.async_listen(dr.EVENT_DEVICE_REGISTRY_UPDATED, self._device_updated)
        if hass.state is CoreState.running:
            self._snapshot_all()
        else:
            hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STARTED, self._started)

    @callback
    def _started(self, _event: Event) -> None:
        """7.38.1: a method, not a lambda – Home Assistant runs a lambda in a worker thread, and no task starts there."""
        self._snapshot_all()

    @callback
    def _snapshot_all(self) -> None:
        for entry in self.hass.config_entries.async_entries(DOMAIN):
            if cc := entry.data.get(CONF_CC):
                # an entry still loading is known, but how it looked is not: its first states book nothing
                self._known[cc] = self.snapshot(cc)
        if not self.grams_fixed and self.hass.state is CoreState.running:
            from .journal_fix import async_fix_grams  # noqa: PLC0415 - only once

            self.hass.async_create_background_task(async_fix_grams(self.hass, self), "larder journal grams")

    def snapshot(self, cc: str) -> dict[str, Any] | None:
        """How an entry looks right now; None if it is gone (or not loaded: `{"loading": True}`)."""
        hass = self.hass
        entry = entry_of(hass, cc)
        if entry is None:
            return None

        def state(platform: str, key: str):
            entity_id = entity_id_of(hass, platform, cc, key)
            return hass.states.get(entity_id) if entity_id else None

        content = state("text", "content")
        if content is None or content.state in (STATE_UNAVAILABLE,):
            return {"loading": True}

        def value(platform: str, key: str) -> str | None:
            st = state(platform, key)
            return None if st is None or st.state in (STATE_UNKNOWN, STATE_UNAVAILABLE) else st.state

        try:
            count = int(float(value("number", "portions") or 0))
        except ValueError:
            count = 0
        device = device_of(hass, cc, entry)
        text = "" if content.state == STATE_UNKNOWN else content.state.strip()
        kind, unit = kind_of(entry), value("select", "unit")
        product = {k: content.attributes[k] for k in PRODUCT_KEYS if content.attributes.get(k) not in (None, "")}
        amount = None
        if (counted := held_amount(unit, value("number", "portions") or 0)) is not None:
            amount = counted[0]
        return {
            "cc": cc,
            "device_id": device.id if device else None,
            "kind": kind,
            "name": (device.name_by_user or device.name) if device else entry.title,
            "content": text,
            "count": count,
            "unit": unit,
            **({"amount": amount} if amount is not None else {}),
            "held": self._held(cc, kind, text, count, amount, unit, product),
            "area_id": device.area_id if device else None,
            "compartment": (value("text", "compartment") or "").strip(),
            "best_before": value("date", "best_before"),
            "filled_at": value("datetime", "filled_at"),
            "product": product,
        }

    def _held(self, cc: str, kind: str, content: str, count: int, amount: float | None, unit: str | None, product: dict[str, Any]) -> list[Any] | None:
        """7.16: [amount, "g" | "ml"] in the entry – an opened pack with what is left; None when not known."""
        if not content:
            return None
        if amount is not None:
            return list(held_amount(unit, amount) or ()) if amount > 0 else None
        if kind not in PACK_KINDS:
            return None
        from .weights import entry_amount  # noqa: PLC0415 - avoids an import cycle

        known = entry_amount({**product, "content": content, "kind": kind, "cc": cc, "count": max(1, count)}, self.hass.data.get(DOMAIN, {}).get(DATA_STOCK))
        return list(known) if known else None

    def _cc_of_entity(self, entity_id: str) -> str | None:
        entity = er.async_get(self.hass).async_get(entity_id)
        if entity is None or entity.platform != DOMAIN or not entity.unique_id:
            return None
        for key in WATCHED:
            if entity.unique_id.endswith(f"_{key}"):
                return entity.unique_id[: -len(key) - 1]
        return None

    @callback
    def _state_changed(self, event: Event) -> None:
        entity_id = event.data.get("entity_id", "")
        if entity_id.startswith("select."):
            if event.data.get("old_state") is not None and event.data.get("new_state") is not None:
                entity = er.async_get(self.hass).async_get(entity_id)
                if entity is not None and entity.platform == DOMAIN and (entity.unique_id or "").endswith("_unit"):
                    self._refresh(entity.unique_id[: -len("_unit")])
            return
        if not entity_id.startswith(("text.", "number.")):
            return
        if (cc := self._cc_of_entity(entity_id)) is None:
            return
        old, new = event.data.get("old_state"), event.data.get("new_state")
        if old is None and self.hass.state is not CoreState.running:
            # 7.24.1: Home Assistant starts and the entries load – nothing happened; how they look is noted once it runs
            self._known.setdefault(cc, {"loading": True})
            return
        if old is not None and new is not None and old.state == new.state and all(old.attributes.get(k) == new.attributes.get(k) for k in WATCHED_ATTRS):
            if any(old.attributes.get(k) != new.attributes.get(k) for k in PRODUCT_KEYS):
                self._refresh(cc)
            return
        self._touch(cc, event.context.user_id)

    @callback
    def _refresh(self, cc: str) -> None:
        """7.25: the unit, the price … changed. No booking, but the next one starts (and its undo ends) with it."""
        if (self._known.get(cc) or {}).get("loading") or cc not in self._known:
            return
        now = self.snapshot(cc)
        if (now or {}).get("loading"):
            return
        last, self._known[cc] = self._known[cc], now
        for pending in self._pending.values():
            if cc in pending["after"] and pending["after"][cc] == last:  # not a booking before the last one
                pending["after"][cc] = now

    @callback
    def _device_updated(self, event: Event) -> None:
        if event.data.get("action") != "update" or "area_id" not in (event.data.get("changes") or {}):
            return
        device = dr.async_get(self.hass).async_get(event.data["device_id"])
        if device is not None and (cc := larder_id(device)):
            self._touch(cc, event.context.user_id if event.context else None)

    @callback
    def _touch(self, cc: str, user_id: str | None) -> None:
        scope = _SCOPE.get()
        group = scope["group"] if scope else f"cc:{cc}"
        pending = self._pending.setdefault(group, {"ccs": {}, "after": {}, "kind": None, "user_id": None, "cancel": None, "ts": dt_util.now().isoformat(timespec="seconds"), "seq": self._next_seq()})
        if cc not in pending["ccs"]:
            pending["ccs"][cc] = self._known.get(cc)
        # how it looks now is how it looked before the next change (also for another booking of the same entry)
        now = self.snapshot(cc)
        if not (now or {}).get("loading") or cc not in self._known:
            self._known[cc] = now
        pending["after"][cc] = now
        if scope and scope.get("kind"):
            pending["kind"] = scope["kind"]
        pending["user_id"] = pending["user_id"] or (scope or {}).get("user_id") or user_id
        pending["via"] = pending.get("via") or (scope or {}).get("via")
        pending["note"] = pending.get("note") or (scope or {}).get("note")
        pending["portion"] = pending.get("portion") or (scope or {}).get("portion")  # 7.39.1: portion.py
        if pending["cancel"]:
            pending["cancel"]()
        pending["cancel"] = async_call_later(self.hass, SETTLE, self._flush_later(group))

    def _flush_later(self, group: str):
        @callback
        def run(_now: datetime) -> None:
            self.hass.async_create_task(self.async_flush(group), f"{DOMAIN}_journal_flush")

        return run

    async def async_flush(self, group: str | None = None) -> list[dict[str, Any]]:
        """Turn the collected changes into bookings (all of them without `group`) and return the new ones."""
        booked: list[dict[str, Any]] = []
        for key in [group] if group else list(self._pending):
            pending = self._pending.pop(key, None)
            if pending is None:
                continue
            if pending["cancel"]:
                pending["cancel"]()
            booked += await self._async_book(pending)
        return booked

    async def _async_book(self, pending: dict[str, Any]) -> list[dict[str, Any]]:
        from .leisure_log import async_report  # noqa: PLC0415 - avoids an import cycle
        from .stock_events import async_tell  # noqa: PLC0415

        parts: list[dict[str, Any]] = []
        for cc, before in pending["ccs"].items():
            after = pending["after"].get(cc)
            if (after or {}).get("loading"):
                after = self.snapshot(cc)  # removed meanwhile (None) or reloading
                if after is None:
                    self._known[cc] = None
            if (after or {}).get("loading"):
                continue  # reloading: nothing happened to the stock
            if before == after or (before or {}).get("loading"):
                continue
            parts.append({"cc": cc, "before": before, "after": after})
        if not parts:
            return []
        if pending["kind"] == "undo":
            await async_report(self.hass, parts, pending, [])
            return []
        by_product: dict[str, list[dict[str, Any]]] = {}
        for part in parts:
            snap = part["after"] if (part["after"] or {}).get("content") else part["before"]
            content = (snap or {}).get("content") or ""
            if content:
                by_product.setdefault(content.casefold(), []).append(part)
        user_id = pending["user_id"]
        user = await self.hass.auth.async_get_user(user_id) if user_id else None
        booked: list[dict[str, Any]] = []
        for group in by_product.values():
            if (record := self._record(group, pending["kind"])) is None:
                continue
            if portion := pending.get("portion"):
                self._portion(record, group, portion)
            record.update({"ts": pending["ts"], "seq": pending["seq"], "user_id": user_id, "user": user.name if user else None})
            if pending.get("via"):
                record["via"] = pending["via"]
            if pending.get("note"):
                record["note"] = pending["note"]
            self.records.append(record)
            booked.append(record)
        if len(booked) > 1:  # 7.23 (#440): one dish, several products – undone together
            batch = uuid.uuid4().hex[:12]
            for record in booked:
                record["batch"] = batch
        self.records.sort(key=lambda r: (str(r.get("ts", "")), int(r.get("seq") or 0)))  # in the order they began
        self._prune()
        self._save(only_new=True)
        await async_report(self.hass, parts, pending, booked)
        async_tell(self.hass, parts, pending, booked)  # 7.17 (#413, #414)
        from .people import async_people_booked  # noqa: PLC0415 - avoids an import cycle

        await async_people_booked(self.hass, booked)  # 7.45 (#53)
        return booked

    def _record(self, parts: list[dict[str, Any]], hint: str | None) -> dict[str, Any] | None:
        delta = sum(_count(p["after"]) - _count(p["before"]) for p in parts)
        moved = [p for p in parts if _count(p["before"]) and _count(p["after"]) and _place(p["before"]) != _place(p["after"])]
        opened = any(
            (p["after"] or {}).get("product", {}).get("opened") and not ((p["before"] or {}).get("product") or {}).get("opened")
            for p in parts if (p["after"] or {}).get("content")
        )
        losing = [p for p in parts if _count(p["after"]) < _count(p["before"])]
        gaining = [p for p in parts if _count(p["after"]) > _count(p["before"])]
        kind = hint if hint in KINDS else None
        used = _used(parts)
        if kind in TAKING and delta >= 0 and not (delta == 0 and used):  # 7.16: some grams of an opened pack count too
            kind = None
        if kind == "removed" and delta >= 0 and not (delta == 0 and used):  # 7.25: some grams counted wrong
            kind = None
        if kind is None:
            if delta > 0:
                kind = "added"
            elif delta < 0:
                kind = "taken"
            elif hint == "added" and delta == 0 and _used([{"before": p["after"], "after": p["before"]} for p in parts]):
                kind = "added"  # 7.26: some g / ml more than expected
            elif opened:
                kind = "opened"
            elif moved or (losing and gaining):
                kind = "moved"
            else:
                return None
        if kind == "moved":
            n = sum(_count(p["after"]) for p in moved) + sum(_count(p["after"]) - _count(p["before"]) for p in gaining)
            source = (moved[0]["before"] if moved else losing[0]["before"] if losing else None)
            target = (moved[0]["after"] if moved else gaining[0]["after"] if gaining else None)
        elif kind in ("opened", "transfer"):
            n = 1
            source = parts[0]["before"]
            target = next((p["after"] for p in parts if (p["after"] or {}).get("product", {}).get("opened")), None) or (gaining[0]["after"] if gaining else parts[0]["after"])
        else:
            n = abs(delta)
            source = losing[0]["before"] if losing else parts[0]["before"] if used and kind in (*TAKING, "removed") else None
            target = gaining[0]["after"] if gaining else None
        if kind == "transfer" and used and not gaining and hint == "transfer":
            n, target = 0, None  # 7.22 (#436): some grams for a mix, not a whole pack into a container
        main = next((s for s in (target, source) if s), parts[0]["after"] or parts[0]["before"])
        return {
            "id": uuid.uuid4().hex[:12],
            "ts": dt_util.now().isoformat(timespec="seconds"),
            "kind": kind,
            "content": main["content"],
            "item_kind": main.get("kind"),
            "n": n,
            **({"grams" if used[1] == "g" else "ml": used[0]} if used and (kind in ("taken", *TAKING) or (kind == "removed" and not n) or (kind == "transfer" and not n)) else {}),
            "from": self._place_of(source) if kind in ("taken", "eaten", "thrown", "cooked", "moved", "opened", "transfer", "removed") else None,
            "to": self._place_of(target) if kind in ("added", "moved", "opened", "transfer") else None,
            "parts": parts,
        }

    def _portion(self, record: dict[str, Any], parts: list[dict[str, Any]], portion: dict[str, Any]) -> None:
        """7.39.1: some g / ml went from one entry into a container – how much, from where to where."""
        sides = {p["cc"]: p for p in parts}
        source, target = sides.get(portion["from"]) or {}, sides.get(portion["to"]) or {}
        record.pop("grams", None)
        record.pop("ml", None)
        record.update({"kind": "transfer", "n": 0, "portion": True, **{k: portion[k] for k in ("grams", "ml") if portion.get(k)}})
        record.update({"from": self._place_of(source.get("before")), "to": self._place_of(target.get("after"))})

    def _place_of(self, snap: dict[str, Any] | None) -> dict[str, Any] | None:
        if not snap:
            return None
        area = ar.async_get(self.hass).async_get_area(snap["area_id"]) if snap.get("area_id") else None
        return {"area_id": snap.get("area_id"), "area": area.name if area else None, "compartment": snap.get("compartment") or "", "name": snap.get("name")}

    # ----- reading and undo -----

    async def async_list(self, user_id: str | None = None, area_id: str | None = None, kind: str | None = None) -> list[dict[str, Any]]:
        await self.async_flush()
        self._prune()
        out = []
        for record in reversed(self.records):
            if user_id and record.get("user_id") != user_id:
                continue
            if kind and record.get("kind") != kind:
                continue
            if area_id and area_id not in {(record.get(k) or {}).get("area_id") for k in ("from", "to")}:
                continue
            out.append({k: v for k, v in record.items() if k != "parts"} | {"can_undo": self._undoable(record)})
        return out

    def _undoable(self, record: dict[str, Any]) -> bool:
        if record.get("undone"):
            return False
        for part in record.get("parts") or []:
            now = self._known.get(part["cc"]) if part["cc"] in self._known else self.snapshot(part["cc"])
            if not _same(now, part["after"]):
                return False
        return True

    async def async_undo(self, record_id: str) -> dict[str, Any]:
        await after_events()
        await self.async_flush()
        record = next((r for r in self.records if r.get("id") == record_id), None)
        if record is None:
            raise HomeAssistantError(translation_domain=DOMAIN, translation_key="journal_not_found")
        for part in record["parts"]:
            self._known[part["cc"]] = self.snapshot(part["cc"])
        if not self._undoable(record):
            raise HomeAssistantError(translation_domain=DOMAIN, translation_key="journal_changed")
        with journal_scope(kind="undo"):
            for part in record["parts"]:
                await self._async_restore(part["cc"], part["before"], part["after"])
                old, new = part["before"] or {}, part["after"] or {}
                if record.get("portion") and old.get("content") and not old.get("best_before") and new.get("best_before") and (entry := entry_of(self.hass, part["cc"])):
                    await entry.runtime_data.resettable["best_before"].async_reset()  # 7.39.1: there was no date before
            await self._async_take_back(record)
            await self.async_flush(_SCOPE.get()["group"])
        record["undone"] = dt_util.now().isoformat(timespec="seconds")
        self._save()
        from .leisure_log import async_get_leisure_log  # noqa: PLC0415 - avoids an import cycle

        (await async_get_leisure_log(self.hass)).mark_undone(record_id)
        from .people import async_people_undone  # noqa: PLC0415 - avoids an import cycle

        await async_people_undone(self.hass, record)  # 7.45 (#53)
        return {k: v for k, v in record.items() if k != "parts"}

    def booking(self, undo_id: str) -> list[dict[str, Any]]:
        """7.23 (#440): the bookings an `undo_id` stands for – one, or all products of a dish."""
        return [r for r in self.records if r.get("id") == undo_id] or [r for r in self.records if r.get("batch") == undo_id]

    async def async_undo_booking(self, undo_id: str) -> list[dict[str, Any]]:
        """Undo all of it, or nothing when one of them was changed since."""
        await after_events()
        await self.async_flush()
        records = [r for r in self.booking(undo_id) if not r.get("undone") or r.get("id") == undo_id]
        if not records:
            raise HomeAssistantError(translation_domain=DOMAIN, translation_key="journal_not_found")
        for record in records:
            for part in record["parts"]:
                self._known[part["cc"]] = self.snapshot(part["cc"])
        if not all(self._undoable(r) for r in records):
            raise HomeAssistantError(translation_domain=DOMAIN, translation_key="journal_changed")
        return [await self.async_undo(r["id"]) for r in reversed(records)][::-1]

    def _renamed(self, old: str, new: str | None) -> None:
        """7.26: a pack came back with a new code: the bookings before (4 → 2, then 2 → 0) can be undone after it."""
        if not new:
            return
        for record in self.records:
            if not record.get("undone"):
                for part in record.get("parts") or []:
                    if part["cc"] == old:
                        part["cc"], part["was_cc"] = new, [*part.get("was_cc", []), old]

    async def _async_take_back(self, record: dict[str, Any]) -> None:
        """Consumption and history records that came with the booking go too."""
        from .history import async_get_history  # noqa: PLC0415 - avoids an import cycle
        from .stock_data import async_get_stock  # noqa: PLC0415

        if record["kind"] == "removed":
            # 7.19.1: back in the list "Recently put away" (a removed pack came back with a new code)
            from .stock_view import pack_entries  # noqa: PLC0415

            for part in record["parts"]:
                before = part.get("before") or {}
                packs = pack_entries(self.hass)
                pack = next((p for p in packs if p["cc"] == part["cc"]), None) or next(
                    (p for p in reversed(packs) if product_key(p["content"]) == product_key(before.get("content")) and (p["area_id"] or None) == (before.get("area_id") or None)),
                    None,
                )
                if pack is not None and (n := _count(before) - _count(part.get("after"))) > 0:
                    (await async_get_stock(self.hass)).log_put_away(pack["device_id"], pack["content"], pack["kind"], n)
        if record["kind"] in ("taken", "eaten", "thrown", "cooked"):
            (await async_get_stock(self.hass)).unlog_take(record["content"], record["n"], record["ts"][:10])
        if record["kind"] in ("taken", "eaten", "thrown", "cooked"):
            since = (dt_util.parse_datetime(record["ts"]) or dt_util.now()) - timedelta(seconds=SETTLE + 3)
            (await async_get_history(self.hass)).remove_since({cc for p in record["parts"] for cc in (p["cc"], *p.get("was_cc", []))}, since)

    async def _async_restore(self, cc: str, before: dict[str, Any] | None, after: dict[str, Any] | None) -> None:
        from .disposable import async_create_items, async_dispose  # noqa: PLC0415 - avoids an import cycle
        from .stock import DATA_QUIET, _async_relocate  # noqa: PLC0415

        hass = self.hass
        entry = next((e for e in hass.config_entries.async_loaded_entries(DOMAIN) if e.data.get(CONF_CC) == cc), None)
        if before is None:
            # created by the booking: a bag or pack goes again
            if entry is not None and kind_of(entry) in DISPOSABLE_KINDS:
                await async_dispose(hass, entry.entry_id, remember=False)
            return
        if entry is None:
            # a bag or pack the booking removed: it comes back (with a new code)
            item: dict[str, Any] = {"content": before["content"], "name": before["name"], "product": dict(before.get("product") or {}), "restored": True}
            if before.get("count"):
                item["quantity"] = before.get("amount") or before["count"]
                if before.get("unit"):
                    item["unit"] = before["unit"]
            if before.get("best_before"):
                item["best_before"] = date.fromisoformat(before["best_before"])
            created = await async_create_items(hass, before["kind"], [item], before.get("area_id"), before.get("compartment") or None)
            self._renamed(cc, created[0].get("cc") if created else None)
            return
        ents = entry.runtime_data.resettable
        quiet: set[str] = hass.data.setdefault(DOMAIN, {}).setdefault(DATA_QUIET, set())
        if not before.get("content"):
            # a container the booking filled: empty again, without a history record
            for entity in ents.values():
                await entity.async_reset()
        else:
            if (after or {}).get("content") != before["content"]:
                await ents["content"].async_set_value(before["content"])
            if (after or {}).get("product") != before.get("product"):
                await ents["content"].async_set_product(dict(before.get("product") or {}))
            if before.get("filled_at") and "filled_at" in ents and (after or {}).get("filled_at") != before["filled_at"]:
                if parsed := dt_util.parse_datetime(before["filled_at"]):
                    await ents["filled_at"].async_set_value(parsed)
            if before.get("best_before") and (after or {}).get("best_before") != before["best_before"]:
                await ents["best_before"].async_set_value(date.fromisoformat(before["best_before"]))
            if (after or {}).get("count") != before.get("count") or (after or {}).get("amount") != before.get("amount"):
                quiet.add(cc)  # taking back is not consumption
                try:
                    await ents["portions"].async_set_native_value(float(before.get("amount") or before.get("count") or 0))
                finally:
                    quiet.discard(cc)
            if before.get("unit") and (after or {}).get("unit") != before["unit"]:
                await ents["unit"].async_select_option(before["unit"])
        if _place(after) != _place(before):
            await _async_relocate(hass, cc, before.get("area_id"), before.get("compartment") or "")


def _same(now: dict[str, Any] | None, then: dict[str, Any] | None) -> bool:
    if _gone(now) or _gone(then):  # 7.16: a used-up pack is empty first and removed a moment later
        return _gone(now) and _gone(then)
    if now.get("loading"):
        return False
    keys = ("content", "count", "area_id", "compartment")
    return all(now.get(k) == then.get(k) for k in keys) and all(
        (now.get("product") or {}).get(k) == (then.get("product") or {}).get(k) for k in ("opened", "left") if k != "left" or "held" in then
    )


def _gone(snap: dict[str, Any] | None) -> bool:
    return snap is None or (not snap.get("loading") and not snap.get("content") and snap.get("kind") in DISPOSABLE_KINDS)


async def async_get_journal(hass: HomeAssistant) -> Journal:
    async def create() -> Journal:
        journal = Journal(hass)
        await journal.async_load()
        journal.async_start()
        return journal

    return await async_singleton(hass, DATA_JOURNAL, create)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/journal",
        vol.Optional("user_id"): vol.Any(None, str),
        vol.Optional("area_id"): vol.Any(None, str),
        vol.Optional("kind"): vol.Any(None, vol.In(KINDS)),
    }
)
@websocket_api.async_response
async def ws_journal(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """The bookings of the last 30 days, newest first (for all users: everyday use)."""
    journal = await async_get_journal(hass)
    records = await journal.async_list(msg.get("user_id"), msg.get("area_id"), msg.get("kind"))
    everything = await journal.async_list()
    from .household import leisure_allowed, leisure_area_ids  # noqa: PLC0415 - avoids an import cycle

    if not leisure_allowed(hass, connection.user) and (hidden := leisure_area_ids(hass)):
        # 7.16: "Genuss / Hobby" stays out for those who do not see it
        def visible(record: dict[str, Any]) -> bool:
            return not {(record.get(k) or {}).get("area_id") for k in ("from", "to")} & hidden

        records, everything = [r for r in records if visible(r)], [r for r in everything if visible(r)]
    from .people import async_left_out  # noqa: PLC0415 - avoids an import cycle

    if left_out := await async_left_out(hass) - {connection.user.id if connection.user else None}:
        # 7.45 (#53): who does not want to be named is not named here either
        if msg.get("user_id") in left_out:
            records = []
        records, everything = ([{**r, "user_id": None, "user": None, "unnamed": True} if r.get("user_id") in left_out else r for r in rs] for rs in (records, everything))
    users = {r["user_id"]: r.get("user") or "" for r in everything if r.get("user_id")}
    areas: dict[str, str] = {}
    for r in everything:
        for key in ("from", "to"):
            if (place := r.get(key)) and place.get("area_id"):
                areas[place["area_id"]] = place.get("area") or place["area_id"]
    connection.send_result(
        msg["id"],
        {
            "records": records,
            "users": [{"id": k, "name": v} for k, v in sorted(users.items(), key=lambda kv: kv[1].casefold())],
            "areas": [{"id": k, "name": v} for k, v in sorted(areas.items(), key=lambda kv: kv[1].casefold())],
            "days": KEEP_DAYS,
        },
    )


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/journal_undo", vol.Optional("request_id"): REQUEST_ID, vol.Required("record_id"): str})
@idempotent
@websocket_api.require_admin
@websocket_api.async_response
async def ws_journal_undo(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    journal = await async_get_journal(hass)
    try:
        record = await journal.async_undo(msg["record_id"])
    except HomeAssistantError as err:
        send_error(connection, msg["id"], "undo_failed", err)
        return
    connection.send_result(msg["id"], {"record": record})


UNDO_RECENT_SECONDS = 120


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/undo_recent", vol.Optional("request_id"): REQUEST_ID, vol.Optional("device_id"): str, vol.Optional("redo"): vol.In(("thrown",))}
)
@idempotent
@websocket_api.async_response
async def ws_undo_recent(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """6.29 (#324): "Undo" in the toast – everybody may take back their own booking of the last two minutes."""
    journal = await async_get_journal(hass)
    await journal.async_flush()
    user_id = connection.user.id if connection.user else None
    cutoff = dt_util.now() - timedelta(seconds=UNDO_RECENT_SECONDS)
    ccs: set[str] | None = None
    if device_id := msg.get("device_id"):
        cc = cc_of_device(hass, device_id)
        ccs = {cc} if cc else None  # a removed pack: the newest booking of the user
    candidates = [
        r
        for r in journal.records
        if not r.get("undone")
        and r.get("kind") != "undo"
        and r.get("user_id") == user_id
        and (dt_util.parse_datetime(r.get("ts") or "") or cutoff) > cutoff
        and (ccs is None or any(p.get("cc") in ccs for p in r.get("parts") or []))
    ]
    if not candidates:
        connection.send_error(msg["id"], "undo_failed", "nothing to undo")
        return
    record = max(candidates, key=lambda r: (r.get("ts") or "", r.get("seq") or 0))
    try:
        result = await journal.async_undo(record["id"])
        if msg.get("redo") == "thrown" and record.get("kind") in ("taken", "eaten"):
            # "it was thrown away" – the same pack(s) again, as thrown away
            await _async_redo_thrown(hass, record)
    except HomeAssistantError as err:
        send_error(connection, msg["id"], "undo_failed", err)
        return
    connection.send_result(msg["id"], {"record": result})


async def _async_redo_thrown(hass: HomeAssistant, record: dict[str, Any]) -> None:
    from .stock import async_take_one  # noqa: PLC0415 - avoids an import cycle
    from .stock_view import pack_entries  # noqa: PLC0415 - avoids an import cycle

    key = product_key(record.get("content") or "")
    for part in record.get("parts") or []:
        before = part.get("before") or {}
        entries = pack_entries(hass)
        same = next((e for e in entries if e["cc"] == part["cc"]), None)
        if same is None:  # the last pack came back with a new code: the newest of the same product at the same place
            same = next(
                (
                    e
                    for e in reversed(entries)
                    if product_key(e["content"]) == key
                    and (e.get("area_id") or None) == (before.get("area_id") or None)
                    and (e.get("compartment") or "") == (before.get("compartment") or "")
                ),
                None,
            )
        if same is None:
            continue
        n = max(1, int((before.get("count") or 0) - ((part.get("after") or {}).get("count") or 0)) or 1)
        await async_take_one(hass, same["cc"], "thrown", n)


@callback
def async_setup_journal_websocket(hass: HomeAssistant) -> None:
    if hass.data.setdefault(DOMAIN, {}).get(DATA_WS):
        return
    hass.data[DOMAIN][DATA_WS] = True
    websocket_api.async_register_command(hass, ws_journal)
    websocket_api.async_register_command(hass, ws_journal_undo)
    websocket_api.async_register_command(hass, ws_undo_recent)
