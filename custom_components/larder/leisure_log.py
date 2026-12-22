"""Public interface for add-ons (7.16, #429): what happens in "Genuss / Hobby" (e.g. for a shisha mix maker).

* Event `larder_stock_changed` – one per pack or container whenever something changes in a "Genuss / Hobby" area
  (taken, put away, opened, weighed, moved, removed, undone), with the amount before and after.
* `larder.get_history` – what was taken out (amount, outcome, note), for one product or all of them, since a day.
* `larder.undo` – take back a booking by the `undo_id` that `larder.take` answers with.

The journal (journal.py) sees every change anyway; it hands them over here. What was taken is kept for two years (the
journal itself only keeps 30 days). `API_VERSION` and `FEATURES` tell an add-on what this version can do.
Only administrators – a call without a user (automation, another integration) is allowed, as usual in Home Assistant.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Any

import voluptuous as vol

from homeassistant.core import HomeAssistant, ServiceCall, SupportsResponse
from homeassistant.exceptions import Unauthorized
from homeassistant.helpers import area_registry as ar, config_validation as cv
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DOMAIN
from .singleton import async_singleton
from .storage_guard import load_guarded

API_VERSION = 1
FEATURES = (
    "get_stock", "get_history", "undo", "set_weight", "mark_opened", "take_grams", "take_note", "take_strict", "event_stock_changed",
    "add_to_shopping_list",  # 7.17 (#430)
)
EVENT_LEISURE_CHANGED = f"{DOMAIN}_stock_changed"
SERVICE_GET_HISTORY = "get_history"
SERVICE_UNDO = "undo"
DATA_LEISURE_LOG = "leisure_log"
STORAGE_KEY = f"{DOMAIN}.leisure_log"
KEEP_DAYS = 730
MAX_ENTRIES = 10000
TAKE_KINDS = ("eaten", "thrown", "cooked", "taken")


def api_info() -> dict[str, Any]:
    return {"api_version": API_VERSION, "features": list(FEATURES)}


async def async_require_admin(hass: HomeAssistant, call: ServiceCall) -> None:
    if call.context.user_id:
        user = await hass.auth.async_get_user(call.context.user_id)
        if user is None or not user.is_admin:
            raise Unauthorized(context=call.context, permission="admin")


def _amounts(name: str, held: list[Any] | tuple[Any, Any] | None) -> dict[str, Any]:
    if not held:
        return {}
    return {f"{'grams' if held[1] == 'g' else 'ml'}{name}": held[0]}


class LeisureLog:
    """What was taken out of "Genuss / Hobby"."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._store: Store[dict[str, Any]] = Store(hass, 1, STORAGE_KEY)
        self.entries: list[dict[str, Any]] = []

    async def async_load(self) -> bool:
        """True when there was something stored already."""
        data = await self._store.async_load()
        load_guarded(data, self._load_data, "leisure_log")
        return data is not None

    def _load_data(self, data: dict[str, Any]) -> None:
        self.entries = [e for e in data.get("entries", []) if isinstance(e, dict) and isinstance(e.get("ts"), str)]

    def save(self) -> None:
        cutoff = (dt_util.now() - timedelta(days=KEEP_DAYS)).isoformat()
        self.entries = [e for e in self.entries if e["ts"] >= cutoff][-MAX_ENTRIES:]
        self._store.async_delay_save(lambda: {"entries": self.entries}, 2)

    def add_record(self, record: dict[str, Any], leisure: set[str]) -> bool:
        """A booking of the journal, when it took something out of a "Genuss / Hobby" area."""
        source = record.get("from") or {}
        if record.get("kind") not in TAKE_KINDS or source.get("area_id") not in leisure or record.get("undone"):
            return False
        first = next((p for p in record.get("parts") or [] if (p.get("before") or {}).get("content")), {})
        before = first.get("before") or {}
        self.entries.append(
            {
                "id": record["id"],
                "ts": record["ts"],
                "product": record["content"],
                "brand": (before.get("product") or {}).get("brand"),
                "outcome": record["kind"],
                "packs": record.get("n") or 0,
                "grams": record.get("grams"),
                "ml": record.get("ml"),
                "note": record.get("note"),
                "area_id": source.get("area_id"),
                "area": source.get("area"),
                "compartment": source.get("compartment") or None,
                "device_id": before.get("device_id"),
                "user": record.get("user"),
                "via": record.get("via"),
            }
        )
        return True

    def mark_undone(self, record_id: str) -> None:
        """An undone booking took nothing."""
        kept = [e for e in self.entries if e.get("id") != record_id]
        if len(kept) != len(self.entries):
            self.entries = kept
            self.save()


