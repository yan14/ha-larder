"""Tests block 59 (6.20): shopping together – templates, "I am going shopping", reminder at the store, quick access."""

from pathlib import Path
import shutil

import pytest

from custom_components.larder.nfc import EVENT_SHORTCUT_SCANNED, async_get_nfc
from custom_components.larder.stock_data import async_get_stock
from custom_components.larder.together import EVENT_SHOPPING_STARTED
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr
from homeassistant.setup import async_setup_component

from .test_block29 import _list
from .test_daily_summary import _notify
from .test_disposable import _ws
from .test_recipes import _options, _setup, auto_enable_custom_integrations  # noqa: F401

BLUEPRINTS = Path(__file__).parents[1] / "blueprints/automation/larder"


@pytest.fixture
async def blueprints(hass: HomeAssistant):
    target = Path(hass.config.path("blueprints/automation/larder"))
    target.mkdir(parents=True, exist_ok=True)
    for name in ("shopping_started.yaml", "store_reminder.yaml"):
        shutil.copy(BLUEPRINTS / name, target / name)
    yield
    shutil.rmtree(Path(hass.config.path("blueprints")), ignore_errors=True)


async def test_templates(hass: HomeAssistant, hass_ws_client) -> None:
    todo = await _list(hass)
    entry = await _setup(hass, "AAAA")
    await _options(hass, entry, todo_entity="todo.einkaufen")
    res = await _ws(hass, hass_ws_client, type="larder/shopping_template_save", name=" Grillen ", items=["Würstchen", "Senf", "", "Senf", "Grillkohle"])
    key = res["result"]["key"]
    assert res["result"]["templates"] == [{"key": key, "name": "Grillen", "items": ["Würstchen", "Senf", "Grillkohle"]}]
    await hass.services.async_call("todo", "add_item", {"entity_id": "todo.einkaufen", "item": "Senf"}, blocking=True)
    res = await _ws(hass, hass_ws_client, type="larder/shopping_template_apply", key=key)
    assert res["result"]["added"] == ["Würstchen", "Grillkohle"] and res["result"]["already"] == ["Senf"]
    assert sorted(todo.open()) == ["Grillkohle", "Senf", "Würstchen"]
    # nothing twice when applied again
    res = await _ws(hass, hass_ws_client, type="larder/shopping_template_apply", key=key)
    assert res["result"]["added"] == []
    # rename keeps it, empty is refused, delete
    res = await _ws(hass, hass_ws_client, type="larder/shopping_template_save", key=key, name="Grillabend", items=["Würstchen"])
    assert [t["name"] for t in res["result"]["templates"]] == ["Grillabend"]
    assert (await _ws(hass, hass_ws_client, type="larder/shopping_template_save", name="Leer", items=[" "]))["error"]["code"] == "empty"
    stock = await async_get_stock(hass)
    assert list(stock.shopping_templates.values()) == [{"name": "Grillabend", "items": ["Würstchen"]}]
    res = await _ws(hass, hass_ws_client, type="larder/shopping_template_delete", key=res["result"]["key"])
    assert res["result"]["templates"] == []
    assert (await _ws(hass, hass_ws_client, type="larder/shopping_template_apply", key="gibtsnicht"))["error"]["code"] == "not_found"


async def test_shopping_started_and_blueprint(hass: HomeAssistant, hass_ws_client, hass_admin_user, blueprints) -> None:
    hass.config.language = "de"
    await _list(hass)
    entry = await _setup(hass, "AAAA")
    await _options(hass, entry, todo_entity="todo.einkaufen")
    await hass.services.async_call("todo", "add_item", {"entity_id": "todo.einkaufen", "item": "Milch"}, blocking=True)
    assert await async_setup_component(hass, "person", {})
    hass.states.async_set("person.yan", "home", {"user_id": hass_admin_user.id})
    hass.states.async_set("person.anna", "home", {"user_id": "anna-id"})
    calls = _notify(hass, "mobile_app_yan", "mobile_app_anna")
    assert await async_setup_component(
        hass,
        "automation",
        {"automation": [
            {"id": f"larder_started_{who}", "alias": f"Started {who}", "use_blueprint": {"path": "larder/shopping_started.yaml", "input": {
                "person": f"person.{who}", "notify_action": f"notify.mobile_app_{who}"}}}
            for who in ("yan", "anna")
        ]},
    )
    await hass.async_block_till_done()
    events = []
    hass.bus.async_listen(EVENT_SHOPPING_STARTED, events.append)
    res = await _ws(hass, hass_ws_client, type="larder/shopping_started", store="Rewe")
    await hass.async_block_till_done()
    data = res["result"]
    assert data["user_id"] == hass_admin_user.id and data["store"] == "Rewe" and data["open"] == 1
    assert data["message"].endswith("ist bei Rewe – fehlt noch was?") and data["url"] == "/larder?view=shopping"
    assert events and events[0].data["user_id"] == hass_admin_user.id
    # only the others are asked
    assert calls["mobile_app_yan"] == []
    (push,) = calls["mobile_app_anna"]
    assert push["title"] == "🛒 Einkauf" and push["data"]["url"] == "/larder?view=shopping"


