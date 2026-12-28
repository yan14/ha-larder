"""7.40 (#188): the dashboard's side of temperature.py – too warm places, the question after a gap, and what to do now.

`larder/temperature` is asked with every start page, so it only says what the watch already knows. The list of one place
rates everything in it (food_safety.py) when it is opened. Throwing away several at once is one booking.
"""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import area_registry as ar

from .const import CONF_CC, DATA_STOCK, DOMAIN, KIND_HOUSEHOLD, KIND_MEDICINE, KIND_PACK, KIND_VOUCHER
from .devices import cc_of_device, device_of, entry_of
from .entity import kind_of
from .entries import entity_id_of, state_of
from .errors import send_error
from .food_safety import ASK, LEVELS, Food, rate
from .journal import after_events, async_get_journal, journal_scope, journal_user, undo_id_of
from .request_ids import REQUEST_ID, idempotent
from .temperature import TemperatureWatch, async_get_temperature_watch

MAX_ITEMS = 300


def _hidden(hass: HomeAssistant, connection: websocket_api.ActiveConnection) -> set[str]:
    from .household import leisure_allowed, leisure_area_ids  # noqa: PLC0415 - avoids an import cycle

    return set() if leisure_allowed(hass, connection.user) else leisure_area_ids(hass)


def page(watch: TemperatureWatch, hidden: set[str]) -> dict[str, Any]:
    if not getattr(watch.hass.data.get(DOMAIN, {}).get("estimator"), "temperature_warning", True):
        return {"places": [], "outage": None, "silent": []}  # switched off
    places = [
        {"area_id": area_id, **{k: i.get(k) for k in ("name", "storage", "limit", "since", "peak", "minutes", "ended")}, "temperature": i["was"], "outage": bool(i.get("outage"))}
        for area_id, i in watch.incidents.items() if i.get("open") and area_id not in hidden
    ]
    outage = None
    if watch.outage:
        areas = [{"area_id": k, **v} for k, v in watch.outage["areas"].items() if k not in hidden]
        outage = {"from": watch.outage["from"], "to": watch.outage["to"], "areas": areas} if areas else None
    return {
        "places": sorted(places, key=lambda p: (p["ended"] is not None, p["since"])),
        "outage": outage,
        "silent": [{"area_id": k, **v} for k, v in sorted(watch.silent.items(), key=lambda s: s[1]["name"]) if k not in hidden],
    }


def items_of(hass: HomeAssistant, watch: TemperatureWatch, area_id: str) -> list[dict[str, Any]]:
    """Everything filled in this place with what to do, the most urgent first."""
    incident, out = watch.incidents[area_id], []
    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)

    def value(platform: str, cc: str, key: str) -> str | None:
        state = state_of(hass, platform, cc, key)
        return state.state if state is not None and state.state not in ("unknown", "unavailable", "") else None

    for entry in hass.config_entries.async_loaded_entries(DOMAIN):
        cc = entry.data.get(CONF_CC)
        kind = kind_of(entry)
        if not cc or kind in (KIND_HOUSEHOLD, KIND_VOUCHER) or (device := device_of(hass, cc, entry)) is None or device.area_id != area_id:
            continue
        content_id = entity_id_of(hass, "text", cc, "content")
        state = hass.states.get(content_id) if content_id else None
        content = state.state.strip() if state is not None and state.state not in ("unknown", "unavailable") else ""
        if not content:
            continue
        if kind == KIND_MEDICINE:
            advice: dict[str, Any] = {"level": ASK, "reason": "medicine"}
        else:
            table = stock.table_row(content, dict(state.attributes))[0] if stock is not None else None
            food = Food(content, table, kind == KIND_PACK, bool(state.attributes.get("opened")))
            advice = rate(food, incident["storage"], incident["peak"], incident["minutes"], incident.get("warm_minutes", 0))
        out.append(
            {
                "device_id": device.id, "content": content, "name": device.name_by_user or device.name or entry.title, "kind": kind, **advice,
                "compartment": value("text", cc, "compartment"), "count": value("number", cc, "portions"), "unit": value("select", cc, "unit"),
            }
        )
    return sorted(out, key=lambda i: (LEVELS.index(i["level"]), i["content"].casefold()))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/temperature"})
