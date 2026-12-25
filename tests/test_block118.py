"""Tests Block 118 (7.33): closed and opened, drinks, the best-before date is no throw-away date, the recipe book is fast."""

from datetime import timedelta
from unittest.mock import patch

import pytest

from custom_components.larder import season as season_module, shelf_life as sl, stock_view
from custom_components.larder.const import DOMAIN
from custom_components.larder.expiry import build_speech, build_summary, collect_expiring
from custom_components.larder.plan import async_get_plan
from custom_components.larder.recipe_book import async_get_recipe_book
from custom_components.larder.season import async_get_season
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar
from homeassistant.util import dt as dt_util

from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401
from .test_stock import _packs


def _days(content: str, storage: str, **kwargs) -> int | None:
    try:
        return sl.lookup(content, area_name=None, temperature_c=None, label_texts=(), vacuum=False, language=kwargs.pop("language", "de"), storage_hint=storage, **kwargs).days
    except sl.TableUnsuitable:
        return None


@pytest.mark.parametrize(
    ("name", "row", "language"),
    [("Hafermilch", "plant_drink", "de"), ("Haferdrink Barista", "plant_drink", "de"), ("Lait d'avoine", "plant_drink", "fr"), ("Havermelk", "plant_drink", "nl"),
     ("Hafermilch frisch", "milk", "de"), ("Milch", "milk", "de"), ("H-Milch", "uht_milk", "de"), ("Haferflocken", "cereal", "de"),
     ("Orangensaft", "juice", "de"), ("Frischer Orangensaft", "fresh_juice", "de"), ("Smoothie", "fresh_juice", "de"), ("Agavendicksaft", "stable", "de"),
     ("Cola", "soft_drink", "de"), ("Zitronenlimonade", "soft_drink", "de"), ("Apfelschorle", "soft_drink", "de"), ("Cola Sirup", "stable", "de"),
     ("Mineralwasser", "water", "de"), ("Wasser", "water", "de"), ("Bier", "beer", "de"), ("Beer", "beer", "en"),
     # no drinks
     ("Beeren", "berries", "de"), ("Erdbeeren", "berries", "de"), ("Preiselbeeren", "jam", "de"), ("Wassermelone", "fruit", "de"), ("Bierschinken", "deli", "de"),
     ("Hähnchen in Cola", "poultry", "de"), ("Thunfisch in Wasser", "canned_fish", "de"), ("Ananas in Saft", "canned_fruit", "de"), ("Tomaten in Saft", "acid_vegetables", "de")],
)
def test_drinks(name: str, row: str, language: str) -> None:
    assert sl.find_entry(name, language).id == row


@pytest.mark.parametrize(
    ("name", "opened", "closed_fridge", "closed_pantry"),
    [("Kidneybohnen", 3, 730, 730), ("Passata", 5, 365, 365), ("H-Milch", 4, 90, 90), ("Marmelade", 180, 365, 365),
     ("Hafermilch", 7, 7, 90), ("Orangensaft", 7, 21, 180), ("Cola", 2, 240, 240), ("Mineralwasser", 3, 730, 730), ("Bier", 1, 180, 180)],
)
def test_closed_and_opened(name: str, opened: int, closed_fridge: int, closed_pantry: int) -> None:
    assert _days(name, sl.FRIDGE, opened=True) == opened
    assert _days(name, sl.FRIDGE, closed=True) == closed_fridge and _days(name, sl.PANTRY, closed=True) == closed_pantry


@pytest.mark.parametrize("name", ["Hähnchenbrust", "Hackfleisch", "Lachs", "Milch", "Joghurt", "Tortellini", "Oliven", "Smoothie", "Matjes Dose", "Thunfisch"])
def test_chilled_food_never_gets_longer_because_it_is_closed(name: str) -> None:
    for storage in (sl.FRIDGE, sl.FREEZER):
        assert _days(name, storage, closed=True) == _days(name, storage)


