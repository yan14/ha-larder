"""Tests 7.47.1: a product with nothing but a minimum stock is new when it is put away."""

from custom_components.larder.keys import product_key
from custom_components.larder.stock_data import async_get_stock
from homeassistant.core import HomeAssistant

from .test_block18 import _create
from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401


async def test_minimum_stock_alone_is_not_known(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    stock = await async_get_stock(hass)
    stock.minimums[product_key("Ketchup")] = {"name": "Ketchup", "min": 1}
    stock.minimums[product_key("Senf")] = {"name": "Senf", "min": 1}
    await _create(hass, hass_ws_client, "pack", [{"content": "Senf", "quantity": 1, "unit": "pieces"}])
    await hass.async_block_till_done()
    items = (await _ws(hass, hass_ws_client, type="larder/put_away_plan", items=[{"name": "Ketchup"}, {"name": "Senf"}]))["result"]["items"]
    assert "known" not in items[0] and items[1]["known"]
    # whatever is called known can be put away by its name
    assert (await _ws(hass, hass_ws_client, type="larder/put_away", content="Senf"))["result"]["status"] == "added"
