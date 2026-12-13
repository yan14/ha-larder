"""7.2 (Block 87, #363–#368): Larder by voice understands more."""

from custom_components.larder.voice import split_amount, spoken_date
from homeassistant.core import Context, HomeAssistant
from homeassistant.helpers import area_registry as ar, device_registry as dr

from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401
from .test_voice import _home, _say


def test_amounts_as_spoken() -> None:
    assert split_amount("2 Joghurts") == (2, False, None, "Joghurts")
    assert split_amount("zwei Joghurts") == (2, False, None, "Joghurts")
    assert split_amount("200 Gramm Mehl") == (200, False, "g", "Mehl")
    assert split_amount("2 Packungen Nudeln") == (2, False, "pcs", "Nudeln")
    assert split_amount("die Hälfte vom Chili") == (None, True, None, "Chili")
    assert split_amount("half of the chili") == (None, True, None, "chili")
    assert split_amount("la moitié du chili") == (None, True, None, "chili")
    assert split_amount("de helft van de chili") == (None, True, None, "chili")
    assert split_amount("three cans of beans") == (3, False, "pcs", "beans")
    assert split_amount("Joghurt") == (None, False, None, "Joghurt")
    assert split_amount("7Up") == (None, False, None, "7Up")


async def test_amounts_and_number_words(hass: HomeAssistant, hass_ws_client) -> None:
    await _home(hass, hass_ws_client)
    out = await _say(hass, "used_up", product="2 Joghurts")
    assert out["speech"] == "Okay, 2 Joghurt ausgebucht. Noch 1 da." and out["taken"] == 2
    out = await _say(hass, "thrown_away", product="zwei Heinz Ketchup")
    assert out["speech"] == "Okay, 2 Heinz Ketchup als weggeworfen gebucht."
    # half of a container: the rest stays, nothing is booked
    out = await _say(hass, "used_up", product="die Hälfte vom Chili con Carne")
    assert out["speech"] == "Okay, der Rest vom Chili con Carne bleibt in Dose AAAA." and not out["booked"]
    assert (await _say(hass, "container", container="Dose AAAA"))["speech"].startswith("In Dose AAAA ist Chili con Carne")


async def test_put_away_by_voice(hass: HomeAssistant, hass_ws_client) -> None:
    todo, _fridge, _cellar = await _home(hass, hass_ws_client)
    await _say(hass, "add_to_list", product="Joghurt")
    out = await _say(hass, "put_away", product="2 Joghurts")
    assert out["speech"].startswith("Okay, 2 Joghurt eingeräumt – in Kühlschrank.") and out["booked"]
    assert "Von der Einkaufsliste abgehakt." in out["speech"] and "Joghurt" not in todo.open()
    assert (await _say(hass, "have", product="Joghurt"))["speech"] == "Ja, Joghurt: 5 – in Kühlschrank."
    out = await _say(hass, "put_away", product="2 Packungen Nudeln", place="in den Keller")
    assert out["speech"].startswith("Okay, 2 Nudeln eingeräumt – in Keller.")
    assert "Neu angelegt" in out["speech"]
    out = await _say(hass, "put_away", product="Reis", place="Dachboden")
    assert out["speech"] == "Einen Ort Dachboden kenne ich nicht." and not out["booked"]


async def test_what_is_where(hass: HomeAssistant, hass_ws_client) -> None:
    await _home(hass, hass_ws_client)
    out = await _say(hass, "in_place", place="im Kühlschrank")
    assert out["speech"] == "Kühlschrank: Curry Ketchup und Joghurt (3)."
    assert (await _say(hass, "in_place", place="Keller Regal"))["speech"] == "Keller, Regal: Heinz Ketchup (2)."
    assert (await _say(hass, "in_place", place="Tür"))["speech"] == "Tür: Curry Ketchup."
    assert (await _say(hass, "in_place", place="Garage"))["speech"] == "Einen Ort Garage kenne ich nicht."


async def test_freeze_and_thaw(hass: HomeAssistant, hass_ws_client) -> None:
    await _home(hass, hass_ws_client)
    assert (await _say(hass, "freeze", product="Joghurt"))["speech"] == "Es gibt keinen Bereich für den Gefrierschrank."
    freezer = ar.async_get(hass).async_create("Gefrierschrank")
    out = await _say(hass, "freeze", product="das Chili con Carne")
    assert out["speech"].startswith("Okay, Chili con Carne ist eingefroren, haltbar bis ")
    device = next(d for d in dr.async_get(hass).devices.values() if d.name == "Dose AAAA")
    assert device.area_id == freezer.id
    assert (await _say(hass, "freeze", product="Chili con Carne"))["speech"] == "Chili con Carne ist schon im Gefrierschrank."
    assert (await _say(hass, "thaw", product="Joghurt"))["speech"] == "Joghurt ist nicht eingefroren."
    out = await _say(hass, "thaw", product="Chili con Carne")
    assert out["speech"].startswith("Okay, Chili con Carne taut auf, verbrauchen bis ")


async def test_shelf_life_questions(hass: HomeAssistant) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    out = await _say(hass, "shelf_life", product="Hackfleisch im Kühlschrank")
    assert out["speech"] == "Hackfleisch: im Kühlschrank 1 Tag."
    out = await _say(hass, "shelf_life", product="offene Sahne")
    assert out["speech"].startswith("Sahne: angebrochen ")
    out = await _say(hass, "shelf_life", product="Sahne")
    assert "im Kühlschrank" in out["speech"] and "eingefroren" in out["speech"]
    assert (await _say(hass, "shelf_life", product="Quantenschaum"))["speech"] == "Wie lange Quantenschaum hält, steht nicht in meiner Tabelle."
    hass.config.language = "en"
    out = await _say(hass, "shelf_life", product="opened cream")
    assert out["speech"].startswith("Cream: once opened ")


async def test_undo_by_voice_only_own_bookings(hass: HomeAssistant, hass_ws_client, hass_admin_user, hass_read_only_user) -> None:
    await _home(hass, hass_ws_client)
    assert (await _say(hass, "undo", hass_admin_user.id))["speech"] == "In den letzten 10 Minuten hast du nichts per Sprache gebucht."
    await _say(hass, "used_up", hass_admin_user.id, product="Joghurt")
    assert (await _say(hass, "have", product="Joghurt"))["speech"].startswith("Ja, Joghurt: 2")
    # someone else cannot undo it
    assert (await _say(hass, "undo", hass_read_only_user.id))["ok"] is False
    out = await _say(hass, "undo", hass_admin_user.id)
    assert out["speech"] == "Okay, rückgängig gemacht: Joghurt gegessen." and out["booked"]
    assert (await _say(hass, "have", product="Joghurt"))["speech"].startswith("Ja, Joghurt: 3")


async def test_new_intents_for_ai_agents(hass: HomeAssistant) -> None:
    from homeassistant.helpers import intent  # noqa: PLC0415

    hass.config.language = "en"
    await _setup(hass, "AAAA")
    handlers = {h.intent_type for h in intent.async_get(hass)}
    assert {"LarderPutAway", "LarderInPlace", "LarderFreeze", "LarderThaw", "LarderShelfLife", "LarderUndo"} <= handlers
    response = await intent.async_handle(hass, "test", "LarderShelfLife", {"product": {"value": "opened cream"}}, language="en",
                                         context=Context())
    assert response.speech["plain"]["speech"].startswith("Cream: once opened ")
    assert spoken_date("2026-03-14", "en").startswith("March 14")
