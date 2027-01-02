"""🔔 "Tell me when it runs low" for single products (7.55, #509, #346).

A person chooses a product and a phone; Larder sends the push itself, so no automation is needed. It comes once when
the product gets low and again only after there was enough in between:

* below its minimum stock, or – without one – when only the last piece is left (or none),
* or when it lasts at most until the next shopping trip, by consumption.

`larder_running_low` and the blueprints stay as they are; the event `larder_low_alert` comes with every push, for
those who want to do something else with it. Checked after every booking of the journal and once a day.
"""

from __future__ import annotations

import logging
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback

from .const import DATA_STOCK, DOMAIN, pick
from .journal import journal_user
from .keys import product_key
from .stock_data import Stock, async_get_stock
from .stock_view import stock_overview

_LOGGER = logging.getLogger(__name__)

EVENT_LOW_ALERT = f"{DOMAIN}_low_alert"
MAX_ALERTS = 200
MAX_PHONES = 10
PHONE = vol.All(str, vol.Match(r"^notify\.mobile_app_[a-z0-9_]+$"))

_TEXT = {
    "de": {"title": "🔔 Wird knapp", "none": "{name} ist aufgebraucht.", "left": "{name}: noch {n}.", "min": " Mindestens {min} sollen da sein.",
           "days": " Reicht noch ca. {days} Tage.", "day": " Reicht noch ca. 1 Tag."},
    "en": {"title": "🔔 Running low", "none": "{name} is used up.", "left": "{name}: {n} left.", "min": " There should be at least {min}.",
           "days": " Lasts about {days} more days.", "day": " Lasts about 1 more day."},
    "fr": {"title": "🔔 Bientôt vide", "none": "{name} : il n'y en a plus.", "left": "{name} : il en reste {n}.", "min": " Il en faut au moins {min}.",
           "days": " Suffit encore env. {days} jours.", "day": " Suffit encore env. 1 jour."},
    "nl": {"title": "🔔 Bijna op", "none": "{name} is op.", "left": "{name}: nog {n}.", "min": " Er moeten er minstens {min} zijn.",
           "days": " Genoeg voor ongeveer {days} dagen.", "day": " Genoeg voor ongeveer 1 dag."},
}


def is_low(count: int, minimum: int, lasts_days: int | None, lead: int) -> bool:
    """Low enough to say so? Without a minimum the last piece counts."""
    if count < minimum or (not minimum and count <= 1):
        return True
    return lasts_days is not None and lasts_days <= lead


def alert_text(language: str, name: str, count: int, minimum: int, lasts_days: int | None) -> dict[str, str]:
    text = pick(_TEXT, language)
    message = text["left" if count else "none"].format(name=name, n=count)
    if minimum and count < minimum:
        message += text["min"].format(min=minimum)
    elif count and lasts_days is not None:
        message += text["day"] if lasts_days == 1 else text["days"].format(days=lasts_days)
    return {"title": text["title"], "message": message}


def _states(hass: HomeAssistant, stock: Stock, keys: set[str]) -> dict[str, dict[str, Any]]:
    """What is there of these products; one that is gone counts 0."""
    lead = int(getattr(hass.data.get(DOMAIN, {}).get("estimator"), "stock_lead_days", 7) or 7)
    minimums = {k: v for k, v in stock.minimums.items() if k in keys}
    found = {p["key"]: p for p in stock_overview(hass, minimums, stock, keys)}
    out = {}
    for key in keys:
        product = found.get(key) or {}
        count, minimum = int(product.get("count") or 0), int(product.get("min") or 0)
        lasts = (product.get("usage") or {}).get("lasts_days") if count else None
        out[key] = {"count": count, "min": minimum, "lasts_days": lasts, "low": is_low(count, minimum, lasts, lead)}
    return out


