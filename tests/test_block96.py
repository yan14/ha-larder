"""7.11 (Block 96, #378–#382): offers, coupons and receipts from other integrations."""

from datetime import date, timedelta

from custom_components.larder import offers as offers_mod
from custom_components.larder.estimate import async_get_estimator
from custom_components.larder.offers import (
    best_offer,
    matches,
    offer_text,
    price_of,
    read_coupons,
    read_offers,
    shop_of,
    stock_up,
)
from custom_components.larder.stock_data import async_get_stock
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar
from homeassistant.util import dt as dt_util

from .test_block29 import _list
from .test_disposable import _ws
from .test_recipes import _options, _setup, auto_enable_custom_integrations  # noqa: F401
from .test_stock import _packs

SOON = (dt_util.now().date() + timedelta(days=5)).isoformat()
REWE = [
    {"title": "Kerrygold Süßrahmbutter 250 g", "price": "1,79 €", "regular_price": 2.49, "category": "Kühlung", "valid_until": SOON},
    {"title": "Milka Milchschokolade", "price": 0.99, "category": "Süßes & Salziges"},
    {"title": "Barilla Spaghetti", "discount_price": "0.89", "old_price": "1.49"},
    {"title": "Abgelaufen Butter", "price": 0.5, "valid_until": "2020-01-01"},
]
LIDL = {"offers": [{"name": "Butter", "price": 1.59, "brand": "Milsani"}], "friendly_name": "Lidl Angebote"}


def _sensors(hass: HomeAssistant) -> None:
    hass.states.async_set("sensor.rewe_440421", "4", {"discounts": REWE, "friendly_name": "REWE Angebote"})
    hass.states.async_set("sensor.lidl_offers", "1", LIDL)
    hass.states.async_set("sensor.lidl_coupons", "2", {"coupons": [
        {"title": "10 % auf Obst", "description": "ab 5 €", "valid_until": SOON, "activated": False},
        {"title": "2 € Rabatt", "valid_to": SOON, "is_activated": True},
    ], "friendly_name": "Lidl Plus Coupons"})


def test_reading_and_matching(hass: HomeAssistant) -> None:
    _sensors(hass)
    hass.states.async_set("sensor.gone", "unavailable", {"offers": REWE})
    found = read_offers(hass, ["sensor.rewe_440421", "sensor.lidl_offers", "sensor.gone", "sensor.missing"])
    assert [o["title"] for o in found] == ["Kerrygold Süßrahmbutter 250 g", "Milka Milchschokolade", "Barilla Spaghetti", "Butter"]
    assert found[0] == {"title": "Kerrygold Süßrahmbutter 250 g", "shop": "REWE", "entity_id": "sensor.rewe_440421", "price": 1.79,
                        "regular": 2.49, "valid_until": SOON, "category": "Kühlung"}
    assert found[2]["price"] == 0.89 and found[2]["regular"] == 1.49 and found[3]["shop"] == "Lidl" and found[3]["brand"] == "Milsani"
    assert price_of("€ 1.49") == 1.49 and price_of("-30%") is None and price_of(0) is None
    # conservative: words or the end of a compound, never the start
    assert matches("Butter", found[0]) and matches("Spaghetti", found[2]) and not matches("Milch", found[1])
    assert matches("Schokolade", found[1]) and not matches("Pasta", found[2]) and not matches("ab", found[0])
    assert best_offer("Butter", found)["shop"] == "Lidl"  # the cheapest
    assert best_offer("Butter", found, {"lidl|butter"})["shop"] == "REWE"  # dismissed
    assert offer_text(found[0], "de") == "🏷 bei REWE 1,79 € statt 2,49 €" and offer_text(found[0], "en") == "🏷 at REWE €1.79 instead of €2.49"
    coupons = read_coupons(hass, ["sensor.lidl_coupons"], "Lidl")
    assert [c["title"] for c in coupons] == ["2 € Rabatt", "10 % auf Obst"] and coupons[0]["activated"] is True
    assert read_coupons(hass, ["sensor.lidl_coupons"], "Rewe") == []
    hass.states.async_set("sensor.x", "1", {"store": "Edeka Center", "offers": []})
    assert shop_of(hass.states.get("sensor.x")) == "Edeka Center"


def test_stock_up_hint() -> None:
    today = date(2026, 12, 16)
    assert stock_up({"usage": {"per_week": 0.5}, "earliest": "2027-06-01"}, today) == {"amount": 7, "months": 3}
    assert stock_up({"usage": {"per_week": 0.5}, "earliest": "2027-01-10"}, today) is None  # keeps too short
    assert stock_up({"usage": None, "earliest": "2027-06-01"}, today) is None