async def async_get_leisure_log(hass: HomeAssistant) -> LeisureLog:
    async def create() -> LeisureLog:
        from .household import leisure_area_ids  # noqa: PLC0415
        from .journal import DATA_JOURNAL  # noqa: PLC0415

        log = LeisureLog(hass)
        if not await log.async_load() and (journal := hass.data.get(DOMAIN, {}).get(DATA_JOURNAL)) is not None:
            # first start with 7.16: the last 30 days from the journal
            leisure = leisure_area_ids(hass)
            if [r for r in journal.records if log.add_record(r, leisure)]:
                log.save()
        return log

    return await async_singleton(hass, DATA_LEISURE_LOG, create)


def _reason(part: dict[str, Any], kind: str | None, counts: tuple[int, int], held: tuple[Any, Any]) -> str:
    """Why an entry changed: undo, put_away, take, removed, weighed, opened, moved or changed."""
    before, after = part["before"] or {}, part["after"] or {}
    if kind == "undo":
        return "undo"
    if kind == "weighed" and after.get("content"):
        return "weighed"
    if not before.get("content"):
        return "moved" if kind == "moved" else "put_away"
    less = counts[1] < counts[0] or bool(held[0] and held[1] and held[1][0] < held[0][0])
    if not after.get("content"):
        return "take" if kind in TAKE_KINDS else "moved" if kind == "moved" else "removed"
    if less:
        return "moved" if kind == "moved" else "take"
    if counts[1] > counts[0] or (held[0] and held[1] and held[1][0] > held[0][0]):
        return "moved" if kind == "moved" else "put_away"
    if (after.get("product") or {}).get("opened") and not (before.get("product") or {}).get("opened"):
        return "opened"
    if (before.get("area_id"), before.get("compartment")) != (after.get("area_id"), after.get("compartment")):
        return "moved"
    return "changed"


async def async_report(hass: HomeAssistant, parts: list[dict[str, Any]], pending: dict[str, Any], records: list[dict[str, Any]]) -> None:
    """From the journal: changes that belong together – the event for each entry, and the log."""
    from .household import leisure_area_ids  # noqa: PLC0415
    from .journal import _count  # noqa: PLC0415

    leisure = leisure_area_ids(hass)
    if not leisure:
        return
    touched = [p for p in parts if {(p["before"] or {}).get("area_id"), (p["after"] or {}).get("area_id")} & leisure]
    if not touched:
        return
    log = await async_get_leisure_log(hass)
    if [r for r in records if log.add_record(r, leisure)]:
        log.save()
    by_cc = {p["cc"]: r for r in records for p in r["parts"]}
    for part in touched:
        before, after = part["before"] or {}, part["after"] or {}
        snap = after if after.get("content") else before
        if not snap.get("content"):
            continue
        record = by_cc.get(part["cc"]) or {}
        kind = pending.get("kind") or record.get("kind")
        counts = (_count(before), _count(after))
        held = [before.get("held") if before.get("content") else None, after.get("held") if after.get("content") else None]
        # empty or gone: nothing, in the unit of the other side
        for i, side in ((0, before), (1, after)):
            other = held[1 - i]
            if not side.get("content") and other:
                held[i] = [0, other[1]]
        area = ar.async_get(hass).async_get_area(snap["area_id"]) if snap.get("area_id") else None
        hass.bus.async_fire(
            EVENT_LEISURE_CHANGED,
            {
                "api_version": API_VERSION,
                "reason": _reason(part, kind, counts, (held[0], held[1])),
                "product": snap["content"],
                "brand": (snap.get("product") or {}).get("brand"),
                "device_id": snap.get("device_id") or before.get("device_id"),
                "area_id": snap.get("area_id"),
                "area": area.name if area else None,
                "compartment": snap.get("compartment") or None,
                "packs_before": counts[0],
                "packs_after": counts[1],
                "grams_before": None,
                "grams_after": None,
                **_amounts("_before", held[0]),
                **_amounts("_after", held[1]),
                "outcome": kind if kind in TAKE_KINDS else None,
                "note": pending.get("note"),
                "undo_id": record.get("id"),
            },
        )


