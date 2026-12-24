"""Tests Block 64 (6.13): put away fast, each to its place."""

from pathlib import Path

from custom_components.larder.household import household_category, looks_household
from custom_components.larder.place_suggest import async_suggest_place, table_storage
from custom_components.larder.stock_data import async_get_stock
from custom_components.larder.stock_view import pack_entries
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar

from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401
from .test_stock import _packs


def test_table_storage_and_household_words() -> None:
    assert table_storage("Bergbauern Butter") == ("fridge", "dairy")
    assert table_storage("Mehl")[0] == "pantry" and table_storage("Preiselbeeren")[0] == "pantry"
    assert table_storage("TK Erbsen")[0] == "freezer"
    assert table_storage("Deo Carbon") is None
    # #283: more words and brands, word start or end of a compound only
    assert household_category("Listerine Cool mint mild") == "hh_dental"
    assert household_category("Hakle Feucht") == "hh_paper"
    assert household_category("Tempo Taschentücher") == "hh_tissues"
    assert household_category("Paketklebeband") == "hh_tools"
    assert household_category("Lippenstift") == "hh_care"
    assert household_category("Video Kabel") == "hh_other"
    assert looks_household("Deo Carbon") and not looks_household("Crème fraîche") and not looks_household("Penne")


def test_no_device_registry_mapping() -> None:
    """#281: `device_registry.devices` is not used as a mapping (deprecated, ends with HA 2027.9)."""
    root = Path(__file__).parent.parent / "custom_components" / "larder"
    for path in root.glob("*.py"):
        text = path.read_text(encoding="utf-8")
        for pattern in (".devices.values()", ".devices[", ".devices.get("):
            assert pattern not in text, f"{path.name}: {pattern}"


async def test_place_group_first_opened_ignored_and_table(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    areas = ar.async_get(hass)
    fridge, pantry = areas.async_create("Kühlschrank"), areas.async_create("Vorratsschrank")
    await _packs(hass, hass_ws_client, [{"content": "Schwartau Preiselbeeren", "quantity": 1, "unit": "pieces"}], fridge.id, "Tür")
    await _packs(hass, hass_ws_client, [{"content": "Wild-Preiselbeeren", "quantity": 4, "unit": "pieces"}], pantry.id, "Marmelade")
    stock = await async_get_stock(hass)
    for name in ("Schwartau Preiselbeeren", "Wild-Preiselbeeren"):
        stock.set_group(name, "Preiselbeeren")
    # the group beats the product itself
    s = await async_suggest_place(hass, "Schwartau Preiselbeeren")
    assert (s["area_id"], s["compartment"], s["reason"], s["group"]) == (pantry.id, "Marmelade", "group", "Preiselbeeren")
    # an opened jar does not count when there is a closed one
    await _packs(hass, hass_ws_client, [{"content": "Ketchup", "quantity": 1, "unit": "pieces", "product": {"opened": "2026-11-20"}}], fridge.id, "Tür")
    await _packs(hass, hass_ws_client, [{"content": "Ketchup", "quantity": 1, "unit": "pieces"}], pantry.id, "Soßen")
    s = await async_suggest_place(hass, "Ketchup")
    assert (s["area_id"], s["compartment"], s["reason"]) == (pantry.id, "Soßen", "same")
    # nothing known: from the table (butter → the fridge area, its most used compartment)
    s = await async_suggest_place(hass, "Bergbauern Butter")
    assert (s["area_id"], s["reason"], s["storage"]) == (fridge.id, "table", "fridge")
    assert s["compartment"] == "Tür"
    # a known product scanned again goes where the group is
    res = (await _ws(hass, hass_ws_client, type="larder/put_away", content="Schwartau Preiselbeeren"))["result"]
    assert (res["status"], res["area"], res["compartment"]) == ("added", "Vorratsschrank", "Marmelade")
    assert sum(p["count"] for p in pack_entries(hass) if p["content"] == "Schwartau Preiselbeeren" and p["area_id"] == pantry.id) == 1


async def test_put_away_plan_kind_and_place(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    fridge = ar.async_get(hass).async_create("Kühlschrank")
    res = (await _ws(hass, hass_ws_client, type="larder/put_away_plan", items=[
        {"name": "Deo Carbon"}, {"name": "Butter"}, {"name": "Bodylotion", "product_type": "beauty"}, {"name": "Senf", "kind": "household"},
    ]))["result"]["items"]
    assert [(i["name"], i["kind"]) for i in res] == [("Deo Carbon", "household"), ("Butter", "pack"), ("Bodylotion", "household"), ("Senf", "household")]
    assert (res[1]["area_id"], res[1]["reason"], res[1]["storage"]) == (fridge.id, "table", "fridge")


def test_receipt_instructions_name_your_products() -> None:
    from custom_components.larder.receipt_photo import build_instructions, parse_items

    text = build_instructions("de", ["Heinz Ketchup", "Vollmilch"])
    assert "- Heinz Ketchup" in text and "Never map to a similar but" in text
    items = parse_items({"found": True, "items": [
        {"name": "Heinz Ketchup", "line": "Heinz Toma.Ket", "count": 3, "price": 1.79},
        {"name": "Heinz Ketchup", "line": "Heinz Tom.Ketch", "count": 1, "price": 4.79},
    ]})
    # different prices stay different lines; the printed text goes along
    assert [(i["name"], i["count"], i["price"], i["line"]) for i in items] == [("Heinz Ketchup", 3, 1.79, "Heinz Toma.Ket"), ("Heinz Ketchup", 1, 4.79, "Heinz Tom.Ketch")]


async def test_receipt_add_with_a_place_per_row(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    areas = ar.async_get(hass)
    fridge, pantry = areas.async_create("Kühlschrank"), areas.async_create("Vorratsschrank")
    await _packs(hass, hass_ws_client, [{"content": "Heinz Ketchup", "quantity": 1, "unit": "pieces"}], pantry.id, "Soßen")
    res = (await _ws(hass, hass_ws_client, type="larder/receipt_add", store="Edeka", items=[
        {"content": "Heinz Ketchup", "quantity": 3, "product": {"price": 1.79}},
        {"content": "Bergbauern Butter", "quantity": 3, "product": {"price": 2.59}, "kind": "pack", "area_id": fridge.id, "compartment": "Tür"},
        {"content": "Deo Carbon", "quantity": 1, "kind": "household", "area_id": None, "compartment": ""},
    ]))
    assert res["success"], res
    packs = {(p["content"], p["area_id"], p["compartment"], p["kind"]): p["count"] for p in pack_entries(hass)}
    assert packs[("Heinz Ketchup", pantry.id, "Soßen", "pack")] >= 1 and sum(v for k, v in packs.items() if k[0] == "Heinz Ketchup") == 4
    assert packs[("Bergbauern Butter", fridge.id, "Tür", "pack")] == 3
    assert packs[("Deo Carbon", None, "", "household")] == 1
