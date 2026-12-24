"""7.23.2: packs counted in g / ml are never merged into pieces, and their full size is never guessed."""

from custom_components.larder.stock_view import pack_entries
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar

from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401
from .test_stock import _packs


async def _two(hass, ws):
    await _setup(hass, "AAAA")
    a, b = (ar.async_get(hass).async_create(n) for n in ("Keller", "Bar"))
    for area in (a, b):
        await _packs(hass, ws, [{"content": "Tabak", "quantity": 200, "unit": "grams"}], area.id)
    return a, b


def _amounts(hass):
    return sorted((p["count"], (p.get("measured") or {}).get("amount")) for p in pack_entries(hass) if p["content"] == "Tabak")


async def test_move_keeps_the_grams(hass: HomeAssistant, hass_ws_client) -> None:
    a, b = await _two(hass, hass_ws_client)
    device = next(p["device_id"] for p in pack_entries(hass) if p["area_id"] == a.id)
    assert (await _ws(hass, hass_ws_client, type="larder/pack_move", device_id=device, count=1, area_id=b.id))["success"]
    assert _amounts(hass) == [(1, 200), (1, 200)] and {p["area_id"] for p in pack_entries(hass)} == {b.id}


async def test_put_away_is_a_pack_of_its_own(hass: HomeAssistant, hass_ws_client) -> None:
    await _two(hass, hass_ws_client)
    await hass.services.async_call("larder", "take", {"product": "Tabak", "grams": 50}, blocking=True, return_response=True)
    res = await _ws(hass, hass_ws_client, type="larder/put_away", content="Tabak")
    assert res["result"]["status"] == "added"
    assert _amounts(hass) == [(1, 150), (1, 200), (1, 200)]
    assert all(p["start_amount"] == 200 for p in pack_entries(hass))
