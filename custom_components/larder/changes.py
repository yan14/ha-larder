"""Change intervals (6.31, Block 74): water filter, descaling, smoke detector test.

The intervals exist since 4.6 (household item card → *Replace every (weeks)*, *🔁 Replaced*, event
`larder_replace_due`). Block 74 makes them a feature of their own:

- #317 **visible**: weeks *or* months, an own section in *Batteries, rechargeables & changes*, also for things
  without stock (*test the smoke detector*, *descale*), the interval right in the add dialog.
- #318 **scan to change**: an NFC tag, a QR label or a code the device already has (the Data Matrix code with the
  serial number on a power-tool battery, a barcode on the filter housing) belongs to a change item or a
  rechargeable. Scanning it asks *Changed today?* (or *Charged?*); every change is kept with date and who did it.
- #319 **sensors**: a Home Assistant sensor makes the item due at a threshold – *filter at 5 %* (below) or
  *every 2000 l* (a counter, from the value at the last change). The interval stays as the fallback.

The intervals live in the stock store (`stock.intervals`, key = product key); this module holds the helpers that
do not need the stock (so `stock.py` can import them) and the WebSocket commands.
"""

from __future__ import annotations

import calendar
from datetime import date, timedelta
import logging
import re
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.helpers.event import async_track_state_change_event
from homeassistant.util import dt as dt_util

from .const import DOMAIN, PANEL_URL_PATH, pick
from .devices import cc_of_device
from .estimate import feature_on
from .journal import journal_user
from .keys import product_key
from .request_ids import REQUEST_ID, idempotent

_LOGGER = logging.getLogger(__name__)

CHANGE_HISTORY = 20  # changes kept per item
REPLACED_ACTION = "LARDER_REPLACED_"  # + key: the button *Changed* in a push
EVENT_CHANGE_SCANNED = f"{DOMAIN}_change_scanned"
DATA_SENSOR_UNSUB = "change_sensor_unsub"
SENSOR_MODES = ("below", "above", "every")
_HA_TAG = re.compile(r"home-assistant\.io/tag/([^/?#\s]+)")

_TEXT = {
    "de": {"ask": "Heute gewechselt?", "last": lambda d: f"Zuletzt gewechselt {d}.", "never": "Noch nie gewechselt.", "replaced": "🔁 Gewechselt"},
    "en": {"ask": "Changed today?", "last": lambda d: f"Last changed {d}.", "never": "Never changed.", "replaced": "🔁 Changed"},
    "fr": {"ask": "Changé aujourd'hui ?", "last": lambda d: f"Dernier changement {d}.", "never": "Jamais changé.", "replaced": "🔁 Changé"},
    "nl": {"ask": "Vandaag vervangen?", "last": lambda d: f"Laatst vervangen {d}.", "never": "Nog nooit vervangen.", "replaced": "🔁 Vervangen"},
}


def norm_code(code: str | None) -> str:
    """A scanned code as it is compared: without surrounding spaces and line breaks inside (Data Matrix)."""
    return " ".join(str(code or "").split())


def add_months(day: date, months: int) -> date:
    """The same day `months` later (the last day of the month if it is shorter: 31 Jan + 1 → 28/29 Feb)."""
    month = day.month - 1 + months
    year = day.year + month // 12
    month = month % 12 + 1
    return date(year, month, min(day.day, calendar.monthrange(year, month)[1]))


def sensor_value(hass: HomeAssistant, entity_id: str | None) -> float | None:
    state = hass.states.get(entity_id) if entity_id else None
    if state is None or state.state in (STATE_UNKNOWN, STATE_UNAVAILABLE):
        return None
    try:
        return float(str(state.state).replace(",", "."))
    except ValueError:
        return None


def _sensor_due(hass: HomeAssistant, info: dict[str, Any]) -> tuple[float | None, bool]:
    """(current value, due) of the sensor of an item."""
    value = sensor_value(hass, info.get("sensor"))
    limit = info.get("sensor_value")
    if value is None or limit is None:
        return value, False
    mode = info.get("sensor_mode") or "below"
    if mode == "every":
        base = info.get("sensor_base")
        return value, base is not None and value - float(base) >= float(limit)
    if mode == "above":
        return value, value >= float(limit)
    return value, value <= float(limit)


