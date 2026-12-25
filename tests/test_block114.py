"""Block 114 (7.29): shelf life of cans, jars, UHT and dried food; "Genuss / Hobby" recognised by brand or product."""

from __future__ import annotations

import pytest

from custom_components.larder import shelf_life as sl
from custom_components.larder.co2 import footprint
from custom_components.larder.leisure_match import leisure_place
from custom_components.larder.put_away_review import suggest_best_before
from custom_components.larder.sections import suggest_section
from custom_components.larder.stock_data import async_get_stock
from custom_components.larder.supply import food_group
from homeassistant.helpers import area_registry as ar

from .test_block94 import _leisure
from .test_block105 import _pack
from .test_disposable import _ws
from .test_recipes import auto_enable_custom_integrations  # noqa: F401
from .test_stock import _packs


def _days(content, place, *, opened=False, row=None):
    return sl.lookup(content, area_name=None, temperature_c=None, label_texts=(), vacuum=False, language="de", storage_hint=place, opened=opened, entry_id=row).days


@pytest.mark.parametrize(("content", "row"), [
    ("Gehackte Tomaten", "acid_vegetables"), ("Geschälte Tomaten (Dose)", "acid_vegetables"), ("Passata", "acid_vegetables"), ("Sauerkraut", "acid_vegetables"),
    ("Kidneybohnen", "canned_vegetables"), ("Mais (Dose)", "canned_vegetables"), ("Mais Dose 400 g", "canned_vegetables"), ("Kichererbsen im Glas", "canned_vegetables"),
    ("Pfirsiche Dose", "canned_fruit"), ("Apfelmus", "canned_fruit"), ("Würstchen im Glas", "canned_meat"), ("Linseneintopf Dose", "canned_dish"),
    ("Thunfisch (Dose)", "canned_fish"), ("H-Milch 3,5 %", "uht_milk"), ("haltbare Alpenmilch", "uht_milk"), ("H-Sahne", "uht_milk"), ("Milchpulver", "milk_powder"),
    ("Pilze getrocknet", "dried_vegetables"), ("Weiße Bohnen getrocknet", "legumes"), ("Mango getrocknet", "dried_fruit"), ("Getrocknete Tomaten in Öl", "olives"),
    ("Tomatensuppe Tüte", "dry_mix"), ("Knäckebrot", "crispbread"),
    # fresh food stays fresh
    ("Tomaten", "vegetables"), ("Mais", "vegetables"), ("Grüne Bohnen", "vegetables"), ("Champignons", "mushroom"), ("Ananas", "fruit"), ("Milch", "milk"),
    ("Länger haltbare Frischmilch", "milk"), ("Hafermilch", "plant_drink"), ("Sahne", "cream"), ("Thunfisch", "fish"), ("Wiener Würstchen", "deli"), ("Tomatensoße", "soup"),
    ("Glasnudeln", "pasta"), ("Linsen", "legumes"), ("Erdbeermarmelade im Glas", "jam"), ("Milchreis", "dish"),
    # "Dose 3" is a container of Larder, no can
    ("Chili Dose 3", "dish"), ("Gulasch", "dish"),
])
def test_what_is_canned(content: str, row: str) -> None:
    assert sl.find_entry(content, "de").id == row


@pytest.mark.parametrize(("content", "language", "row"), [
    ("Chopped tomatoes", "en", "acid_vegetables"), ("canned corn", "en", "canned_vegetables"), ("UHT milk", "en", "uht_milk"), ("fresh milk", "en", "milk"), ("dried mushrooms", "en", "dried_vegetables"),
    ("lait UHT", "fr", "uht_milk"), ("tomates pelées", "fr", "acid_vegetables"), ("haricots verts en conserve", "fr", "canned_vegetables"),
    ("houdbare melk", "nl", "uht_milk"), ("maïs in blik", "nl", "canned_vegetables"), ("verse melk", "nl", "milk"), ("gezeefde tomaten", "nl", "acid_vegetables"),
])
def test_in_the_other_languages(content: str, language: str, row: str) -> None:
    assert sl.find_entry(content, language).id == row


def test_every_new_row_is_complete() -> None:
    rows = [e for e in sl.ENTRIES if e.id in sl._OPENED_BY_SOURCE]
    assert len(rows) == 10
    for entry in rows:
        assert sl.NAMES_MORE["fr"][entry.id] and sl.NAMES_MORE["nl"][entry.id] and entry.id in sl.OPENED
        assert entry.id not in sl.USE_BY_IDS
    assert set(sl.OFF_CATEGORIES.values()) <= {e.id for e in sl.ENTRIES}


def test_closed_and_opened() -> None:
    assert _days("Kidneybohnen", sl.PANTRY) == 730 and _days("Gehackte Tomaten", sl.PANTRY) == 365 and _days("H-Milch", sl.PANTRY) == 90
    assert _days("Kidneybohnen", sl.FRIDGE, opened=True) == 3 and _days("Passata", sl.FRIDGE, opened=True) == 5 and _days("H-Milch", sl.FRIDGE, opened=True) == 4
    with pytest.raises(sl.TableUnsuitable):
        _days("Kidneybohnen", sl.PANTRY, opened=True)
    assert _days("Tomaten", sl.PANTRY) == 3
    # a row chosen by hand counts more than the name
    assert _days("Kidneybohnen", sl.PANTRY, row="vegetables") == 3
    tip = sl.lookup("H-Milch", area_name=None, temperature_c=None, label_texts=(), vacuum=False, language="de", storage_hint=sl.PANTRY)
    assert "Nach dem Öffnen" in tip.tip and tip.basis.endswith("BVL / ÖKO-TEST")


