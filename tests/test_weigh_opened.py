"""7.23.1: an opened pack counted in g / ml – weighed now, plus the weights of the full pack, all at once."""

import pytest

from custom_components.larder.stock_view import pack_entries
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar

from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401
from .test_stock import _packs


@pytest.mark.parametrize("measured", [True, False])
async def test_everything_at_once(hass: HomeAssistant, hass_ws_client, measured) -> None:
    await _setup(hass, "AAAA")
    area = ar.async_get(hass).async_create("Keller")
    item = {"content": "Tabak", "quantity": 200, "unit": "grams"} if measured else {"content": "Tabak", "quantity": 1, "unit": "pieces", "product": {"package": "200 g"}}
    await _packs(hass, hass_ws_client, [item], area.id)
    device = pack_entries(hass)[0]["device_id"]
    ask = lambda **msg: _ws(hass, hass_ws_client, device_id=device, **msg)  # noqa: E731
    res = (await ask(type="larder/pack_weight", tare=50, gross=250, net=200, weighed=148))["result"]
    assert (res["left_grams"], res["fill_level"], res["tare_grams"]) == (98, 49, 50)
    pack = pack_entries(hass)[0]
    assert pack["opened"]
    info = (await ask(type="larder/pack_weight_info"))["result"]
    full = (info["full_net_grams"], info["full_gross_grams"]) if measured else (info["net_grams"], info["gross_grams"])
    assert full == (200, 250) and info["fill_level"] == 49
    if measured:  # what it holds now, as before
        assert (info["net_grams"], info["gross_grams"]) == (98, 148)
    # next time only the scale
    assert (await ask(type="larder/pack_weight", weighed=100))["result"]["fill_level"] == 25
    assert (await ask(type="larder/pack_weight", weighed=400))["success"] is False


