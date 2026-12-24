"""7.15 (Block 100): weights (#428), fill level (#404), cooking by amount (#405), scales (#406), how much is left (#407),
gram-exact larder.take (#420)."""

import pytest

from custom_components.larder.conversions import need_amount
from custom_components.larder.stock_data import async_get_stock
from custom_components.larder.weights import WeightError, combine, update_entered
from homeassistant.core import Context, HomeAssistant
from homeassistant.exceptions import ServiceValidationError, Unauthorized
from homeassistant.helpers import area_registry as ar

from .test_block94 import _leisure, _packs
from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401


def test_two_of_three_weights() -> None:
    """#428: two values entered, the third is calculated; a third entry replaces the oldest."""
    assert combine({"tare": 50, "gross": 550}, ["tare", "gross"], {})["values"] == {"tare": 50, "gross": 550, "net": 500}
    out = combine({"net": 500, "gross": 560}, ["net", "gross"], {})
    assert out["values"]["tare"] == 60 and out["source"] == {"net": "entered", "gross": "entered", "tare": "calculated"}
    # one entered + a remembered empty weight: the content is worked out
    out = combine({"gross": 430}, ["gross"], {"tare": (30, "remembered"), "net": (500, "package")})
    assert out["values"] == {"gross": 430, "tare": 30, "net": 400} and out["source"]["net"] == "calculated"
    # nothing entered: the defaults
    out = combine({}, [], {"tare": (30, "remembered"), "net": (500, "package")})
    assert out["values"]["gross"] == 530 and out["source"]["gross"] == "calculated"
    patch = update_entered({"tare": 50, "gross": 550, "weights_entered": "tare,gross"}, {"net": 480})
    assert patch["tare"] is None and patch["gross"] == 550 and patch["net"] == 480 and patch["weights_entered"] == "gross,net"
    with pytest.raises(WeightError, match="weights_tare_too_big"):
        update_entered({}, {"tare": 600, "gross": 550})
    with pytest.raises(WeightError, match="weights_mismatch"):
        update_entered({}, {"tare": 50, "gross": 550, "net": 300})
    assert update_entered({}, {"tare": 50, "gross": 550, "net": 500})["weights_entered"] == "gross,net"


def test_spoons_and_pieces() -> None:
    """#405: spoons, cups and pieces become grams (own value first)."""
    assert need_amount("200 g Mehl", None) == {"amount": 200.0, "unit": "g", "approx": False}
    assert need_amount("2 EL Mehl", None)["amount"] == 20
    assert need_amount("1 Tasse Reis", None)["amount"] == 190
    assert need_amount("2 Zwiebeln", None)["amount"] == 160
    assert need_amount("2 Zwiebeln", None, {"pcs": 100})["amount"] == 200
    assert need_amount("1 c. à s. sucre", None)["amount"] == 15
    assert need_amount("Salz", None) is None


async def _flour(hass, client, quantity=2):
    await _setup(hass, "AAAA")
    pantry = ar.async_get(hass).async_create("Vorratskammer")
    await _packs(hass, client, [{"content": "Mehl", "quantity": quantity, "unit": "pieces", "product": {"package": "1 kg"}}], pantry.id)
    return pantry


def _content_attrs(hass, name="Mehl"):
    state = next(s for s in hass.states.async_all("text") if s.state == name)
    return state.attributes


async def test_set_weight_and_fill_level(hass: HomeAssistant, hass_ws_client) -> None:
    """#428 / #404: weights through the action, attributes, remembered tare, fill level by share and by weighing."""
    await _flour(hass, hass_ws_client)
    res = await hass.services.async_call("larder", "set_weight", {"product": "Mehl", "tare": 40, "gross": 1040}, blocking=True, return_response=True)
    assert res["net_grams"] == 1000 and res["weights_source"]["net"] == "calculated"
    attrs = _content_attrs(hass)
    assert attrs["tare_grams"] == 40 and attrs["gross_grams"] == 1040 and attrs["net_grams"] == 1000
    assert (await async_get_stock(hass)).tares["mehl"] == 40
    # weighed: 640 g on the scale − 40 g empty = 600 g left, the pack counts as opened
    res = await hass.services.async_call("larder", "set_weight", {"product": "Mehl", "weighed": 640}, blocking=True, return_response=True)
    assert res["left_grams"] == 600 and res["fill_level"] == 60
    attrs = _content_attrs(hass)
    assert attrs["opened"] and attrs["left_grams"] == 600
    overview = await _ws(hass, hass_ws_client, type="larder/stock")
    flour = next(p for p in overview["result"]["products"] if p["name"] == "Mehl")
    assert flour["amount"] == 1600 and flour["amount_left"] is True
    # a share
    res = await hass.services.async_call("larder", "set_weight", {"product": "Mehl", "fill": 25}, blocking=True, return_response=True)
    assert res["left_grams"] == 250
    # get_stock-style output of the leisure service is covered below; impossible values are refused
    with pytest.raises(ServiceValidationError):
        await hass.services.async_call("larder", "set_weight", {"product": "Mehl", "left": 5000}, blocking=True, return_response=True)
    with pytest.raises(ServiceValidationError):
        await hass.services.async_call("larder", "set_weight", {"product": "Mehl", "tare": 2000}, blocking=True, return_response=True)


