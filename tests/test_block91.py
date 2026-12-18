"""7.6 (Block 91, #371–#373): household and planning by voice."""

from datetime import date, timedelta

from custom_components.larder.plan import async_get_plan
from custom_components.larder.voice_household import is_week, parse_day
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar
from homeassistant.util import dt as dt_util

from .test_block18 import _create
from .test_block70 import _battery_device
from .test_block90 import _satellite
from .test_disposable import _ws
from .test_recipes import auto_enable_custom_integrations  # noqa: F401
from .test_voice import _home, _say


def test_days_as_spoken() -> None:
    monday = date(2026, 12, 14)
    assert parse_day("morgen", monday) == date(2026, 12, 15)
    assert parse_day("was gibt es übermorgen", monday) == date(2026, 12, 16)
    assert parse_day("am Freitag", monday) == date(2026, 12, 18)
    assert parse_day("Montag", monday) == monday  # today counts
    assert parse_day("next Sunday", monday) == date(2026, 12, 20)
    assert parse_day("qu'est-ce qu'on mange demain", monday) == date(2026, 12, 15)
    assert parse_day("the day after tomorrow", monday) == date(2026, 12, 16)
    assert parse_day("zaterdag", monday) == date(2026, 12, 19)
    assert parse_day("Was ist diese Woche geplant", monday) is None and is_week("Was ist diese Woche geplant")
    assert parse_day("", monday) is None and not is_week("Lasagne")


async def test_the_week_plan_by_voice(hass: HomeAssistant, hass_ws_client) -> None:
    await _home(hass, hass_ws_client)
    today = dt_util.now().date()
    friday = today + timedelta(days=(4 - today.weekday()) % 7)
    await _ws(hass, hass_ws_client, type="larder/recipe_save", title="Lasagne", ingredients=["Lasagneplatten", "500 g Hackfleisch", "Joghurt"])
    await _ws(hass, hass_ws_client, type="larder/recipe_save", title="Gemüsecurry", ingredients=["Zucchini", "Kokosmilch"])
    assert (await _say(hass, "plan_show", day="morgen"))["speech"] == "Morgen ist nichts geplant."
    out = await _say(hass, "plan_add", product="Lasagne", day="Freitag")
    assert out["speech"].startswith("Okay, Lasagne ist ") and out["booked"]
    plans = (await async_get_plan(hass)).list()
    assert [(p["title"], p["date"], p.get("recipe_id") is not None) for p in plans] == [("Lasagne", friday.isoformat(), True)]
    # the day is taken: planned as well, and the question to drop the other one
    out = await _say(hass, "plan_add", product="Pizza", day="Freitag")
    assert out["speech"].endswith("geplant – zusätzlich zu Lasagne.")
    assert out["ask"]["question"] == "Lasagne streichen?" and out["ask"]["then"]["action"] == "plan_delete"
    out = await _say(hass, "plan_show", day="Was ist diese Woche geplant")
    assert out["speech"].startswith("Geplant: ") and "Lasagne" in out["speech"] and "Pizza" in out["speech"]
    # move: "Schieb die Pizza auf morgen"
    out = await _say(hass, "plan_move", product="die Pizza", day="morgen")
    assert out["speech"] == "Okay, Pizza ist jetzt morgen."
    # on a Thursday "tomorrow" is that Friday, with the lasagne
    expected = "Morgen gibt es Lasagne und Pizza." if friday == today + timedelta(days=1) else "Morgen gibt es Pizza."
    assert (await _say(hass, "plan_show", day="was gibt es morgen"))["speech"] == expected
    assert not (await _say(hass, "plan_move", product="Sushi", day="morgen"))["ok"]
    # cooked: today's dish
    if friday == today:  # on a Friday the lasagne is today's dish
        assert (await _say(hass, "cooked"))["speech"].startswith("Okay, Lasagne ist gekocht")
    else:
        assert (await _say(hass, "cooked"))["speech"] == "Heute ist nichts zum Kochen geplant."
    await _say(hass, "plan_add", product="Gemüsecurry", day="heute")
    out = await _say(hass, "cooked")
    assert out["speech"].startswith("Okay, Gemüsecurry ist gekocht") and out["booked"]
    assert "Gemüsecurry" not in [p["title"] for p in (await async_get_plan(hass)).list()]


async def test_fill_the_week_and_what_i_need(hass: HomeAssistant, hass_ws_client) -> None:
    await _home(hass, hass_ws_client)
    today = dt_util.now().date()
    tomorrow = today + timedelta(days=1)
    for title in ("Lasagne", "Gemüsecurry", "Linsensuppe"):
        await _ws(hass, hass_ws_client, type="larder/recipe_save", title=title, ingredients=["Joghurt", f"200 g {title}zutat"])
    out = await _say(hass, "plan_fill")
    assert out["speech"].startswith("Okay, 3 Tage geplant: ") and out["booked"]
    assert len((await async_get_plan(hass)).list()) == 3
    # what is needed for a day: not what is in stock (yoghurt)
    plan = await async_get_plan(hass)
    assert plan.list()[0]["date"] == today.isoformat()
    out = await _say(hass, "shop_for", day="heute")
    assert out["speech"].startswith("Heute fehlt noch: ") and "zutat (200 g)" in out["speech"] and "Joghurt" not in out["speech"]
    assert out["ask"]["question"] == "Auf die Einkaufsliste?"
    assert (await _say(hass, "shop_for", day=(tomorrow + timedelta(days=5)).strftime("%A")))["ok"]
    assert (await _say(hass, "shop_for", day="Was brauche ich diese Woche"))["speech"].count("zutat") == 3


