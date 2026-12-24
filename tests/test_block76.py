"""Tests block 76 (6.29): simpler II – undo in the toast, search by generic terms."""

from custom_components.larder.history import async_get_history
from custom_components.larder.stock_view import pack_entries
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar

from .test_block62 import _pack, _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401


async def test_undo_recent_takes_back_the_own_last_booking(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    client = await hass_ws_client(hass)
    cellar = ar.async_get(hass).async_create("Keller")
    res = await _ws(hass, client, type="larder/create_items", kind="pack", area_id=cellar.id, items=[{"content": "Tomaten", "quantity": 3, "unit": "pieces"}])
    device_id = res["result"]["items"][0]["device_id"]
    await hass.async_block_till_done()
    assert (await _ws(hass, client, type="larder/pack_take", device_id=device_id, outcome="eaten"))["success"]
    await hass.async_block_till_done()
    assert _pack(hass, "Tomaten")["count"] == 2
    undo = await _ws(hass, client, type="larder/undo_recent", device_id=device_id)
    assert undo["success"], undo
    assert undo["result"]["record"]["kind"] == "eaten"
    await hass.async_block_till_done()
    assert _pack(hass, "Tomaten")["count"] == 3
    # "it was thrown away": taken back and booked as thrown away
    assert (await _ws(hass, client, type="larder/pack_take", device_id=device_id, outcome="eaten"))["success"]
    await hass.async_block_till_done()
    res = await _ws(hass, client, type="larder/undo_recent", device_id=device_id, redo="thrown")
    assert res["success"], res
    await hass.async_block_till_done()
    assert _pack(hass, "Tomaten")["count"] == 2
    history = await async_get_history(hass)
    outcomes = [r["outcome"] for r in history.list() if r["content"] == "Tomaten"]
    assert outcomes == ["thrown"]


async def test_undo_recent_brings_back_the_last_pack_and_redoes_thrown(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    client = await hass_ws_client(hass)
    res = await _ws(hass, client, type="larder/create_items", kind="pack", items=[{"content": "Senf", "quantity": 1, "unit": "pieces"}])
    device_id = res["result"]["items"][0]["device_id"]
    await hass.async_block_till_done()
    assert (await _ws(hass, client, type="larder/pack_take", device_id=device_id, outcome="eaten"))["success"]
    await hass.async_block_till_done()
    res = await _ws(hass, client, type="larder/undo_recent", device_id=device_id, redo="thrown")
    assert res["success"], res
    await hass.async_block_till_done()
    assert not [p for p in pack_entries(hass) if p["content"] == "Senf"]  # came back and went again, as thrown away
    history = await async_get_history(hass)
    assert [r["outcome"] for r in history.list() if r["content"] == "Senf"] == ["thrown"]


async def test_undo_recent_needs_a_recent_booking(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    client = await hass_ws_client(hass)
    res = await _ws(hass, client, type="larder/undo_recent")
    assert not res["success"] and res["error"]["code"] == "undo_failed"


async def test_search_by_generic_terms(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    client = await hass_ws_client(hass)
    res = await _ws(
        hass,
        client,
        type="larder/create_items",
        kind="pack",
        items=[{"content": c, "quantity": 1, "unit": "pieces"} for c in ("Penne", "Spaghetti", "Gouda", "Emmentaler", "Hafermilch", "Nudelsuppe")],
    )
    assert res["success"], res
    await hass.async_block_till_done()
    related = (await _ws(hass, client, type="larder/search_related", q="Nudeln"))["result"]["related"]
    names = [r["content"] for r in related]
    assert "Penne" in names and "Spaghetti" in names and "Gouda" not in names
    assert "Nudelsuppe" not in names  # contains the word – the plain search finds it anyway
    cheese = [r["content"] for r in (await _ws(hass, client, type="larder/search_related", q="Käse"))["result"]["related"]]
    assert set(cheese) >= {"Gouda", "Emmentaler"}
    # a product group with that name
    assert (await _ws(hass, client, type="larder/product_group", content="Hafermilch", group="Frühstück"))["success"]
    breakfast = (await _ws(hass, client, type="larder/search_related", q="frühstück"))["result"]["related"]
    assert breakfast == [{"content": "Hafermilch", "via": "Frühstück"}]
    assert (await _ws(hass, client, type="larder/search_related", q="xy"))["result"]["related"] == []