@websocket_api.async_response
@journal_user
async def ws_temperature(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], page(await async_get_temperature_watch(hass), _hidden(hass, connection)))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/temperature_items", vol.Required("area_id"): str})
@websocket_api.async_response
@journal_user
async def ws_temperature_items(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    watch, hidden = await async_get_temperature_watch(hass), _hidden(hass, connection)
    place = next((p for p in page(watch, hidden)["places"] if p["area_id"] == msg["area_id"]), None)
    if place is None:
        connection.send_error(msg["id"], "not_found", "nothing happened there")
        return
    others = [{"area_id": a.id, "name": a.name} for a in ar.async_get(hass).async_list_areas() if a.id != msg["area_id"] and a.id not in hidden]
    connection.send_result(msg["id"], {"place": place, "items": items_of(hass, watch, msg["area_id"]), "areas": sorted(others, key=lambda a: a["name"].casefold())})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/temperature_done", vol.Required("area_id"): str})
@websocket_api.async_response
@journal_user
async def ws_temperature_done(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    watch, hidden = await async_get_temperature_watch(hass), _hidden(hass, connection)
    if msg["area_id"] in hidden or not watch.async_done(msg["area_id"]):
        connection.send_error(msg["id"], "still_warm", "not cold again yet")
        return
    connection.send_result(msg["id"], page(watch, hidden))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/temperature_outage", vol.Required("power_cut"): bool})
@websocket_api.async_response
@journal_user
async def ws_temperature_outage(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    watch = await async_get_temperature_watch(hass)
    watch.async_answer_outage(msg["power_cut"])
    connection.send_result(msg["id"], page(watch, _hidden(hass, connection)))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/temperature_discard", vol.Optional("request_id"): REQUEST_ID,
        vol.Required("area_id"): str,
        vol.Required("device_ids"): vol.All([str], vol.Length(min=1, max=MAX_ITEMS)),
    }
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_temperature_discard(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Thrown away: these entries of this place, as one booking that can be undone."""
    from .history import async_get_history  # noqa: PLC0415 - avoids an import cycle

    watch = await async_get_temperature_watch(hass)
    todo = []
    for device_id in dict.fromkeys(msg["device_ids"]):
        cc = cc_of_device(hass, device_id)
        entry, device = entry_of(hass, cc), device_of(hass, cc)
        button = entity_id_of(hass, "button", cc, "empty_container") if cc else None
        if entry is None or device is None or device.area_id != msg["area_id"] or device.area_id in _hidden(hass, connection) or not button:
            connection.send_error(msg["id"], "changed", "something is no longer there")
            return
        todo.append((cc, button))
    history, incident = await async_get_history(hass), watch.incidents.get(msg["area_id"]) or {}
    await after_events()
    try:
        with journal_scope("thrown", connection.user.id if connection.user else None, note=f"🌡 {incident['peak']:g} °C" if incident else None) as scope:
            for cc, button in todo:
                history.set_pending(cc, "thrown")
                try:
                    await hass.services.async_call("button", "press", {"entity_id": button}, blocking=True, context=connection.context(msg))
                finally:
                    history.pop_pending(cc)
    except HomeAssistantError as err:
        send_error(connection, msg["id"], "discard_failed", err)
        return
    undo_id = undo_id_of(await (await async_get_journal(hass)).async_flush(scope["group"]))
    connection.send_result(msg["id"], {"thrown": len(todo), **({"undo_id": undo_id} if undo_id else {})})


@callback
def async_setup_temperature_websocket(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get("temperature_ws"):
        return
    domain_data["temperature_ws"] = True
    for command in (ws_temperature, ws_temperature_items, ws_temperature_done, ws_temperature_outage, ws_temperature_discard):
        websocket_api.async_register_command(hass, command)
