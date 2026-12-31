"""Block 143 (7.58, #512): what the fourth user test ran into."""

from __future__ import annotations

import pytest

from custom_components.larder.recipe_text import parse_text
from custom_components.larder.recipe_versions import rules_for

from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401


@pytest.mark.parametrize(
    ("text", "title", "ingredients", "steps"),
    [
        ("Pfannkuchen: 250 g Mehl, 3 Eier, 500 ml Milch. Verrühren, ausbacken.", "Pfannkuchen", ["250 g Mehl", "3 Eier", "500 ml Milch"], ["Verrühren, ausbacken."]),
        ("Pancakes: 1,5 cups flour, 2 eggs, salt. Stir. Bake for 3 minutes.", "Pancakes", ["1,5 cups flour", "2 eggs", "salt"], ["Stir.", "Bake for 3 minutes."]),
    ],
)
def test_recipe_in_one_line(text: str, title: str, ingredients: list[str], steps: list[str]) -> None:
    recipe = parse_text(text)
    assert recipe["title"] == title
    assert recipe["ingredients"] == ingredients
    assert [s.rstrip(".") for s in recipe["steps"]] == [s.rstrip(".") for s in steps]


def test_a_sentence_is_no_recipe() -> None:
    assert parse_text("Hinweis: Bitte morgen anrufen, danach einkaufen. Danke.") is None


def test_substitute_only_for_the_whole_word() -> None:
    rules = [{"for": "Ei", "use": ["Apfelmus"], "recipe_id": None}]
    assert rules_for("Schweinenacken", rules, None) == []
    assert rules_for("Ei", rules, None) == rules


async def test_moving_a_container_can_be_taken_back(hass, hass_ws_client) -> None:
    from homeassistant.helpers import area_registry as ar, device_registry as dr  # noqa: PLC0415

    await _setup(hass, "AAAA")
    registry = dr.async_get(hass)
    device = next(iter(registry.devices.values()))
    area = ar.async_get(hass).async_create("Kitchen")
    text = next(s.entity_id for s in hass.states.async_all("text") if "compartment" not in s.entity_id)
    await hass.services.async_call("text", "set_value", {"entity_id": text, "value": "Gulasch"}, blocking=True)
    await hass.async_block_till_done()
    res = await _ws(hass, hass_ws_client, type="larder/pack_move", device_id=device.id, count=1, area_id=area.id)
    assert res["result"]["moved"] == 1
    await hass.async_block_till_done()
    res = await _ws(hass, hass_ws_client, type="larder/undo_recent", device_id=device.id)
    assert res["success"], res
    await hass.async_block_till_done()
    assert registry.async_get(device.id).area_id is None
    assert hass.states.get(text).state == "Gulasch"
