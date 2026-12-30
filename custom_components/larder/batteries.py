"""Batteries and rechargeables (6.22, Block 70).

- #307 **Battery types in stock**: a household item (or pack) has a battery type – set by hand or read from its
  name ("Varta Longlife AA 8er", "CR2032", "Mignon"). Stock and a minimum per type; below it the type goes onto
  the household shopping list once ("Batterien AA").
- #308 **Devices with batteries**: the battery sensors Home Assistant already has (device class *battery*).
  Per device the type and number are set once, or taken from another integration that knows them (an attribute
  `battery_type` / `battery_quantity`, or a sensor `…_battery_type`, e.g. Battery Notes). Below the threshold
  (default 20 %) the device shows up with what is in stock; *Replaced* takes the batteries out and remembers the
  date. If there are not enough, the type goes onto the shopping list. Event `larder_battery_low`.
- #265 **Rechargeables**: camera batteries, tools, Eneloops – with *last charged*, a charge interval and the
  cycles. When charging is due they show up (event `larder_charge_due`); *Charged* from the dashboard, the
  action `larder.charged` or an NFC tag.
"""

from __future__ import annotations

from datetime import date, timedelta
from functools import lru_cache
import logging
import re
from typing import Any
import uuid

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.const import STATE_ON, STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import HomeAssistant, ServiceCall, SupportsResponse, callback
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import area_registry as ar, device_registry as dr, entity_registry as er
from homeassistant.helpers.event import async_call_later, async_track_time_interval
from homeassistant.util import dt as dt_util

from .const import DOMAIN, KIND_HOUSEHOLD, KIND_PACK, PANEL_URL_PATH, pick
from .errors import send_error
from .journal import after_events, journal_scope, journal_user
from .keys import product_key
from .request_ids import REQUEST_ID, idempotent

_LOGGER = logging.getLogger(__name__)

DATA_BATTERIES = "batteries_setup"
EVENT_BATTERY_LOW = f"{DOMAIN}_battery_low"
EVENT_CHARGE_DUE = f"{DOMAIN}_charge_due"
EVENT_RECHARGEABLE_SCANNED = f"{DOMAIN}_rechargeable_scanned"
CHARGED_ACTION = "LARDER_CHARGED_"  # 6.23 (#314): + key, button in the push after a tag scan
EMPTY_ACTION = "LARDER_EMPTY_"
CHECK_EVERY = timedelta(hours=1)
START_DELAY = 90  # seconds after the start: the battery sensors of other integrations are there by then
KEEP_REPLACED = 10
# the usual types, offered in the dashboard (any other text works too)
TYPES = ("AA", "AAA", "C", "D", "9V", "CR2032", "CR2025", "CR2016", "CR2450", "CR123A", "CR2", "LR44", "LR1130", "A23", "A27", "18650")
_ALIASES = {
    "LR6": "AA", "MIGNON": "AA", "LR03": "AAA", "MICRO": "AAA", "LR14": "C", "BABY": "C", "LR20": "D", "MONO": "D",
    "6LR61": "9V", "PP3": "9V", "9 V": "9V", "E BLOCK": "9V", "E-BLOCK": "9V", "CR123": "CR123A", "AG13": "LR44", "357": "LR44",
}
_TYPE_RE = re.compile(
    r"(?<![A-Z0-9])(CR ?\d{4}|CR ?123A?|CR2(?!\d)|LR ?\d{2,4}|6LR61|SR ?\d{2,4}|AG ?\d{1,2}|A23|A27|PP3|9 ?V|E-?BLOCK|18650|21700|AAA|AA|MIGNON|MICRO|BABY|MONO)(?![A-Z0-9])"
)
_CD_RE = re.compile(r"(?<![A-Z0-9])([CD])(?![A-Z0-9])")
_COUNT_RE = re.compile(r"(\d{1,2}) ?[X×] ?|[X×] ?(\d{1,2})(?!\d)|(\d{1,2}) ?(?:ER|STK|STÜCK|PCS|PACK)(?![A-Z])")