async def test_shop_list_by_voice(hass: HomeAssistant, hass_ws_client) -> None:
    todo, fridge, _cellar = await _home(hass, hass_ws_client)
    await _ws(hass, hass_ws_client, type="larder/receipt_add", area_id=fridge.id, store="Aldi", items=[{"content": "Joghurt", "quantity": 1, "product": {"price": 0.39, "price_source": "receipt"}}])
    await _ws(hass, hass_ws_client, type="larder/receipt_add", area_id=fridge.id, store="dm", items=[{"content": "Zahnpasta", "quantity": 1, "product": {"price": 1.45, "price_source": "receipt"}}])
    for item in ("Joghurt", "Zahnpasta", "Salz"):
        await hass.services.async_call("todo", "add_item", {"entity_id": "todo.einkaufen", "item": item}, blocking=True)
    out = await _say(hass, "shop_list", place="DM")
    assert out["speech"] == "Bei dm: Zahnpasta und Salz. Eins woanders."
    out = await _say(hass, "shop_list", place="Aldi")
    assert out["speech"].startswith("Bei Aldi: Joghurt und Salz.")
    # "Milch ist im Wagen" = put away: ticks it off
    out = await _say(hass, "put_away", product="Salz")
    assert "Von der Einkaufsliste abgehakt." in out["speech"] and "Salz" not in todo.open()


async def test_changes_rechargeables_batteries(hass: HomeAssistant, hass_ws_client) -> None:
    todo, _fridge, _cellar = await _home(hass, hass_ws_client)
    shelf = ar.async_get(hass).async_create("Abstellraum")
    await _create(hass, hass_ws_client, "household", [{"content": "Varta AA 8er", "quantity": 8, "unit": "pieces"}], shelf.id)
    await _create(hass, hass_ws_client, "household", [{"content": "Brita Wasserfilter", "quantity": 2, "unit": "pieces"}], shelf.id)
    remote = _battery_device(hass, "Fernbedienung", 10)
    smoke = _battery_device(hass, "Rauchmelder Flur", 90)
    await _ws(hass, hass_ws_client, type="larder/battery_device_set", device_id=remote, battery="AA", count=2)
    await _ws(hass, hass_ws_client, type="larder/battery_device_set", device_id=smoke, battery="9V", count=1)
    await _ws(hass, hass_ws_client, type="larder/change_save", name="Brita Wasserfilter", months=2)
    await _ws(hass, hass_ws_client, type="larder/rechargeable_save", name="Bohrer-Akku", interval=60)
    # which batteries, do we have them
    assert (await _say(hass, "battery_type", product="der Rauchmelder"))["speech"] == "Rauchmelder Flur braucht 1 × 9V – keine im Vorrat."
    out = await _say(hass, "battery_stock", product="AA")
    assert out["speech"] == "Ja, 8 AA. Die brauchen: Fernbedienung."
    assert (await _say(hass, "have", product="AA-Batterien"))["speech"] == "Ja, 8 AA. Die brauchen: Fernbedienung."
    assert (await _say(hass, "battery_stock", product="9 Volt"))["speech"].startswith("Nein, keine 9V.")
    # batteries replaced: 2 × AA out of the stock
    out = await _say(hass, "changed", product="die Batterien der Fernbedienung")
    assert out["speech"] == "Okay, Batterien Fernbedienung getauscht – 2 AA aus dem Vorrat." and out["booked"]
    assert (await _say(hass, "battery_stock", product="AA"))["speech"].startswith("Ja, 6 AA")
    # a change item
    out = await _say(hass, "changed", product="Wasserfilter")
    assert out["speech"].startswith("Okay, Brita Wasserfilter gewechselt. Der nächste Wechsel ist etwa am ")
    assert not (await _say(hass, "changed", product="Zahnbürste"))["ok"]
    # a rechargeable
    out = await _say(hass, "charged", product="Bohrer Akku")
    assert out["speech"] == "Okay, Bohrer-Akku geladen." and out["booked"]
    assert (await _say(hass, "charged", product="Bohrer-Akku"))["speech"] == "Okay, Bohrer-Akku geladen – zum 2. Mal."
    assert todo is not None


async def test_drop_the_other_dish_on_a_satellite(hass: HomeAssistant, hass_ws_client) -> None:
    await _home(hass, hass_ws_client)
    _device, asked, said = _satellite(hass, None)
    await _say(hass, "plan_add", product="Lasagne", day="morgen")
    out = await _say(hass, "plan_add", product="Pizza", day="morgen", satellite="assist_satellite.kueche")
    assert out["asking"]
    await hass.async_block_till_done(wait_background_tasks=True)
    assert asked[0]["question"] == "Lasagne streichen?" and said == ["Okay, Lasagne ist gestrichen."]
    assert [p["title"] for p in (await async_get_plan(hass)).list()] == ["Pizza"]
