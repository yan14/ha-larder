"""Public interface for add-ons (7.16, #429): what happens in "Genuss / Hobby" (e.g. for a shisha mix maker).

* Event `larder_stock_changed` – one per pack or container whenever something changes in a "Genuss / Hobby" area
  (taken, put away, opened, weighed, moved, removed, undone), with the amount before and after.
* `larder.get_history` – what was taken out (amount, outcome, note), for one product or all of them, since a day.
* `larder.undo` – take back a booking by the `undo_id` that `larder.take` answers with.

The journal (journal.py) sees every change anyway; it hands them over here. What was taken is kept for two years (the
journal itself only keeps 30 days).

Since 7.19 (#431) the log covers every area: the base for the forecast by amount and for the spending.
Since 7.23 (Block 106) the other areas on request: `scope` in `get_stock` and `get_history` (without it still only
"Genuss / Hobby", #437), and the event `larder_inventory_changed` for them (setting, off by default, #439).
`API_VERSION` and `FEATURES` tell an add-on what this version can do.
Only administrators – a call without a user (automation, another integration) is allowed, as usual in Home Assistant.
"""

from __future__ import annotations

from collections.abc import Iterable
from datetime import date, datetime, timedelta
from typing import Any

import voluptuous as vol

from homeassistant.core import HomeAssistant, ServiceCall, SupportsResponse
from homeassistant.exceptions import Unauthorized
from homeassistant.helpers import area_registry as ar, config_validation as cv
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DATA_STOCK, DOMAIN, KIND_HOUSEHOLD, KIND_MEDICINE, KIND_VOUCHER, PACK_KINDS
from .keys import product_key
from .singleton import async_singleton
from .storage_guard import load_guarded

API_VERSION = 1
FEATURES = (
    "get_stock", "get_history", "undo", "set_weight", "mark_opened", "take_grams", "take_note", "take_strict", "event_stock_changed",
    "add_to_shopping_list",  # 7.17 (#430)
    "scope", "take_grams_everywhere", "event_inventory_changed", "undo_action",  # 7.23 (Block 106)
    "get_barcodes",  # 7.31 (#487)
    "transfer",  # 7.39.1
    "empty_containers",  # 7.40 (#498)
)
EVENT_LEISURE_CHANGED = f"{DOMAIN}_stock_changed"
EVENT_INVENTORY_CHANGED = f"{DOMAIN}_inventory_changed"  # 7.23 (#439)
SERVICE_GET_HISTORY = "get_history"
SERVICE_UNDO = "undo"
DATA_LEISURE_LOG = "leisure_log"
STORAGE_KEY = f"{DOMAIN}.leisure_log"
KEEP_DAYS = 730
MAX_ENTRIES = 10000
MAX_ALL = 20000  # 7.19 (#431): entries of every area
MAX_BUYS = 10000
SAVE_DELAY = 10  # seconds: the file can get large (written at the latest when Home Assistant stops)
TAKE_KINDS = ("eaten", "thrown", "cooked", "taken")
LOG_KINDS = (*TAKE_KINDS, "transfer")  # into a container: out of the packs, but nothing was used up
_INTERNAL = ("id", "used", "kind")  # not part of the answer of `larder.get_history`
SCOPE_LEISURE, SCOPE_ALL = "leisure", "all"
SCOPES = (SCOPE_LEISURE, "food", "household", SCOPE_ALL)  # 7.23 (#437)
# every entry of a history has these, also the shorter ones of the other areas
HISTORY_FIELDS = ("brand", "grams", "ml", "note", "area_id", "area", "compartment", "device_id", "user", "via")


def api_info() -> dict[str, Any]:
    return {"api_version": API_VERSION, "features": list(FEATURES)}


async def async_require_admin(hass: HomeAssistant, call: ServiceCall) -> None:
    if call.context.user_id:
        user = await hass.auth.async_get_user(call.context.user_id)
        if user is None or not user.is_admin:
            raise Unauthorized(context=call.context, permission="admin")