_TEXT = {
    "de": {"item": lambda t: f"Batterien {t}", "ask": "Geladen?", "last": lambda d: f"Zuletzt geladen {d}.", "never": "Noch nie geladen.",
           "charged": "⚡ Geladen", "empty": "🪫 Leer", "is_empty": "Ist leer.", "is_charged": "Ist geladen.",
           "low_title": "🔋 Batterie fast leer", "low_msg": lambda n, lvl, need: n + (f": {lvl:g} %" if lvl is not None else "") + (f" – {need}" if need else ""),
           "need": lambda c, t, s: f"{c} × {t}, {s} im Vorrat", "due_title": "🔌 Akku laden",
           "due_msg": lambda n, d: f"{n}: " + ("heute fällig" if not d else f"seit {d} {'Tag' if d == 1 else 'Tagen'} fällig")},
    "en": {"item": lambda t: f"Batteries {t}", "ask": "Charged?", "last": lambda d: f"Last charged {d}.", "never": "Never charged.",
           "charged": "⚡ Charged", "empty": "🪫 Empty", "is_empty": "It is empty.", "is_charged": "It is charged.",
           "low_title": "🔋 Battery almost empty", "low_msg": lambda n, lvl, need: n + (f": {lvl:g} %" if lvl is not None else "") + (f" – {need}" if need else ""),
           "need": lambda c, t, s: f"{c} × {t}, {s} in stock", "due_title": "🔌 Charge the battery",
           "due_msg": lambda n, d: f"{n}: " + ("due today" if not d else f"due for {d} {'day' if d == 1 else 'days'}")},
    "fr": {"item": lambda t: f"Piles {t}", "ask": "Chargé ?", "last": lambda d: f"Dernière charge {d}.", "never": "Jamais chargé.",
           "charged": "⚡ Chargé", "empty": "🪫 Vide", "is_empty": "Il est vide.", "is_charged": "Il est chargé.",
           "low_title": "🔋 Pile presque vide", "low_msg": lambda n, lvl, need: n + (f" : {lvl:g} %" if lvl is not None else "") + (f" – {need}" if need else ""),
           "need": lambda c, t, s: f"{c} × {t}, {s} en stock", "due_title": "🔌 Charger la batterie",
           "due_msg": lambda n, d: f"{n} : " + ("à faire aujourd'hui" if not d else f"en retard de {d} jour{'s' if d > 1 else ''}")},
    "nl": {"item": lambda t: f"Batterijen {t}", "ask": "Opgeladen?", "last": lambda d: f"Laatst opgeladen {d}.", "never": "Nog nooit opgeladen.",
           "charged": "⚡ Opgeladen", "empty": "🪫 Leeg", "is_empty": "Is leeg.", "is_charged": "Is opgeladen.",
           "low_title": "🔋 Batterij bijna leeg", "low_msg": lambda n, lvl, need: n + (f": {lvl:g} %" if lvl is not None else "") + (f" – {need}" if need else ""),
           "need": lambda c, t, s: f"{c} × {t}, {s} op voorraad", "due_title": "🔌 Accu opladen",
           "due_msg": lambda n, d: f"{n}: " + ("vandaag" if not d else f"{d} {'dag' if d == 1 else 'dagen'} te laat")},
}


def normalize_type(text: str | None) -> str | None:
    """"cr 2032" → "CR2032", "Mignon" → "AA"; other texts stay as written (upper case, max. 20 characters)."""
    value = " ".join(str(text or "").upper().split())[:20]
    if not value:
        return None
    if value in _ALIASES:
        return _ALIASES[value]
    compact = value.replace(" ", "")
    if re.fullmatch(r"(CR|LR|SR|AG)\d+A?", compact) or compact in ("9V", "6LR61"):
        return _ALIASES.get(compact, compact)
    return value


@lru_cache(maxsize=8192)  # 7.37.1
def parse_battery(text: str | None) -> tuple[str | None, int | None]:
    """Type and number from a name: "Varta AA 8er" → ("AA", 8), "2× CR2032" → ("CR2032", 2)."""
    upper = " ".join(str(text or "").upper().replace("-", " ").split())
    match = _TYPE_RE.search(upper.replace("E BLOCK", "E-BLOCK"))
    kind = normalize_type(match.group(1)) if match else None
    if kind is None and re.search(r"BATTER|ZELLE|CELL|PILE", upper):
        cd = _CD_RE.search(upper)
        kind = cd.group(1) if cd else None
    count_match = _COUNT_RE.search(upper)
    count = next((int(g) for g in count_match.groups() if g), None) if count_match else None
    return kind, count


def _battery_of(item: dict[str, Any]) -> str | None:
    if item.get("battery"):
        return normalize_type(item["battery"])
    if item["kind"] not in (KIND_HOUSEHOLD, KIND_PACK):
        return None
    kind, _ = parse_battery(f"{item['content']} {item.get('package') or ''}")
    return kind


