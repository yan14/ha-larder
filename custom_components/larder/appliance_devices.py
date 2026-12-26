"""7.39 (#493): appliances and the devices of Home Assistant that belong to them.

An appliance may name devices of Home Assistant – several, because one purchase can be several devices there (a NAS and
its volumes). Only the ids and the names are remembered in the appliance; nothing about the device is changed, and an
appliance still has no entities. When a device is gone, the link stays with its name and says so: the warranty and the
photos belong to the purchase, not to the device.

`larder/appliance_devices` lists what can be linked: no services, add-ons and helpers, nothing of Larder itself. The
device list of Home Assistant is open to everyone in the household as well, so nobody sees more here than there.
"""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import area_registry as ar, device_registry as dr
from homeassistant.loader import IntegrationNotLoaded, async_get_loaded_integration

from .const import DOMAIN
from .journal import journal_user

MAX_DEVICES = 20
# integrations whose "devices" nobody buys; services and helpers are recognised by themselves
NO_DEVICES = frozenset({DOMAIN, "hassio", "hacs", "backup", "sun", "homeassistant", "analytics"})
NO_TYPES = frozenset({"helper", "service", "system", "virtual", "entity"})

DEVICE_IDS = vol.Any(None, vol.All([vol.All(str, vol.Length(min=1, max=64))], vol.Length(max=MAX_DEVICES)))


def _text(value: Any, size: int) -> str:
    return " ".join(str(value or "").split())[:size]


def _is_child(device: Any) -> bool:
    """Newer versions of Home Assistant know logical parts of a device; they have no manufacturer, model or serial number."""
    return hasattr(device, "parent_device_id")


def _name(device: Any) -> str:
    return _text(device.name_by_user or device.name, 80)


def _describe(hass: HomeAssistant, device: Any) -> dict[str, Any]:
    """What an appliance can take over; only what Home Assistant knows."""
    child = _is_child(device)
    parent = device.parent_device_id if child else device.via_device_id
    area_id = device.area_id
    if area_id is None and child and (above := dr.async_get(hass).async_get(parent)):
        area_id = above.area_id
    area = ar.async_get(hass).async_get_area(area_id) if area_id else None
    known = {} if child else {"brand": _text(device.manufacturer, 60), "model": _text(device.model or device.model_id, 80), "serial": _text(device.serial_number, 80)}
    return {
        "id": device.id, "name": _name(device), **{k: v for k, v in known.items() if v},
        **({"area_id": area.id, "area": area.name} if area else {}), **({"via": parent} if parent else {}),
    }


def public_devices(hass: HomeAssistant, item: dict[str, Any]) -> list[dict[str, Any]]:
    """The linked devices with their names of today; `missing` when Home Assistant no longer has them."""
    registry, out = dr.async_get(hass), []
    for link in item.get("devices") or []:
        device = registry.async_get(link["id"])
        out.append({"id": link["id"], "name": _name(device) or link["name"]} if device else {**link, "missing": True})
    return out


def linked(hass: HomeAssistant, ids: list[str] | None, before: list[dict[str, Any]] | None) -> list[dict[str, Any]] | None:
    """The devices as they are stored. Unknown ids stay only when they were linked before (the device is gone)."""
    registry, known, out = dr.async_get(hass), {d["id"]: d for d in before or []}, []
    for device_id in dict.fromkeys(ids or []):
        if device := registry.async_get(device_id):
            out.append({"id": device_id, "name": _name(device) or known.get(device_id, {}).get("name") or device_id})
        elif device_id in known:
            out.append(known[device_id])
        else:
            raise LookupError(device_id)
    return out or None


def _wanted(hass: HomeAssistant, domain: str) -> str | None:
    """The name of the integration, None when nobody buys its devices."""
    if domain in NO_DEVICES:
        return None
    try:
        integration = async_get_loaded_integration(hass, domain)
    except IntegrationNotLoaded:
        return domain
    return None if integration.integration_type in NO_TYPES else integration.name


@callback
def candidates(hass: HomeAssistant) -> list[dict[str, Any]]:
    """Every device that can belong to an appliance, by name; each once, also with several integrations."""
    registry = dr.async_get(hass)
    children = getattr(dr, "async_child_entries_for_config_entry", None)
    found: dict[str, dict[str, Any]] = {}
    for entry in hass.config_entries.async_entries():
        if (integration := _wanted(hass, entry.domain)) is None:
            continue
        for device in [*dr.async_entries_for_config_entry(registry, entry.entry_id), *(children(registry, entry.entry_id) if children else [])]:
            service = not _is_child(device) and device.entry_type is dr.DeviceEntryType.SERVICE
            if device.id in found or device.disabled_by or service or not _name(device):
                continue
            found[device.id] = {**_describe(hass, device), "integration": integration}
    return sorted(found.values(), key=lambda d: d["name"].casefold())


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/appliance_devices"})
@websocket_api.async_response
@journal_user
async def ws_appliance_devices(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """What can be linked, with the appliance that has it already."""
    from .appliances import async_get_appliances  # noqa: PLC0415 - avoids an import cycle

    owner = {d["id"]: {"id": i["id"], "name": i["name"]} for i in (await async_get_appliances(hass)).items.values() for d in i.get("devices") or []}
    connection.send_result(msg["id"], {"devices": [{**d, **({"appliance": owner[d["id"]]} if d["id"] in owner else {})} for d in candidates(hass)]})
