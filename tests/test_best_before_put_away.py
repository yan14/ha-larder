"""7.19.2: no invented best-before dates when putting away."""

from datetime import date, timedelta

import pytest

from custom_components.larder.shopping_photo import build_instructions, parse_items, proven
from custom_components.larder.stock_data import async_get_stock
from custom_components.larder.stock_view import pack_entries
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar
from homeassistant.util import dt as dt_util

from .test_block94 import _packs
from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401

TODAY = date(2026, 12, 22)


@pytest.mark.parametrize(
    ("iso", "text", "ok"),
    [
        ("2026-12-27", "27.12.26", True), ("2026-12-27", "MHD: 27.12.2026 14:32", True), ("2026-12-27", "27.12.", False),
        ("2027-03-05", "05.03.27", True), ("2027-05-03", "05.03.27", False), ("2026-12-29", "27.12.26", False),
        ("2027-03-31", "Ende 03/2027", True), ("2027-03-30", "03/2027", False), ("2027-03-14", "14 MAR 27", True), ("2027-04-14", "14 MAR 27", False),
        ("2028-12-22", None, False), ("2028-12-22", "", False), ("2028-12-22", "2 Jahre", False), ("2026-12-27", "271226", True), ("2026-12-28", "271226", False),
    ],
)
def test_a_date_needs_its_print(iso: str, text, ok: bool) -> None:
    assert proven(iso, text) is ok


def test_unproven_dates_are_dropped() -> None:
    items = parse_items({"found": True, "items": [
        {"name": "Milchreis", "best_before": "2028-12-22"},
        {"name": "Milch", "best_before": "2026-12-27", "best_before_text": "27.12.26"},
    ]}, TODAY)
    assert items == [{"name": "Milchreis", "count": 1}, {"name": "Milch", "count": 1, "best_before": "2026-12-27"}]
    text = build_instructions("de", ["Milchreis"])
    assert "best_before_text" in text and "Ready to eat" in text and "Never estimate" in text


async def test_photo_date_is_only_offered(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    fridge = ar.async_get(hass).async_create("Kühlschrank")
    await _packs(hass, hass_ws_client, [{"content": "Milch", "quantity": 1, "unit": "pieces", "product": {}}], fridge.id)
    when = (dt_util.now().date() + timedelta(days=6)).isoformat()
    res = (await _ws(hass, hass_ws_client, type="larder/put_away", content="Milch", best_before_read=when))["result"]
    assert res["suggest"] == {"best_before": when, "days": 6, "source": "photo"} and "date_scanned" not in res
    assert [p["best_before"] for p in pack_entries(hass)] == [None]
    row = (await _ws(hass, hass_ws_client, type="larder/put_away_recent"))["result"]["rows"][0]
    assert row["best_before"] is None and row["suggest"]["source"] == "photo"
    # new products too
    unknown = (await _ws(hass, hass_ws_client, type="larder/put_away", content="Kefir", best_before_read=when))["result"]
    assert unknown["status"] == "unknown" and unknown["best_before_read"] == when
    await _ws(hass, hass_ws_client, type="larder/create_items", kind="pack", items=[{"content": "Kefir", "quantity": 1, "unit": "pieces", "best_before_read": when}], area_id=fridge.id)
    rows = {r["content"]: r for r in (await _ws(hass, hass_ws_client, type="larder/put_away_recent"))["result"]["rows"]}
    assert rows["Kefir"]["best_before"] is None and rows["Kefir"]["suggest"]["best_before"] == when


async def test_guesses_teach_nothing(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    areas = ar.async_get(hass)
    fridge, pantry = areas.async_create("Kühlschrank"), areas.async_create("Vorratskammer")
    await _packs(hass, hass_ws_client, [{"content": "Milchreis", "quantity": 1, "unit": "pieces", "product": {}}], fridge.id)
    stock = await async_get_stock(hass)
    row = (await _ws(hass, hass_ws_client, type="larder/put_away_recent"))["result"]["rows"][0]
    day = (dt_util.now().date() + timedelta(days=3)).isoformat()
    await _ws(hass, hass_ws_client, type="larder/put_away_save", rows=[{"device_id": row["device_id"], "added": 1, "best_before": day, "guessed": True}])
    assert stock.buy_days == {} and pack_entries(hass)[0]["best_before"] == day
    await _ws(hass, hass_ws_client, type="larder/shopping_details", device_id=row["device_id"], added=1, best_before=day, guessed=True)
    assert stock.buy_days == {}
    # dry rice bought before (two years) says nothing about the cup in the fridge, but does for the pantry
    stock.learn_buy_days("Milchreis", 730)
    await _packs(hass, hass_ws_client, [{"content": "Milchreis", "quantity": 1, "unit": "pieces", "product": {}}], fridge.id)
    await _packs(hass, hass_ws_client, [{"content": "Milchreis", "quantity": 1, "unit": "pieces", "product": {}}], pantry.id)
    rows = {r["area"]: r for r in (await _ws(hass, hass_ws_client, type="larder/put_away_recent"))["result"]["rows"] if not r["best_before"]}
    assert rows["Kühlschrank"]["suggest"]["source"] == "table" and rows["Kühlschrank"]["suggest"]["days"] <= 7
    assert rows["Vorratskammer"]["suggest"]["days"] == 730
    # purchases that contradict each other: no suggestion from them
    stock.learn_buy_days("Milchreis", 9)
    assert stock.typical_buy_days("Milchreis") is None
    stock.buy_days["milch"] = [6, 9, 12]
    assert stock.typical_buy_days("Milch") == 9


async def test_toilet_paper_is_not_frozen(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    areas = ar.async_get(hass)
    freezer = areas.async_create("Gefrierschrank")
    await _packs(hass, hass_ws_client, [{"content": "TK Pizza", "quantity": 1, "unit": "pieces", "product": {}}], freezer.id)

    async def ask(content: str, **extra) -> dict:
        return (await _ws(hass, hass_ws_client, type="larder/place_suggest", content=content, area_id=freezer.id, **extra))["result"]

    # no place for household items known: the freezer of last time is taken out
    assert await ask("Klopapier Traumweich", remembered=True) == {"suggestion": None, "clear_area": True, "household": True}
    assert (await ask("Mehl", remembered=True)).get("clear_area") is True
    # by the name of the area, then where the other household items are
    bath, shed = areas.async_create("Badezimmer"), areas.async_create("Abstellraum")
    assert (await ask("Klopapier Traumweich", remembered=True))["suggestion"] == {"area_id": bath.id, "compartment": "", "reason": "household"}
    await _ws(hass, hass_ws_client, type="larder/create_items", kind="household", items=[{"content": "Zewa", "quantity": 1, "unit": "pieces"}], area_id=shed.id, compartment="Regal")
    assert (await ask("Klopapier Traumweich", remembered=True))["suggestion"] == {"area_id": shed.id, "compartment": "Regal", "reason": "household"}
    # frozen or unknown things keep the remembered freezer; a chosen area is never changed
    for name in ("TK Erbsen", "Eiscreme Vanille", "Zaubertrank", "Butter"):
        res = await ask(name, remembered=True)
        assert not res.get("clear_area") and (res["suggestion"] or {"area_id": freezer.id})["area_id"] == freezer.id, name
        assert "household" not in res
    assert (await ask("Klopapier Traumweich"))["suggestion"] is None