def stock_by_type(hass: HomeAssistant, packs: list[dict[str, Any]] | None = None) -> dict[str, dict[str, Any]]:
    """Pieces in stock per battery type, with the products and the entries (to take from: opened, earliest first)."""
    from .stock_view import pack_entries  # noqa: PLC0415 - avoids an import cycle

    out: dict[str, dict[str, Any]] = {}
    for item in pack_entries(hass) if packs is None else packs:
        kind = _battery_of(item)
        if not kind:
            continue
        row = out.setdefault(kind, {"count": 0, "products": {}, "entries": [], "places": {}})
        row["count"] += item["count"]
        row["products"][item["content"]] = row["products"].get(item["content"], 0) + item["count"]
        row["entries"].append(item)
        if place := " · ".join(p for p in (item.get("area"), item.get("compartment")) if p):  # 7.55 (#509): where they are
            row["places"].setdefault(item["content"], [])
            if place not in row["places"][item["content"]]:
                row["places"][item["content"]].append(place)
    for row in out.values():
        row["entries"].sort(key=lambda p: (not p["opened"], p["best_before"] or "9999"))
    return out


def rechargeables_by_type(stock) -> dict[str, dict[str, int]]:
    """6.23 (#315): rechargeables with a type – pieces and how many of them are charged."""
    out: dict[str, dict[str, int]] = {}
    for item in stock.rechargeables.values():
        kind = normalize_type(item.get("battery"))
        if not kind:
            continue
        row = out.setdefault(kind, {"count": 0, "charged": 0})
        count = int(item.get("count") or 1)
        row["count"] += count
        if item.get("state") != "empty":
            row["charged"] += count
    return out


def rechargeable_by_tag(hass: HomeAssistant, tag_id: str) -> str | None:
    """6.23 (#314): the rechargeable a tag belongs to."""
    stock = hass.data.get(DOMAIN, {}).get("stock")
    if stock is None or not tag_id:
        return None
    return next((k for k, v in stock.rechargeables.items() if v.get("tag_id") == tag_id), None)


def _level(state) -> float | None:
    try:
        return float(state.state)
    except (TypeError, ValueError):
        return None


def _auto_type(hass: HomeAssistant, registry: er.EntityRegistry, device_id: str) -> tuple[str | None, int | None]:
    """Type and number from another integration on the same device (attribute or a `…_battery_type` sensor)."""
    for entity in er.async_entries_for_device(registry, device_id):
        state = hass.states.get(entity.entity_id)
        if state is None:
            continue
        raw = state.attributes.get("battery_type")
        if raw is None and entity.entity_id.endswith("_battery_type") and state.state not in (STATE_UNKNOWN, STATE_UNAVAILABLE):
            raw = state.state
        if raw:
            kind, count = parse_battery(str(raw))
            kind = kind or normalize_type(str(raw))
            quantity = state.attributes.get("battery_quantity")
            try:
                count = int(quantity) if quantity else count
            except (TypeError, ValueError):
                pass
            return kind, count
    return None, None


def battery_devices(hass: HomeAssistant, stock, have: dict[str, dict[str, Any]] | None = None) -> list[dict[str, Any]]:
    """Every device with a battery sensor (Larder's own entities aside), lowest level first."""
    registry = er.async_get(hass)
    devices = dr.async_get(hass)
    areas = ar.async_get(hass)
    found: dict[str, dict[str, Any]] = {}
    for domain in ("sensor", "binary_sensor"):
        for state in hass.states.async_all(domain):
            if state.attributes.get("device_class") != "battery" or state.state in (STATE_UNKNOWN, STATE_UNAVAILABLE):
                continue
            entity = registry.async_get(state.entity_id)
            if entity is None or not entity.device_id or entity.platform == DOMAIN:
                continue
            row = found.setdefault(entity.device_id, {"level": None, "low": False})
            if domain == "sensor":
                level = _level(state)
                if level is not None and state.attributes.get("unit_of_measurement") == "%":
                    row["level"] = level if row["level"] is None else min(row["level"], level)
            elif state.state == STATE_ON:
                row["low"] = True
    have = stock_by_type(hass) if have is None else have
    threshold = stock.battery_threshold
    out = []
    for device_id, row in found.items():
        device = devices.async_get(device_id)
        if device is None:
            continue
        own = stock.battery_devices.get(device_id) or {}
        kind, count, source = own.get("type"), own.get("count"), "own" if own.get("type") else None
        if not kind:
            kind, auto_count = _auto_type(hass, registry, device_id)
            count = count or auto_count
            source = "auto" if kind else None
        count = int(count or 1)
        low = row["low"] or (row["level"] is not None and row["level"] < threshold)
        area = areas.async_get_area(device.area_id) if device.area_id else None
        in_stock = have.get(kind, {}).get("count", 0) if kind else 0
        replaced = own.get("replaced") or []
        out.append(
            {
                "device_id": device_id,
                "name": device.name_by_user or device.name or device_id,
                "area": area.name if area else None,
                "level": row["level"],
                "low": low,
                "type": kind,
                "count": count,
                "source": source,
                "in_stock": in_stock,
                "enough": bool(kind) and in_stock >= count,
                "replaced": replaced[-1] if replaced else None,
            }
        )
    out.sort(key=lambda d: (not d["low"], d["level"] if d["level"] is not None else 101, d["name"].casefold()))
    return out