async def async_check_low_alerts(hass: HomeAssistant, contents: list[str] | None = None) -> list[str]:
    """Tell those who asked (`contents`: only these products). Returns the names that were reported."""
    from .holiday import is_away  # noqa: PLC0415 - 7.64 (#518): on holiday it waits

    if is_away(hass):
        return []
    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
    if not isinstance(stock, Stock) or not stock.low_alerts:
        return []
    keys = set(stock.low_alerts)
    if contents is not None:
        keys &= {product_key(c) for c in contents}
    if not keys:
        return []
    told, changed = [], False
    for key, state in _states(hass, stock, keys).items():
        alert = stock.low_alerts[key]
        if state["low"] == bool(alert.get("told")):
            continue
        alert["told"], changed = state["low"], True
        if state["low"]:
            told.append((alert, state))
    if changed:
        stock.save_now()
    for alert, state in told:
        await _async_send(hass, alert, state)
    return [alert["name"] for alert, _state in told]


async def _async_send(hass: HomeAssistant, alert: dict[str, Any], state: dict[str, Any]) -> None:
    text = alert_text(hass.config.language or "en", alert["name"], state["count"], state["min"], state["lasts_days"])
    hass.bus.async_fire(
        EVENT_LOW_ALERT, {"name": alert["name"], **{k: state[k] for k in ("count", "min", "lasts_days")}, "phones": list(alert["phones"]), **text}
    )
    for phone in alert["phones"]:
        service = phone.removeprefix("notify.")
        if not hass.services.has_service("notify", service):
            _LOGGER.debug("The phone %s is not there any more", phone)
            continue
        try:
            await hass.services.async_call(
                "notify", service,
                {**text, "data": {"url": "/larder", "clickAction": "/larder", "tag": f"larder_low_{product_key(alert['name'])}"}},
                blocking=False,
            )
        except Exception as err:  # noqa: BLE001 - one phone must not keep the others from their message
            _LOGGER.warning("The message for %s could not be sent: %s", phone, err)


@callback
def async_low_alerts_booked(hass: HomeAssistant, parts: list[dict[str, Any]]) -> None:
    """From the journal, after a booking (also an undone one)."""
    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
    if not isinstance(stock, Stock) or not stock.low_alerts:
        return
    names = {snap["content"] for part in parts for snap in (part["before"] or {}, part["after"] or {}) if snap.get("content")}
    if {product_key(n) for n in names} & set(stock.low_alerts):
        hass.async_create_task(async_check_low_alerts(hass, list(names)), f"{DOMAIN}_low_alerts")


def phones_of(stock: Stock, content: str) -> list[str]:
    return list((stock.low_alerts.get(product_key(content)) or {}).get("phones") or [])


def _overview(stock: Stock) -> list[dict[str, Any]]:
    return sorted(({"name": a["name"], "phones": list(a["phones"])} for a in stock.low_alerts.values()), key=lambda a: a["name"].casefold())


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/low_alerts"})
@websocket_api.async_response
@journal_user
async def ws_low_alerts(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], {"alerts": _overview(await async_get_stock(hass))})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/low_alert_set",
        vol.Required("content"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Required("phones"): vol.All([PHONE], vol.Length(max=MAX_PHONES)),
    }
)
@websocket_api.async_response
@journal_user
async def ws_low_alert_set(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """For everyone in the household: these phones hear about this product (none: nobody)."""
    stock = await async_get_stock(hass)
    key = product_key(msg["content"])
    phones = list(dict.fromkeys(msg["phones"]))
    if not key or (phones and key not in stock.low_alerts and len(stock.low_alerts) >= MAX_ALERTS):
        connection.send_error(msg["id"], "invalid_format", "no product, or too many")
        return
    low = _states(hass, stock, {key})[key]["low"]
    if phones:
        # it is low already: they know, the first message comes the next time
        stock.low_alerts[key] = {"name": " ".join(msg["content"].split()), "phones": phones, "told": low}
    else:
        stock.low_alerts.pop(key, None)
    stock.save_now()
    connection.send_result(msg["id"], {"phones": phones, "low": low, "alerts": _overview(stock)})


def async_setup_low_alerts(hass: HomeAssistant) -> None:
    websocket_api.async_register_command(hass, ws_low_alerts)
    websocket_api.async_register_command(hass, ws_low_alert_set)
