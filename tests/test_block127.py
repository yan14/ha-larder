"""Block 127 (7.42, #496): animals, what they must not have, how long the food lasts, opened food."""

from datetime import timedelta
import json
from unittest.mock import AsyncMock, patch

import pytest

from custom_components.larder.const import DOMAIN
from custom_components.larder.estimate import EstimateError, async_get_estimator
from custom_components.larder.pet_food import (
    PetFood,
    async_get_pet_food,
    async_opened_days,
    check,
    check_term,
    facts_from_off,
    food_of,
    kinds_of,
    reach,
)
from custom_components.larder.pet_read import build_instructions, parse_label
from custom_components.larder.stock import async_open_pack
from custom_components.larder.stock_data import async_get_stock
from custom_components.larder.stock_view import pack_entries
from homeassistant.util import dt as dt_util

from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401


@pytest.mark.parametrize(
    ("term", "name", "ingredients", "level"),
    [
        ("chicken", "Katzenfutter Huhn", "", "contains"),
        ("chicken", "Katzenfutter", "", "unknown"),
        ("chicken", "Katzenfutter", "Hühnerleber 20 %, Reis", "contains"),
        ("chicken", "Katzenfutter", "Fleisch und tierische Nebenerzeugnisse (4 % Rind), Mineralstoffe", "unclear"),
        ("beef", "Katzenfutter", "Fleisch und tierische Nebenerzeugnisse (4 % Rind), Mineralstoffe", "contains"),
        ("chicken", "Katzenfutter", "Geflügelmehl, Mais", "unclear"),
        ("chicken", "Kip in saus", "", "contains"),
        ("chicken", "Hundefutter", "Lachs 60 %, Kartoffeln", "not_listed"),
        ("chicken", "Hundefutter ohne Huhn", "Rind", "not_listed"),
        ("chicken", "Hundefutter ohne Rind und Huhn", "", "contains"),  # rather one warning too many
        ("chicken", "Dog food", "free range chicken 20%", "contains"),
        ("chicken", "Dog food", "chicken free range 20%", "contains"),
        ("chicken", "Dog food", "chicken-free, beef", "not_listed"),
        ("grain", "Hundefutter getreidefrei", "Rind, Kartoffel", "not_listed"),
        ("grain", "Hundefutter", "Vollkornreis, Reismehl", "contains"),
        ("wheat", "Hundefutter", "Getreide, Rind", "unclear"),
        ("beef", "Hundefutter", "Käserinde, Rinden", "not_listed"),
        ("duck", "Hundefutter", "enthält Rind", "not_listed"),
        ("egg", "Hundefutter", "Hühnerei getrocknet", "contains"),
        ("egg", "Hundefutter", "Eiweiss, Reis", "not_listed"),
        ("soy", "Hundefutter", "pflanzliche Eiweißextrakte", "unclear"),
        ("fish", "Hundefutter", "Weißfisch", "contains"),
        ("Lupine", "Hundefutter", "Süßlupinen", "contains"),
        ("BHA", "Hundefutter", "Zusatz: BHA", "contains"),
        ("BHA", "Hundefutter", "Abhang", "not_listed"),
    ],
)
def test_check_never_says_it_fits(term, name, ingredients, level) -> None:
    assert check_term(term, name, ingredients) == level


def test_kind_of_animal_and_food() -> None:
    assert kinds_of("Katzenfutter") == {"cat"} and kinds_of("Kattenvoer") == {"cat"} and kinds_of("Frolic") == {"dog"}
    assert kinds_of("Futter für Hund und Katze") is None and kinds_of("Leckerli") is None
    cases = {"Katzen-Nassfutter": "wet", "Whiskas in Gelee": "wet", "Hunde Trockenfutter": "dry", "Katzenstreu": "none", "Hundesnack": "treat",
             "Katzenfutter mit Käse bestreut": None, "Kotbeutel Hund": "none", "Katzenfutter Frischebeutel": "wet"}
    assert {name: food_of(name) for name in cases} == cases
    assert food_of("Katzenstreu", {"food": "dry"}) == "dry"
    animals = [{"id": "a", "name": "Mimi", "kind": "cat", "avoid": ["chicken", "beef"]}, {"id": "b", "name": "Rex", "kind": "dog", "avoid": ["chicken"]},
               {"id": "c", "name": "Leo", "kind": "cat", "avoid": []}]
    assert check(animals, "Katzenfutter Huhn") == [{"id": "a", "name": "Mimi", "level": "contains", "terms": ["chicken"]}]
    assert check(animals, "Katzenstreu") == []
    assert [c["id"] for c in check(animals, "Leckerli Huhn")] == ["a", "b"]


