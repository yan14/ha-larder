"""Tests Block 105 (7.22): purpose and reason, which dish used it, own mixes."""

from custom_components.larder.journal import async_get_journal
from custom_components.larder.leisure_log import async_get_leisure_log
from custom_components.larder.mixes import contents_of
from custom_components.larder.reasons import report_lines, summarize, used_in
from custom_components.larder.stats import async_monthly_report, async_statistics
from custom_components.larder.stock_data import async_get_stock
from custom_components.larder.stock_view import pack_entries
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar, device_registry as dr
from homeassistant.util import dt as dt_util

from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401
from .test_stock import _packs


async def _stocked(hass, ws, items):
    await _setup(hass, "AAAA")
    area = ar.async_get(hass).async_create("Vorratsschrank")
    await _packs(hass, ws, items, area.id)
    return await async_get_stock(hass)


def _pack(hass, name):
    return next((p for p in pack_entries(hass) if p["content"] == name), None)


def _device(hass, cc):
    return next(d.id for d in dr.async_get(hass).devices.values() if any(cc in str(i) for i in d.identifiers))


def _text(hass, name, key="content"):
    return next((s for s in hass.states.async_all("text") if s.state == name), None)


async def test_reason_after_taking(hass: HomeAssistant, hass_ws_client, hass_admin_user) -> None:
    await _stocked(hass, hass_ws_client, [{"content": "Brot", "quantity": 5, "unit": "pieces"}, {"content": "Mehl", "quantity": 2, "unit": "pieces"}])
    ask = lambda **msg: _ws(hass, hass_ws_client, **msg)  # noqa: E731
    assert (await ask(type="larder/take_why", why="mouldy"))["error"]["code"] == "not_found"
    for _ in range(3):
        await ask(type="larder/pack_take", device_id=_pack(hass, "Brot")["device_id"], outcome="thrown")
        res = (await ask(type="larder/take_why", device_id=_pack(hass, "Brot")["device_id"], why="too_much"))["result"]
        assert (res["content"], res["kind"], res["why"]) == ("Brot", "thrown", "too_much")
    await ask(type="larder/pack_take", device_id=_pack(hass, "Mehl")["device_id"], outcome="eaten")
    assert (await ask(type="larder/take_why", why="own", note="  "))["success"] is False
    rec = (await ask(type="larder/take_why", why="own", note=" für  Oma "))["result"]
    assert rec["note"] == "für Oma"
    log = (await async_get_leisure_log(hass)).entries
    assert [(e["product"], e["why"], e.get("note")) for e in log] == [("Brot", "too_much", None)] * 3 + [("Mehl", "own", "für Oma")]
    assert (await ask(type="larder/why_recent"))["result"]["recent"] == [{"text": "für Oma", "thrown": False}]
    stats = (await async_statistics(hass, 30))["reasons"]
    assert stats == {"thrown": [{"why": "too_much", "n": 3}], "taken": [], "own": [{"text": "für Oma", "n": 1}], "tips": [{"product": "Brot", "why": "too_much", "n": 3}]}
    hass.config.language = "de"
    report = await async_monthly_report(hass, dt_util.now().strftime("%Y-%m"))
    assert "🗒 Weggeworfen, weil: zu viel gekauft 3×\n💡 Brot: 3× zu viel gekauft – kleiner kaufen?" in report["summary"]
    # from the journal by id: another reason replaces it, with the own words; none removes it
    await ask(type="larder/take_why", record_id=rec["id"], why="gift")
    record = next(r for r in (await ask(type="larder/journal"))["result"]["records"] if r["id"] == rec["id"])
    assert record["why"] == "gift" and "note" not in record
    await ask(type="larder/take_why", record_id=rec["id"], why=None)
    assert "why" not in log[-1]
    # somebody else's booking: only administrators
    for r in (await async_get_journal(hass)).records:
        r["user_id"] = "other"
    assert (await ask(type="larder/take_why", record_id=rec["id"], why="gift"))["success"] is True
    hass_admin_user.groups = []
    assert (await ask(type="larder/take_why", record_id=rec["id"], why="gift"))["success"] is False
    # switched off
    from custom_components.larder.estimate import async_get_estimator

    (await async_get_estimator(hass)).feature_reasons = False
    assert "reasons" not in await async_statistics(hass) and "🗒" not in (await async_monthly_report(hass, dt_util.now().strftime("%Y-%m")))["summary"]


