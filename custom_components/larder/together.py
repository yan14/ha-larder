"""Shopping together (6.20, Block 59).

- #247 **Shopping templates**: saved sets such as "Barbecue" or "Pizza night" – one tap puts every item onto its
  list (each onto its own list, nothing twice while it is still open).
- #248 **"I am going shopping"**: a button on the Shopping page fires the event `larder_shopping_started` (who, which
  store, how many items are open, the link to the Shopping page). The blueprint *Larder – shopping started* sends
  the others a push: "Yan is at Rewe – anything missing?". New items show up live on the Shopping page anyway.
- #249 **Reminder at the store**: the action `larder.get_shopping_list` returns the open items for a store in that
  store's order of sections, with a ready text; the blueprint *Larder – reminder at the store* sends it when a
  person enters the zone of the store. No extra sensors.
"""

from __future__ import annotations

import logging
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, ServiceCall, SupportsResponse
from homeassistant.exceptions import HomeAssistantError

from .const import DOMAIN, PANEL_URL_PATH, pick
from .errors import larder_error, send_error
from .event_texts import shopping_done_text
from .journal import journal_user
from .keys import product_key
from .request_ids import REQUEST_ID, idempotent
from .shopping import async_add_to_shopping_list, shopping_list_for
from .stock_data import async_get_stock

_LOGGER = logging.getLogger(__name__)

EVENT_SHOPPING_STARTED = f"{DOMAIN}_shopping_started"
EVENT_SHOPPING_DONE = f"{DOMAIN}_shopping_done"  # 7.17 (#414)
SERVICE_GET_SHOPPING_LIST = "get_shopping_list"
DATA_TOGETHER = "together_setup"
MAX_TEMPLATES = 30
MAX_TEMPLATE_ITEMS = 50
SHOPPING_URL = f"/{PANEL_URL_PATH}?view=shopping"

_TEXT = {
    "de": {
        "started_title": "🛒 Einkauf",
        "started": lambda who, store: f"{who} ist {'bei ' + store if store else 'einkaufen'} – fehlt noch was?",
        "button": "📝 Zur Liste",
        "list_title": lambda store: f"🛒 {store}" if store else "🛒 Einkaufsliste",
        "list": lambda n, names: f"{n} offen: {names}",
        "empty": "Nichts offen.",
        "someone": "Jemand",
    },
    "en": {
        "started_title": "🛒 Shopping",
        "started": lambda who, store: f"{who} is {'at ' + store if store else 'going shopping'} – anything missing?",
        "button": "📝 To the list",
        "list_title": lambda store: f"🛒 {store}" if store else "🛒 Shopping list",
        "list": lambda n, names: f"{n} open: {names}",
        "empty": "Nothing open.",
        "someone": "Someone",
    },
    "fr": {
        "started_title": "🛒 Courses",
        "started": lambda who, store: f"{who} est {'chez ' + store if store else 'en courses'} – il manque quelque chose ?",
        "button": "📝 Vers la liste",
        "list_title": lambda store: f"🛒 {store}" if store else "🛒 Liste de courses",
        "list": lambda n, names: f"{n} ouverts : {names}",
        "empty": "Rien d'ouvert.",
        "someone": "Quelqu'un",
    },
    "nl": {
        "started_title": "🛒 Boodschappen",
        "started": lambda who, store: f"{who} is {'bij ' + store if store else 'boodschappen doen'} – mist er nog iets?",
        "button": "📝 Naar de lijst",
        "list_title": lambda store: f"🛒 {store}" if store else "🛒 Boodschappenlijst",
        "list": lambda n, names: f"{n} open: {names}",
        "empty": "Niets open.",
        "someone": "Iemand",
    },
}


def _clean(text: str) -> str:
    return " ".join(str(text or "").split())


def template_list(stock) -> list[dict[str, Any]]:
    """Templates sorted by name, with their key."""
    return sorted(
        ({"key": key, "name": t["name"], "items": list(t.get("items") or [])} for key, t in stock.shopping_templates.items()),
        key=lambda t: t["name"].casefold(),
    )


async def async_apply_template(hass: HomeAssistant, key: str) -> dict[str, Any]:
    """Every item of a template onto its list – nothing twice (what is still open stays as it is)."""
    stock = await async_get_stock(hass)
    template = stock.shopping_templates.get(key)
    if template is None:
        raise larder_error("template_gone")
    added, already, failed = [], [], []
    for raw in template.get("items") or []:
        item = _clean(raw)
        if not item:
            continue
        entity_id = shopping_list_for(hass, item)
        if not entity_id:
            failed.append(item)
        elif await async_add_to_shopping_list(hass, entity_id, item):
            added.append(item)
        else:
            already.append(item)
    return {"name": template["name"], "added": added, "already": already, "failed": failed}