def test_reach_and_cost() -> None:
    product = {"count": 24, "pack_size": 12, "size": {"amount": 85, "unit": "g"}, "price": {"price": 6.0, "source": "own"}}
    two = {"a": {"amount": 170, "unit": "g"}, "b": {"amount": 1, "unit": "pcs"}}
    found = reach(two, product)
    assert (found["days"], found["per_day"], found["cost"]) == (8, 3.0, {"a": 30.4, "b": 15.2})
    assert reach({"a": {"amount": 100, "unit": "g"}}, {"count": 2, "size": {"amount": 1000, "unit": "g"}, "amount": 1500})["days"] == 15
    assert reach({"a": {"amount": 100, "unit": "g"}}, {"count": 2}) == {"days": None, "missing": "size"}
    assert reach({"a": {"amount": 1, "unit": "pcs"}}, {"count": 2})["missing"] == "price"
    assert reach({"a": {"amount": 1, "unit": "pcs"}}, None)["days"] == 0


def test_store_keeps_only_what_is_usable(hass) -> None:
    store = PetFood(hass)
    mimi = store.save_animal({"name": " Mimi ", "kind": "cat", "avoid": ["chicken", "chicken", " "]})
    assert mimi["avoid"] == ["chicken"]
    for bad, code in (({"name": " "}, "no_name"), ({"name": "mimi"}, "exists"), ({"name": "X", "id": "gone"}, "not_found")):
        with pytest.raises(ValueError, match=code):
            store.save_animal(bad)
    store.save_product("Futter", {"ingredients": "Huhn", "source": "photo", "analysis": {"protein": "8,5", "fat": 300}, "amounts": {mimi["id"]: {"amount": 100, "unit": "g"}, "x": {"amount": 1, "unit": "g"}}})
    assert store.products["futter"] == {"name": "Futter", "ingredients": "Huhn", "source": "photo", "analysis": {"protein": 8.5}, "amounts": {mimi["id"]: {"amount": 100, "unit": "g"}}}
    again = PetFood(hass)
    again._load_data(json.loads(json.dumps(store.data())))
    assert again.data() == store.data()
    store.remember_code("1", {"ingredients": "Rind", "analysis": {"ash": 2}})
    assert store.facts("Futter", ("1",))["ingredients"] == "Huhn" and store.facts("Anderes", ("1",))["source"] == "openpetfoodfacts"
    store.save_product("Futter", {"ingredients": "", "analysis": {}})
    assert set(store.products["futter"]) == {"name", "amounts"}
    store.delete_animal(mimi["id"])
    assert store.products == {}


def test_open_pet_food_facts_and_label() -> None:
    off = {"ingredients_text": "_Chicken_ 4%", "ingredients_text_de": "", "nutriments": {"crude-protein_100g": 8, "fat": 5, "ash_100g": None}}
    assert facts_from_off(off, "de") == {"ingredients": "Chicken 4%", "analysis": {"protein": 8, "fat": 5}}
    assert facts_from_off({"nutriments": []}, "de") == {}
    label = parse_label({"found": True, "ingredients": "Huhn", "feed_type": "Complete", "food": "wet", "protein": 8, "ash": 0, "opened_days": 2})
    assert label == {"ingredients": "Huhn", "feed_type": "complete", "food": "wet", "analysis": {"protein": 8}, "opened_days": 2}
    for answer in ({"found": False}, {"found": True, "food": "wet"}, None):
        with pytest.raises(EstimateError):
            parse_label(answer)
    assert "guess" in build_instructions()


