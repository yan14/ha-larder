"""Block 128 (7.43, #497): claims, contacts of maker and shop, one receipt for several appliances."""

from datetime import timedelta
import json

import pytest

from custom_components.larder.appliance_claims import claims_due, clean_claim, clean_contact
from custom_components.larder.appliance_read import SHOP_INSTRUCTIONS, parse_shop
from custom_components.larder.appliances import Appliances, async_get_appliances
from custom_components.larder.const import DOMAIN
from custom_components.larder.estimate import EstimateError, async_get_estimator
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util

from .test_block119 import JPEG, _in, _save, config_dir  # noqa: F401
from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401


async def _ready(hass, client, *names: str, **values) -> list[dict]:
    await _setup(hass, "AAAA")
    await async_setup_component(hass, "http", {})
    return [await _save(hass, client, name=n, **values) for n in names]


def test_only_what_is_usable_is_kept() -> None:
    assert clean_claim({"status": "lost"}) is None
    done = clean_claim({"id": "1", "status": "done", "result": "replaced", "remind_on": "2026-01-01", "done": "x", "problem": " a\nb ", "to": "me"})
    assert done == {"id": "1", "status": "done", "problem": "a\nb", "result": "replaced"}
    bad = {"kind": "shop", "name": "Huber", "url": "javascript:alert(1)", "email": "a@b.de?bcc=x", "phone": "call me"}
    assert clean_contact(bad) is None
    assert clean_contact({**bad, "phone": "+49 (821) 12-3"}) == {"kind": "shop", "name": "Huber", "phone": "+49 (821) 12-3"}


def test_due_only_when_open_and_the_day_has_come() -> None:
    today = dt_util.now().date()
    claim = {"id": "c", "status": "sent", "remind_on": today.isoformat()}
    item = {"id": "a", "name": "NAS"}
    assert claims_due([{**item, "claims": [claim]}], today) == [{"id": "a", "name": "NAS", "since": today.isoformat()}]
    assert not claims_due([{**item, "claims": [claim]}], today - timedelta(days=1)) and not claims_due([{**item, "claims": [{**claim, "status": "done"}]}, item], today)


def test_shop_from_the_receipt() -> None:
    assert parse_shop({"found": True, "address": "Weg 1\n86150 Augsburg", "phone": "0821 123", "url": "www.huber.de", "email": "-"}) == {
        "address": "Weg 1\n86150 Augsburg", "phone": "0821 123", "url": "https://www.huber.de"}
    for answer in ({"found": False}, {"found": True, "phone": "siehe Aushang"}, None):
        with pytest.raises(EstimateError):
            parse_shop(answer)
    assert "own knowledge" in SHOP_INSTRUCTIONS


async def test_a_claim_from_report_to_replacement(hass, hass_ws_client) -> None:
    [nas] = await _ready(hass, hass_ws_client, "NAS", serial="ALT", bought=_in(-100), warranty_months=24)
    ask = lambda command, **kw: _ws(hass, hass_ws_client, type=f"larder/appliance_{command}", appliance_id=nas["id"], **kw)  # noqa: E731
    made = (await ask("claim_save", problem="Piept", to="shop", number="R-1", remind_on=_in(0)))["result"]
    claim = made["appliance"]["claims"][0]
    assert (claim["status"], claim["reported"]) == ("reported", _in(0)) and made["claims_due"][0]["name"] == "NAS"
    settings = (await _ws(hass, hass_ws_client, type="larder/settings"))["result"]
    assert settings["claims_due"] == made["claims_due"]

    # nothing of it where automations can see it
    answer = await hass.services.async_call(DOMAIN, "get_appliances", {"only_ending": False}, blocking=True, return_response=True)
    assert "claims" not in json.dumps(answer) and "Piept" not in json.dumps(answer)

    sent = (await ask("claim_save", claim_id=claim["id"], status="sent", remind_on=_in(5)))["result"]
    assert sent["claims_due"] == [] and sent["appliance"]["claims"][0]["sent"] == _in(0) and sent["appliance"]["claims"][0]["number"] == "R-1"
    done = (await ask("claim_save", claim_id=claim["id"], status="done", result="replaced", new_serial="NEU", new_until=_in(700)))["result"]["appliance"]
    assert done["serial"] == "NEU" and done["until"] == _in(700) and "warranty_months" not in done
    assert done["claims"][0]["old_serial"] == "ALT" and done["claims"][0]["reported"] == _in(0)
    # saving the appliance keeps its claims; without a new end the warranty stays
    assert (await _save(hass, hass_ws_client, appliance_id=nas["id"], note="x"))["claims"] == done["claims"]
    assert (await ask("claim_save", claim_id="gone"))["error"]["code"] == "not_found"
    assert "claims" not in (await ask("claim_remove", claim_id=claim["id"]))["result"]["appliance"]
    assert (await ask("claim_save", remind_on=_in(0)))["result"]["claims_due"]
    (await async_get_estimator(hass)).feature_appliances = False
    assert "claims_due" not in (await _ws(hass, hass_ws_client, type="larder/settings"))["result"]


