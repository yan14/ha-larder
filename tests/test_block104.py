"""7.19 (Block 104): log for every area (#431), forecast by amount (#432), cost of a dish (#433), spending (#336), budget (#114)."""

from datetime import date, timedelta
from pathlib import Path
import time

import pytest
import yaml

from custom_components.larder.const import DATA_STOCK
from custom_components.larder.consumption import forecast_amount
from custom_components.larder.estimate import async_get_estimator
from custom_components.larder.keys import product_key
from custom_components.larder.leisure_log import LeisureLog, async_get_leisure_log
from custom_components.larder.recipe_book import async_get_recipe_book
from custom_components.larder.spending import async_month_value, async_spending, overview
from custom_components.larder.stock_data import async_get_stock
from custom_components.larder.stock_view import pack_entries, stock_overview
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .test_block94 import _leisure, _packs
from .test_block101 import MINT, _call, _settle
from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401

FLOUR = {"content": "Mehl", "quantity": 2, "unit": "pieces", "product": {"brand": "Aurora", "package": "1 kg", "price": 1.2}}


async def test_log_covers_every_area(hass: HomeAssistant, hass_ws_client) -> None:
    await _leisure(hass, hass_ws_client)
    await _packs(hass, hass_ws_client, [FLOUR], None)
    await _settle(hass)
    log = await async_get_leisure_log(hass)
    res = await _call(hass, "take", product="Mehl", amount=1)
    await _call(hass, "take", product=MINT, grams=10)
    await _settle(hass)
    assert [(e["product"], e["packs"]) for e in log.entries] == [("Mehl", 1), (MINT, 0)]
    assert log.entries[0]["used"] == [1000, "g"] and "note" not in log.entries[0]
    # the public interface still only knows Genuss / Hobby and has the same fields
    history = await _call(hass, "get_history")
    assert [e["product"] for e in history["entries"]] == [MINT] and not {"used", "kind", "id"} & set(history["entries"][0])
    # undone: gone from the log, takes and purchases alike
    await _call(hass, "undo", undo_id=res["undo_id"])
    assert [e["product"] for e in log.entries] == [MINT]
    assert [(b["product"], b["packs"], b.get("price")) for b in log.buys] == [("Minztee", 1, None), ("Mehl", 2, 1.2)]  # nothing of Genuss / Hobby


async def test_first_start_takes_over(hass: HomeAssistant, hass_ws_client, hass_storage) -> None:
    """The log of 7.16 stays, the journal adds the other areas once."""
    await _leisure(hass, hass_ws_client)
    await _packs(hass, hass_ws_client, [FLOUR], None)
    await _call(hass, "take", product="Mehl", amount=1)
    await _call(hass, "take", product=MINT, grams=10)
    await _settle(hass)
    log = await async_get_leisure_log(hass)
    old = [e for e in log.entries if e["product"] == MINT]
    hass_storage["larder.leisure_log"] = {"version": 1, "minor_version": 1, "key": "larder.leisure_log", "data": {"entries": old}}
    hass.data["larder"].pop("leisure_log")
    fresh = await async_get_leisure_log(hass)
    assert sorted(e["product"] for e in fresh.entries) == sorted(["Mehl", MINT]) and fresh.all_areas
    assert [b["product"] for b in fresh.buys] == ["Minztee", "Mehl"]


async def test_log_is_fast_with_many_entries(hass: HomeAssistant) -> None:
    log = LeisureLog(hass)
    now = dt_util.now()
    log.entries = [
        {"id": str(i), "ts": (now - timedelta(minutes=30 * i)).isoformat(), "product": f"Produkt {i % 300}", "outcome": "eaten", "kind": "pack", "packs": 0, "used": [100, "g"]}
        for i in range(25000)
    ]
    start = time.perf_counter()
    log.save()
    assert len(log.entries) == 20000
    size = {"amount": 1000, "unit": "g"}
    for i in range(300):
        assert forecast_amount(log.uses(product_key(f"Produkt {i}")), 500, size)["amount_per_week"] > 0
    assert time.perf_counter() - start < 3
    log._store._async_cleanup_delay_listener()  # nothing to write in the test


def _uses(*rows):
    today = dt_util.now()
    return [{"ts": (today - timedelta(days=d)).isoformat(), **r} for d, r in rows]