def test_open_food_facts() -> None:
    assert sl.entry_from_off(["en:canned-foods", "en:canned-legumes", "en:canned-common-beans"]) == "canned_vegetables"
    assert sl.entry_from_off(["en:canned-foods", "en:legumes"]) == "canned_vegetables" and sl.entry_from_off(["en:legumes"]) == "legumes"
    assert sl.entry_from_off(["en:dairies", "en:milks", "en:uht-milks"]) == "uht_milk"


def test_other_places_that_ask_the_table() -> None:
    assert [food_group(n) for n in ("Passata", "Apfelmus", "Kidneybohnen", "Mango getrocknet", "Milchpulver", "Mais Dose")] == ["vegetables", "fruit", "vegetables", "fruit", "dairy", "vegetables"]
    assert suggest_section("Kidneybohnen") == "canned" and suggest_section("Apfelmus") == "canned" and suggest_section("Tomaten") == "produce"
    assert footprint("Kidneybohnen")[0] == 0.2


async def test_only_a_closed_pack_keeps_in_the_pantry(hass, hass_ws_client) -> None:
    """Kidney beans refilled into a container do not get two years – and no invented date when putting away."""
    from custom_components.larder.estimate import EstimateError, async_get_estimator, storage_context

    await _leisure(hass, hass_ws_client)
    pantry = next(a for a in ar.async_get(hass).async_list_areas() if a.name == "Vorratskammer")
    await _packs(hass, hass_ws_client, [{"content": "Kidneybohnen", "quantity": 1, "unit": "pieces"}], pantry.id)
    pack = _pack(hass, "Kidneybohnen")
    estimator = await async_get_estimator(hass)
    context = storage_context(hass, pack["cc"])
    from homeassistant.util import dt as dt_util

    ask = {"content": "Kidneybohnen", "context": context, "vacuum": False, "filled": dt_util.now().date(), "language": "de"}
    assert (await estimator.async_estimate(**ask)).days == 730
    with pytest.raises(EstimateError):
        await estimator.async_estimate(**ask, sealed=False)
    for key in list(estimator._cache):
        estimator.learn(key, 12)  # an own value counts
    assert (await estimator.async_estimate(**ask, sealed=False)).days == 12
    assert suggest_best_before(hass, await async_get_stock(hass), "Kidneybohnen", "pack", pack["device_id"]) is None


async def test_brand_and_product_known_from_the_leisure_areas(hass, hass_ws_client, hass_admin_user, hass_read_only_user) -> None:
    humidor, bar = await _leisure(hass, hass_ws_client)
    pantry = next(a for a in ar.async_get(hass).async_list_areas() if a.name == "Vorratskammer")
    here = {"area_id": humidor.id, "area": "Humidor", "compartment": "Oben"}
    assert leisure_place(hass, hass_admin_user, "Blueberry 200g", "Al Fakher") == here
    assert leisure_place(hass, hass_admin_user, "AL FAKHER Blueberry") == here
    assert leisure_place(hass, hass_admin_user, "Whisky Cola", None, False)["area_id"] == bar.id
    assert leisure_place(hass, hass_admin_user, "Whisky Senf", None, True) is None  # food: the name alone does not count
    assert leisure_place(hass, hass_admin_user, "Al Fakher Mint") is None  # known: goes where it is
    assert leisure_place(hass, hass_admin_user, "Klopapier", "Zewa") is None
    assert leisure_place(hass, hass_read_only_user, "Blueberry 200g", "Al Fakher") is None and leisure_place(hass, None, "x", "Al Fakher") is None

    plan = (await _ws(hass, hass_ws_client, type="larder/put_away_plan", items=[
        {"name": "Blueberry 200g", "brand": "Al Fakher", "product_type": "product"}, {"name": "Klopapier", "product_type": "product"}, {"name": "Blueberry 200g", "brand": "Al Fakher", "kind": "medicine"},
    ]))["result"]["items"]
    assert plan[0] == {"name": "Blueberry 200g", "kind": "pack", **here, "reason": "leisure"}
    assert plan[1]["kind"] == "household" and plan[2]["kind"] != "leisure" and plan[2].get("reason") != "leisure"
    res = (await _ws(hass, hass_ws_client, type="larder/place_suggest", content="Blueberry", brand="Al Fakher", food=False))["result"]
    assert res["leisure"] == here
    assert "leisure" not in (await _ws(hass, hass_ws_client, type="larder/place_suggest", content="Blueberry"))["result"]

    # the same brand in the kitchen, too: no guess
    await _packs(hass, hass_ws_client, [{"content": "Tee", "quantity": 1, "unit": "pieces", "product": {"brand": "Al Fakher"}}], pantry.id)
    assert leisure_place(hass, hass_admin_user, "Blueberry 200g", "Al Fakher") is None


async def test_scan_of_an_unknown_barcode(hass, hass_ws_client, monkeypatch) -> None:
    from custom_components.larder import product

    humidor, _bar = await _leisure(hass, hass_ws_client)

    async def lookup(hass, code):
        return {"found": True, "code": code, "name": "Grape 200g", "product_type": "product", "product": {"ean": code, "brand": "Al Fakher"}}

    monkeypatch.setattr(product, "async_lookup", lookup)
    res = (await _ws(hass, hass_ws_client, type="larder/stock_code", code="4006381333931"))["result"]
    assert res["product_type"] == "product" and res["leisure"] == {"area_id": humidor.id, "area": "Humidor", "compartment": "Oben"}