async def test_shopping_list_stock_and_push(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _list(hass)
    entry = await _setup(hass, "AAAA")
    await _options(hass, entry, todo_entity="todo.einkaufen")
    _sensors(hass)
    assert (await _ws(hass, hass_ws_client, type="larder/offers"))["result"] == {"configured": False, "offers": 0, "matches": []}
    await (await async_get_estimator(hass)).async_update_settings({"offer_sensors": ["sensor.rewe_440421", "sensor.lidl_offers"], "coupon_sensors": ["sensor.lidl_coupons"]})
    pantry = ar.async_get(hass).async_create("Vorrat")
    await _packs(hass, hass_ws_client, [{"content": "Spaghetti", "quantity": 1, "unit": "pieces"}], pantry.id, "")
    stock = await async_get_stock(hass)
    stock.minimums["spaghetti"] = {"name": "Spaghetti", "min": 3}
    await hass.services.async_call("todo", "add_item", {"entity_id": "todo.einkaufen", "item": "Butter"}, blocking=True)
    await hass.services.async_call("todo", "add_item", {"entity_id": "todo.einkaufen", "item": "Milch"}, blocking=True)
    view = (await _ws(hass, hass_ws_client, type="larder/shopping_mode"))["result"]
    by = {i["summary"]: i for i in view["items"]}
    assert by["Butter"]["offer"]["shop"] == "Lidl" and "offer" not in by["Milch"] and view["offers"] == 4
    res = (await _ws(hass, hass_ws_client, type="larder/offers"))["result"]
    assert [(m["name"], m["reason"]) for m in res["matches"]] == [("Butter", "list"), ("Spaghetti", "low")]
    # dismissed for this product: the next cheapest
    await _ws(hass, hass_ws_client, type="larder/offer_dismiss", product="Butter", shop="Lidl", title="Butter")
    view = (await _ws(hass, hass_ws_client, type="larder/shopping_mode"))["result"]
    assert next(i for i in view["items"] if i["summary"] == "Butter")["offer"]["shop"] == "REWE"
    # the push: each product once a week
    push = await hass.services.async_call("larder", "get_offers", {"only_new": True}, blocking=True, return_response=True)
    assert push["count"] == 2 and push["url"] == "/larder?view=shopping" and push["title"] == "Larder: Angebote"
    assert "Butter: 🏷 bei REWE 1,79 € statt 2,49 €" in push["summary"] and "Spaghetti: 🏷 bei REWE 0,89 € statt 1,49 € – nur noch 1 da" in push["summary"]
    assert (await hass.services.async_call("larder", "get_offers", {"only_new": True}, blocking=True, return_response=True))["count"] == 0
    assert (await hass.services.async_call("larder", "get_offers", {}, blocking=True, return_response=True))["count"] == 2
    one = await hass.services.async_call("larder", "get_offers", {"product": "Schokolade"}, blocking=True, return_response=True)
    assert one["count"] == 1 and "Milka" in one["summary"] and "REWE" in one["speech"]
    # by voice
    answer = await hass.services.async_call("larder", "voice", {"intent": "offers_needed", "language": "de"}, blocking=True, return_response=True)
    assert "Butter ist diese Woche bei REWE im Angebot für 1,79 Euro" in answer["speech"]
    answer = await hass.services.async_call("larder", "voice", {"intent": "offer_for", "language": "de", "product": "Käse"}, blocking=True, return_response=True)
    assert answer["speech"] == "Käse ist gerade nicht im Angebot."
    # coupons at the checkout
    res = (await _ws(hass, hass_ws_client, type="larder/checkout", store="Lidl"))["result"]
    assert [c["title"] for c in res["coupons"]] == ["2 € Rabatt", "10 % auf Obst"]


async def test_new_receipt(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    events = []
    hass.bus.async_listen("larder_receipt_detected", lambda e: events.append(e.data))
    hass.states.async_set("sensor.lidl_last_receipt", "2026-12-10", {"total": "18,20 €", "friendly_name": "Lidl Plus letzter Einkauf"})
    await (await async_get_estimator(hass)).async_update_settings({"receipt_sensors": ["sensor.lidl_last_receipt"]})
    await offers_mod.async_setup_offers(hass)
    await hass.async_block_till_done()
    assert events == []  # the first reading is no new purchase
    hass.states.async_set("sensor.lidl_last_receipt", "2026-12-16", {"total": "23,40 €", "friendly_name": "Lidl Plus letzter Einkauf"})
    await hass.async_block_till_done()
    assert events == [{"entity_id": "sensor.lidl_last_receipt", "shop": "Lidl", "total": 23.4}]
    from homeassistant.components.persistent_notification import _async_get_or_create_notifications  # noqa: PLC0415

    note = _async_get_or_create_notifications(hass)["larder_receipt_sensor.lidl_last_receipt"]
    assert note["message"].startswith("Lidl-Einkauf 23,40 € – jetzt einräumen?") and "/larder?putaway=1" in note["message"]
    hass.states.async_set("sensor.lidl_last_receipt", "unavailable", {})
    await hass.async_block_till_done()
    hass.states.async_set("sensor.lidl_last_receipt", "2026-12-16", {"total": "23,40 €", "friendly_name": "Lidl Plus letzter Einkauf"})
    await hass.async_block_till_done()
    assert len(events) == 1  # back from unavailable: the same receipt


async def test_offers_only_with_sensors(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    res = await hass.services.async_call("larder", "get_offers", {}, blocking=True, return_response=True)
    assert res["configured"] is False and res["count"] == 0