async def test_minimum_by_amount(hass: HomeAssistant, hass_ws_client) -> None:
    """#404: below the minimum by amount → `larder_running_low` (once)."""
    await _flour(hass, hass_ws_client, quantity=1)
    events = []
    hass.bus.async_listen("larder_running_low", events.append)
    res = await _ws(hass, hass_ws_client, type="larder/min_amount", content="Mehl", amount=300)
    assert res["success"] and not events
    await hass.services.async_call("larder", "set_weight", {"product": "Mehl", "left": 200}, blocking=True, return_response=True)
    await hass.async_block_till_done()
    assert len(events) == 1 and events[0].data["amount"] == 200 and events[0].data["min_amount"] == 300
    await hass.services.async_call("larder", "set_weight", {"product": "Mehl", "left": 150}, blocking=True, return_response=True)
    await hass.async_block_till_done()
    assert len(events) == 1  # once
    overview = await _ws(hass, hass_ws_client, type="larder/stock")
    flour = next(p for p in overview["result"]["products"] if p["name"] == "Mehl")
    assert flour["min_amount"] == 300 and flour["low"] is True


async def test_take_grams_only_leisure_and_admins(hass: HomeAssistant, hass_ws_client, hass_read_only_user) -> None:
    """#420: gram-exact take from the opened pack, then the next one; only "Genuss / Hobby", only admins."""
    await _leisure(hass, hass_ws_client)
    res = await hass.services.async_call("larder", "take", {"product": "Al Fakher Mint", "grams": 12.5}, blocking=True, return_response=True)
    assert res["grams"] == 12.5 and res["unit"] == "g" and res["total_left"] == 587.5
    stock = await hass.services.async_call("larder", "get_stock", {"product": "Al Fakher Mint"}, blocking=True, return_response=True)
    containers = [c for a in stock["products"][0]["areas"] for c in a["containers"]]
    opened = next(c for c in containers if c["opened"])
    assert opened["left_grams"] == 187.5 and opened["fill_level"] == 94
    # more than the opened pack holds: the rest comes from the next one
    res = await hass.services.async_call("larder", "take", {"product": "Al Fakher Mint", "grams": 200}, blocking=True, return_response=True)
    assert res["grams"] == 200 and res["total_left"] == 387.5
    with pytest.raises(ServiceValidationError):
        await hass.services.async_call("larder", "take", {"product": "Minztee", "grams": 10}, blocking=True, return_response=True)
    with pytest.raises(Unauthorized):
        await hass.services.async_call(
            "larder", "take", {"product": "Al Fakher Mint", "grams": 5}, blocking=True, return_response=True, context=Context(user_id=hass_read_only_user.id)
        )


async def test_voice_how_much(hass: HomeAssistant, hass_ws_client) -> None:
    """#407: how much is left – opened packs count with what is left."""
    await _flour(hass, hass_ws_client)
    await hass.services.async_call("larder", "set_weight", {"product": "Mehl", "fill": 60}, blocking=True, return_response=True)
    answer = await hass.services.async_call("larder", "voice", {"intent": "how_much", "language": "de", "product": "Mehl"}, blocking=True, return_response=True)
    assert answer["speech"] == "Von Mehl sind noch etwa 1,6 kg da – eine angebrochene Packung und eine volle."
    assert answer["amount"] == 1600 and answer["opened"] == 1
    answer = await hass.services.async_call("larder", "voice", {"intent": "how_much", "language": "en", "product": "Mehl"}, blocking=True, return_response=True)
    assert answer["speech"].startswith("About 1.6 kg of Mehl is left – one opened pack and one full")