def _since(value: date | datetime | None) -> str | None:
    if value is None:
        return None
    if not isinstance(value, datetime):
        value = datetime(value.year, value.month, value.day)
    if value.tzinfo is None:
        value = value.replace(tzinfo=dt_util.get_default_time_zone())
    return value.isoformat()


def async_setup_leisure_api(hass: HomeAssistant) -> None:
    if hass.services.has_service(DOMAIN, SERVICE_GET_HISTORY):
        return

    async def get_history(call: ServiceCall) -> dict[str, Any]:
        await async_require_admin(hass, call)
        from .household import leisure_area_ids  # noqa: PLC0415
        from .journal import async_get_journal  # noqa: PLC0415
        from .leisure_stock import _matches  # noqa: PLC0415

        await (await async_get_journal(hass)).async_flush()
        log = await async_get_leisure_log(hass)
        since = dt_util.parse_datetime(_since(call.data.get("since")) or "")
        product, area_id, leisure = call.data.get("product"), call.data.get("area_id"), leisure_area_ids(hass)
        found = [
            {k: v for k, v in entry.items() if k != "id"} | {"undo_id": entry.get("id")}
            for entry in reversed(log.entries)
            if entry.get("area_id") in leisure
            and (not area_id or entry.get("area_id") == area_id)
            and (not product or _matches(product, entry["product"]))
            and (since is None or ((ts := dt_util.parse_datetime(entry["ts"])) is not None and ts >= since))
        ]
        limit = call.data["limit"]
        return {**api_info(), "count": len(found[:limit]), "total": len(found), "entries": found[:limit]}

    async def undo(call: ServiceCall) -> dict[str, Any]:
        await async_require_admin(hass, call)
        from .journal import async_get_journal  # noqa: PLC0415

        record = await (await async_get_journal(hass)).async_undo(call.data["undo_id"])
        return {
            "undone": True, "undo_id": record["id"], "product": record["content"], "outcome": record["kind"], "packs": record.get("n") or 0,
            **{k: record[k] for k in ("grams", "ml", "note") if record.get(k) is not None},
        }

    hass.services.async_register(
        DOMAIN,
        SERVICE_GET_HISTORY,
        get_history,
        schema=vol.Schema(
            {
                vol.Optional("product"): cv.string,
                vol.Optional("area_id"): cv.string,
                vol.Optional("since"): vol.Any(cv.datetime, cv.date),
                vol.Optional("limit", default=500): vol.All(vol.Coerce(int), vol.Range(min=1, max=MAX_ENTRIES)),
            }
        ),
        supports_response=SupportsResponse.ONLY,
    )
    hass.services.async_register(
        DOMAIN, SERVICE_UNDO, undo, schema=vol.Schema({vol.Required("undo_id"): vol.All(cv.string, vol.Length(min=1, max=64))}), supports_response=SupportsResponse.OPTIONAL
    )