async def async_shopping_list(hass: HomeAssistant, store: str | None = None) -> dict[str, Any]:
    """#249: the open items (for a store: what is bought there or anywhere, in its order) with a ready text."""
    from .shopping_mode import async_shopping_view  # noqa: PLC0415 - shopping_mode imports a lot

    view = await async_shopping_view(hass, _clean(store or "") or None)
    items = [i for i in view["items"] if i.get("here") is not False]
    text = pick(_TEXT, hass.config.language or "en")
    names = ", ".join(i["summary"] for i in items)
    store_name = view.get("store") or (_clean(store or "") or None)
    return {
        "store": store_name,
        "count": len(items),
        "items": [{"summary": i["summary"], "section": i["section"], "list": i["list"], **({"for": i["for"]} if i.get("for") else {})} for i in items],
        "title": text["list_title"](store_name),
        "message": text["list"](len(items), names) if items else text["empty"],
        "button": text["button"],
        "url": SHOPPING_URL,
    }


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/shopping_templates"})
@websocket_api.async_response
@journal_user
async def ws_shopping_templates(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], {"templates": template_list(await async_get_stock(hass))})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/shopping_template_save",
        vol.Required("name"): vol.All(str, vol.Length(min=1, max=60)),
        vol.Required("items"): vol.All([vol.All(str, vol.Length(max=255))], vol.Length(max=MAX_TEMPLATE_ITEMS)),
        vol.Optional("key"): str,
    }
)
@websocket_api.async_response
@journal_user
async def ws_shopping_template_save(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """#247: add or change a template (renaming keeps it, the key follows the name)."""
    stock = await async_get_stock(hass)
    name = _clean(msg["name"])
    items = list(dict.fromkeys(i for i in (_clean(x) for x in msg["items"]) if i))
    key = product_key(name)
    if not name or not key:
        connection.send_error(msg["id"], "invalid", "name needed")
        return
    if not items:
        connection.send_error(msg["id"], "empty", "items needed")
        return
    old = msg.get("key")
    if key not in stock.shopping_templates and old not in stock.shopping_templates and len(stock.shopping_templates) >= MAX_TEMPLATES:
        connection.send_error(msg["id"], "too_many", "too many templates")
        return
    if old and old != key:
        stock.shopping_templates.pop(old, None)
    stock.shopping_templates[key] = {"name": name, "items": items}
    stock.save_now()
    connection.send_result(msg["id"], {"key": key, "templates": template_list(stock)})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/shopping_template_delete", vol.Required("key"): str})
@websocket_api.async_response
@journal_user
async def ws_shopping_template_delete(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    stock = await async_get_stock(hass)
    if stock.shopping_templates.pop(msg["key"], None) is not None:
        stock.save_now()
    connection.send_result(msg["id"], {"templates": template_list(stock)})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/shopping_template_apply", vol.Optional("request_id"): REQUEST_ID, vol.Required("key"): str})
@idempotent
@websocket_api.async_response
@journal_user
async def ws_shopping_template_apply(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    try:
        result = await async_apply_template(hass, msg["key"])
    except HomeAssistantError as err:
        send_error(connection, msg["id"], "not_found", err)
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/shopping_started", vol.Optional("store"): vol.Any(None, vol.All(str, vol.Length(max=60)))}
)
@websocket_api.async_response
@journal_user
async def ws_shopping_started(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """#248: "I am going shopping" – an event for the blueprint that tells the others."""
    store = _clean(msg.get("store") or "") or None
    user = connection.user
    text = pick(_TEXT, hass.config.language or "en")
    who = _clean(getattr(user, "name", "") or "") or text["someone"]
    try:
        count = (await async_shopping_list(hass, store))["count"]
    except Exception:  # noqa: BLE001 - a list that cannot be read must not stop the message
        _LOGGER.debug("Einkaufsliste nicht lesbar", exc_info=True)
        count = None
    data = {
        "user_id": getattr(user, "id", None),
        "user": who,
        "store": store,
        "open": count,
        "title": text["started_title"],
        "message": text["started"](who, store),
        "button": text["button"],
        "url": SHOPPING_URL,
    }
    hass.bus.async_fire(EVENT_SHOPPING_STARTED, data, context=connection.context(msg))
    connection.send_result(msg["id"], data)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/shopping_done", vol.Optional("request_id"): REQUEST_ID,
        vol.Optional("store"): vol.Any(None, vol.All(str, vol.Length(max=60))),
        vol.Required("count"): vol.All(vol.Coerce(int), vol.Range(min=1, max=1000)),
        vol.Optional("total"): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=100000))),
    }
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_shopping_done(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """7.17 (#414): "Shopping done" – an event with what was ticked off (total: as far as the prices are known)."""
    store = _clean(msg.get("store") or "") or None
    user = connection.user
    try:
        left = (await async_shopping_list(hass, store))["count"]
    except Exception:  # noqa: BLE001 - a list that cannot be read must not stop the message
        _LOGGER.debug("Einkaufsliste nicht lesbar", exc_info=True)
        left = None
    data = {
        "user_id": getattr(user, "id", None),
        "who": _clean(getattr(user, "name", "") or "") or None,
        "store": store,
        "count": msg["count"],
        "total": round(msg["total"], 2) if msg.get("total") else None,
        "open": left,
    }
    data |= shopping_done_text(hass, data["who"], store, data["count"], data["total"], left)  # 7.47 (#500)
    hass.bus.async_fire(EVENT_SHOPPING_DONE, data, context=connection.context(msg))
    connection.send_result(msg["id"], data)


def async_setup_together(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get(DATA_TOGETHER):
        return
    domain_data[DATA_TOGETHER] = True
    for command in (ws_shopping_templates, ws_shopping_template_save, ws_shopping_template_delete, ws_shopping_template_apply, ws_shopping_started, ws_shopping_done):
        websocket_api.async_register_command(hass, command)

    async def handle(call: ServiceCall) -> dict[str, Any]:
        return await async_shopping_list(hass, call.data.get("store"))

    hass.services.async_register(
        DOMAIN,
        SERVICE_GET_SHOPPING_LIST,
        handle,
        schema=vol.Schema({vol.Optional("store"): vol.Any(None, vol.All(str, vol.Length(max=60)))}),
        supports_response=SupportsResponse.ONLY,
    )