def test_new_rows_name_their_source() -> None:
    for row in ("plant_drink", "juice", "fresh_juice", "soft_drink", "water", "beer"):
        assert row in sl.OPENED and sl.NAMES_MORE["fr"][row] and sl.NAMES_MORE["nl"][row]
    look = lambda name, **k: sl.lookup(name, area_name=None, temperature_c=None, label_texts=(), vacuum=False, language="de", storage_hint=sl.FRIDGE, **k)  # noqa: E731
    assert "gekühlt verkaufte Ware" in look("Orangensaft", closed=True).tip and "Verbraucherzentrale" in look("Orangensaft", closed=True).tip
    assert "Schätzung" in look("Mineralwasser", opened=True).basis and "Schätzung" in look("Bier", closed=True).basis
    assert "FoodKeeper" in look("Cola", opened=True).basis


@pytest.mark.parametrize(
    ("name", "storage", "hint"),
    [("Mais Dose", sl.PANTRY, "can"), ("Mais Dose", sl.FRIDGE, "can"), ("Spaghetti", sl.PANTRY, "dry"), ("Cola", sl.PANTRY, "drink"), ("Thunfisch in Wasser", sl.PANTRY, "can"),
     ("Mais Dose", sl.FREEZER, None), ("Mais Dose", None, None), ("Spaghetti", sl.FRIDGE, None), ("Hackfleisch", sl.FRIDGE, None), ("Hackfleisch", sl.PANTRY, None), ("Milch", sl.FRIDGE, None),
     ("Matjes Dose", sl.FRIDGE, None), ("Thunfisch in Wasser", sl.FRIDGE, None), ("Eiernudeln", sl.PANTRY, None), ("Mais Dose, Hackfleisch", sl.PANTRY, None), ("Xyz", sl.PANTRY, None)],
)
def test_no_throw_away_date(name: str, storage: str | None, hint: str | None) -> None:
    assert sl.past_ok(name, storage, "de") == hint
    assert sl.past_ok("Mais Dose", sl.PANTRY, "de", "poultry") is None  # the row chosen by hand counts


async def _past(hass, date_id: str) -> str | None:
    await hass.async_block_till_done()
    return hass.states.get(date_id).attributes.get("past_ok")


