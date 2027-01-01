"""Block 147 (7.62, #516): cooking made easier."""

from __future__ import annotations

import pytest

from custom_components.larder.cooking import match_ingredients, rank_recipes
from custom_components.larder.cooking_mode import swaps_of
from custom_components.larder.ingredient_choice import in_stock
from custom_components.larder.kitchen import IDEAS, substitute_ideas
from custom_components.larder.week_plan import same_state, uses_content
from homeassistant.core import HomeAssistant

from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401


def _item(cc: str, content: str, days: int | None = 9, **more):
    return {"cc": cc, "device_id": cc, "content": content, "name": cc, "days_left": days, **more}


@pytest.mark.parametrize(
    ("line", "content", "same"),
    [
        ("4 Eier", "Gekochte Eier", False), ("3 eggs", "Boiled eggs", False), ("1 Ei", "Ostereier", False), ("2 œufs", "Œufs durs", False),
        ("3 eieren", "Gekookte eieren", False), ("4 gekochte Eier", "Gekochte Eier", True), ("2 Eier, hart gekocht", "Soleier", True),
        ("4 Eier", "Eier", True), ("4 gekochte Eier", "Eier", True), ("100 g Schinken", "Gekochter Schinken", True), ("Nudeln", "Nudeln gekocht", True),
        ("Reis", None, True), ("4 Eier", "Eier (ungekocht)", True),
    ],
)
def test_boiled_eggs(line, content, same) -> None:
    assert same_state(line, content) is same


def test_boiled_eggs_are_not_taken() -> None:
    boiled = _item("a", "Gekochte Eier", group="Eier")
    raw = _item("b", "Bio-Eier", group="Eier")
    assert match_ingredients(["4 Eier"], [boiled])[0]["matches"] == []
    row = match_ingredients(["4 Eier"], [boiled, raw])[0]
    assert [m["device_id"] for m in row["matches"]] == ["b"] and row["pick"] == "b"
    assert match_ingredients(["2 gekochte Eier"], [boiled])[0]["pick"] == "a"
    assert not in_stock({"line": "4 Eier"}, [boiled]) and in_stock({"line": "4 Eier"}, [raw])
    # "1 Ei" names the eggs
    assert uses_content("1 Ei", "Eier") and not uses_content("1 Eis", "Eier") and not uses_content("Reis", "Eier")


def test_ideas() -> None:
    assert substitute_ideas("Eier", "de")[0] == {"use": "Apfelmus", "note": "zum Backen: 60 g je Ei"}
    assert substitute_ideas("große Eier", "de") and substitute_ideas("large eggs", "en") and substitute_ideas("ei", "nl")[0]["use"] == "appelmoes"
    assert substitute_ideas("weiche Butter", "de")[0]["use"] == "Margarine"
    for other in ("peanut butter", "Kokosmilch", "coconut milk", "egg noodles", "Eigelb", "gekochte Eier", ""):
        assert substitute_ideas(other, "en") == [], other
    assert substitute_ideas("Eier", "it") == substitute_ideas("Eier", "en")
    for _names, texts in IDEAS:
        assert set(texts) == {"de", "en", "fr", "nl"} and len({len(t) for t in texts.values()}) == 1
        assert all(use and note and len(use) <= 60 and len(note) <= 120 for rows in texts.values() for use, note in rows)


def test_ideas_only_for_what_is_missing() -> None:
    rows = match_ingredients(["4 Eier", "250 ml Sahne", "1 TL Salz", "200 g Zucker"], [_item("s", "Sahne")], lang="de")
    assert [bool(r.get("ideas")) for r in rows] == [True, False, False, False]
    swaps = swaps_of(rows)
    assert swaps == {"4 Eier": {"use": "Apfelmus", "note": "zum Backen: 60 g je Ei", "idea": True}}
    # only to check: nothing is suggested; an own substitute comes first
    assert "ideas" not in match_ingredients(["4 Eier"], [], [True], "de")[0]
    own = match_ingredients(["4 Eier"], [], lang="de", own=[{"id": "1", "for": "Eier", "use": ["Ei-Ersatz"]}])
    assert swaps_of(own)["4 Eier"] == {"use": "Ei-Ersatz"}


def test_ranking_names_what_is_there() -> None:
    recipe = {"id": "r", "title": "Kuchen", "ingredients": ["4 Eier", "250 ml Milch", "200 g Mehl", "100 g Beeren"]}
    items = [_item("a", "Eier"), _item("b", "Milch", -2), _item("c", "Beeren", -5, frozen=True)]
    row = rank_recipes([recipe], items)[0]
    assert row["there"] == ["Eier", "Milch", "Beeren"] and row["missing"] == ["200 g Mehl"] and row["expired"] == ["Milch"]
    assert rank_recipes([recipe], [*items, _item("d", "Milch", 3)])[0]["expired"] == []


async def test_websocket(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    await _ws(hass, hass_ws_client, type="larder/create_items", kind="pack", items=[{"content": "Milch", "quantity": 1, "unit": "pieces"}])
    await hass.async_block_till_done()
    saved = (await _ws(hass, hass_ws_client, type="larder/recipe_save", title="Pfannkuchen", ingredients=["2 eggs", "250 ml Milch"], steps=["Rühren."]))["result"]
    recipe_id = (saved.get("recipe") or saved)["id"]
    info = (await _ws(hass, hass_ws_client, type="larder/recipe_info", recipe_id=recipe_id))["result"]
    assert info["there"] == ["250 ml Milch"]
    check = (await _ws(hass, hass_ws_client, type="larder/cook_check", recipe_id=recipe_id))["result"]
    assert check["ingredients"][0]["ideas"][0]["use"] == "apple sauce"
    assert (await _ws(hass, hass_ws_client, type="larder/substitute_ideas", name="3 eggs"))["result"]["ideas"][1]["use"] == "ripe banana"
    assert (await _ws(hass, hass_ws_client, type="larder/substitute_ideas", name="Zucker"))["result"] == {"ideas": []}
    session = (await _ws(hass, hass_ws_client, type="larder/cooking_start", recipe_id=recipe_id))["result"]
    assert session["swaps"]["2 eggs"]["idea"] is True
