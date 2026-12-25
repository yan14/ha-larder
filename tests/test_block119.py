"""Tests Block 119 (7.34, #266/#106): appliances and warranties."""

import base64
from datetime import date, timedelta
from pathlib import Path
import shutil

import pytest

from custom_components.larder.appliances import add_months, async_get_appliances, warranty_end
from custom_components.larder.calendar import async_events
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util

from .test_daily_summary import _at, _notify
from .test_disposable import _ws
from .test_recipes import _options, _setup, auto_enable_custom_integrations  # noqa: F401

JPEG = "data:image/jpeg;base64," + base64.b64encode(b"\xff\xd8\xff" + b"x" * 700_000).decode()
BLUEPRINT = Path(__file__).parents[1] / "blueprints/automation/larder/warranty_reminder.yaml"


@pytest.fixture(autouse=True)
def config_dir(hass: HomeAssistant, tmp_path):
    hass.config.config_dir = str(tmp_path)


def _in(days: int) -> str:
    return (dt_util.now().date() + timedelta(days=days)).isoformat()


async def _save(hass, client, **kwargs) -> dict:
    res = await _ws(hass, client, type="larder/appliance_save", **kwargs)
    assert res["success"], res
    return res["result"]["appliance"]


def test_end_of_the_warranty() -> None:
    assert add_months(date(2024, 2, 29), 24) == date(2026, 2, 28)
    assert add_months(date(2026, 12, 31), 2) == date(2027, 2, 28) and add_months(date(2026, 1, 15), 11) == date(2026, 12, 15)
    assert warranty_end({"bought": "2026-12-25", "warranty_months": 24}) == date(2028, 12, 25)
    # the date typed in counts; months without a purchase date say nothing
    assert warranty_end({"bought": "2026-12-25", "warranty_months": 24, "warranty_until": "2030-01-01"}) == date(2030, 1, 1)
    assert warranty_end({"warranty_months": 24}) is None and warranty_end({"bought": "x", "warranty_until": "nonsense"}) is None


async def test_add_change_remove(hass: HomeAssistant, hass_ws_client, hass_client, hass_client_no_auth) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    await async_setup_component(hass, "http", {})
    bath = ar.async_get(hass).async_create("Bad")
    made = await _save(hass, hass_ws_client, name="  Wasch  maschine ", brand="Miele", bought=_in(-700), warranty_months=24, price=899.5, area_id=bath.id, manual_url="https://example.com/a.pdf", note="Tür\nklemmt")
    assert made["name"] == "Wasch maschine" and made["area"] == "Bad" and made["note"] == "Tür\nklemmt" and made["photos"] == {}
    assert made["status"] == "soon" and 28 <= made["days_left"] <= 32 or made["status"] == "ok"
    # only what is sent changes, None clears
    changed = await _save(hass, hass_ws_client, appliance_id=made["id"], warranty_until=_in(10), warranty_months=None, brand=None)
    assert changed["days_left"] == 10 and changed["status"] == "soon" and "brand" not in changed and changed["price"] == 899.5 and "warranty_months" not in changed

    # a readable receipt (larger than the other photos), through a signed address only
    res = await _ws(hass, hass_ws_client, type="larder/appliance_photo", appliance_id=made["id"], slot="receipt", data=JPEG)
    url = res["result"]["appliance"]["photos"]["receipt"]
    assert (await (await hass_client_no_auth()).get(url)).status == 200
    assert (await (await hass_client_no_auth()).get(url.split("?")[0])).status == 401
    assert (await (await hass_client()).get("/api/larder/appliance_photo/none.jpg")).status == 404
    bad = await _ws(hass, hass_ws_client, type="larder/appliance_photo", appliance_id=made["id"], slot="receipt", data="data:text/html;base64,PGI+")
    assert bad["error"]["code"] == "invalid"

    # survives a restart; broken entries are left out
    store = await async_get_appliances(hass)
    stored = {"appliances": [*store.items.values(), {"id": "x"}, "nonsense", {"name": "ohne id"}]}
    store._load_data(stored)
    assert list(store.items) == [made["id"]]

    # what does not fit is refused
    for wrong in ({"name": " "}, {"brand": "x"}, {"name": "a", "manual_url": "javascript:alert(1)"}, {"name": "a", "bought": "2026-13-01"}, {"name": "a", "warranty_months": 0}):
        assert not (await _ws(hass, hass_ws_client, type="larder/appliance_save", **wrong))["success"], wrong
    for cmd in ({"type": "larder/appliance_remove"}, {"type": "larder/appliance_save"}, {"type": "larder/appliance_photo", "slot": "plate", "data": None}):
        assert (await _ws(hass, hass_ws_client, appliance_id="nope", **cmd))["error"]["code"] == "not_found"

    folder = Path(hass.config.path("larder_appliance_photos"))
    assert len(list(folder.glob("*.jpg"))) == 1
    assert (await _ws(hass, hass_ws_client, type="larder/appliance_remove", appliance_id=made["id"]))["success"]
    assert not list(folder.glob("*.jpg"))
    assert (await _ws(hass, hass_ws_client, type="larder/appliances"))["result"] == {"appliances": []}