def rechargeable_list(stock, today: date | None = None) -> list[dict[str, Any]]:
    today = today or dt_util.now().date()
    out = []
    for key, item in stock.rechargeables.items():
        last = date.fromisoformat(item["last"]) if item.get("last") else None
        interval = int(item.get("interval") or 0)
        due_on = last + timedelta(days=interval) if last and interval else None
        due = interval > 0 and (last is None or today >= due_on)
        out.append(
            {
                "id": key,
                "name": item["name"],
                "interval": interval,
                "last": item.get("last"),
                "cycles": int(item.get("cycles") or 0),
                "battery": item.get("battery"),  # 6.23 (#315)
                "count": int(item.get("count") or 1),
                "state": item.get("state") or "charged",
                "tag": bool(item.get("tag_id")),
                "code": bool(item.get("code")),  # 6.31 (#318)
                "due": due,
                "due_on": due_on.isoformat() if due_on else None,
                "overdue_days": (today - due_on).days if due and due_on else None,
            }
        )
    out.sort(key=lambda r: (not r["due"], r["due_on"] or "9999", r["name"].casefold()))
    return out


async def async_overview(hass: HomeAssistant) -> dict[str, Any]:
    from .stock_data import async_get_stock  # noqa: PLC0415
    from .stock_view import pack_entries  # noqa: PLC0415

    stock = await async_get_stock(hass)
    packs = pack_entries(hass)
    have = stock_by_type(hass, packs)
    devices = battery_devices(hass, stock, have)
    used = {d["type"] for d in devices if d["type"]}
    rechargeable = rechargeables_by_type(stock)
    kinds = sorted(set(have) | set(stock.battery_minimums) | used | set(rechargeable), key=lambda k: (TYPES.index(k) if k in TYPES else len(TYPES), k))
    types = [
        {
            "type": kind,
            "count": have.get(kind, {}).get("count", 0),
            "minimum": stock.battery_minimums.get(kind, 0),
            "products": [
                {"name": n, "count": c, "places": (have[kind].get("places") or {}).get(n, [])}
                for n, c in (have.get(kind, {}).get("products") or {}).items()
            ],
            "devices": sum(1 for d in devices if d["type"] == kind),
            "listed": kind in stock.battery_listed,
            "rechargeable": rechargeable.get(kind, {"count": 0, "charged": 0}),
        }
        for kind in kinds
    ]
    from .appliances import async_get_appliances  # noqa: PLC0415
    from .changes import async_named, change_list  # noqa: PLC0415
    from .estimate import feature_on  # noqa: PLC0415

    appliances = (await async_get_appliances(hass)).items.values() if feature_on(hass, "appliances") else ()

    return {
        "threshold": stock.battery_threshold, "types": types, "devices": devices, "rechargeables": rechargeable_list(stock), "options": list(TYPES),
        "changes": await async_named(hass, change_list(hass, stock, packs)),  # 6.31 (#317): one dialog for batteries, rechargeables and changes
        # 7.37 (#492): to choose from, a change may belong to one
        "appliances": sorted(({"id": a["id"], "name": a["name"]} for a in appliances), key=lambda a: a["name"].casefold()),
    }


