"""One scan, one dialog (7.48, Block 133, #502): a new container or bag with everything in one call.

Until now a new container took three steps: add it, fill it, open its card for the compartment and the empty weight.
`larder/vessel_create` creates it (with its tag or QR code), fills it and remembers the empty weight. What can be checked is
checked before anything is made; what fails afterwards is named in `problems`, the container stays.
Containers are for administrators, bags for everybody – as before.
"""

from __future__ import annotations

from datetime import date
import logging
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.config_entries import SOURCE_IMPORT
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import area_registry as ar
from homeassistant.util import dt as dt_util

from .const import CONF_AREA, CONF_CC, CONF_INITIAL, CONF_QR_CODE, DATA_STOCK, DOMAIN, KIND_BAG, KIND_CONTAINER, UNITS
from .devices import cc_of_device, device_of, entry_of
from .disposable import async_create_items
from .entity import kind_of
from .entries import entity_id_of
from .errors import async_error_text, larder_error, send_error
from .estimate import async_get_estimator
from .journal import journal_user
from .nfc import async_get_nfc
from .qr import parse_qr
from .request_ids import REQUEST_ID, idempotent

_LOGGER = logging.getLogger(__name__)
DATA_WS = "vessel_ws"
CONF_CONTAINER = "container"


async def _async_check(hass: HomeAssistant, data: dict[str, Any]) -> None:
    """Everything that would fail later: the area, the tag, the code."""
    if data.get("area_id") and ar.async_get(hass).async_get_area(data["area_id"]) is None:
        raise larder_error("area_gone")
    if data.get("tag_id"):
        (await async_get_nfc(hass)).check_free(data["tag_id"])
    if data.get("code"):
        if (parsed := parse_qr(data["code"])) is None:
            raise larder_error("vessel_code_invalid")
        if entry_of(hass, parsed.cc) is not None:
            raise larder_error("vessel_code_used")


async def _async_new_container(hass: HomeAssistant, data: dict[str, Any]) -> str:
    """The entry of the container; its ID."""
    initial = {k: data[k] for k in ("vacuum", "shopping", "flexible", "home_area") if data.get(k) is not None}
    result = await hass.config_entries.flow.async_init(
        DOMAIN,
        context={"source": SOURCE_IMPORT},
        data={
            CONF_CONTAINER: True, "name": " ".join((data.get("name") or "").split()),
            **({CONF_QR_CODE: data["code"]} if data.get("code") else {}),
            **({CONF_AREA: data["area_id"]} if data.get("area_id") else {}),
            **({CONF_INITIAL: initial} if initial else {}),
        },
    )
    if (entry := result.get("result")) is None:
        raise larder_error("vessel_code_used" if result.get("reason") == "already_configured" else "create_failed")
    return entry.data[CONF_CC]


async def _async_fill(hass: HomeAssistant, cc: str, data: dict[str, Any]) -> None:
    ents = entry_of(hass, cc).runtime_data.resettable
    await ents["content"].async_set_value(data["content"].strip())
    if data.get("product"):
        await ents["content"].async_set_product(dict(data["product"]))
    if quantity := data.get("quantity"):
        await ents["portions"].async_set_native_value(float(quantity))
        if data.get("unit"):
            await ents["unit"].async_select_option(data["unit"])
    filled = dt_util.parse_datetime(data["filled_at"]) if data.get("filled_at") else None
    await ents["filled_at"].async_set_value(dt_util.as_utc(filled) if filled else dt_util.now())
    if data.get("best_before"):
        await ents["best_before"].async_set_value(data["best_before"])
    elif (await async_get_estimator(hass)).enabled:
        try:
            await ents["best_before"].async_estimate_best_before()
        except HomeAssistantError:
            _LOGGER.debug("MHD nicht geschätzt", exc_info=True)