async def test_the_same_tap_twice_adds_one(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    first = await _save(hass, hass_ws_client, name="Toaster", request_id="r1")
    assert (await _save(hass, hass_ws_client, name="Toaster", request_id="r1"))["id"] == first["id"]
    assert len((await async_get_appliances(hass)).items) == 1


async def test_reminders(hass: HomeAssistant, hass_ws_client, hass_client) -> None:
    hass.config.language = "de"
    entry = await _setup(hass, "AAAA")
    await async_setup_component(hass, "http", {})
    await _save(hass, hass_ws_client, name="Bohrer", warranty_until=_in(0), serial="geheim", price=50)
    await _save(hass, hass_ws_client, name="Drucker", warranty_until=_in(30))
    await _save(hass, hass_ws_client, name="Handy", warranty_until=_in(50), remind_days=60)
    await _save(hass, hass_ws_client, name="Lampe", warranty_until=_in(5), remind_days=0)  # never
    await _save(hass, hass_ws_client, name="Radio", warranty_until=_in(-1))
    await _save(hass, hass_ws_client, name="=SUMME(A1)", warranty_until=_in(300))
    settings = (await _ws(hass, hass_ws_client, type="larder/settings"))["result"]
    assert [(w["name"], w["days_left"]) for w in settings["warranties"]] == [("Bohrer", 0), ("Drucker", 30), ("Handy", 50)]

    async def ask(**data):
        return await hass.services.async_call("larder", "get_appliances", data, blocking=True, return_response=True)

    res = await ask()
    assert [i["name"] for i in res["appliances"]] == ["Bohrer", "Drucker", "Handy"] and res["count"] == 3
    assert "• Bohrer: Garantie endet heute" in res["summary"] and "Drucker: Garantie endet in 30 Tagen" in res["summary"]
    assert "geheim" not in str(res) and "price" not in str(res)
    assert [i["name"] for i in (await ask(days=10))["appliances"]] == ["Bohrer", "Lampe"]
    every = await ask(only_ending=False)
    assert every["count"] == 6 and "Radio: Garantie endete am" in every["summary"]
    for language in ("en", "fr", "nl"):
        hass.config.language = language
        assert (await ask())["speech"].count("Drucker") == 1
    hass.config.language = "de"

    today = dt_util.now().date()
    events = [e.summary for e in await async_events(hass, today, today + timedelta(days=31))]
    assert "🛡 Garantie endet: Bohrer" in events and "🛡 Garantie endet: Drucker" in events and not any("Radio" in e or "Handy" in e for e in events)

    csv = await (await (await hass_client()).get("/api/larder/export/appliances.csv")).text()
    assert "Bohrer;;;geheim;;;50,00;" in csv and "'=SUMME(A1)" in csv

    # switched off: nothing reminds, the data stays
    await _options(hass, entry, feature_appliances=False)
    assert (await _ws(hass, hass_ws_client, type="larder/settings"))["result"]["warranties"] == []
    off = await ask()
    assert off["count"] == 0 and off["summary"] == "In nächster Zeit endet keine Garantie."
    assert not [e for e in await async_events(hass, today, today + timedelta(days=31)) if "Garantie" in e.summary]
    assert len((await _ws(hass, hass_ws_client, type="larder/appliances"))["result"]["appliances"]) == 6


async def test_everyone_in_the_household(hass: HomeAssistant, hass_ws_client, hass_admin_user) -> None:
    await _setup(hass, "AAAA")
    client = await hass_ws_client(hass)
    hass_admin_user.groups = []  # no administrator
    await client.send_json_auto_id({"type": "larder/appliance_save", "name": "Föhn"})
    assert (await client.receive_json())["success"]
    await client.send_json_auto_id({"type": "larder/barcodes"})
    assert (await client.receive_json())["error"]["code"] == "unauthorized"


async def test_blueprint(hass: HomeAssistant, freezer) -> None:
    hass.config.language = "de"
    target = Path(hass.config.path("blueprints/automation/larder"))
    target.mkdir(parents=True, exist_ok=True)
    shutil.copy(BLUEPRINT, target / BLUEPRINT.name)
    freezer.move_to("2026-12-28 14:00:00")  # a Monday
    await _setup(hass, "AAAA")
    calls = _notify(hass, "mobile_app_iphone")["mobile_app_iphone"]
    assert await async_setup_component(hass, "automation", {"automation": {"alias": "Garantie", "use_blueprint": {"path": f"larder/{BLUEPRINT.name}", "input": {"notify_action": "notify.mobile_app_iphone"}}}})
    await hass.async_block_till_done()
    await _at(hass, freezer, "09:00:00")
    assert calls == []  # nothing ends
    await (await async_get_appliances(hass)).async_save(None, {"name": "Drucker", "warranty_until": "2027-01-10"})
    freezer.move_to("2027-01-04 14:00:00")
    await _at(hass, freezer, "09:00:00")
    assert len(calls) == 1 and "Drucker: Garantie endet in 6 Tagen (10.1.2027)" in calls[0]["message"]


async def test_photos_open_without_a_login(hass: HomeAssistant, hass_ws_client, hass_client_no_auth) -> None:
    """An <img> sends no login: the signed address alone must do – for products, recipes and compartments, too."""
    from custom_components.larder.pictures import async_get_pictures  # noqa: PLC0415
    from custom_components.larder.place_pictures import async_get_place_pictures  # noqa: PLC0415
    from custom_components.larder.recipe_pictures import async_get_recipe_pictures  # noqa: PLC0415

    await _setup(hass, "AAAA")
    await async_setup_component(hass, "http", {})
    await _ws(hass, hass_ws_client, type="larder/recipes")  # a login has made the addresses valid
    data = b"\xff\xd8\xffx"
    urls = [
        await (await async_get_pictures(hass)).async_save("reis", data),
        await (await async_get_recipe_pictures(hass)).async_save("r1", data),
        await (await async_get_place_pictures(hass)).async_set("a", "Fach 1", data),
    ]
    client = await hass_client_no_auth()
    for url in urls:
        assert (await client.get(url)).status == 200, url
        assert (await client.get(url.replace("v=", "v=9"))).status == 401
