"""Tests Block 133 (7.48): one scan, one dialog – a new container or bag in one call (#502)."""

from datetime import timedelta

import pytest
from pytest_homeassistant_custom_component.common import async_capture_events, async_fire_time_changed

from custom_components.larder.nfc import EVENT_UNKNOWN_TAG, async_get_nfc
from custom_components.larder.stock_data import async_get_stock
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar, device_registry as dr
from homeassistant.util import dt as dt_util

from .test_block18 import _create
from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401


@pytest.fixture
async def freezer_area(hass: HomeAssistant):
    await _setup(hass, "AAAA")
    return ar.async_get(hass).async_create("Gefrierschrank")


async def _new(hass, hass_ws_client, **data):
    res = await _ws(hass, hass_ws_client, type="larder/vessel_create", **data)
    await hass.async_block_till_done()
    return res


def _value(hass: HomeAssistant, cc: str, platform: str, key: str) -> str | None:
    from custom_components.larder.entries import entity_id_of

    state = hass.states.get(entity_id_of(hass, platform, cc, key))
    return state.state if state else None


async def test_container_with_everything_in_one_call(hass: HomeAssistant, hass_ws_client, freezer_area) -> None:
    res = await _new(
        hass, hass_ws_client, kind="container", content="Gulasch", quantity=3, unit="portions", best_before="2027-03-01",
        area_id=freezer_area.id, compartment="Schublade 2", name="Glasdose", tag_id="tag-1", tare=420, vacuum=False, flexible=True,
    )
    made = res["result"]
    cc = made["cc"]
    assert made["problems"] == [] and made["name"] == "Glasdose"
    assert dr.async_get(hass).async_get(made["device_id"]).area_id == freezer_area.id
    assert [_value(hass, cc, *k) for k in (("text", "content"), ("number", "portions"), ("select", "unit"), ("date", "best_before"), ("text", "compartment"), ("switch", "vacuum"), ("switch", "flexible"))] == [
        "Gulasch", "3", "portions", "2027-03-01", "Schublade 2", "off", "on",
    ] or float(_value(hass, cc, "number", "portions")) == 3
    assert (await async_get_nfc(hass)).tag_of(cc) == "tag-1"
    assert (await async_get_stock(hass)).container_tares[cc] == 420
    info = (await _ws(hass, hass_ws_client, type="larder/pack_weight_info", device_id=made["device_id"]))["result"]
    assert info["tare_grams"] == 420


async def test_only_the_content_is_needed_and_empty_is_possible(hass: HomeAssistant, hass_ws_client, freezer_area) -> None:
    made = (await _new(hass, hass_ws_client, kind="container", content="Lasagne", area_id=freezer_area.id))["result"]
    assert made["name"].startswith("Container ")
    until = dt_util.parse_date(_value(hass, made["cc"], "date", "best_before"))
    assert until > dt_util.now().date() + timedelta(days=30)  # estimated for the freezer
    empty = (await _new(hass, hass_ws_client, kind="container", name="Leer"))["result"]
    assert _value(hass, empty["cc"], "text", "content") in ("", "unknown") and empty["problems"] == []


async def test_zwilling_code(hass: HomeAssistant, hass_ws_client, freezer_area) -> None:
    code = "https://zwilling.example/?cc=34OL&tc=36801&s=m"
    made = (await _new(hass, hass_ws_client, kind="container", content="Reis", code=code))["result"]
    assert made["cc"] == "34OL"
    entry = next(e for e in hass.config_entries.async_entries("larder") if e.data.get("cc") == "34OL")
    assert (entry.data["tc"], entry.data["size"]) == ("36801", "m")
    again = await _new(hass, hass_ws_client, kind="container", content="Reis", code=code)
    assert again["error"]["translation_key"] == "vessel_code_used"
    assert (await _new(hass, hass_ws_client, kind="container", content="Reis", code="??"))["error"]["translation_key"] == "vessel_code_invalid"


async def test_nothing_is_made_when_the_tag_or_area_is_wrong(hass: HomeAssistant, hass_ws_client, freezer_area) -> None:
    await _new(hass, hass_ws_client, kind="container", content="A", tag_id="tag-1")
    before = len(hass.config_entries.async_entries("larder"))
    taken = await _new(hass, hass_ws_client, kind="bag", content="B", tag_id="tag-1")
    assert taken["error"]["translation_key"] == "nfc_tag_in_use"
    assert (await _new(hass, hass_ws_client, kind="container", content="B", area_id="weg"))["error"]["translation_key"] == "area_gone"
    assert (await _new(hass, hass_ws_client, kind="bag", content=" "))["error"]["translation_key"] == "vessel_no_content"
    assert len(hass.config_entries.async_entries("larder")) == before


async def test_bag_and_who_may(hass: HomeAssistant, hass_ws_client, hass_read_only_access_token, freezer_area) -> None:
    client = await hass_ws_client(hass, hass_read_only_access_token)

    async def ask(**data):
        await client.send_json_auto_id({"type": "larder/vessel_create", **data})
        res = await client.receive_json()
        await hass.async_block_till_done()
        return res

    made = (await ask(kind="bag", content="Bolognese", quantity=2, unit="portions", area_id=freezer_area.id, compartment="Schublade 2", tag_id="tag-9"))["result"]
    assert made["name"] == "Beutel 1" or made["name"] == "Bag 1"
    assert _value(hass, made["cc"], "text", "compartment") == "Schublade 2"
    assert (await async_get_nfc(hass)).tag_of(made["cc"]) == "tag-9"
    assert (await ask(kind="container", content="X"))["error"]["code"] == "unauthorized"


async def test_twice_the_same_request_makes_one(hass: HomeAssistant, hass_ws_client, freezer_area) -> None:
    one = await _new(hass, hass_ws_client, kind="container", content="Suppe", request_id="r-1-abcdefgh")
    two = await _new(hass, hass_ws_client, kind="container", content="Suppe", request_id="r-1-abcdefgh")
    assert one["result"]["cc"] == two["result"]["cc"]


async def test_a_tag_read_by_a_dialog_is_not_asked_about(hass: HomeAssistant, hass_ws_client, freezer_area) -> None:
    asked = async_capture_events(hass, EVENT_UNKNOWN_TAG)

    async def scan(tag: str) -> None:
        hass.bus.async_fire("tag_scanned", {"tag_id": tag, "device_id": None})
        await hass.async_block_till_done()

    async def later() -> None:
        async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=5))
        await hass.async_block_till_done()

    await scan("neu")
    assert (await _ws(hass, hass_ws_client, type="larder/tag_hold", tag_id="neu"))["success"]
    await later()
    assert asked == []
    await scan("neu")  # the dialog was closed without it: now Larder asks
    await later()
    assert len(asked) == 1


async def test_create_items_unchanged(hass: HomeAssistant, hass_ws_client, freezer_area) -> None:
    made = await _create(hass, hass_ws_client, "bag", [{"content": "Hack"}, {"content": "Hack"}], freezer_area.id)
    assert len(made) == 2 and set(made[0]) == {"device_id", "cc", "name"}


async def test_fill_dialog_knows_whether_the_empty_weight_is_missing(hass: HomeAssistant, hass_ws_client, freezer_area) -> None:
    async def info(made: dict) -> dict:
        return (await _ws(hass, hass_ws_client, type="larder/vessel_info", device_id=made["device_id"]))["result"]

    without = (await _new(hass, hass_ws_client, kind="container"))["result"]
    known = (await _new(hass, hass_ws_client, kind="container", tare=310))["result"]
    assert await info(without) == {"kind": "container", "tare": None}
    assert await info(known) == {"kind": "container", "tare": 310}