def scope_of(kind: str | None, area_id: str | None, leisure: set[str]) -> str:
    """7.23 (#437): what an entry belongs to: leisure, household, medicine, voucher or food."""
    if area_id in leisure:
        return SCOPE_LEISURE
    return kind if kind in (KIND_HOUSEHOLD, KIND_MEDICINE, KIND_VOUCHER) else "food"


def in_scope(own: str, wanted: str) -> bool:
    return own != KIND_VOUCHER if wanted == SCOPE_ALL else own == wanted


def _amounts(name: str, held: list[Any] | tuple[Any, Any] | None) -> dict[str, Any]:
    if not held:
        return {}
    return {f"{'grams' if held[1] == 'g' else 'ml'}{name}": held[0]}


def _pack_use(record: dict[str, Any]) -> list[Any] | None:
    """[amount, unit] that left the packs of a booking (what went into a container or was eaten); None if not known."""
    from .journal import _used  # noqa: PLC0415 - avoids an import cycle

    parts = [p for p in record.get("parts") or [] if (p.get("before") or p.get("after") or {}).get("kind") in PACK_KINDS]
    return list(used) if parts and (used := _used(parts)) else None


class LeisureLog:
    """What was taken out, in every area (7.19; before only "Genuss / Hobby"), and what was put in with its price."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._store: Store[dict[str, Any]] = Store(hass, 1, STORAGE_KEY)
        self.entries: list[dict[str, Any]] = []
        self.buys: list[dict[str, Any]] = []  # 7.19 (#336)
        self.budget_told: dict[str, Any] = {}  # 7.19 (#114)
        self.all_areas = False  # was the log started for every area already?
        self._by_product: dict[str, list[dict[str, Any]]] | None = None

    async def async_load(self) -> bool:
        """True when there was something stored already."""
        data = await self._store.async_load()
        load_guarded(data, self._load_data, "leisure_log")
        return data is not None

    def _load_data(self, data: dict[str, Any]) -> None:
        self.entries = [e for e in data.get("entries", []) if isinstance(e, dict) and isinstance(e.get("ts"), str) and isinstance(e.get("product"), str)]
        self.buys = [b for b in data.get("buys", []) if isinstance(b, dict) and isinstance(b.get("ts"), str) and isinstance(b.get("product"), str)]
        self.budget_told = told if isinstance(told := data.get("budget_told"), dict) else {}
        self.all_areas = bool(data.get("all_areas"))
        self._by_product = None

    def save(self) -> None:
        cutoff = (dt_util.now() - timedelta(days=KEEP_DAYS)).isoformat()
        self.entries = [e for e in self.entries if e["ts"] >= cutoff][-MAX_ALL:]
        self.buys = [b for b in self.buys if b["ts"] >= cutoff][-MAX_BUYS:]
        self._by_product = None
        self._store.async_delay_save(
            lambda: {
                "entries": self.entries,
                "all_areas": self.all_areas,
                **({"buys": self.buys} if self.buys else {}),
                **({"budget_told": self.budget_told} if self.budget_told else {}),
            },
            SAVE_DELAY,
        )

    def uses(self, key: str) -> list[dict[str, Any]]:
        """7.19 (#432): what left the packs of a product, oldest first (`key`: product_key)."""
        if self._by_product is None:
            self._by_product = {}
            for entry in self.entries:
                if entry.get("kind") in PACK_KINDS:
                    self._by_product.setdefault(product_key(entry["product"]), []).append(entry)
        return self._by_product.get(key, [])

    def add_all(self, records: list[dict[str, Any]], leisure: set[str]) -> bool:
        """Bookings of the journal: takes and what was bought. True when something was added."""
        from .spending import bought  # noqa: PLC0415 - avoids an import cycle

        added = [r for r in records if self.add_record(r, leisure)]
        buys = [b for r in records for b in bought(r, leisure)]
        self.buys += buys
        self._touch(record.get("content") for record in records)
        return bool(added or buys)

    def _touch(self, contents: Iterable[str | None]) -> None:
        """7.28 (#479): the consumption of these products is another one now, their cards follow with the next signal."""
        if (stock := self.hass.data.get(DOMAIN, {}).get(DATA_STOCK)) is not None:
            for content in contents:
                stock.touch(product_key(content))

    def add_record(self, record: dict[str, Any], leisure: set[str]) -> bool:
        """A booking of the journal, when it took something out."""
        source = record.get("from") or {}
        if record.get("kind") not in LOG_KINDS or record.get("undone") or record.get("portion") or record.get("item_kind") == KIND_VOUCHER:
            return False
        first = next((p for p in record.get("parts") or [] if (p.get("before") or {}).get("content")), {})
        before = first.get("before") or {}
        if not (record.get("content") and first):
            return False
        used = _pack_use(record)
        from .calories import booking_kcal  # noqa: PLC0415 - avoids an import cycle

        extra = {"kind": before.get("kind"), **({"used": used} if used else {})}
        if source.get("area_id") not in leisure and before.get("kind") not in (KIND_HOUSEHOLD, KIND_MEDICINE) and (kcal := booking_kcal(record)) is not None:
            extra["kcal"] = kcal  # 7.24 (#43)
        if source.get("area_id") not in leisure:
            # food, household, medicine: only what is known, the log can get long
            lean = {
                "id": record["id"], "ts": record["ts"], "product": record["content"], "outcome": record["kind"], "packs": record.get("n") or 0,
                "brand": (before.get("product") or {}).get("brand"), "area_id": source.get("area_id"), "area": source.get("area"),
                "compartment": source.get("compartment"), "device_id": before.get("device_id"),
                **{k: record.get(k) for k in ("grams", "ml", "note", "why", "user", "via")}, **extra,
            }
            self.entries.append({k: v for k, v in lean.items() if v not in (None, "")})
            return True
        self.entries.append(
            {
                **extra,
                "id": record["id"],
                "ts": record["ts"],
                "product": record["content"],
                "brand": (before.get("product") or {}).get("brand"),
                "outcome": record["kind"],
                "packs": record.get("n") or 0,
                "grams": record.get("grams"),
                "ml": record.get("ml"),
                "note": record.get("note"),
                **({"why": record["why"]} if record.get("why") else {}),  # 7.22 (#434)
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
        buys = [b for b in self.buys if b.get("id") != record_id]
        if len(kept) != len(self.entries) or len(buys) != len(self.buys):
            self._touch(e.get("product") for e in (*self.entries, *self.buys) if e.get("id") == record_id)
            self.entries, self.buys = kept, buys
            self.save()


async def async_get_leisure_log(hass: HomeAssistant) -> LeisureLog:
    async def create() -> LeisureLog:
        from .household import leisure_area_ids  # noqa: PLC0415
        from .journal import DATA_JOURNAL  # noqa: PLC0415

        log = LeisureLog(hass)
        await log.async_load()
        if not log.all_areas and (journal := hass.data.get(DOMAIN, {}).get(DATA_JOURNAL)) is not None:
            # first start with 7.19: the last 30 days of every area from the journal, next to what 7.16 has logged
            known = {e.get("id") for e in log.entries}
            log.add_all([r for r in journal.records if r.get("id") not in known], leisure_area_ids(hass))
            log.entries.sort(key=lambda e: e["ts"])
            log.all_areas = True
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
        return kind if kind in ("moved", "removed") else "take"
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
    log = await async_get_leisure_log(hass)
    if records and log.add_all(records, leisure):
        log.save()
        _check_running_low(hass, records)
    # 7.23 (#439): the other areas have an event of their own, so add-ons get nothing they do not expect
    everywhere = bool(getattr(hass.data.get(DOMAIN, {}).get("estimator"), "inventory_event", False))
    if not leisure and not everywhere:
        return
    touched = [(p, bool({(p["before"] or {}).get("area_id"), (p["after"] or {}).get("area_id")} & leisure)) for p in parts]
    touched = [(p, own) for p, own in touched if own or everywhere]
    if not touched:
        return
    by_cc = {p["cc"]: r for r in records for p in r["parts"]}
    for part, own in touched:
        before, after = part["before"] or {}, part["after"] or {}
        snap = after if after.get("content") else before
        if not snap.get("content") or (not own and snap.get("kind") == KIND_VOUCHER):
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
            EVENT_LEISURE_CHANGED if own else EVENT_INVENTORY_CHANGED,
            {
                "api_version": API_VERSION,
                # 7.39.1: a part moved into a container – there is as much as before
                "reason": "moved" if pending.get("portion") else _reason(part, kind, counts, (held[0], held[1])),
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
                **({} if own else {"scope": scope_of(snap.get("kind"), snap.get("area_id"), leisure)}),
            },
        )


def _check_running_low(hass: HomeAssistant, records: list[dict[str, Any]]) -> None:
    """7.19 (#432): some grams of an opened pack may bring a product below its days, too (whole packs: stock.log_take)."""
    from .stock import async_check_running_low  # noqa: PLC0415 - avoids an import cycle
    from .weight_service import async_check_min_amount  # noqa: PLC0415

    for record in records:
        if record.get("kind") in TAKE_KINDS and record.get("item_kind") in PACK_KINDS:
            # 7.23: the minimum by amount counts for every take, not only for weighing
            hass.async_create_task(async_check_min_amount(hass, record["content"]), f"{DOMAIN}_min_amount")
        if record.get("kind") in TAKE_KINDS and not record.get("n") and record.get("item_kind") in PACK_KINDS:
            hass.async_create_task(async_check_running_low(hass, record["content"]), f"{DOMAIN}_running_low")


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
        scope = call.data["scope"]

        def own(entry: dict[str, Any]) -> str:
            return scope_of(entry.get("kind"), entry.get("area_id"), leisure)

        found = [
            (dict.fromkeys(HISTORY_FIELDS) | {"scope": own(entry)} if scope != SCOPE_LEISURE else {})
            | {k: v for k, v in entry.items() if k not in _INTERNAL}
            | {"undo_id": entry.get("id")}
            for entry in reversed(log.entries)
            if in_scope(own(entry), scope)
            and entry.get("outcome") in TAKE_KINDS
            and (not area_id or entry.get("area_id") == area_id)
            and (not product or _matches(product, entry["product"]))
            and (since is None or ((ts := dt_util.parse_datetime(entry["ts"])) is not None and ts >= since))
        ]
        limit = call.data["limit"]
        return {**api_info(), **({"scope": scope} if scope != SCOPE_LEISURE else {}), "count": len(found[:limit]), "total": len(found), "entries": found[:limit]}

    async def undo(call: ServiceCall) -> dict[str, Any]:
        await async_require_admin(hass, call)
        from .journal import async_get_journal  # noqa: PLC0415

        records = await (await async_get_journal(hass)).async_undo_booking(call.data["undo_id"])
        if len(records) > 1:  # 7.23 (#440): a whole dish
            return {"undone": True, "undo_id": call.data["undo_id"], "count": len(records), "products": [r["content"] for r in records], "outcome": records[0]["kind"]}
        record = records[0]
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
                vol.Optional("scope", default=SCOPE_LEISURE): vol.In(SCOPES),  # 7.23 (#437)
                vol.Optional("limit", default=500): vol.All(vol.Coerce(int), vol.Range(min=1, max=MAX_ENTRIES)),
            }
        ),
        supports_response=SupportsResponse.ONLY,
    )
    hass.services.async_register(
        DOMAIN, SERVICE_UNDO, undo, schema=vol.Schema({vol.Required("undo_id"): vol.All(cv.string, vol.Length(min=1, max=64))}), supports_response=SupportsResponse.OPTIONAL
    )
