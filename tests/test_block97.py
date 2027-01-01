"""7.12 (Block 97, #383–#385, #422, #423): rescue rate, week nutrition, voice, date from the shopping photo, leisure gaps."""

from datetime import date, timedelta

from custom_components.larder.history import async_get_history
from custom_components.larder.recipe_book import async_get_recipe_book
from custom_components.larder.rescue_rate import month_rates, next_milestone, reached_milestones, review_lines, streak
from custom_components.larder.shopping_photo import parse_items, printed_date
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar, label_registry as lr
from homeassistant.util import dt as dt_util

from .test_block67 import _rec
from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401
from .test_stock import _packs
from .test_voice import _say

TODAY = date(2026, 12, 17)


def test_rate_streak_and_milestones() -> None:
    records = [_rec(f"Joghurt {i}", "2026-12-12", "2026-12-10", "eaten") for i in range(12)]  # rescued (2 days before)
    records += [_rec("Brot", "2026-12-01", "2026-12-05", "thrown"), _rec("Milch", "2026-12-20", "2026-12-02", "eaten")]
    records += [_rec("Käse", "2026-11-20", "2026-11-18", "eaten"), _rec("Apfel", "2026-10-01", "2026-10-01", "eaten")]
    rates = month_rates(records, [], 3, TODAY)
    assert rates[0] == {"month": "2026-12", "rate": 93, "eaten": 13, "thrown": 1, "rescued": 12, "rescued_value": None}
    assert rates[1]["month"] == "2026-11" and rates[1]["rate"] == 100 and rates[2]["month"] == "2026-10"
    current = streak(records, TODAY)
    assert current == {"days": 12, "since": "2026-12-05", "best": 65, "ever_thrown": True}  # 1 Oct → 5 Dec
    ids = reached_milestones(records, [], 3, TODAY, current, rates)
    assert ids == ["rescued_10", "streak_7", "streak_14", "streak_30", "streak_60"]
    assert next_milestone(ids, 13, current) == {"id": "rescued_25", "missing": 12}
    lines = review_lines({"month": rates[0], "streak": current, "new_milestones": [{"label": "10 Sachen gerettet"}]}, "de")
    assert lines == ["🛟 Rettungsquote Dezember: 93 % (13 gegessen, 1 weggeworfen)", "🔥 Seit 12 Tagen nichts weggeworfen", "🏅 Neu: 10 Sachen gerettet"]
    assert streak([], TODAY) is None
    assert streak([_rec("Brot", "2026-12-17", "2026-12-17", "thrown")], TODAY)["days"] == 0


def test_date_from_the_shopping_photo() -> None:
    assert printed_date("2027-03-12", TODAY) == "2027-03-12" and printed_date("2027-02", TODAY) == "2027-02-28"
    assert printed_date("2026-12-01", TODAY) is None and printed_date("12.03.2027", TODAY) is None and printed_date("2027-13-01", TODAY) is None
    items = parse_items({"found": True, "items": [
        {"name": "Joghurt", "count": 2, "best_before": "2027-01-05", "best_before_text": "05.01.27"},
        {"name": "Joghurt", "count": 1, "best_before": "2027-01-03", "best_before_text": "MHD 03.01.2027"},
        {"name": "Brot", "count": 1, "best_before": "irgendwann"},
    ]}, TODAY)
    assert items == [{"name": "Joghurt", "count": 3, "best_before": "2027-01-03"}, {"name": "Brot", "count": 1}]