async def test_one_contact_for_all_of_a_brand(hass, hass_ws_client) -> None:
    one, two = await _ready(hass, hass_ws_client, "Waschmaschine", "Trockner", brand="Miele")
    save = lambda **kw: _ws(hass, hass_ws_client, type="larder/appliance_contact_save", appliance_id=one["id"], **kw)  # noqa: E731
    assert (await save(kind="maker", phone="0800 1", url="https://example.com"))["result"]["appliance"]["contacts"]["maker"]["phone"] == "0800 1"
    await _save(hass, hass_ws_client, appliance_id=two["id"], brand="MIELE")
    both = (await _ws(hass, hass_ws_client, type="larder/appliances"))["result"]["appliances"]
    assert [a["contacts"]["maker"]["phone"] for a in both] == ["0800 1", "0800 1"]
    assert (await save(kind="shop", phone="1234"))["error"]["code"] == "no_name"
    assert (await save(kind="maker", url="ftp://x"))["error"]["code"] == "bad_url"
    # stored and read again
    appliances = await async_get_appliances(hass)
    again = Appliances(hass)
    again._load_data(json.loads(json.dumps({"appliances": list(appliances.items.values()), "contacts": list(appliances.contacts.values())})))
    assert again.contacts == appliances.contacts and list(again.contacts) == ["maker:miele"]
    assert "contacts" not in (await save(kind="maker"))["result"]["appliance"] and not appliances.contacts


async def test_one_receipt_for_several(hass, hass_ws_client) -> None:
    one, two, three = await _ready(hass, hass_ws_client, "Eins", "Zwei", "Drei")
    await _save(hass, hass_ws_client, appliance_id=one["id"], shop="Huber", bought=_in(-3))
    photo = lambda item, data=JPEG: _ws(hass, hass_ws_client, type="larder/appliance_photo", appliance_id=item["id"], slot="receipt", data=data)  # noqa: E731
    share = lambda item, source: _ws(hass, hass_ws_client, type="larder/appliance_receipt_share", appliance_id=item["id"], from_id=source["id"])  # noqa: E731
    folder = (await async_get_appliances(hass)).folder
    assert (await share(two, one))["error"]["code"] == "no_photo"
    await photo(one)
    shared = (await share(two, one))["result"]["appliance"]
    assert shared["receipt_shared"] == ["Eins"] and shared["shop"] == "Huber" and shared["bought"] == _in(-3) and "receipt_key" not in shared
    await share(three, two)
    assert len(folder.keys) == 1  # stored once

    # a new photo at the first one leaves the others alone
    new = (await photo(one))["result"]["appliance"]
    assert "receipt_shared" not in new and len(folder.keys) == 2
    # dropped at one: the photo stays for the other
    assert (await photo(two, None))["result"]["appliance"]["photos"] == {} and len(folder.keys) == 2
    assert (await photo(two))["result"]["appliance"]["photos"] and len(folder.keys) == 3
    # the first one is deleted, the third goes on showing the old photo until it is gone, too
    for item, left in ((one, 2), (three, 1), (two, 0)):
        assert (await _ws(hass, hass_ws_client, type="larder/appliance_remove", appliance_id=item["id"]))["success"]
        assert len(folder.keys) == left