async def async_check(hass: HomeAssistant, fire: bool = True) -> list[str]:
    """Shopping list per type (minimum, low devices), `larder_battery_low` and `larder_charge_due` – each once."""
    from .shopping import async_add_to_shopping_list, shopping_list_for  # noqa: PLC0415
    from .stock_data import async_get_stock  # noqa: PLC0415

    stock = await async_get_stock(hass)
    have = stock_by_type(hass)
    devices = battery_devices(hass, stock, have)
    low_need: dict[str, int] = {}
    changed = False
    for device in devices:
        own = stock.battery_devices.setdefault(device["device_id"], {})
        if device["low"] and device["type"]:
            low_need[device["type"]] = low_need.get(device["type"], 0) + device["count"]
        if device["low"] and not own.get("notified") and fire:
            own["notified"] = True
            changed = True
            if fire:
                lang_text = pick(_TEXT, hass.config.language or "en")
                need = lang_text["need"](device["count"], device["type"], device["in_stock"]) if device["type"] else ""
                hass.bus.async_fire(
                    EVENT_BATTERY_LOW,
                    {
                        **{k: device[k] for k in ("device_id", "name", "level", "type", "count", "in_stock")},
                        # 6.28 (#322): ready for a push (blueprint "batteries & rechargeables")
                        "title": lang_text["low_title"],
                        "message": lang_text["low_msg"](device["name"], device["level"], need),
                        "url": f"/{PANEL_URL_PATH}?batteries=1",
                    },
                )
        elif not device["low"] and own.get("notified"):
            own.pop("notified", None)
            changed = True
        if not own:
            stock.battery_devices.pop(device["device_id"], None)
    # enough for the minimum and for every device that is low now
    need = {k: max(stock.battery_minimums.get(k, 0), low_need.get(k, 0)) for k in set(stock.battery_minimums) | set(low_need)}
    added: list[str] = []
    text = pick(_TEXT, hass.config.language or "en")
    for kind, wanted in need.items():
        count = have.get(kind, {}).get("count", 0)
        if wanted and count < wanted:
            if kind in stock.battery_listed:
                continue
            item = text["item"](kind)
            todo = shopping_list_for(hass, item, KIND_HOUSEHOLD)
            if todo and await async_add_to_shopping_list(hass, todo, item):
                added.append(item)
            stock.battery_listed.append(kind)
            changed = True
        elif kind in stock.battery_listed:
            stock.battery_listed.remove(kind)
            changed = True
    for kind in [k for k in stock.battery_listed if k not in need]:
        stock.battery_listed.remove(kind)
        changed = True
    for row in rechargeable_list(stock):
        item = stock.rechargeables[row["id"]]
        marker = item.get("last") or "never"
        if fire and row["due"] and item.get("notified") != marker:
            item["notified"] = marker
            changed = True
            if fire:
                lang_text = pick(_TEXT, hass.config.language or "en")
                hass.bus.async_fire(
                    EVENT_CHARGE_DUE,
                    {
                        **{k: row[k] for k in ("id", "name", "last", "overdue_days", "cycles")},
                        "title": lang_text["due_title"],
                        "message": lang_text["due_msg"](row["name"], row["overdue_days"] or 0),
                        "url": f"/{PANEL_URL_PATH}?batteries=1",
                    },
                )
    if changed:
        stock.save_now()
    return added


async def async_replaced(hass: HomeAssistant, device_id: str, user_id: str | None = None) -> dict[str, Any]:
    """New batteries in a device: take them from the stock (as far as there are) and remember the day."""
    from .stock import async_take_one  # noqa: PLC0415
    from .stock_data import async_get_stock  # noqa: PLC0415

    stock = await async_get_stock(hass)
    device = next((d for d in battery_devices(hass, stock) if d["device_id"] == device_id), None)
    if device is None:
        raise ServiceValidationError(translation_domain=DOMAIN, translation_key="no_battery_device")
    taken = 0
    if device["type"]:
        await after_events()
        with journal_scope("eaten", user_id):
            for entry in stock_by_type(hass).get(device["type"], {}).get("entries", []):
                if taken >= device["count"]:
                    break
                step = min(device["count"] - taken, entry["count"])
                await async_take_one(hass, entry["cc"], "eaten", step)
                taken += step
    own = stock.battery_devices.setdefault(device_id, {})
    own["replaced"] = [*(own.get("replaced") or []), dt_util.now().date().isoformat()][-KEEP_REPLACED:]
    own.pop("notified", None)
    stock.save_now()
    await async_check(hass, fire=False)
    return {"name": device["name"], "type": device["type"], "taken": taken, "missing": max(0, device["count"] - taken) if device["type"] else 0}


