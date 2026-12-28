"""7.45.1: filled pasta is no meat, and errors carry their key so the dashboard can translate them."""

import pytest

from custom_components.larder import shelf_life
from custom_components.larder.errors import async_error_text, larder_error
from custom_components.larder.estimate import EstimateError
from homeassistant.core import HomeAssistant

from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401


@pytest.mark.parametrize(("name", "row"), [
    ("Rindfleisch Tortelini", "pasta"), ("Rindfleisch Tortellini", "pasta"), ("4-Käse Tortelloni", "pasta"), ("Käsetortellini", "pasta"),
    ("Tortelini", "pasta"), ("Tortelloni", "pasta"), ("Lachs-Ravioli", "pasta"), ("Spinat Cannelloni", "pasta"), ("Steinpilz Tortelloni", "pasta"),
    ("Rindfleisch Maultaschen", "dish"), ("Käsespätzle", "dish"), ("Hähnchen Instantnudeln", "dry_mix"),
    # as before
    ("Rindfleisch", "meat"), ("Torteletts", "cake"), ("Schokotorte", "cake"), ("Käse", "soft_cheese"), ("Ravioli Dose", "canned_dish"),
    ("Tortellini Suppe", "soup"), ("Rindfleisch mit Nudeln", "meat"), ("Weizen Tortillas", "bread"),
])
def test_the_filling_is_not_the_food(name: str, row: str) -> None:
    assert shelf_life.find_entry(name, "de").id == row
    assert shelf_life.is_use_by(name) is (row == "meat")


def test_filled_pasta_is_not_called_good_after_its_date() -> None:
    assert shelf_life.past_ok("Spaghetti", shelf_life.PANTRY, "de") == "dry"
    assert shelf_life.past_ok("Rindfleisch Tortellini", shelf_life.PANTRY, "de") is None


async def test_errors_carry_their_key(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    res = await _ws(hass, hass_ws_client, type="larder/estimate_delete", key="nonsense")
    error = res["error"]
    assert error["code"] == "estimate_error" and error["translation_domain"] == "larder" and error["translation_key"] == "entry_not_found"
    hass.config.language = "de"
    assert await async_error_text(hass, EstimateError("no_area")) == "Wähle zuerst einen Bereich (Lagerort), damit die Schätzung zum Ort passt."
    assert "3" in await async_error_text(hass, EstimateError("days_out_of_range", min="3", max="9"))
    assert await async_error_text(hass, larder_error("area_gone")) == "Diesen Bereich gibt es nicht mehr."
    assert await async_error_text(hass, ValueError("x")) == "x"