async def test_rescue_overview_sensor_reviews_and_voice(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    today = dt_util.now().date()
    history = await async_get_history(hass)
    five = (today - timedelta(days=5)).isoformat()
    for i in range(10):
        history.records.append(_rec(f"Joghurt {i}", (today - timedelta(days=4)).isoformat(), five, "eaten"))
    history.records.append(_rec("Brot", five, (today - timedelta(days=3)).isoformat(), "thrown"))
    stats = (await _ws(hass, hass_ws_client, type="larder/statistics"))["result"]
    rescue = stats["rescue"]
    assert rescue["streak"]["days"] == 3 and rescue["rescued_total"] == 10
    # in the first days of a month these belong to the finished one, which then has its rate, too
    assert [m["id"] for m in rescue["milestones"]] in (["rescued_10"], ["rescued_10", "rate_90"]) and rescue["new_milestones"][0]["label"] == "10 Sachen gerettet"
    month = rescue["month"]
    if month["month"] == five[:7] == (today - timedelta(days=3)).isoformat()[:7]:
        assert month["rate"] == 91
    review = await hass.services.async_call("larder", "get_weekly_review", {}, blocking=True, return_response=True)
    assert "🔥 Seit 3 Tagen nichts weggeworfen" in review["summary"] and "🏅 Neu: 10 Sachen gerettet" in review["summary"]
    assert review["streak"] == 3
    # the sensor
    await hass.async_block_till_done()
    sensor = hass.data["entity_components"]["sensor"].get_entity("sensor.larder_rescue_rate")
    await sensor._data.async_refresh()
    sensor.async_write_ha_state()
    state = hass.states.get("sensor.larder_rescue_rate")
    assert state is not None and state.attributes["unit_of_measurement"] == "%" and state.attributes["streak_days"] == 3
    # by voice
    assert (await _say(hass, "streak"))["speech"] == "Seit 3 Tagen habt ihr nichts weggeworfen. Das ist euer Rekord."
    speech = (await _say(hass, "rescue_month"))["speech"]
    assert "Prozent verbraucht statt weggeworfen" in speech or speech == "Diesen Monat gibt es noch nichts zu zählen."
    # milestones can be switched off
    from custom_components.larder.estimate import async_get_estimator

    await (await async_get_estimator(hass)).async_update_settings({"milestones": False})
    stats = (await _ws(hass, hass_ws_client, type="larder/statistics"))["result"]
    assert "milestones" not in stats["rescue"]


async def test_week_nutrition_and_calories_by_voice(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    fridge = ar.async_get(hass).async_create("Kühlschrank")
    cheese = {"kcal_100g": 350, "nutrients": "Fett 28 g, Kohlenhydrate 1 g, Eiweiß 25 g (pro 100 g)", "package": "200 g"}
    await _packs(hass, hass_ws_client, [{"content": "Käse", "quantity": 2, "unit": "pieces", "product": cheese}], fridge.id)
    book = await async_get_recipe_book(hass)
    lasagne = await book.async_save(title="Lasagne", ingredients=["200 g Käse", "500 g Rinderhack", "2 Zucchini", "1 Paprika"], steps=[], servings=2)
    gulasch = await book.async_save(title="Gulasch", ingredients=["500 g Rindfleisch", "2 Zwiebeln"], steps=[], servings=2)
    today = dt_util.now().date()
    for offset, recipe in ((0, lasagne), (1, gulasch), (2, gulasch), (3, lasagne)):
        await _ws(hass, hass_ws_client, type="larder/plan_add", date=(today + timedelta(days=offset)).isoformat(), title=recipe["title"], recipe_id=recipe["id"])
    await _ws(hass, hass_ws_client, type="larder/plan_add", date=(today + timedelta(days=4)).isoformat(), title="Essen gehen")
    week = (await _ws(hass, hass_ws_client, type="larder/plan_nutrition"))["result"]
    assert week["dishes"] == 4 and week["with_nutrition"] == 2 and week["complete"] is False
    assert week["kcal"] == 700 and week["kcal_avg"] == 350 and week["protein"] == 50.0
    assert week["meat_days"] == 4 and week["fish_days"] == 0 and week["veggie_days"] == 0
    assert "4× Fleisch diese Woche" in week["hints"] and "noch kein Fisch diese Woche" in week["hints"]
    assert week["veg_share"] == 50  # Zucchini, Paprika, Zwiebeln of 6 lines … counted per dish
    # a weekday rule that a planned dish does not keep
    await _ws(hass, hass_ws_client, type="larder/plan_rules_save", weekdays={str(today.weekday()): "vegetarian"})
    week = (await _ws(hass, hass_ws_client, type="larder/plan_nutrition"))["result"]
    assert any(h.endswith("– geplant: Lasagne") for h in week["hints"])
    # by voice
    speech = (await _say(hass, "recipe_nutrition", product="die Lasagne"))["speech"]
    assert speech == "Lasagne hat pro Portion etwa 350 Kilokalorien und 25 Gramm Eiweiß – ohne 3 Zutaten, deren Nährwerte fehlen."
    assert (await _say(hass, "recipe_nutrition", product="Gulasch"))["speech"] == "Für Gulasch kenne ich keine Nährwerte – den Zutaten im Vorrat fehlen sie."
    assert (await _say(hass, "recipe_nutrition", product="Sushi"))["speech"] == "Ein Rezept Sushi habe ich nicht im Rezeptbuch."


async def test_put_away_with_the_date_from_the_photo(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    fridge = ar.async_get(hass).async_create("Kühlschrank")
    await _packs(hass, hass_ws_client, [{"content": "Joghurt", "quantity": 1, "unit": "pieces"}], fridge.id)
    when = (dt_util.now().date() + timedelta(days=20)).isoformat()
    res = (await _ws(hass, hass_ws_client, type="larder/put_away", content="Joghurt", best_before=when))["result"]
    assert res["status"] == "added" and res["best_before"] == when and res["date_scanned"] is True
    res = (await _ws(hass, hass_ws_client, type="larder/put_away", content="Unbekanntes Zeug", best_before=when))["result"]
    assert res["status"] == "unknown" and res["best_before"] == when and not res.get("code")
    assert not (await _ws(hass, hass_ws_client, type="larder/put_away", content="Joghurt", best_before="morgen"))["success"]


async def test_leisure_without_date_gaps(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    areas, labels = ar.async_get(hass), lr.async_get(hass)
    plain = labels.async_create("Larder")
    pantry = areas.async_create("Vorratskammer", labels={plain.label_id})
    cellar = areas.async_create("Weinkeller", labels={plain.label_id})
    await _ws(hass, hass_ws_client, type="larder/area_scope_set", area_id=cellar.id, scope="leisure")
    await _packs(hass, hass_ws_client, [{"content": "Rotwein Barolo", "quantity": 3, "unit": "pieces"}], cellar.id)
    await _packs(hass, hass_ws_client, [{"content": "Nudeln", "quantity": 1, "unit": "pieces"}], pantry.id)
    res = (await _ws(hass, hass_ws_client, type="larder/data_gaps"))["result"]
    missing = {p["content"]: p["missing"] for p in res["products"]}
    assert "no_date" in missing["Nudeln"]
    assert "no_date" not in missing.get("Rotwein Barolo", []) and "no_table" not in missing.get("Rotwein Barolo", [])


async def test_leisure_not_in_the_put_away_reminder(hass: HomeAssistant, hass_ws_client) -> None:
    """7.12.1 (#423): "To do" on the start page counted leisure packs put away without a date."""
    await _setup(hass, "AAAA")
    areas, labels = ar.async_get(hass), lr.async_get(hass)
    plain = labels.async_create("Larder")
    pantry = areas.async_create("Vorratskammer", labels={plain.label_id})
    cellar = areas.async_create("Weinkeller", labels={plain.label_id})
    await _ws(hass, hass_ws_client, type="larder/area_scope_set", area_id=cellar.id, scope="leisure")
    await _packs(hass, hass_ws_client, [{"content": "Rotwein Barolo", "quantity": 3, "unit": "pieces"}], cellar.id)
    await _packs(hass, hass_ws_client, [{"content": "Nudeln", "quantity": 1, "unit": "pieces"}], pantry.id)
    rows = {r["content"]: r for r in (await _ws(hass, hass_ws_client, type="larder/put_away_recent"))["result"]["rows"]}
    assert rows["Rotwein Barolo"]["leisure"] is True and "suggest" not in rows["Rotwein Barolo"]
    assert "leisure" not in rows["Nudeln"]