def test_summary_and_used_in() -> None:
    def entry(product, why=None, day="2026-12-01", outcome="thrown", **extra):
        return {"product": product, "ts": f"{day}T10:00:00+01:00", "outcome": outcome, **({"why": why} if why else {}), **extra}

    entries = [entry("Brot", "mouldy", "2026-10-01"), entry("brot", "mouldy", "2026-11-05"), entry("Brot", "mouldy"), entry("Rum", "taste", area_id="bar"), entry("Käse")]
    found = summarize(entries, {"bar"}, "2026-12-01", "2026-12-31")
    assert found["thrown"] == [{"why": "mouldy", "n": 1}] and found["tips"] == [{"product": "Brot", "why": "mouldy", "n": 3}]
    assert summarize(entries, {"bar"}, "2026-08-01", "2026-09-30") is None and report_lines(None, "de") == []
    assert report_lines(found, "fr")[0] == "🗒 Jeté parce que: moisi 1×"
    uses = [entry("Mehl", outcome="cooked", note=n) for n in ("Pizza", "Pfannkuchen", "Pfannkuchen")] + [entry("Mehl", outcome="eaten", note="Oma"), entry("mehl", outcome="transfer", note="Backmischung"), entry("Müsli", outcome="transfer", note="Müsli")]
    assert used_in(uses, "mehl") == [{"title": "Pfannkuchen", "n": 2}, {"title": "Pizza", "n": 1}, {"title": "Backmischung", "n": 1}]
    assert used_in(uses, "müsli") == []


async def test_dish_is_noted(hass: HomeAssistant, hass_ws_client) -> None:
    await _stocked(hass, hass_ws_client, [{"content": "Mehl", "quantity": 2, "unit": "pieces", "product": {"package": "1000 g"}}])
    recipe = (await _ws(hass, hass_ws_client, type="larder/recipe_save", title="Pfannkuchen", ingredients=["250 g Mehl"]))["result"]["recipe"]
    device = _pack(hass, "Mehl")["device_id"]
    await _ws(hass, hass_ws_client, type="larder/cook_done", device_ids=[device], grams={device: 250}, recipe_id=recipe["id"])
    record = (await _ws(hass, hass_ws_client, type="larder/journal"))["result"]["records"][0]
    assert (record["kind"], record["grams"], record["note"]) == ("cooked", 250, "Pfannkuchen")
    await hass.services.async_call("larder", "cooked", {"recipe": "Pfannkuchen"}, blocking=True, return_response=True)
    await (await async_get_journal(hass)).async_flush()
    product = (await _ws(hass, hass_ws_client, type="larder/product_history", content="Mehl"))["result"]
    assert product["used_in"] == [{"title": "Pfannkuchen", "n": 2}]


MUESLI = [
    {"content": "Haferflocken", "quantity": 2, "unit": "pieces", "best_before": "2027-05-01", "product": {"package": "500 g", "price": 1.0, "kcal_100g": 370, "nutrients": "Fett 7 g, Kohlenhydrate 59 g, Eiweiß 13 g (pro 100 g)", "allergens": "Gluten"}},
    {"content": "Nüsse", "quantity": 1, "unit": "pieces", "best_before": "2027-03-01", "product": {"package": "200 g", "price": 4.0, "kcal_100g": 600, "nutrients": "Fett 50 g, Kohlenhydrate 10 g, Eiweiß 20 g (pro 100 g)", "allergens": "Schalenfrüchte, Gluten"}},
]


async def test_mix(hass: HomeAssistant, hass_ws_client) -> None:
    stock = await _stocked(hass, hass_ws_client, MUESLI)
    hass.config.language = "de"
    ask = lambda **msg: _ws(hass, hass_ws_client, **msg)  # noqa: E731
    assert (await ask(type="larder/mix_save", name="Müsli", parts=[{"product": "müsli", "amount": 5}]))["error"]["code"] == "invalid"
    page = (await ask(type="larder/mix_save", name="Müsli", parts=[{"product": "Haferflocken", "amount": 50}, {"product": "haferflocken", "amount": 25}, {"product": "Nüsse", "amount": 25}]))["result"]
    mix = page["mixes"][0]["id"]
    assert [(p["product"], p["percent"]) for p in page["mixes"][0]["parts"]] == [("Haferflocken", 75), ("Nüsse", 25)] and page["mixes"][0]["left"] == 0
    check = (await ask(type="larder/mix_check", mix_id=mix, grams=1000))["result"]
    assert check["max"] == 800 and [(p["need"], p["have"], p["short"]) for p in check["parts"]] == [(750, 1000, False), (250, 200, True)]
    box = _device(hass, "AAAA")
    # too little: nothing is taken, unless as much as possible is wanted
    assert (await ask(type="larder/mix_make", mix_id=mix, grams=1000, device_id=box))["error"]["code"] == "short"
    assert _pack(hass, "Haferflocken")["count"] == 2
    res = (await ask(type="larder/mix_make", mix_id=mix, grams=1000, device_id=box, partial=True))["result"]
    assert (res["grams"], res["total"], res["best_before"], res["cost"], res["partial"]) == (800, 800, "2027-03-01", 5.2, True)
    oats = _pack(hass, "Haferflocken")
    assert oats["count"] == 1 and oats["left"] == 400 and _pack(hass, "Nüsse") is None
    state = _text(hass, "Müsli")
    assert state.attributes["allergens"] == "Gluten, Schalenfrüchte" and state.attributes["kcal_100g"] == 428
    assert state.attributes["nutrients"] == "Fett 17,8 g, Kohlenhydrate 46,8 g, Eiweiß 14,8 g (pro 100 g)" and state.attributes["price"] == 5.2
    assert res["mixes"][0]["left"] == 800 and res["mixes"][0]["per_100g"] == 0.65 and res["mixes"][0]["low"] is False
    records = {r["content"]: r for r in (await ask(type="larder/journal"))["result"]["records"] if r["kind"] == "transfer"}
    assert {k: (r["n"], r.get("grams"), r["note"]) for k, r in records.items()} == {"Haferflocken": (0, 600, "Müsli"), "Nüsse": (0, 200, "Müsli"), "Müsli": (1, None, "Müsli")}
    # not eaten: no history of the used-up packs
    from custom_components.larder.history import async_get_history

    assert (await async_get_history(hass)).records == []
    assert (await ask(type="larder/product_history", content="Nüsse"))["result"]["used_in"] == [{"title": "Müsli", "n": 1}]
    # one undo for everything
    page = (await ask(type="larder/mix_undo", undo=res["undo"]))["result"]
    assert page["mixes"][0]["left"] == 0 and _text(hass, "Müsli") is None and "last_grams" not in page["mixes"][0]
    assert _pack(hass, "Haferflocken")["count"] == 2 and not _pack(hass, "Haferflocken").get("left") and _pack(hass, "Nüsse")["count"] == 1
    assert stock.takes == []
    assert (await ask(type="larder/mix_undo", undo=res["undo"]))["error"]["code"] == "not_found"


