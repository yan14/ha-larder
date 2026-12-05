"""Tests block 52 (6.25): storing safely – use-by date, thawed, refreezing, leftovers."""

from custom_components.larder.expiry import build_summary, collect_expiring
from custom_components.larder.notify_actions import item_actions
from custom_components.larder.shelf_life import is_use_by
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .test_disposable import _ws
from .test_recipes import _eid, _fill, _setup, auto_enable_custom_integrations  # noqa: F401


def test_use_by_by_the_table() -> None:
    for name in ("Hackfleisch", "Hähnchenbrust", "Lachsfilet", "Rinderhack", "Bratwürste"):
        assert is_use_by(name, "de"), name
    for name in ("Gouda", "Bolognese", "Räucherlachs", "Thunfisch in Dose", "Salami"):
        assert not is_use_by(name, "de"), name


async def test_use_by_date(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    await _setup(hass, "BBBB")
    await _fill(hass, "AAAA", "Hackfleisch", -1)
    await _fill(hass, "BBBB", "Gouda", -1)
    assert hass.states.get(_eid(hass, "date", "AAAA")).attributes.get("use_by") is True
    assert "use_by" not in hass.states.get(_eid(hass, "date", "BBBB")).attributes
    items = collect_expiring(hass, None)
    mince = next(i for i in items if i["content"] == "Hackfleisch")
    cheese = next(i for i in items if i["content"] == "Gouda")
    assert mince["use_by"] is True and "use_by" not in cheese
    text = build_summary(items, "de")
    assert "Hackfleisch (Dose AAAA): abgelaufen, ⛔ nicht mehr essen" in text
    assert "Gouda (Dose BBBB): abgelaufen, sollte geleert werden" in text
    # no "+2 days" for raw mince past its use-by date
    assert [a["title"] for a in item_actions({**mince, "freezable": True}, "de")] == ["Weggeworfen", "Verbraucht"]
    # by hand: a best-before date after all (e.g. cured), then automatic again
    res = (await _ws(hass, hass_ws_client, type="larder/product_use_by", content="hackfleisch", use_by=False))["result"]
    assert res["changed"] == 1
    assert "use_by" not in hass.states.get(_eid(hass, "date", "AAAA")).attributes
    await _ws(hass, hass_ws_client, type="larder/product_use_by", content="Hackfleisch", use_by=None)
    assert hass.states.get(_eid(hass, "date", "AAAA")).attributes.get("use_by") is True
    await _ws(hass, hass_ws_client, type="larder/product_use_by", content="Gouda", use_by=True)
    assert hass.states.get(_eid(hass, "date", "BBBB")).attributes.get("use_by") is True


async def test_thawed_is_remembered(hass: HomeAssistant) -> None:
    await _setup(hass, "AAAA")
    await _fill(hass, "AAAA", "Hähnchenbrust", 60)
    date_id = _eid(hass, "date", "AAAA")
    res = await hass.services.async_call("larder", "mark_thawed", {"entity_id": date_id}, blocking=True, return_response=True)
    today = dt_util.now().date().isoformat()
    assert res[date_id]["thawed"] == today
    state = hass.states.get(date_id)
    assert state.attributes["thawed"] == today
    assert next(i for i in collect_expiring(hass, None) if i["cc"] == "AAAA")["thawed"] == today
    # a new filling forgets it
    await hass.services.async_call("larder", "clear_best_before", {"entity_id": date_id}, blocking=True)
    assert "thawed" not in hass.states.get(date_id).attributes