async def test_closed_pack_and_container(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    fridge = ar.async_get(hass).async_create("Kühlschrank")
    pantry = ar.async_get(hass).async_create("Vorratsschrank")
    today = dt_util.now().date()
    await _packs(hass, hass_ws_client, [{"content": "Passata", "quantity": 1, "unit": "pieces"}], fridge.id)
    date_id = next(s.entity_id for s in hass.states.async_all("date") if (t := hass.states.get(s.entity_id)) and "aaaa" not in t.entity_id)

    async def estimate() -> int:
        out = (await hass.services.async_call(DOMAIN, "estimate_best_before", {"entity_id": date_id, "overwrite": True}, blocking=True, return_response=True))[date_id]
        return out["days"]

    assert await estimate() == 365
    pack = stock_view.pack_entries(hass)[0]
    # opened: the short value – not the remembered one of the closed pack
    await hass.services.async_call(DOMAIN, "mark_opened", {"entity_id": date_id}, blocking=True)
    await hass.async_block_till_done()
    assert await estimate() < 10
    assert pack["content"] == "Passata"

    # the hint: only closed, past or not, never for use-by food
    old = (today - timedelta(days=40)).isoformat()
    await _packs(hass, hass_ws_client, [{"content": "Mais Dose", "quantity": 1, "unit": "pieces", "best_before": old}, {"content": "Hackfleisch", "quantity": 1, "unit": "pieces", "best_before": old}], pantry.id)
    items = {i["content"]: i for i in collect_expiring(hass, days=None, include_expired=True, include_undated=True)}
    assert items["Mais Dose"]["past_ok"] == "can" and "past_ok" not in items["Hackfleisch"] and "past_ok" not in items["Passata"]
    mais = items["Mais Dose"]["entity_id"]
    assert await _past(hass, mais) == "can"
    text = build_summary([items["Mais Dose"]], "de")
    assert "oft noch gut" in text and "geleert" not in text
    assert "oft ist das noch gut" in build_speech([items["Mais Dose"]], "de")
    assert "geleert" in build_speech([{**items["Mais Dose"], "past_ok": None}], "de")
    for language in ("en", "fr", "nl"):
        assert build_speech([items["Mais Dose"]], language) and build_summary([items["Mais Dose"]], language)
    await hass.services.async_call(DOMAIN, "mark_opened", {"entity_id": mais}, blocking=True)
    assert await _past(hass, mais) is None


async def test_large_recipe_book(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    book = await async_get_recipe_book(hass)
    foods = ["Kürbis", "Spargel", "Erdbeeren", "Tomaten", "Mehl", "Lauch", "Äpfel", "Reis"]
    ids = [(await book.async_save(title=f"Gericht {n}", ingredients=[f"{100 + n} g {food}" for food in foods], steps=["Kochen"]))["id"] for n in range(120)]
    season = await async_get_season(hass)
    first = (await _ws(hass, hass_ws_client, type="larder/recipes"))["result"]["recipes"]
    assert len(first) == 120
    with patch.object(season_module._Index, "hits", side_effect=AssertionError("asked again")):
        assert (await _ws(hass, hass_ws_client, type="larder/recipes"))["result"]["recipes"] == first
    # a change in the calendar counts at once
    month = dt_util.now().month
    assert season.match("200 g Mehl", month) is None
    own = await _ws(hass, hass_ws_client, type="larder/season_save", name="Mehl", months=[month])
    assert own["success"], own
    assert season.match("200 g Mehl", month)["name"] == "Mehl"

    # the week plan asks for the products once, not once per dish
    today = dt_util.now().date()
    for n in range(10):
        res = await _ws(hass, hass_ws_client, type="larder/plan_add", date=(today + timedelta(days=n)).isoformat(), title=f"Gericht {n}", recipe_id=ids[n])
        assert res["success"], res
    calls, overview = [], stock_view.stock_overview
    with patch.object(stock_view, "stock_overview", side_effect=lambda *a, **k: calls.append(1) or overview(*a, **k)):
        plan = await async_get_plan(hass)
        result = await plan.async_overview()
    assert len(result["plans"]) == 10 and len(calls) == 1 and all("cost" in p for p in result["plans"])


async def test_diagnosis_counts_the_journal(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    await _packs(hass, hass_ws_client, [{"content": "Reis", "quantity": 1, "unit": "pieces"}])
    device = stock_view.pack_entries(hass)[0]["device_id"]
    await _ws(hass, hass_ws_client, type="larder/pack_take", device_id=device, outcome="eaten")
    listed = (await _ws(hass, hass_ws_client, type="larder/journal"))["result"]["records"]
    assert listed and (await _ws(hass, hass_ws_client, type="larder/diagnosis"))["result"]["records"]["journal"] >= len(listed)


def _slow_hit(w: str, h: str) -> bool:
    """The rule written out: does the word `h` of a text name the word `w` of the calendar?"""
    short, long_ = sorted((w, h), key=len)
    if h == w or (len(short) >= 4 and long_.startswith(short) and len(long_) - len(short) <= 2):
        return True
    return len(w) >= 5 and any(h[: len(h) - cut].endswith(w[: len(w) - wcut]) and len(h) - cut > len(w) - wcut
                               for cut in (0, 1, 2) for wcut in (0, 1, 2) if len(w) - wcut >= 5)


async def test_season_index_finds_what_the_rule_says(hass: HomeAssistant) -> None:
    """7.33.1: the calendar is looked up instead of compared word by word – with exactly the same result."""
    await _setup(hass, "AAAA")
    season = await async_get_season(hass)
    other = ["speisekartoffeln", "salatgurke", "apfelsaft", "tomatenmark", "rinderhack", "mehl", "ei", "erdbeermarmelade", "x" * 40]
    for language in ("de", "en", "fr", "nl"):
        index = season_module._Index(season.entries(language))
        words = list(index.where)
        tried = {*other, *words, *(f"{w}{end}" for w in words for end in ("n", "en", "ern")), *(f"speise{w}" for w in words), *(w[:-cut] for w in words for cut in (1, 2))} - {""}
        for h in tried:
            assert index.hits(h) == {w for w in words if _slow_hit(w, h)}, (language, h)
