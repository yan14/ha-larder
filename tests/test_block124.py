"""Tests Block 124 (7.39, #493): appliances linked to devices of Home Assistant."""

import json
from types import SimpleNamespace
from unittest.mock import patch

import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.larder import appliance_devices as ad
from custom_components.larder.appliances import Appliances, async_get_appliances
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar, device_registry as dr

from .test_block119 import _save
from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401


@pytest.fixture(autouse=True)
def config_dir(hass: HomeAssistant, tmp_path):
    hass.config.config_dir = str(tmp_path)


def _entry(hass: HomeAssistant, domain: str) -> MockConfigEntry:
    entry = MockConfigEntry(domain=domain, title=domain)
    entry.add_to_hass(hass)
    return entry


def _device(hass: HomeAssistant, entry: MockConfigEntry, key: str, **kwargs):
    return dr.async_get(hass).async_get_or_create(config_entry_id=entry.entry_id, identifiers={(entry.domain, key)}, **kwargs)


async def _house(hass: HomeAssistant) -> dict:
    await _setup(hass, "AAAA")
    office = ar.async_get(hass).async_create("Büro")
    nas_entry, camera_entry = _entry(hass, "nas"), _entry(hass, "camera_maker")
    nas = _device(hass, nas_entry, "nas", name="DiskStation", manufacturer="Synology", model="DS920+")
    dr.async_get(hass).async_update_device(nas.id, area_id=office.id, name_by_user="  NAS  im Büro ")
    volume = _device(hass, nas_entry, "vol", name="Volume 1", via_device=("nas", "nas"))
    camera = _device(hass, camera_entry, "cam", name="Kamera", manufacturer="Netatmo", model_id="NOC", serial_number="S-1")
    _device(hass, nas_entry, "off", name="Aus", disabled_by=dr.DeviceEntryDisabler.USER)
    _device(hass, nas_entry, "service", name="Dienst", entry_type=dr.DeviceEntryType.SERVICE)
    _device(hass, _entry(hass, "hassio"), "addon", name="Add-on")
    _device(hass, _entry(hass, "weather_service"), "w", name="Wetter")
    return {"nas": nas, "volume": volume, "camera": camera, "office": office, "camera_entry": camera_entry}


def _integration(_hass, domain):
    if domain == "weather_service":
        return SimpleNamespace(integration_type="service", name="Weather")
    if domain == "nas":
        return SimpleNamespace(integration_type="hub", name="Synology DSM")
    raise ad.IntegrationNotLoaded(domain)


async def _devices(hass, client) -> dict:
    with patch.object(ad, "async_get_loaded_integration", _integration):
        res = await _ws(hass, client, type="larder/appliance_devices")
    assert res["success"], res
    return {d["name"]: d for d in res["result"]["devices"]}


async def test_what_can_be_linked(hass: HomeAssistant, hass_ws_client) -> None:
    house = await _house(hass)
    found = await _devices(hass, hass_ws_client)
    # no services, add-ons, disabled devices, nothing of Larder itself
    assert list(found) == ["Kamera", "NAS im Büro", "Volume 1"]
    assert found["NAS im Büro"] == {
        "id": house["nas"].id, "name": "NAS im Büro", "brand": "Synology", "model": "DS920+", "area_id": house["office"].id, "area": "Büro", "integration": "Synology DSM",
    }  # no serial number: Home Assistant does not know it
    assert found["Volume 1"]["via"] == house["nas"].id
    assert found["Kamera"]["serial"] == "S-1" and found["Kamera"]["model"] == "NOC"