def average_days(history: list[dict[str, Any]] | None) -> int | None:
    """Average days between the changes (at least two)."""
    days = []
    for item in history or []:
        try:
            days.append(date.fromisoformat(item["date"]))
        except (KeyError, TypeError, ValueError):
            continue
    days.sort()
    if len(days) < 2:
        return None
    return round((days[-1] - days[0]).days / (len(days) - 1))


def interval_detail(hass: HomeAssistant, info: dict[str, Any]) -> dict[str, Any]:
    """What the dashboard and the events need of one item."""
    today = dt_util.now().date()
    last = date.fromisoformat(info["last"]) if info.get("last") else today
    due_date: date | None = None
    if info.get("months"):
        due_date = add_months(last, int(info["months"]))
    elif info.get("weeks"):
        due_date = last + timedelta(days=round(float(info["weeks"]) * 7))
    value, sensor_due = _sensor_due(hass, info) if info.get("sensor") else (None, False)
    if sensor_due:
        due, due_by = today, "sensor"
    elif due_date is not None:
        due, due_by = due_date, "date"
    else:
        due, due_by = None, None
    out: dict[str, Any] = {
        "weeks": info.get("weeks"),
        "last": last.isoformat(),
        "due": due.isoformat() if due else None,
        "days": (due - today).days if due else None,
    }
    if info.get("months"):
        out["months"] = int(info["months"])
    if due_by:
        out["due_by"] = due_by
    if info.get("sensor"):
        out.update(
            {
                "sensor": info["sensor"],
                "sensor_mode": info.get("sensor_mode") or "below",
                "sensor_value": info.get("sensor_value"),
                "sensor_now": value,
                **({"sensor_since": round(value - float(info["sensor_base"]), 2)} if value is not None and info.get("sensor_base") is not None else {}),
            }
        )
    if info.get("history"):
        out["history"] = info["history"][-5:]
        out["count"] = len(info["history"])
        if (avg := average_days(info["history"])) is not None:
            out["average_days"] = avg
    if info.get("code"):
        out["code"] = True
    if info.get("tag_id"):
        out["tag"] = True
    return out


def change_list(hass: HomeAssistant, stock: Any, packs: list[dict[str, Any]] | None = None) -> list[dict[str, Any]]:
    """All change items, the due ones first."""
    from .stock_view import pack_entries  # noqa: PLC0415 - avoids an import cycle

    counts: dict[str, int] = {}
    if packs is None:
        packs = pack_entries(hass) if stock.intervals else []
    for pack in packs:
        key = product_key(pack["content"])
        counts[key] = counts.get(key, 0) + int(pack.get("count") or 1)
    out = []
    for key, info in stock.intervals.items():
        detail = interval_detail(hass, info)
        out.append({"key": key, "name": info.get("name") or key, "stock": counts.get(key, 0), **detail})
        if info.get("appliance"):
            out[-1]["appliance_id"] = info["appliance"]  # 7.37 (#492): belongs to an appliance (appliances.py)
    out.sort(key=lambda r: (r["days"] is None, r["days"] if r["days"] is not None else 0, r["name"].casefold()))
    return out


def change_by_code(stock: Any, code: str | None = None, tag_id: str | None = None) -> str | None:
    wanted = norm_code(code)
    for key, info in stock.intervals.items():
        if (wanted and info.get("code") == wanted) or (tag_id and info.get("tag_id") == tag_id):
            return key
    return None


def rechargeable_by_code(stock: Any, code: str | None) -> str | None:
    wanted = norm_code(code)
    if not wanted:
        return None
    return next((k for k, v in stock.rechargeables.items() if v.get("code") == wanted or v.get("tag_id") == wanted), None)


def assign_code(stock: Any, code: str | None, owner: dict[str, Any]) -> None:
    """A code belongs to one change item or rechargeable: take it away from all others.

    The QR code of a Home Assistant tag (…/tag/<id>) also sets the tag, so scanning it outside Larder works too.
    """
    if not code:
        owner.pop("code", None)
        return
    for item in (*stock.intervals.values(), *stock.rechargeables.values()):
        if item is not owner and item.get("code") == code:
            item.pop("code", None)
    owner["code"] = code
    if match := _HA_TAG.search(code):
        assign_tag(stock, match.group(1), owner)