async def test_mix_again_into_the_rest(hass: HomeAssistant, hass_ws_client) -> None:
    await _stocked(hass, hass_ws_client, MUESLI)
    ask = lambda **msg: _ws(hass, hass_ws_client, **msg)  # noqa: E731
    mix = (await ask(type="larder/mix_save", name="Müsli", unit="grams", parts=[{"product": "Haferflocken", "amount": 300}, {"product": "Nüsse", "amount": 100}]))["result"]["saved"]
    box = _device(hass, "AAAA")
    await ask(type="larder/mix_make", mix_id=mix, grams=400, device_id=box)
    number = next(s.entity_id for s in hass.states.async_all("number") if s.state in ("400", "400.0"))
    await hass.services.async_call("number", "set_value", {"entity_id": number, "value": 60}, blocking=True)
    page = (await ask(type="larder/mixes"))["result"]
    assert page["mixes"][0]["low"] is True and page["mixes"][0]["left"] == 60
    res = (await ask(type="larder/mix_make", mix_id=mix, grams=200, device_id=box))["result"]
    assert res["total"] == 260 and res["mixes"][0]["left"] == 260 and res["mixes"][0]["times"] == 2
    # changed since: the whole mix stays, nothing half undone
    await hass.services.async_call("number", "set_value", {"entity_id": number, "value": 100}, blocking=True)
    assert (await ask(type="larder/mix_undo", undo=res["undo"]))["error"]["code"] == "changed"
    assert _pack(hass, "Nüsse")["left"] == 50
    # a container with something else, or a pack, is no target
    entry = next(s for s in hass.states.async_all("text") if s.state == "Müsli")
    await hass.services.async_call("text", "set_value", {"entity_id": entry.entity_id, "value": "Suppe"}, blocking=True)
    for target in (box, _pack(hass, "Nüsse")["device_id"], "nope"):
        assert (await ask(type="larder/mix_make", mix_id=mix, grams=100, device_id=target))["error"]["code"] == "target"


async def test_half_a_mix_goes_back(hass: HomeAssistant, hass_ws_client, monkeypatch) -> None:
    await _stocked(hass, hass_ws_client, MUESLI)
    mix = (await _ws(hass, hass_ws_client, type="larder/mix_save", name="Müsli", parts=[{"product": "Haferflocken", "amount": 50}, {"product": "Nüsse", "amount": 50}]))["result"]["saved"]
    from custom_components.larder import weight_service
    from homeassistant.exceptions import HomeAssistantError

    real = weight_service.async_take_amount

    async def broken(hass, cc, amount, outcome="eaten"):
        if cc == _pack(hass, "Nüsse")["cc"]:
            raise HomeAssistantError("kaputt")
        return await real(hass, cc, amount, outcome)

    monkeypatch.setattr(weight_service, "async_take_amount", broken)
    res = await _ws(hass, hass_ws_client, type="larder/mix_make", mix_id=mix, grams=200, device_id=_device(hass, "AAAA"))
    assert res["error"]["code"] == "mix_failed"
    oats = _pack(hass, "Haferflocken")
    assert oats["count"] == 2 and not oats.get("left") and _text(hass, "Müsli") is None


def test_contents_need_every_value() -> None:
    oats = {"grams": 97, "best_before": None, "attrs": {}, "gram_price": 0.01, "nutrition": {"kcal": 370.0}}
    salt = {"grams": 3, "best_before": "2030-01-01", "attrs": {}, "gram_price": None, "nutrition": None}
    got = contents_of([oats, salt], "en")
    assert got == {"best_before": "2030-01-01", "product": {"kcal_100g": 359}, "cost": None}
    assert contents_of([oats, {**salt, "grams": 30}], "en")["product"] == {}