async def test_counted_in_grams(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    area = ar.async_get(hass).async_create("Keller")
    await _packs(hass, hass_ws_client, [{"content": "Tabak", "quantity": 200, "unit": "grams"}], area.id)
    device = pack_entries(hass)[0]["device_id"]
    ask = lambda **msg: _ws(hass, hass_ws_client, type="larder/pack_weight", device_id=device, **msg)  # noqa: E731
    # the full pack alone changes nothing about what is in it
    res = (await ask(gross=250, net=200, full=True))["result"]
    assert (res["left_grams"], res["tare_grams"], res["fill_level"], res["weights_source"]["tare"]) == (200, 50, 100, "calculated")
    res = (await ask(clear=["gross", "net"], full=True))["result"]
    assert res["full_source"]["net"] == "start" and res["left_grams"] == 200
    # without `full` as before: net is the amount, gross is weighed
    assert (await ask(net=150))["result"]["left_grams"] == 150
    await ask(tare=50)
    assert (await ask(gross=130))["result"]["left_grams"] == 80


async def test_pack_grams_is_the_full_pack(hass: HomeAssistant, hass_ws_client) -> None:
    """For the mix maker: a pack counted in g keeps its first amount as `pack_grams`, whatever was taken."""
    await _setup(hass, "AAAA")
    area = ar.async_get(hass).async_create("Keller")
    await _packs(hass, hass_ws_client, [{"content": "Tabak", "quantity": 200, "unit": "grams"}], area.id)

    async def stock():
        res = await hass.services.async_call("larder", "get_stock", {"scope": "food", "product": "Tabak"}, blocking=True, return_response=True)
        return res["products"][0]

    async def take(grams):
        return await hass.services.async_call("larder", "take", {"product": "Tabak", "grams": grams}, blocking=True, return_response=True)

    assert (await stock())["pack_grams"] == 200
    booked = await take(12.5)
    await take(40)
    got = await stock()
    pack = got["areas"][0]["containers"][0]
    assert (got["pack_grams"], got["grams"], pack["pack_grams"], pack["net_grams"], pack["fill_level"]) == (200, 147.5, 200, 147.5, 74)
    assert booked["undo_id"]
    # a pack from before 7.23.1: nobody knows how big it was – not the rest, not even after the next take
    from custom_components.larder.devices import entry_of

    content = entry_of(hass, pack_entries(hass)[0]["cc"]).runtime_data.resettable["content"]
    await content.async_set_product({"start_amount": None}, replace=False)
    assert "pack_grams" not in await stock()
    await take(10)
    assert "pack_grams" not in await stock() and "start_amount" not in pack_entries(hass)[0]
    # the size entered by hand comes first
    await _ws(hass, hass_ws_client, type="larder/pack_weight", device_id=pack["device_id"], net=250, full=True)
    assert (await stock())["pack_grams"] == 250


async def test_undo_brings_the_size_back(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    area = ar.async_get(hass).async_create("Keller")
    await _packs(hass, hass_ws_client, [{"content": "Tabak", "quantity": 200, "unit": "grams"}], area.id)

    async def take(grams):
        return await hass.services.async_call("larder", "take", {"product": "Tabak", "grams": grams}, blocking=True, return_response=True)

    await take(150)
    booked = await take(50)  # used up
    assert pack_entries(hass) == []
    await hass.services.async_call("larder", "undo", {"undo_id": booked["undo_id"]}, blocking=True, return_response=True)
    pack = pack_entries(hass)[0]
    assert (pack["measured"]["amount"], pack["start_amount"]) == (50, 200)


async def test_less_than_full_is_open(hass: HomeAssistant, hass_ws_client) -> None:
    """7.24.2: a pack counted in g with less than its full size is open – the day only when it was opened just now."""
    from custom_components.larder.weight_service import async_take_amount
    from homeassistant.helpers import entity_registry as er
    from homeassistant.util import dt as dt_util

    await _setup(hass, "AAAA")
    area = ar.async_get(hass).async_create("Keller")
    for name in ("Taken", "Number", "Size later", "Full"):
        await _packs(hass, hass_ws_client, [{"content": name, "quantity": 200, "unit": "grams"}], area.id)
    packs = {p["content"]: p for p in pack_entries(hass)}
    ask = lambda name, **msg: _ws(hass, hass_ws_client, device_id=packs[name]["device_id"], **msg)  # noqa: E731
    today = dt_util.now().date().isoformat()

    await async_take_amount(hass, packs["Taken"]["cc"], 50)
    number = er.async_get(hass).async_get_entity_id("number", "larder", f"{packs['Number']['cc']}_portions")
    await hass.services.async_call("number", "set_value", {"entity_id": number, "value": 150}, blocking=True)
    await ask("Size later", type="larder/pack_weight", net=400, full=True)
    await hass.async_block_till_done()
    now = {p["content"]: p for p in pack_entries(hass)}
    assert {k: p["opened"] for k, p in now.items()} == {"Taken": today, "Number": True, "Size later": True, "Full": None}
    assert all(p["best_before"] == packs[k]["best_before"] for k, p in now.items())  # no date is made up

    # taking or weighing more later does not say it was opened today
    await async_take_amount(hass, packs["Number"]["cc"], 10)
    await ask("Size later", type="larder/pack_weight", left=100)
    await hass.async_block_till_done()
    now = {p["content"]: p for p in pack_entries(hass)}
    assert (now["Number"]["opened"], now["Size later"]["opened"]) == (True, True)
    assert now["Size later"]["best_before"] == packs["Size later"]["best_before"]

    res = await hass.services.async_call("larder", "get_stock", {"scope": "food"}, blocking=True, return_response=True)
    found = {p["product"]: p["areas"][0]["containers"][0] for p in res["products"]}
    assert {k: (c["opened"], c["opened_on"]) for k, c in found.items()} == {
        "Taken": (True, today), "Number": (True, None), "Size later": (True, None), "Full": (False, None),
    }