async def async_create_vessel(hass: HomeAssistant, data: dict[str, Any]) -> dict[str, Any]:
    """Create, fill, link and weigh. {"device_id", "cc", "name", "kind", "problems": [text]}"""
    kind, content = data["kind"], (data.get("content") or "").strip()
    if kind == KIND_BAG and not content:
        raise larder_error("vessel_no_content")
    await _async_check(hass, data)
    problems: list[str] = []

    async def attempt(what: Any) -> None:
        try:
            await what
        except (HomeAssistantError, vol.Invalid) as err:
            _LOGGER.warning("Neuer Behälter: ein Schritt nach dem Anlegen ging nicht: %s", err)
            problems.append(await async_error_text(hass, err))

    compartment = " ".join((data.get("compartment") or "").split())[:60]
    if kind == KIND_BAG:
        item = {k: data[k] for k in ("name", "quantity", "unit", "best_before", "product") if data.get(k)}
        made = (await async_create_items(hass, kind, [{**item, "content": content, "vacuum": data.get("vacuum", True)}], data.get("area_id"), compartment))[0]
        cc = made["cc"]
    else:
        cc = await _async_new_container(hass, data)
        if compartment and (entity_id := entity_id_of(hass, "text", cc, "compartment")):
            await attempt(hass.services.async_call("text", "set_value", {"entity_id": entity_id, "value": compartment}, blocking=True))
        if content:
            await attempt(_async_fill(hass, cc, {**data, "content": content}))
        if data.get("tare") and (stock := hass.data[DOMAIN].get(DATA_STOCK)) is not None:
            stock.container_tares[cc] = float(data["tare"])
            stock._save()  # noqa: SLF001
    if data.get("tag_id"):
        await attempt((await async_get_nfc(hass)).async_link(data["tag_id"], cc))
    device = device_of(hass, cc)
    return {
        "device_id": device.id if device else None, "cc": cc, "kind": kind,
        "name": (device.name_by_user or device.name) if device else cc, "problems": problems,
    }


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/vessel_create", vol.Optional("request_id"): REQUEST_ID,
        vol.Required("kind"): vol.In((KIND_CONTAINER, KIND_BAG)),
        vol.Optional("content"): vol.All(str, vol.Length(max=255)),
        vol.Optional("quantity"): vol.All(vol.Coerce(int), vol.Range(min=0, max=9999)),
        vol.Optional("unit"): vol.In(UNITS),
        vol.Optional("best_before"): vol.Coerce(date.fromisoformat),
        vol.Optional("filled_at"): vol.All(str, vol.Length(max=40)),
        vol.Optional("product"): dict,
        vol.Optional("area_id"): vol.Any(None, str),
        vol.Optional("compartment"): vol.All(str, vol.Length(max=60)),
        vol.Optional("name"): vol.All(str, vol.Length(max=80)),
        vol.Optional("tag_id"): vol.All(str, vol.Length(min=1, max=200)),
        vol.Optional("code"): vol.All(str, vol.Length(min=1, max=500)),
        vol.Optional("tare"): vol.All(vol.Coerce(float), vol.Range(min=0, max=100000)),
        vol.Optional("vacuum"): bool,
        vol.Optional("shopping"): bool,
        vol.Optional("flexible"): bool,
        vol.Optional("home_area"): vol.Any(None, str),
    }
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_vessel_create(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if msg["kind"] == KIND_CONTAINER and not connection.user.is_admin:
        connection.send_error(msg["id"], websocket_api.ERR_UNAUTHORIZED, "Unauthorized")
        return
    try:
        result = await async_create_vessel(hass, msg)
    except HomeAssistantError as err:
        send_error(connection, msg["id"], "create_failed", err)
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/tag_hold", vol.Required("tag_id"): vol.All(str, vol.Length(min=1, max=200))})
@websocket_api.async_response
async def ws_tag_hold(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """A new tag was read while a dialog waits for one: nobody has to be asked what it is for."""
    (await async_get_nfc(hass)).hold(msg["tag_id"])
    connection.send_result(msg["id"], {})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/vessel_info", vol.Required("device_id"): str})
@callback
def ws_vessel_info(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """For the fill dialog of an empty container: whether its empty weight is known (`pack_weight_info` needs a content)."""
    cc = cc_of_device(hass, msg["device_id"])
    entry = entry_of(hass, cc) if cc else None
    stock = hass.data[DOMAIN].get(DATA_STOCK)
    connection.send_result(msg["id"], {"kind": kind_of(entry) if entry else None, "tare": stock.container_tares.get(cc) if stock is not None and cc else None})


def async_setup_vessel_websocket(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get(DATA_WS):
        return
    domain_data[DATA_WS] = True
    websocket_api.async_register_command(hass, ws_vessel_create)
    websocket_api.async_register_command(hass, ws_tag_hold)
    websocket_api.async_register_command(hass, ws_vessel_info)
