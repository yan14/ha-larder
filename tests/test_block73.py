"""Tests block 73 (6.23): rechargeables with an NFC tag and as boxes (type, number, charged or empty)."""

from custom_components.larder.batteries import EVENT_RECHARGEABLE_SCANNED
from custom_components.larder.nfc import async_get_nfc
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr
from homeassistant.util import dt as dt_util

from .test_daily_summary import _notify
from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401


async def test_box_and_tag(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    # a box of 12 × AA, charged
    res = (await _ws(hass, hass_ws_client, type="larder/rechargeable_save", name="Eneloop Box 1", interval=0, battery="aa", count=12))["result"]
    key = res["saved"]
    row = res["rechargeables"][0]
    assert (row["battery"], row["count"], row["state"], row["tag"]) == ("AA", 12, "charged", False)
    assert next(t for t in res["types"] if t["type"] == "AA")["rechargeable"] == {"count": 12, "charged": 12}
    # used: empty
    res = (await _ws(hass, hass_ws_client, type="larder/rechargeable_empty", key=key))["result"]
    assert res["empty"]["state"] == "empty"
    assert next(t for t in res["types"] if t["type"] == "AA")["rechargeable"] == {"count": 12, "charged": 0}
    # the tag of the cordless drill: a new rechargeable straight from the "new tag" dialog
    res = (await _ws(hass, hass_ws_client, type="larder/rechargeable_save", name="Akkuschrauber", interval=60, tag_id="tag-drill"))["result"]
    drill = res["saved"]
    nfc = await async_get_nfc(hass)
    assert nfc.is_known("tag-drill")
    # scanning: event and a push to the scanning phone with Charged / Empty
    phone_entry = await _setup(hass, "BBBB")
    phone = dr.async_get(hass).async_get_or_create(config_entry_id=phone_entry.entry_id, identifiers={("mobile_app", "p1")}, name="Yan iPhone")
    calls = _notify(hass, "mobile_app_yan_iphone")
    events = []
    hass.bus.async_listen(EVENT_RECHARGEABLE_SCANNED, events.append)
    hass.bus.async_fire("tag_scanned", {"tag_id": "tag-drill", "device_id": phone.id})
    await hass.async_block_till_done()
    assert events[0].data["name"] == "Akkuschrauber"
    (push,) = calls["mobile_app_yan_iphone"]
    assert push["title"] == "🔌 Akkuschrauber" and push["message"] == "Noch nie geladen. Geladen?"
    assert [a["action"] for a in push["data"]["actions"]] == [f"LARDER_CHARGED_{drill}", f"LARDER_EMPTY_{drill}"]
    assert push["data"]["url"] == "/larder?batteries=1"
    # the button in the push
    hass.bus.async_fire("mobile_app_notification_action", {"action": f"LARDER_CHARGED_{drill}"})
    await hass.async_block_till_done()
    res = (await _ws(hass, hass_ws_client, type="larder/batteries"))["result"]
    drill_row = next(r for r in res["rechargeables"] if r["id"] == drill)
    assert (drill_row["cycles"], drill_row["last"], drill_row["tag"]) == (1, dt_util.now().date().isoformat(), True)
    # charging the box makes it charged again; a tag moves to another rechargeable, and can be removed
    await hass.services.async_call("larder", "charged", {"name": "Box 1"}, blocking=True)
    res = (await _ws(hass, hass_ws_client, type="larder/rechargeable_save", key=key, name="Eneloop Box 1", interval=0, tag_id="tag-drill"))["result"]
    assert [r["tag"] for r in sorted(res["rechargeables"], key=lambda r: r["name"])] == [False, True]
    res = (await _ws(hass, hass_ws_client, type="larder/rechargeable_save", key=key, name="Eneloop Box 1", interval=0, tag_id=None))["result"]
    assert not any(r["tag"] for r in res["rechargeables"])
    assert next(r for r in res["rechargeables"] if r["id"] == key)["battery"] == "AA"
