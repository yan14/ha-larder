"""7.8.1 (#419): use "Genuss / Hobby" – hidden by default, administrators only unless everyone may see it."""

from datetime import timedelta

from custom_components.larder.expiry import collect_expiring
from custom_components.larder.household import (
    area_scope,
    hidden_areas,
    leisure_area_ids,
    plan_area_scopes,
)
from custom_components.larder.voice import entries
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar, label_registry as lr
from homeassistant.util import dt as dt_util

from .test_disposable import _ws
from .test_recipes import _eid, _setup, auto_enable_custom_integrations  # noqa: F401
from .test_stock import _packs


async def _date(hass, cc, days):
    value = (dt_util.now().date() + timedelta(days=days)).isoformat()
    await hass.services.async_call("date", "set_value", {"entity_id": _eid(hass, "date", cc), "date": value}, blocking=True)


async def _home(hass, client):
    await _setup(hass, "AAAA")
    areas, labels = ar.async_get(hass), lr.async_get(hass)
    plain = labels.async_create("Larder")
    pantry = areas.async_create("Vorratskammer", labels={plain.label_id})
    cellar = areas.async_create("Weinkeller", labels={plain.label_id})
    res = await _ws(hass, client, type="larder/area_scope_set", area_id=cellar.id, scope="leisure")
    assert res["result"]["scopes"][cellar.id] == "leisure"
    wine = await _packs(hass, client, [{"content": "Rotwein Barolo", "quantity": 3, "unit": "pieces"}], cellar.id)
    cooking = await _packs(hass, client, [{"content": "Rotwein", "quantity": 1, "unit": "pieces"}], pantry.id)
    await _date(hass, wine[0]["cc"], 1)
    await _date(hass, cooking[0]["cc"], 1)
    return pantry, cellar, wine[0]["cc"], cooking[0]["cc"]


async def test_scope_label_and_suggestion(hass: HomeAssistant, hass_ws_client) -> None:
    pantry, cellar, _, _ = await _home(hass, hass_ws_client)
    get = ar.async_get(hass).async_get_area
    assert area_scope(hass, get(cellar.id)) == "leisure" and leisure_area_ids(hass) == {cellar.id}
    names = {label.name for label in lr.async_get(hass).async_list_labels()}
    assert "Larder: Leisure" in names or "Larder: Genuss" in names
    humidor = ar.async_get(hass).async_create("Humidor")
    assert ("Humidor", "leisure") in [(p["name"], p["scope"]) for p in plan_area_scopes(hass)]
    assert humidor.id not in leisure_area_ids(hass) and pantry.id not in leisure_area_ids(hass)


async def test_left_out_of_reminders_recipes_and_voice(hass: HomeAssistant, hass_ws_client) -> None:
    _, _, wine, cooking = await _home(hass, hass_ws_client)
    ccs = [i["cc"] for i in collect_expiring(hass, days=None)]
    assert cooking in ccs and wine not in ccs  # red wine for cooking stays normal
    assert wine in [i["cc"] for i in collect_expiring(hass, days=None, leisure=True)]
    seen = {r["cc"] for r in entries(hass)}
    assert cooking in seen and wine not in seen
    await _ws(hass, hass_ws_client, type="larder/leisure_set", everyone=True)
    assert {cooking, wine} <= {r["cc"] for r in entries(hass)}  # everyone: also on satellites
    assert wine not in [i["cc"] for i in collect_expiring(hass, days=None)]  # still no reminders


async def test_who_sees_it(hass: HomeAssistant, hass_ws_client, hass_admin_user) -> None:
    _, cellar, _, _ = await _home(hass, hass_ws_client)
    res = (await _ws(hass, hass_ws_client, type="larder/leisure"))["result"]
    assert res == {"areas": [cellar.id], "allowed": True, "everyone": False}
    # the stock: hidden by default, on the tab with `leisure`
    names = lambda r: {p["name"]: p["count"] for p in r["result"]["products"]}  # noqa: E731
    assert names(await _ws(hass, hass_ws_client, type="larder/stock")) == {"Rotwein": 1}
    shown = names(await _ws(hass, hass_ws_client, type="larder/stock", leisure=True))
    assert shown.get("Rotwein Barolo") == 3
    # a household member: nothing, also when asking for it
    hass_admin_user.groups = []
    res = (await _ws(hass, hass_ws_client, type="larder/leisure"))["result"]
    assert res["allowed"] is False
    assert "Rotwein Barolo" not in names(await _ws(hass, hass_ws_client, type="larder/stock", leisure=True))
    assert hidden_areas(hass, hass_admin_user, shown=True) == {cellar.id}
    assert (await _ws(hass, hass_ws_client, type="larder/leisure_set", everyone=True))["error"]["code"] == "unauthorized"
    hass_admin_user.groups = [await hass.auth.async_get_group("system-admin")]
    await _ws(hass, hass_ws_client, type="larder/leisure_set", everyone=True)
    hass_admin_user.groups = []
    res = (await _ws(hass, hass_ws_client, type="larder/leisure"))["result"]
    assert res["allowed"] is True and res["everyone"] is True
    assert "Rotwein Barolo" in names(await _ws(hass, hass_ws_client, type="larder/stock", leisure=True))
