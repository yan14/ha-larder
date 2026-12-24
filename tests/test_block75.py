"""Tests block 75 (6.28): simpler I – only packs, notifications, batteries blueprint, watch a product."""

from datetime import timedelta
from pathlib import Path
import shutil

import pytest

from custom_components.larder.batteries import async_check
from custom_components.larder.estimate import feature_on
from custom_components.larder.stock_data import async_get_stock
from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util

from .test_block29 import _list
from .test_block70 import _battery_device
from .test_daily_summary import _notify
from .test_disposable import _ws
from .test_recipes import _options, _setup, auto_enable_custom_integrations  # noqa: F401

BLUEPRINTS = Path(__file__).parents[1] / "blueprints/automation/larder"


@pytest.fixture
async def blueprints(hass: HomeAssistant):
    target = Path(hass.config.path("blueprints/automation/larder"))
    target.mkdir(parents=True, exist_ok=True)
    for name in ("battery_alerts.yaml", "stocktake_due.yaml"):
        shutil.copy(BLUEPRINTS / name, target / name)
    yield
    shutil.rmtree(Path(hass.config.path("blueprints")), ignore_errors=True)


async def test_only_packs_switch(hass: HomeAssistant, hass_ws_client) -> None:
    entry = await _setup(hass, "AAAA")
    assert feature_on(hass, "containers")
    res = await _ws(hass, hass_ws_client, type="larder/feature_set", name="containers", on=False)
    assert res["result"]["features"]["containers"] is False
    assert not feature_on(hass, "containers")
    settings = (await _ws(hass, hass_ws_client, type="larder/settings"))["result"]
    assert settings["features"]["containers"] is False
    # the same setting as under Configure → Features
    assert hass.data["larder"]["estimator"].feature_containers is False
    assert (await _ws(hass, hass_ws_client, type="larder/feature_set", name="nonsense", on=False))["success"] is False
    await _ws(hass, hass_ws_client, type="larder/feature_set", name="containers", on=True)
    assert feature_on(hass, "containers")
    assert entry


async def test_watch_a_product_without_stock(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    todo = await _list(hass)
    entry = await _setup(hass, "AAAA")
    await _options(hass, entry, todo_entity="todo.einkaufen")
    res = await _ws(hass, hass_ws_client, type="larder/stock_min", content="Kaffee", min=2)
    coffee = next(p for p in res["result"]["products"] if p["name"] == "Kaffee")
    assert coffee["count"] == 0 and coffee["min"] == 2 and coffee["kind"] == "pack"
    assert any("Kaffee" in item for item in todo.open())
    # a household item that is not there yet
    res = await _ws(hass, hass_ws_client, type="larder/stock_min", content="Spülmaschinentabs", min=1, kind="household")
    tabs = next(p for p in res["result"]["products"] if p["name"] == "Spülmaschinentabs")
    assert tabs["kind"] == "household"
    # the kind stays when the minimum changes later
    res = await _ws(hass, hass_ws_client, type="larder/stock_min", content="Spülmaschinentabs", min=3)
    assert next(p for p in res["result"]["products"] if p["name"] == "Spülmaschinentabs")["kind"] == "household"
    stock = await async_get_stock(hass)
    assert stock.minimums["spülmaschinentabs"]["product"]["kind"] == "household"


async def test_battery_push_blueprint(hass: HomeAssistant, hass_ws_client, blueprints) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    hall = _battery_device(hass, "Bewegungsmelder Flur", 12)
    await _ws(hass, hass_ws_client, type="larder/battery_device_set", device_id=hall, battery="CR2032", count=1)
    last = (dt_util.now().date() - timedelta(days=33)).isoformat()
    await _ws(hass, hass_ws_client, type="larder/rechargeable_save", name="Kamera-Akku", interval=30, last=last)
    calls = _notify(hass, "mobile_app_yan")
    assert await async_setup_component(
        hass,
        "automation",
        {"automation": [{"id": "larder_batteries", "alias": "Batterien", "use_blueprint": {"path": "larder/battery_alerts.yaml", "input": {"notify_action": "notify.mobile_app_yan"}}}]},
    )
    await hass.async_block_till_done()
    await async_check(hass)
    await hass.async_block_till_done()
    pushes = {p["title"]: p for p in calls["mobile_app_yan"]}
    low = pushes["🔋 Batterie fast leer"]
    assert low["message"] == "Bewegungsmelder Flur: 12 % – 1 × CR2032, 0 im Vorrat"
    assert low["data"]["url"] == "/larder?batteries=1"
    assert pushes["🔌 Akku laden"]["message"] == "Kamera-Akku: seit 3 Tagen fällig"


async def test_stocktake_blueprint_push(hass: HomeAssistant, hass_ws_client, blueprints) -> None:
    from custom_components.larder.tidy import EVENT_STOCKTAKE_DUE  # noqa: PLC0415

    await _setup(hass, "AAAA")
    calls = _notify(hass, "mobile_app_yan")
    assert await async_setup_component(
        hass,
        "automation",
        {"automation": [{"id": "larder_stocktake", "alias": "Inventur", "use_blueprint": {"path": "larder/stocktake_due.yaml", "input": {"notify_action": "notify.mobile_app_yan"}}}]},
    )
    await hass.async_block_till_done()
    hass.bus.async_fire(EVENT_STOCKTAKE_DUE, {"title": "📋 Inventur der Woche", "message": "Diese Woche: Keller", "button": "Inventur starten", "url": "/larder?place=k&compartment=&stocktake=1"})
    await hass.async_block_till_done()
    (push,) = calls["mobile_app_yan"]
    assert push["title"] == "📋 Inventur der Woche" and push["data"]["url"].endswith("stocktake=1")
    assert push["data"]["actions"][0]["title"] == "Inventur starten"