async def async_charged(hass: HomeAssistant, key_or_name: str) -> dict[str, Any]:
    from .stock_data import async_get_stock  # noqa: PLC0415

    stock = await async_get_stock(hass)
    key = _find_rechargeable(stock, key_or_name)
    item = stock.rechargeables[key]
    item["last"] = dt_util.now().date().isoformat()
    item["cycles"] = int(item.get("cycles") or 0) + 1
    item["state"] = "charged"
    item.pop("notified", None)
    stock.save_now()
    return next(r for r in rechargeable_list(stock) if r["id"] == key)


async def async_empty(hass: HomeAssistant, key_or_name: str) -> dict[str, Any]:
    """6.23 (#315): used up – the box (or the battery) is empty until it is charged again."""
    from .stock_data import async_get_stock  # noqa: PLC0415

    stock = await async_get_stock(hass)
    key = _find_rechargeable(stock, key_or_name)
    stock.rechargeables[key]["state"] = "empty"
    stock.save_now()
    return next(r for r in rechargeable_list(stock) if r["id"] == key)


def _find_rechargeable(stock, key_or_name: str) -> str:
    wanted = " ".join(key_or_name.split()).casefold()
    key = key_or_name if key_or_name in stock.rechargeables else next(
        (k for k, v in stock.rechargeables.items() if v["name"].casefold() == wanted), None
    ) or next((k for k, v in stock.rechargeables.items() if wanted and wanted in v["name"].casefold()), None)
    if key is None:
        raise ServiceValidationError(translation_domain=DOMAIN, translation_key="no_rechargeable", translation_placeholders={"name": key_or_name})
    return key


async def async_rechargeable_scanned(hass: HomeAssistant, key: str, scanner: str | None, notify: str | None) -> None:
    """6.23 (#314): the tag of a rechargeable was scanned – event, and a push with *Charged* / *Empty*."""
    from .const import panel_path  # noqa: PLC0415
    from .stock_data import async_get_stock  # noqa: PLC0415

    stock = await async_get_stock(hass)
    row = next((r for r in rechargeable_list(stock) if r["id"] == key), None)
    if row is None:
        return
    hass.bus.async_fire(EVENT_RECHARGEABLE_SCANNED, {"id": key, "name": row["name"], "state": row["state"], "last": row["last"], "scanned_by": scanner})
    if notify is None:
        return
    text = pick(_TEXT, hass.config.language or "en")
    lines = [text["last"](row["last"]) if row["last"] else text["never"], text["is_empty"] if row["state"] == "empty" else text["ask"]]
    url = f"{panel_path()}?batteries=1"
    try:
        await hass.services.async_call(
            "notify",
            notify,
            {
                "title": f"🔌 {row['name']}",
                "message": " ".join(lines),
                "data": {
                    "url": url,
                    "clickAction": url,
                    "tag": f"{DOMAIN}_rechargeable_{key}",
                    "actions": [{"action": f"{CHARGED_ACTION}{key}", "title": text["charged"]}, {"action": f"{EMPTY_ACTION}{key}", "title": text["empty"]}],
                },
            },
            blocking=True,
        )
    except Exception:  # noqa: BLE001 - no push, the event is there anyway
        _LOGGER.debug("Push für den Akku fehlgeschlagen", exc_info=True)


# ---------- WebSocket ----------