async def test_reminder_at_the_store(hass: HomeAssistant, hass_ws_client, blueprints) -> None:
    hass.config.language = "en"
    await _list(hass)
    entry = await _setup(hass, "AAAA")
    await _options(hass, entry, todo_entity="todo.einkaufen")
    await _ws(hass, hass_ws_client, type="larder/store_save", name="Rewe")
    # empty list: nothing open, no push
    res = await hass.services.async_call("larder", "get_shopping_list", {"store": "Rewe"}, blocking=True, return_response=True)
    assert res["count"] == 0 and res["message"] == "Nothing open."
    for item in ("Bananas", "Milk"):
        await hass.services.async_call("todo", "add_item", {"entity_id": "todo.einkaufen", "item": item}, blocking=True)
    res = await hass.services.async_call("larder", "get_shopping_list", {"store": "Rewe"}, blocking=True, return_response=True)
    assert res["count"] == 2 and res["title"] == "🛒 Rewe" and res["message"] == "2 open: Bananas, Milk"
    assert [i["section"] for i in res["items"]] == ["produce", "fridge"]

    assert await async_setup_component(hass, "zone", {"zone": [{"name": "Rewe", "latitude": 48.35, "longitude": 10.9, "radius": 100}]})
    hass.states.async_set("person.yan", "not_home", {"latitude": 48.0, "longitude": 10.0})
    calls = _notify(hass, "mobile_app_yan")
    assert await async_setup_component(
        hass,
        "automation",
        {"automation": {"id": "larder_store", "alias": "Store", "use_blueprint": {"path": "larder/store_reminder.yaml", "input": {
            "person": ["person.yan"], "zone": "zone.rewe", "notify_action": "notify.mobile_app_yan"}}}},
    )
    await hass.async_block_till_done()
    hass.states.async_set("person.yan", "Rewe", {"latitude": 48.35, "longitude": 10.9})
    await hass.async_block_till_done()
    (push,) = calls["mobile_app_yan"]
    assert push["title"] == "🛒 Rewe" and "Bananas, Milk" in push["message"]


async def test_shortcut_tag(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    res = await _ws(hass, hass_ws_client, type="larder/tag_shortcut", tag_id="kuehlschrank", action="putaway")
    assert res["result"]["shortcuts"] == {"kuehlschrank": "putaway"}
    assert (await _ws(hass, hass_ws_client, type="larder/tag_shortcut", tag_id="x", action="explode"))["success"] is False
    nfc = await async_get_nfc(hass)
    assert nfc.is_known("kuehlschrank")
    # the scanning phone gets a push that opens put away
    config = await _setup(hass, "BBBB")
    phone = dr.async_get(hass).async_get_or_create(config_entry_id=config.entry_id, identifiers={("mobile_app", "p1")}, name="Yan iPhone")
    calls = _notify(hass, "mobile_app_yan_iphone")
    events = []
    hass.bus.async_listen(EVENT_SHORTCUT_SCANNED, events.append)
    hass.bus.async_fire("tag_scanned", {"tag_id": "kuehlschrank", "device_id": phone.id})
    await hass.async_block_till_done()
    (push,) = calls["mobile_app_yan_iphone"]
    assert push["title"] == "Larder · 📥 Einräumen" and push["data"]["url"] == "/larder?scan=putaway"
    assert events[0].data["action"] == "putaway"
    # kept across a restart, removed again
    await nfc.async_load()
    assert nfc.shortcuts == {"kuehlschrank": "putaway"}
    res = await _ws(hass, hass_ws_client, type="larder/tag_shortcut", tag_id="kuehlschrank", action=None)
    assert res["result"]["shortcuts"] == {}
    assert (await _ws(hass, hass_ws_client, type="larder/tag_shortcuts"))["result"] == {"shortcuts": {}}