async def _household(hass, client, *names: str, **product) -> None:
    items = [{"content": n, "quantity": 2, "unit": "pieces", "product": {"ean": "4000000000001", **product}} for n in names]
    assert (await _ws(hass, client, type="larder/create_items", kind="household", items=items))["success"]
    await hass.async_block_till_done()


async def test_in_home_assistant(hass, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    await _household(hass, hass_ws_client, "Katzen Nassfutter", "Spülmittel", package="400 g", price=2.0)
    ask = lambda command, **kw: _ws(hass, hass_ws_client, type=f"larder/{command}", **kw)  # noqa: E731
    items = [{"content": "Katzen Nassfutter"}, {"content": "Spülmittel"}]
    assert (await ask("pets"))["result"] == {"off": True} == (await ask("pet_check", items=items))["result"]
    (await async_get_estimator(hass)).feature_pets = True
    assert (await ask("pet_check", items=items))["result"] == {"items": []}
    animal = (await ask("pet_animal_save", name="Geheimname", kind="cat", avoid=["chicken"]))["result"]["animal"]
    assert (await ask("pet_animal_save", name="Geheimname", kind="cat"))["error"]["code"] == "exists"
    levels = [[c["level"] for c in checks] for checks in (await ask("pet_check", items=items))["result"]["items"]]
    assert levels == [["unknown"], []]

    # ingredients of Open Pet Food Facts by the barcode of the pack
    with patch("custom_components.larder.product.async_lookup", AsyncMock(return_value={"found": True, "code": "4000000000001", "pet": {"ingredients": "Huhn"}})):
        view = (await ask("pet_lookup", content="Katzen Nassfutter"))["result"]
    assert view["found"] and view["source"] == "openpetfoodfacts" and view["checks"][0]["level"] == "contains"
    # what is typed in counts first
    view = (await ask("pet_product_save", content="Katzen Nassfutter", ingredients="Lachs", amounts={animal["id"]: {"amount": 200, "unit": "g"}}))["result"]
    assert view["checks"][0]["level"] == "not_listed" and view["opened_default"] == 2

    pets = (await ask("pets"))["result"]
    row = pets["products"][0]
    assert (row["days"], row["cost"], pets["cost"]["total"]) == (4, {animal["id"]: 30.4}, 30.4)
    (await async_get_estimator(hass)).feature_prices = False
    assert (await ask("pets"))["result"]["cost"] is None

    # the name stays in the answers of the dashboard
    shop = await hass.services.async_call(DOMAIN, "get_stock", {"scope": "all"}, blocking=True, return_response=True)
    assert "Geheimname" not in json.dumps(shop, default=str) and "Geheimname" not in str(hass.states.async_all())


async def test_opened_pet_food(hass, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    await _household(hass, hass_ws_client, "Katzen Nassfutter", "Hunde Trockenfutter", "Katzenfutter", "Spülmittel")
    today = dt_util.now().date()
    packs = {p["content"]: p["cc"] for p in pack_entries(hass)}
    assert await async_opened_days(hass, "Katzen Nassfutter") is None  # the feature is off
    assert (await async_open_pack(hass, packs["Spülmittel"]))["best_before"] is None
    (await async_get_estimator(hass)).feature_pets = True
    until = lambda n: (today + timedelta(days=n)).isoformat()  # noqa: E731
    assert (await async_open_pack(hass, packs["Katzen Nassfutter"]))["best_before"] == until(2)
    assert (await async_open_pack(hass, packs["Hunde Trockenfutter"]))["best_before"] == until(30)
    assert (await async_open_pack(hass, packs["Katzenfutter"]))["best_before"] is None  # wet or dry is not known
    (await async_get_stock(hass)).set_opened_after("Katzenfutter", 3, "label")
    assert await async_opened_days(hass, "Katzenfutter") == 3
    (await async_get_pet_food(hass)).save_product("Hundefutter", {"food": "dry"})
    assert await async_opened_days(hass, "Hundefutter") == 30 and await async_opened_days(hass, "Spülmittel") is None