async def test_link_change_and_loosen(hass: HomeAssistant, hass_ws_client) -> None:
    house = await _house(hass)
    plain = await _save(hass, hass_ws_client, name="Bohrer")
    assert "devices" not in plain
    before = dr.async_get(hass).async_get(house["nas"].id)
    nas = await _save(hass, hass_ws_client, name="NAS", price=500, device_ids=[house["nas"].id, house["volume"].id, house["nas"].id])
    assert nas["devices"] == [{"id": house["nas"].id, "name": "NAS im Büro"}, {"id": house["volume"].id, "name": "Volume 1"}] and "device_ids" not in nas
    assert dr.async_get(hass).async_get(house["nas"].id) == before  # the device itself is untouched
    assert (await _devices(hass, hass_ws_client))["Volume 1"]["appliance"] == {"id": nas["id"], "name": "NAS"}
    # an older dashboard does not send the field: the link stays
    assert len((await _save(hass, hass_ws_client, appliance_id=nas["id"], name="NAS 1"))["devices"]) == 2
    # unknown devices are refused, and nothing is changed
    res = await _ws(hass, hass_ws_client, type="larder/appliance_save", appliance_id=nas["id"], name="X", device_ids=["nope"])
    assert res["error"]["code"] == "device_not_found"
    assert (await async_get_appliances(hass)).items[nas["id"]]["name"] == "NAS 1"
    # nothing of it in the action for notifications
    res = await hass.services.async_call("larder", "get_appliances", {"only_ending": False}, blocking=True, return_response=True)
    assert "devices" not in json.dumps(res) and house["nas"].id not in json.dumps(res)
    assert "devices" not in await _save(hass, hass_ws_client, appliance_id=nas["id"], name="NAS 1", device_ids=[])


async def test_a_device_disappears(hass: HomeAssistant, hass_ws_client) -> None:
    house = await _house(hass)
    camera = await _save(hass, hass_ws_client, name="Kamera", warranty_until="2030-01-01", device_ids=[house["camera"].id])
    dr.async_get(hass).async_remove_device(house["camera"].id)
    (gone,) = (await _ws(hass, hass_ws_client, type="larder/appliances"))["result"]["appliances"]
    assert gone["until"] == "2030-01-01" and gone["devices"] == [{"id": house["camera"].id, "name": "Kamera", "missing": True}]
    # saving something else keeps the missing one; the new device takes its place
    kept = await _save(hass, hass_ws_client, appliance_id=camera["id"], name="Kamera", device_ids=[house["camera"].id])
    assert kept["devices"][0]["missing"]
    new = _device(hass, house["camera_entry"], "cam2", name="Kamera neu")
    changed = await _save(hass, hass_ws_client, appliance_id=camera["id"], name="Kamera", device_ids=[new.id])
    assert changed["devices"] == [{"id": new.id, "name": "Kamera neu"}]


async def test_members_see_what_home_assistant_shows_them(hass: HomeAssistant, hass_ws_client, hass_read_only_access_token) -> None:
    await _house(hass)
    client = await hass_ws_client(hass, hass_read_only_access_token)
    await client.send_json({"id": 1, "type": "config/device_registry/list"})
    open_to_all = {d["id"] for d in (await client.receive_json())["result"]}
    await client.send_json({"id": 2, "type": "larder/appliance_devices"})
    assert {d["id"] for d in (await client.receive_json())["result"]["devices"]} <= open_to_all


async def test_broken_links_do_not_cost_the_appliance(hass: HomeAssistant, hass_storage) -> None:
    good = {"id": "d", "name": "D"}
    hass_storage["larder.appliances"] = {"version": 1, "minor_version": 1, "key": "larder.appliances", "data": {"appliances": [
        {"id": "a", "name": "A", "devices": "x"}, {"id": "b", "name": "B", "devices": [None, {"id": 3}, good]}, {"id": "c", "name": "C"}]}}
    appliances = Appliances(hass)
    await appliances.async_load()
    assert {k: v.get("devices") for k, v in appliances.items.items()} == {"a": None, "b": [good], "c": None}
    assert appliances.public(appliances.items["b"])["devices"] == [{**good, "missing": True}]


async def test_parts_of_a_device_in_newer_versions(hass: HomeAssistant, hass_ws_client) -> None:
    if not hasattr(dr, "async_child_entries_for_config_entry"):
        pytest.skip("this version of Home Assistant has no child devices")
    house = await _house(hass)
    entry_id = next(iter(house["nas"].config_entries))
    child = SimpleNamespace(id="child", name="Schacht 1", name_by_user=None, area_id=None, parent_device_id=house["nas"].id, disabled_by=None)
    with patch.object(dr, "async_child_entries_for_config_entry", lambda _r, e: [child] if e == entry_id else []):
        found = await _devices(hass, hass_ws_client)
    assert found["Schacht 1"] == {"id": "child", "name": "Schacht 1", "area_id": house["office"].id, "area": "Büro", "via": house["nas"].id, "integration": "Synology DSM"}