async def test_scale_sets_what_is_left(hass: HomeAssistant, hass_ws_client) -> None:
    """#406: a weight sensor linked to a pack: weight − empty weight = what is left; below the minimum → event."""
    await _flour(hass, hass_ws_client, quantity=1)
    device_id = next(p for p in (await _ws(hass, hass_ws_client, type="larder/stock"))["result"]["products"] if p["name"] == "Mehl")["places"][0]["device_id"]
    hass.states.async_set("sensor.mehl_waage", "1.04", {"unit_of_measurement": "kg", "friendly_name": "Mehl-Waage"})
    info = await _ws(hass, hass_ws_client, type="larder/pack_weight_info", device_id=device_id)
    assert info["success"] and any(s["entity_id"] == "sensor.mehl_waage" and s["grams"] == 1040 for s in info["result"]["sensors"])
    res = await _ws(hass, hass_ws_client, type="larder/pack_weight", device_id=device_id, tare=40, sensor="sensor.mehl_waage")
    assert res["success"] and res["result"]["sensor"] == "sensor.mehl_waage" and res["result"]["tare_grams"] == 40
    await _ws(hass, hass_ws_client, type="larder/min_amount", content="Mehl", amount=300)
    events = []
    hass.bus.async_listen("larder_running_low", events.append)
    hass.states.async_set("sensor.mehl_waage", "640", {"unit_of_measurement": "g"})
    await hass.async_block_till_done()
    assert _content_attrs(hass)["left_grams"] == 600
    hass.states.async_set("sensor.mehl_waage", "240", {"unit_of_measurement": "g"})
    await hass.async_block_till_done()
    assert _content_attrs(hass)["left_grams"] == 200 and len(events) == 1 and events[0].data["reason"] == "amount"
    # unlinked: the scale no longer books
    await _ws(hass, hass_ws_client, type="larder/pack_weight", device_id=device_id, sensor="")
    hass.states.async_set("sensor.mehl_waage", "100", {"unit_of_measurement": "g"})
    await hass.async_block_till_done()
    assert _content_attrs(hass)["left_grams"] == 200


async def test_container_weights(hass: HomeAssistant, hass_ws_client) -> None:
    """#428: a Larder container keeps its own empty weight; weighing it sets its amount."""
    await _setup(hass, "AAAA")
    entry = next(e for e in hass.config_entries.async_entries("larder") if getattr(e, "runtime_data", None) is not None and "content" in e.runtime_data.resettable)
    await entry.runtime_data.resettable["content"].async_set_value("Bolognese")
    await hass.async_block_till_done()
    device_id = next(d.id for d in __import__("homeassistant.helpers.device_registry", fromlist=["x"]).async_get(hass).devices.values() if d.config_entries & {entry.entry_id})
    res = await _ws(hass, hass_ws_client, type="larder/pack_weight", device_id=device_id, tare=320, weighed=1120)
    assert res["success"], res
    assert res["result"]["tare_grams"] == 320 and res["result"]["net_grams"] == 800 and res["result"]["gross_grams"] == 1120
    assert (await async_get_stock(hass)).container_tares
    res = await _ws(hass, hass_ws_client, type="larder/pack_weight", device_id=device_id, fill=50)
    assert not res["success"]


async def test_cooking_takes_the_amount(hass: HomeAssistant, hass_ws_client) -> None:
    """#405: the cook check says what each line uses and what stays; cook_done takes it from the opened pack."""
    await _flour(hass, hass_ws_client)
    from custom_components.larder.recipe_book import async_get_recipe_book  # noqa: PLC0415

    recipe = await (await async_get_recipe_book(hass)).async_save(title="Pfannkuchen", ingredients=["250 g Mehl", "3 Eier"], steps=["backen"])
    recipe_id = recipe["id"]
    check = await _ws(hass, hass_ws_client, type="larder/cook_check", recipe_id=recipe_id)
    flour = next(r for r in check["result"]["ingredients"] if r["line"] == "250 g Mehl")
    assert flour["use"] == {"amount": 250, "unit": "g", "left": 1750}
    done = await _ws(hass, hass_ws_client, type="larder/cook_done", device_ids=[flour["pick"]], grams={flour["pick"]: 250})
    assert done["success"]
    assert _content_attrs(hass)["left_grams"] == 750


async def test_get_stock_gives_opened_day_and_price(hass: HomeAssistant, hass_ws_client) -> None:
    """7.15.1: `larder.get_stock` names the day of opening and the price per pack (own, else remembered)."""
    await _leisure(hass, hass_ws_client)
    (await async_get_stock(hass)).remember_price("Al Fakher Mint", 17.9, "receipt", "Shisha-Laden")
    await hass.services.async_call("larder", "mark_opened", {"product": "Al Fakher Mint", "days": 30}, blocking=True, return_response=True)
    res = await hass.services.async_call("larder", "get_stock", {"product": "Al Fakher Mint"}, blocking=True, return_response=True)
    line = res["products"][0]
    containers = [c for a in line["areas"] for c in a["containers"]]
    opened = next(c for c in containers if c["opened"])
    assert opened["opened_on"] and len(opened["opened_on"]) == 10
    assert all(c["price"] == 17.9 and c["price_source"] == "receipt" and c["store"] == "Shisha-Laden" for c in containers)
    assert line["price"] == 17.9 and line["price_source"] == "receipt"
    closed = next(c for c in containers if not c["opened"])
    assert closed["opened_on"] is None