_TYPE = vol.Any(None, vol.All(str, vol.Length(max=20)))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/batteries"})
@websocket_api.async_response
@journal_user
async def ws_batteries(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], await async_overview(hass))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/battery_device_set",
        vol.Required("device_id"): str,
        vol.Required("battery"): _TYPE,
        vol.Optional("count", default=1): vol.All(vol.Coerce(int), vol.Range(min=1, max=24)),
    }
)
@websocket_api.async_response
@journal_user
async def ws_battery_device_set(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """#308: type and number of batteries of a device (None: from another integration again)."""
    from .stock_data import async_get_stock  # noqa: PLC0415

    stock = await async_get_stock(hass)
    own = stock.battery_devices.setdefault(msg["device_id"], {})
    kind = normalize_type(msg["battery"])
    if kind:
        own.update({"type": kind, "count": msg["count"]})
    else:
        own.pop("type", None)
        own.pop("count", None)
    if not own:
        stock.battery_devices.pop(msg["device_id"], None)
    stock.save_now()
    await async_check(hass, fire=False)
    connection.send_result(msg["id"], await async_overview(hass))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/battery_replaced", vol.Optional("request_id"): REQUEST_ID, vol.Required("device_id"): str})
@idempotent
@websocket_api.async_response
@journal_user
async def ws_battery_replaced(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    try:
        result = await async_replaced(hass, msg["device_id"], connection.user.id if connection.user else None)
    except ServiceValidationError as err:
        send_error(connection, msg["id"], "not_found", err)
        return
    connection.send_result(msg["id"], {**result, "overview": await async_overview(hass)})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/battery_minimum",
        vol.Required("battery"): vol.All(str, vol.Length(min=1, max=20)),
        vol.Required("min"): vol.All(vol.Coerce(int), vol.Range(min=0, max=200)),
    }
)
@websocket_api.async_response
@journal_user
async def ws_battery_minimum(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """#307: minimum pieces of a type (0: none)."""
    from .stock_data import async_get_stock  # noqa: PLC0415

    stock = await async_get_stock(hass)
    kind = normalize_type(msg["battery"])
    if msg["min"]:
        stock.battery_minimums[kind] = msg["min"]
    else:
        stock.battery_minimums.pop(kind, None)
    stock.save_now()
    await async_check(hass, fire=False)
    connection.send_result(msg["id"], await async_overview(hass))


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/battery_threshold", vol.Required("value"): vol.All(vol.Coerce(int), vol.Range(min=1, max=90))}
)
@websocket_api.async_response
@journal_user
async def ws_battery_threshold(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    from .stock_data import async_get_stock  # noqa: PLC0415

    stock = await async_get_stock(hass)
    stock.battery_threshold = msg["value"]
    stock.save_now()
    await async_check(hass, fire=False)
    connection.send_result(msg["id"], await async_overview(hass))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/battery_product_type",
        vol.Required("content"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Required("battery"): _TYPE,
    }
)
@websocket_api.async_response
@journal_user
async def ws_battery_product_type(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """#307: the battery type of a product, on all its entries (None: read from the name again)."""
    from .stock import entry_of  # noqa: PLC0415
    from .stock_view import pack_entries  # noqa: PLC0415

    key = product_key(msg["content"])
    kind = normalize_type(msg["battery"])
    changed = 0
    for item in pack_entries(hass):
        if product_key(item["content"]) != key:
            continue
        entry = entry_of(hass, item["cc"])
        if entry is not None:
            await entry.runtime_data.resettable["content"].async_set_product({"battery": kind}, replace=False)
            changed += 1
    connection.send_result(msg["id"], {"changed": changed, "battery": kind})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/rechargeable_save",
        vol.Optional("key"): str,
        vol.Required("name"): vol.All(str, vol.Length(min=1, max=60)),
        vol.Optional("interval", default=0): vol.All(vol.Coerce(int), vol.Range(min=0, max=730)),
        vol.Optional("last"): vol.Any(None, str),
        vol.Optional("battery"): _TYPE,  # 6.23 (#315): a box of 12 × AA
        vol.Optional("count"): vol.All(vol.Coerce(int), vol.Range(min=1, max=200)),
        vol.Optional("tag_id"): vol.Any(None, vol.All(str, vol.Length(max=200))),  # 6.23 (#314)
        vol.Optional("code"): vol.Any(None, vol.All(str, vol.Length(max=500))),  # 6.31 (#318): QR, Data Matrix, barcode
        vol.Optional("state"): vol.In(("charged", "empty")),  # 6.24 (#316)
    }
)
@websocket_api.async_response
@journal_user
async def ws_rechargeable_save(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """#265: a rechargeable with its charge interval in days (0: no reminder)."""
    from .stock_data import async_get_stock  # noqa: PLC0415

    stock = await async_get_stock(hass)
    key = msg.get("key") if msg.get("key") in stock.rechargeables else uuid.uuid4().hex[:10]
    item = stock.rechargeables.setdefault(key, {"cycles": 0})
    item.update({"name": " ".join(msg["name"].split()), "interval": msg["interval"]})
    if "battery" in msg:
        item["battery"] = normalize_type(msg["battery"])
    if "count" in msg:
        item["count"] = msg["count"]
    if "state" in msg:
        item["state"] = msg["state"]
    if "tag_id" in msg:
        from .changes import assign_tag  # noqa: PLC0415

        assign_tag(stock, msg["tag_id"], item)  # a tag belongs to one rechargeable or change item (6.31)
    if "code" in msg:
        from .changes import assign_code, norm_code  # noqa: PLC0415

        assign_code(stock, norm_code(msg["code"]), item)
    if "last" in msg:
        try:
            item["last"] = date.fromisoformat(msg["last"]).isoformat() if msg["last"] else None
        except ValueError:
            pass
    item.pop("notified", None)
    stock.save_now()
    connection.send_result(msg["id"], {"saved": key, **(await async_overview(hass))})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/rechargeable_delete", vol.Required("key"): str})
@websocket_api.async_response
@journal_user
async def ws_rechargeable_delete(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    from .stock_data import async_get_stock  # noqa: PLC0415

    stock = await async_get_stock(hass)
    if stock.rechargeables.pop(msg["key"], None) is not None:
        stock.save_now()
    connection.send_result(msg["id"], await async_overview(hass))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/rechargeable_charged", vol.Optional("request_id"): REQUEST_ID, vol.Required("key"): str})
@idempotent
@websocket_api.async_response
@journal_user
async def ws_rechargeable_charged(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    try:
        row = await async_charged(hass, msg["key"])
    except ServiceValidationError as err:
        send_error(connection, msg["id"], "not_found", err)
        return
    connection.send_result(msg["id"], {"charged": row, **(await async_overview(hass))})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/rechargeable_empty", vol.Optional("request_id"): REQUEST_ID, vol.Required("key"): str})
@idempotent
@websocket_api.async_response
@journal_user
async def ws_rechargeable_empty(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    try:
        row = await async_empty(hass, msg["key"])
    except ServiceValidationError as err:
        send_error(connection, msg["id"], "not_found", err)
        return
    connection.send_result(msg["id"], {"empty": row, **(await async_overview(hass))})


def async_setup_batteries(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get(DATA_BATTERIES):
        return
    domain_data[DATA_BATTERIES] = True
    for command in (
        ws_batteries, ws_battery_device_set, ws_battery_replaced, ws_battery_minimum, ws_battery_threshold, ws_battery_product_type,
        ws_rechargeable_save, ws_rechargeable_delete, ws_rechargeable_charged, ws_rechargeable_empty,
    ):
        websocket_api.async_register_command(hass, command)

    async def replaced(call: ServiceCall) -> dict[str, Any]:
        return await async_replaced(hass, call.data["device_id"], call.context.user_id)

    async def charged(call: ServiceCall) -> dict[str, Any]:
        return await async_charged(hass, call.data["name"])

    hass.services.async_register(
        DOMAIN, "battery_replaced", replaced, schema=vol.Schema({vol.Required("device_id"): str}), supports_response=SupportsResponse.OPTIONAL
    )
    async def notification_action(event: Any) -> None:
        """6.23 (#314): the buttons of the push after a tag scan."""
        action = str(event.data.get("action") or "")
        try:
            if action.startswith(CHARGED_ACTION):
                await async_charged(hass, action[len(CHARGED_ACTION):])
            elif action.startswith(EMPTY_ACTION):
                await async_empty(hass, action[len(EMPTY_ACTION):])
        except ServiceValidationError:
            _LOGGER.debug("Akku zur Push-Aktion %s nicht gefunden", action)

    hass.bus.async_listen("mobile_app_notification_action", notification_action)
    hass.services.async_register(
        DOMAIN, "charged", charged, schema=vol.Schema({vol.Required("name"): vol.All(str, vol.Length(min=1, max=60))}),
        supports_response=SupportsResponse.OPTIONAL,
    )



async def _periodic(hass: HomeAssistant, _now: Any = None) -> None:
    try:
        await async_check(hass)
    except Exception:  # noqa: BLE001 - a failing check must not stop the next one
        _LOGGER.debug("Batterie-Prüfung fehlgeschlagen", exc_info=True)


@callback
def async_start_batteries(hass: HomeAssistant) -> None:
    """Hourly check (and once shortly after the start)."""
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get("batteries_unsubs"):
        return

    async def tick(now: Any = None) -> None:
        await _periodic(hass, now)

    domain_data["batteries_unsubs"] = [async_track_time_interval(hass, tick, CHECK_EVERY), async_call_later(hass, START_DELAY, tick)]


@callback
def async_stop_batteries(hass: HomeAssistant) -> None:
    for unsub in hass.data.get(DOMAIN, {}).pop("batteries_unsubs", None) or []:
        unsub()