def test_forecast_amount() -> None:
    size = {"amount": 1000, "unit": "g"}
    uses = _uses(*[(d, {"used": [150, "g"]}) for d in range(0, 28, 2)])
    got = forecast_amount(uses, 900, size)
    assert 500 <= got["amount_per_week"] <= 560 and 11 <= got["lasts_days"] <= 13 and got["amount_unit"] == "g"
    assert got["per_week"] == pytest.approx(got["amount_per_week"] / 1000, abs=0.01) and got["takes"] == 14
    # whole packs count with their size; unknown amounts, another unit, no size or too few takes: counted in packs as before
    assert forecast_amount(_uses((1, {"packs": 1}), (8, {"packs": 1}), (15, {"packs": 1})), 1000, size)["amount_per_week"] > 1000
    assert forecast_amount([*uses, *_uses((1, {"packs": 0}))], 900, size) is None
    assert forecast_amount(_uses(*[(d, {"used": [1, "ml"]}) for d in range(5)]), 900, size) is None
    assert forecast_amount(uses, 900, {"amount": 10, "unit": "pcs"}) is None and forecast_amount(uses, 900, None) is None
    assert forecast_amount(uses[:2], 900, size) is None and forecast_amount([], 900, size) is None


async def test_usage_by_amount_in_the_stock(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    await _packs(hass, hass_ws_client, [FLOUR], None)
    await _settle(hass)
    stock = await async_get_stock(hass)
    log = await async_get_leisure_log(hass)
    log.entries = [{**u, "id": str(i), "product": "Mehl", "kind": "pack", "outcome": "eaten"} for i, u in enumerate(_uses(*[(d, {"used": [300, "g"], "packs": 0}) for d in (1, 5, 9, 13)]))]
    log.save()
    row = next(p for p in stock_overview(hass, stock.minimums, stock) if p["name"] == "Mehl")
    assert row["usage"]["amount_per_week"] > 400 and row["usage"]["lasts_days"] < 40 and row["amount"] == 2000
    assert row["suggested_min"] == 1 and row["suggested_min_amount"] % 10 == 0 and row["suggested_min_amount"] > 400
    assert stock.usage("Mehl", "1 kg")["per_week"] == row["usage"]["per_week"]


def _buy(day: str, product: str, packs: float = 1, price: float | None = 2.0, kind: str = "pack", **extra):
    return {"id": day + product, "ts": f"{day}T12:00:00+00:00", "product": product, "kind": kind, "packs": packs, **({"price": price} if price else {}), **extra}


def test_overview() -> None:
    buys = [
        _buy("2026-12-02", "Milch", 2, 1.5), _buy("2026-12-03", "Brot", 1, 3), _buy("2026-12-05", "Klopapier", 0.5, 6, "household"),
        _buy("2026-12-06", "Unbekannt", price=None), _buy("2026-12-07", "Butter", price=None),
        _buy("2026-11-05", "Milch", 1, 1.5), _buy("2026-11-28", "Milch", 4, 1.5), _buy("2025-01-05", "Milch"),
    ]
    data = overview(buys, {"butter": {"price": 2.5, "source": "openprices"}}, lambda n, _k: "bread" if n == "Brot" else "dairy", date(2026, 12, 10), 6, 20)
    assert data["month"] == {"month": "2026-12", "food": 8.5, "household": 3.0, "unpriced": 1, "total": 11.5}
    assert data["previous"]["total"] == 7.5 and data["previous_same_day"] == 1.5 and data["estimated"] is True
    assert data["sections"] == [{"section": "dairy", "value": 5.5, "before": 7.5}, {"section": "bread", "value": 3, "before": 0}]
    assert data["budget"] == {"amount": 20, "spent": 11.5, "left": 8.5, "percent": 58, "level": "ok"}
    assert [m["month"] for m in data["months"]] == ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"]
    assert overview([], {}, None, date(2026, 1, 5), 2)["previous"]["month"] == "2025-12"
    assert overview([], {}, None, date(2026, 1, 5), 2)["budget"] is None


async def test_spending_and_budget(hass: HomeAssistant, hass_ws_client) -> None:
    told = []
    hass.bus.async_listen("larder_budget", lambda e: told.append((e.data["level"], e.data["spent"])))
    humidor, _bar = await _leisure(hass, hass_ws_client)
    estimator = await async_get_estimator(hass)
    await estimator.async_update_settings({"monthly_budget": 10})
    await _packs(hass, hass_ws_client, [{"content": "Reis", "quantity": 2, "unit": "pieces", "product": {"price": 2}}], None)
    await _packs(hass, hass_ws_client, [{"content": "Zigarre", "quantity": 1, "unit": "pieces", "product": {"price": 50}}], humidor.id)
    await _settle(hass)
    data = (await _ws(hass, hass_ws_client, type="larder/spending"))["result"]
    assert data["month"]["total"] == 4 and data["budget"]["percent"] == 40  # nothing about the humidor
    assert (await async_month_value(hass))[0] == 4 and told == []
    await _packs(hass, hass_ws_client, [{"content": "Öl", "quantity": 1, "unit": "pieces", "product": {"price": 4.5}}], None)
    await _settle(hass)
    for _ in range(2):
        value, attrs = await async_month_value(hass)
    await hass.async_block_till_done()
    assert value == 8.5 and attrs["budget_left"] == 1.5 and told == [(80, 8.5)]  # once
    await _packs(hass, hass_ws_client, [{"content": "Wein", "quantity": 1, "unit": "pieces", "product": {"price": 7}}], None)
    await _settle(hass)
    await async_month_value(hass)
    await hass.async_block_till_done()
    assert told == [(80, 8.5), (100, 15.5)]
    month = dt_util.now().strftime("%Y-%m")
    report = await _call(hass, "get_monthly_report", month=month)
    assert report["spent"] == 15.5 and "🛒" in report["summary"]
    assert (await _call(hass, "get_statistics"))["spending"]["month"]["total"] == 15.5
    # prices switched off: no money anywhere
    await estimator.async_update_settings({"feature_prices": False})
    assert await async_spending(hass) is None and (await async_month_value(hass)) == (None, {})
    assert "spent" not in await _call(hass, "get_monthly_report", month=month) and "spending" not in await _call(hass, "get_statistics")


async def test_what_a_dish_really_cost(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    await _packs(hass, hass_ws_client, [FLOUR, {"content": "Hefe", "quantity": 3, "unit": "pieces", "product": {"price": 0.3}}], None)
    await _packs(hass, hass_ws_client, [{"content": "Tomaten", "quantity": 2, "unit": "pieces", "product": {}}], None)
    await _settle(hass)
    ids = {p["content"]: p["device_id"] for p in pack_entries(hass)}
    book = await async_get_recipe_book(hass)
    rid = (await book.async_save(title="Pizza", ingredients=["Für den Teig:", "500 g Mehl", "Hefe", "Salz"], steps=["Backen"]))["id"]
    # half a pack of flour and one yeast
    res = (await _ws(hass, hass_ws_client, type="larder/cook_done", device_ids=[ids["Mehl"], ids["Hefe"]], grams={ids["Mehl"]: 500}, recipe_id=rid, servings=3))["result"]
    assert res["cost"]["total"] == 0.9 and res["cost"]["unpriced"] == 0
    entry = book.get(rid)["cooked"][0]
    assert (entry["cost"], entry["cost_exact"], entry["cost_per_serving"]) == (0.9, True, 0.3)
    # an ingredient without a price, one not booked: at least
    rid = (await book.async_save(title="Pasta", ingredients=["Tomaten", "Hefe"], steps=["Kochen"]))["id"]
    ids = {p["content"]: p["device_id"] for p in pack_entries(hass)}
    await _ws(hass, hass_ws_client, type="larder/cook_done", device_ids=[ids["Tomaten"], ids["Hefe"]], recipe_id=rid)
    assert (book.get(rid)["cooked"][0]["cost"], book.get(rid)["cooked"][0]["cost_exact"]) == (0.3, False)
    await _ws(hass, hass_ws_client, type="larder/cook_done", device_ids=[], recipe_id=rid)
    assert "cost" not in book.get(rid)["cooked"][0]
    assert hass.data["larder"][DATA_STOCK] is not None


def test_budget_blueprint() -> None:
    class Loader(yaml.SafeLoader):
        pass

    Loader.add_constructor("!input", lambda loader, node: {"!input": loader.construct_scalar(node)})
    path = Path(__file__).parent.parent / "blueprints" / "automation" / "larder" / "budget.yaml"
    data = yaml.load(path.read_text(encoding="utf-8"), Loader)  # noqa: S506 - own file, safe loader
    assert data["triggers"][0]["event_type"] == "larder_budget" and data["blueprint"]["source_url"].endswith("/budget.yaml")