def assign_tag(stock: Any, tag_id: str | None, owner: dict[str, Any]) -> None:
    """An NFC tag belongs to one change item or rechargeable."""
    if not tag_id:
        owner.pop("tag_id", None)
        return
    for item in (*stock.intervals.values(), *stock.rechargeables.values()):
        if item is not owner and item.get("tag_id") == tag_id:
            item.pop("tag_id", None)
    owner["tag_id"] = tag_id


async def async_lookup_code(hass: HomeAssistant, code: str) -> dict[str, Any]:
    """#318: a scanned code – a rechargeable, a change item or nothing (then the product lookup goes on)."""
    from .batteries import rechargeable_list  # noqa: PLC0415
    from .stock_data import async_get_stock  # noqa: PLC0415

    stock = await async_get_stock(hass)
    if (key := rechargeable_by_code(stock, code)) is not None:
        return {"kind": "rechargeable", "item": next(r for r in rechargeable_list(stock) if r["id"] == key)}
    if (key := change_by_code(stock, code)) is not None:
        return {"kind": "change", "item": next(r for r in change_list(hass, stock) if r["key"] == key)}
    return {}


async def async_replaced(hass: HomeAssistant, key: str, by: str | None = None, device_id: str | None = None) -> dict[str, Any]:
    """Changed: one piece is taken (from this entry, else the oldest of the product) and the interval starts again."""
    from .stock import async_take_one  # noqa: PLC0415
    from .stock_data import async_get_stock  # noqa: PLC0415
    from .stock_view import pack_entries  # noqa: PLC0415

    stock = await async_get_stock(hass)
    content = (stock.intervals.get(product_key(key)) or {}).get("name") or key
    wanted = product_key(content)
    cc = cc_of_device(hass, device_id) if device_id else None
    if cc is None:
        entries = sorted((p for p in pack_entries(hass) if product_key(p["content"]) == wanted), key=lambda p: (not p["opened"], p["best_before"] or "9999"))
        cc = entries[0]["cc"] if entries else None
    taken = False
    if cc is not None:
        try:
            await async_take_one(hass, cc, "eaten", 1)
            taken = True
        except Exception:  # noqa: BLE001 - nothing in stock is fine: the change still counts
            taken = False
    stock.mark_replaced(content, by)
    return {"taken": taken, "interval": stock.interval_info(content), "due": stock.replace_due()}


async def async_change_scanned(hass: HomeAssistant, key: str, scanner: str | None, notify: str | None) -> None:
    """#318: the tag of a change item was scanned – event, and a push *Changed today?* with a button."""
    from .stock_data import async_get_stock  # noqa: PLC0415

    stock = await async_get_stock(hass)
    info = stock.intervals.get(key)
    if info is None:
        return
    history = info.get("history") or []
    last = history[-1]["date"] if history else None
    hass.bus.async_fire(EVENT_CHANGE_SCANNED, {"key": key, "name": info.get("name") or key, "last": last, "scanned_by": scanner})
    if notify is None:
        return
    text = pick(_TEXT, hass.config.language or "en")
    url = f"/{PANEL_URL_PATH}?batteries=1"
    try:
        await hass.services.async_call(
            "notify",
            notify,
            {
                "title": f"🔁 {info.get('name') or key}",
                "message": f"{text['last'](last) if last else text['never']} {text['ask']}",
                "data": {
                    "url": url,
                    "clickAction": url,
                    "tag": f"{DOMAIN}_change_{key}",
                    "actions": [{"action": f"{REPLACED_ACTION}{key}", "title": text["replaced"]}],
                },
            },
            blocking=True,
        )
    except Exception:  # noqa: BLE001 - no push, the event is there anyway
        _LOGGER.debug("Push zum Wechsel fehlgeschlagen", exc_info=True)


# ---------- Sensors (#319) ----------


@callback
def async_watch_sensors(hass: HomeAssistant, stock: Any) -> None:
    """Follow the sensors of the change items; a threshold reached fires `larder_replace_due` once."""
    domain_data = hass.data.setdefault(DOMAIN, {})
    if unsub := domain_data.pop(DATA_SENSOR_UNSUB, None):
        unsub()
    entities = sorted({info["sensor"] for info in stock.intervals.values() if info.get("sensor")})
    if not entities:
        return

    @callback
    def changed(_event: Event) -> None:
        stock.fire_replace_due()

    domain_data[DATA_SENSOR_UNSUB] = async_track_state_change_event(hass, entities, changed)


@callback
def async_stop_sensors(hass: HomeAssistant) -> None:
    if unsub := hass.data.get(DOMAIN, {}).pop(DATA_SENSOR_UNSUB, None):
        unsub()


# ---------- WebSocket ----------


async def _overview(hass: HomeAssistant) -> dict[str, Any]:
    from .stock_data import async_get_stock  # noqa: PLC0415

    return {"changes": await async_named(hass, change_list(hass, await async_get_stock(hass)))}


async def async_named(hass: HomeAssistant, changes: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """7.37 (#492): with the name of the appliance; without the feature nothing points to one."""
    from .appliances import async_get_appliances  # noqa: PLC0415

    items = (await async_get_appliances(hass)).items if feature_on(hass, "appliances") else {}
    for change in changes:
        if (item := items.get(change.get("appliance_id"))) is not None:
            change["appliance"] = item["name"]
        else:
            change.pop("appliance_id", None)
    return changes


async def async_maintenance(hass: HomeAssistant) -> dict[str, list[dict[str, Any]]]:
    """7.37 (#492): appliance → its changes, the due ones first."""
    from .stock_data import async_get_stock  # noqa: PLC0415

    out: dict[str, list[dict[str, Any]]] = {}
    if not feature_on(hass, "household"):
        return out
    for change in change_list(hass, await async_get_stock(hass)):
        if change.get("appliance_id"):
            out.setdefault(change["appliance_id"], []).append(change)
    return out


async def async_forget_appliance(hass: HomeAssistant, appliance_id: str) -> None:
    """The appliance is gone, its changes stay."""
    from .stock_data import async_get_stock  # noqa: PLC0415

    stock = await async_get_stock(hass)
    for info in stock.intervals.values():
        if info.get("appliance") == appliance_id:
            info.pop("appliance")
            stock.save_now()


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/changes"})
@websocket_api.async_response
async def ws_changes(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], await _overview(hass))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/change_save",
        vol.Optional("key"): str,
        vol.Required("name"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Optional("weeks"): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=520))),
        vol.Optional("months"): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=0, max=120))),
        vol.Optional("last"): vol.Any(None, str),
        vol.Optional("code"): vol.Any(None, vol.All(str, vol.Length(max=500))),
        vol.Optional("tag_id"): vol.Any(None, vol.All(str, vol.Length(max=200))),
        vol.Optional("sensor"): vol.Any(None, vol.All(str, vol.Length(max=255))),
        vol.Optional("sensor_mode"): vol.In(SENSOR_MODES),
        vol.Optional("sensor_value"): vol.Any(None, vol.Coerce(float)),
        vol.Optional("appliance_id"): vol.Any(None, vol.All(str, vol.Length(max=40))),  # 7.37 (#492)
    }
)
@websocket_api.async_response
@journal_user
async def ws_change_save(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """A change item: weeks or months, optionally a code and a sensor with a threshold. Without stock is fine."""
    from .stock import SIGNAL_STOCK_CHANGED, async_dispatcher_send  # noqa: PLC0415
    from .stock_data import async_get_stock  # noqa: PLC0415

    stock = await async_get_stock(hass)
    name = " ".join(msg["name"].split())
    key = product_key(name)
    appliance = None
    if msg.get("appliance_id"):
        from .appliances import async_get_appliances  # noqa: PLC0415

        if (appliance := (await async_get_appliances(hass)).items.get(msg["appliance_id"])) is None:
            connection.send_error(msg["id"], "not_found", "appliance not found")
            return
        # "Descale" for a second appliance is a change of its own: the first one keeps its dates
        other = stock.intervals.get(key) or {}
        if msg.get("key") != key and other.get("appliance") not in (None, appliance["id"]):
            name = f"{name} ({appliance['name']})"
            key = product_key(name)
    old = stock.intervals.pop(msg["key"], None) if msg.get("key") and msg["key"] != key else None
    item = {**(old or {}), **(stock.intervals.get(key) or {})}
    item["name"] = name
    if "weeks" in msg or "months" in msg:
        months = int(msg.get("months") or 0)
        weeks = float(msg.get("weeks") or 0)
        item.pop("weeks", None)
        item.pop("months", None)
        if months:
            item["months"] = months
        elif weeks:
            item["weeks"] = round(weeks, 1)
    if "last" in msg:
        try:
            item["last"] = date.fromisoformat(msg["last"]).isoformat() if msg["last"] else dt_util.now().date().isoformat()
        except ValueError:
            pass
    item.setdefault("last", dt_util.now().date().isoformat())
    if "appliance_id" in msg:
        item.pop("appliance", None)
        if appliance is not None:
            item["appliance"] = appliance["id"]
    if "tag_id" in msg:
        assign_tag(stock, msg["tag_id"], item)
    if "code" in msg:
        assign_code(stock, norm_code(msg["code"]), item)
    if "sensor" in msg:
        if msg["sensor"]:
            if msg["sensor"] != item.get("sensor"):
                item["sensor_base"] = sensor_value(hass, msg["sensor"])
            item["sensor"] = msg["sensor"]
        else:
            for k in ("sensor", "sensor_mode", "sensor_value", "sensor_base"):
                item.pop(k, None)
    if item.get("sensor"):
        if "sensor_mode" in msg:
            item["sensor_mode"] = msg["sensor_mode"]
        if "sensor_value" in msg:
            item["sensor_value"] = msg["sensor_value"]
        if item.get("sensor_mode") == "every" and item.get("sensor_base") is None:
            item["sensor_base"] = sensor_value(hass, item["sensor"])
    item.pop("notified", None)
    if not (item.get("weeks") or item.get("months") or item.get("sensor")):
        connection.send_error(msg["id"], "no_interval", "weeks, months or a sensor")
        return
    stock.intervals[key] = item
    stock.save_now()
    async_watch_sensors(hass, stock)
    async_dispatcher_send(hass, SIGNAL_STOCK_CHANGED)
    connection.send_result(msg["id"], {"saved": key, **(await _overview(hass))})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/change_delete", vol.Required("key"): str})
@websocket_api.async_response
@journal_user
async def ws_change_delete(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    from .stock_data import async_get_stock  # noqa: PLC0415

    stock = await async_get_stock(hass)
    if stock.intervals.pop(msg["key"], None) is not None:
        stock.save_now()
        async_watch_sensors(hass, stock)
    connection.send_result(msg["id"], await _overview(hass))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/change_done", vol.Optional("request_id"): REQUEST_ID, vol.Required("key"): str})
@idempotent
@websocket_api.async_response
@journal_user
async def ws_change_done(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Changed today (from the list or after a scan): with the name of who did it."""
    user = connection.user
    res = await async_replaced(hass, msg["key"], by=user.name if user is not None else None)
    connection.send_result(msg["id"], {**res, **(await _overview(hass))})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/code_lookup", vol.Required("code"): vol.All(str, vol.Length(max=500))})
@websocket_api.async_response
async def ws_code_lookup(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], await async_lookup_code(hass, msg["code"]))


@callback
def async_setup_changes(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get("changes_setup"):
        return
    domain_data["changes_setup"] = True
    for command in (ws_changes, ws_change_save, ws_change_delete, ws_change_done, ws_code_lookup):
        websocket_api.async_register_command(hass, command)

    async def notification_action(event: Event) -> None:
        action = str(event.data.get("action") or "")
        if not action.startswith(REPLACED_ACTION):
            return
        user = await hass.auth.async_get_user(event.context.user_id) if event.context.user_id else None
        await async_replaced(hass, action[len(REPLACED_ACTION):], by=user.name if user else None)

    hass.bus.async_listen("mobile_app_notification_action", notification_action)
