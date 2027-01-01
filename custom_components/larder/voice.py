"""7.0 (Block 85, #4, #348–#350): Larder by voice.

One place answers every spoken question and carries out every spoken booking:

- **Intents** (`homeassistant.helpers.intent`): registered once, with a description and slots, so every AI
  conversation agent with *Assist* control (OpenAI, Anthropic, Google, Ollama …) can use them without any setup.
- **The action `larder.voice`**: the same answers for the built-in Assist agent (the blueprint *Larder by voice*
  brings the sentences in four languages as conversation triggers) and for Alexa or any speaker (script blueprint
  *Larder answers on a speaker*).

Bookings follow the dashboard's rules (opened first, then the earliest date), are one journal entry marked
*by voice* with the person and can be undone there. A name that fits several products is asked back instead of
guessed. Answers are full sentences without symbols, so they read well aloud.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date
import difflib
import re
from typing import Any

import voluptuous as vol

from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import HomeAssistant, ServiceCall, SupportsResponse
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import area_registry as ar, config_validation as cv, intent
from homeassistant.util import dt as dt_util

from .const import CONF_CC, DATA_STOCK, DOMAIN, KIND_CONTAINER, KIND_VOUCHER, PACK_KINDS, pick
from .devices import device_of
from .entity import kind_of
from .entries import entity_id_of
from .estimate import feature_on, storage_context
from .journal import after_events, journal_scope
from .weights import is_open

SERVICE_VOICE = "voice"
DATA_VOICE = "voice_registered"
VIA = "voice"
MAX_NAMED = 5  # an answer names this many products or places, the rest is counted

# intent type → (needs product, needs container, needs content)
HAVE, WHERE, EXPIRING, CONTAINER, COOK_TODAY, RUNNING_LOW, SHOPPING_LIST = (
    "LarderHave", "LarderWhere", "LarderExpiring", "LarderContainer", "LarderCookToday", "LarderRunningLow", "LarderShoppingList",
)
USED_UP, THROWN_AWAY, OPENED, ADD_TO_LIST, FILL = "LarderUsedUp", "LarderThrownAway", "LarderOpened", "LarderAddToShoppingList", "LarderFill"
# 7.2 (#363–#368): understand more
PUT_AWAY, IN_PLACE, FREEZE, THAW, SHELF_LIFE, UNDO = (
    "LarderPutAway", "LarderInPlace", "LarderFreeze", "LarderThaw", "LarderShelfLife", "LarderUndo",
)
# 7.6 (#371–#373): household and planning
PLAN_SHOW, PLAN_ADD, PLAN_MOVE, COOKED, PLAN_FILL, SHOP_LIST, SHOP_FOR = (
    "LarderPlanShow", "LarderPlanAdd", "LarderPlanMove", "LarderCooked", "LarderPlanFill", "LarderShopList", "LarderShopFor",
)
CHANGED, CHARGED, BATTERY_TYPE, BATTERY_STOCK = "LarderChanged", "LarderCharged", "LarderBatteryType", "LarderBatteryStock"
COOK_MEALIE = "LarderCookMealie"  # 7.10 (#377)
OFFERS_NEEDED, OFFER_FOR = "LarderOffersNeeded", "LarderOfferFor"  # 7.11 (#382)
RESCUE_MONTH, STREAK, RECIPE_NUTRITION = "LarderRescueMonth", "LarderStreak", "LarderRecipeNutrition"  # 7.12 (#385)
HOW_MUCH = "LarderHowMuch"  # 7.15 (#407)
QUESTIONS = (
    HAVE, WHERE, EXPIRING, CONTAINER, COOK_TODAY, RUNNING_LOW, SHOPPING_LIST, IN_PLACE, SHELF_LIFE,
    PLAN_SHOW, SHOP_LIST, SHOP_FOR, BATTERY_TYPE, BATTERY_STOCK, COOK_MEALIE, OFFERS_NEEDED, OFFER_FOR,
    RESCUE_MONTH, STREAK, RECIPE_NUTRITION, HOW_MUCH,
)
BOOKINGS = (USED_UP, THROWN_AWAY, OPENED, ADD_TO_LIST, FILL, PUT_AWAY, FREEZE, THAW, PLAN_ADD, PLAN_MOVE, COOKED, PLAN_FILL, CHANGED, CHARGED)
# 7.1 (#356): the cooking mode by voice
COOK_NEXT, COOK_BACK, COOK_REPEAT, COOK_AMOUNT, COOK_TIMER, COOK_TIMER_LEFT = (
    "LarderCookNext", "LarderCookBack", "LarderCookRepeat", "LarderCookAmount", "LarderCookTimer", "LarderCookTimerLeft",
)
COOKING = (COOK_NEXT, COOK_BACK, COOK_REPEAT, COOK_AMOUNT, COOK_TIMER, COOK_TIMER_LEFT)
ALL_INTENTS = QUESTIONS + BOOKINGS + COOKING + (UNDO,)
_SHORT = {  # names for the action and the blueprints
    "put_away": PUT_AWAY, "in_place": IN_PLACE, "freeze": FREEZE, "thaw": THAW, "shelf_life": SHELF_LIFE, "undo": UNDO,
    "cook_next": COOK_NEXT, "cook_back": COOK_BACK, "cook_repeat": COOK_REPEAT, "cook_amount": COOK_AMOUNT,
    "cook_timer": COOK_TIMER, "cook_timer_left": COOK_TIMER_LEFT,
    "have": HAVE, "where": WHERE, "expiring": EXPIRING, "container": CONTAINER, "cook_today": COOK_TODAY,
    "running_low": RUNNING_LOW, "shopping_list": SHOPPING_LIST, "used_up": USED_UP, "thrown_away": THROWN_AWAY,
    "opened": OPENED, "add_to_list": ADD_TO_LIST, "fill": FILL,
    "plan_show": PLAN_SHOW, "plan_add": PLAN_ADD, "plan_move": PLAN_MOVE, "cooked": COOKED, "plan_fill": PLAN_FILL,
    "shop_list": SHOP_LIST, "shop_for": SHOP_FOR, "changed": CHANGED, "charged": CHARGED, "battery_type": BATTERY_TYPE,
    "battery_stock": BATTERY_STOCK, "cook_mealie": COOK_MEALIE,
    "offers_needed": OFFERS_NEEDED, "offer_for": OFFER_FOR,
    "rescue_month": RESCUE_MONTH, "streak": STREAK, "recipe_nutrition": RECIPE_NUTRITION, "how_much": HOW_MUCH,
}
_NEEDS = {
    PUT_AWAY: ("product",), IN_PLACE: ("place",), FREEZE: ("product",), THAW: ("product",), SHELF_LIFE: ("product",),
    COOK_AMOUNT: ("product",), COOK_TIMER: ("minutes",),
    HAVE: ("product",), WHERE: ("product",), CONTAINER: ("container",), USED_UP: ("product",), THROWN_AWAY: ("product",),
    OPENED: ("product",), ADD_TO_LIST: ("product",), FILL: ("container", "content"),
    PLAN_ADD: ("product",), PLAN_MOVE: ("product",), SHOP_LIST: ("place",), CHANGED: ("product",), CHARGED: ("product",),
    BATTERY_TYPE: ("product",), BATTERY_STOCK: ("product",), OFFER_FOR: ("product",), RECIPE_NUTRITION: ("product",),
    HOW_MUCH: ("product",),
}
# optional slots
_OPTIONAL = {
    COOK_NEXT: ("name",), COOK_BACK: ("name",), COOK_REPEAT: ("name",),  # 7.50 (#504): the dish, when several are cooked
    COOK_TIMER: ("name",), PUT_AWAY: ("place",), EXPIRING: ("place",), PLAN_SHOW: ("day",), PLAN_ADD: ("day",),
    PLAN_MOVE: ("day",), COOKED: ("product",), SHOP_FOR: ("day",),
}

_DESCRIPTIONS = {
    PUT_AWAY: "Larder: products were bought or put away – add them to the stock (at their usual place, or the place said). Slot product: name, may start with an amount ('2 packs of pasta'); optional slot place: area or compartment.",
    IN_PLACE: "Larder: what is kept in an area or compartment (fridge, basement shelf). Slot place: its name.",
    FREEZE: "Larder: a product was put into the freezer – move it there with the freezer date. Slot product: its name.",
    THAW: "Larder: a frozen product was taken out to thaw – shortens its date, moves it to the fridge. Slot product: its name.",
    SHELF_LIFE: "Larder: how long a food keeps (fridge, freezer, pantry, after opening), from Larder's shelf-life table, without AI. Slot product: the food, may say 'opened' or a place.",
    UNDO: "Larder: undo the last booking the same person made by voice in the last 10 minutes.",
    COOK_NEXT: "Larder cooking mode: go to the next step of the recipe being cooked and read it. Optional slot name: the dish, if several are being cooked.",
    COOK_BACK: "Larder cooking mode: go back one step of the recipe being cooked and read it. Optional slot name: the dish, if several are being cooked.",
    COOK_REPEAT: "Larder cooking mode: read the current step of the recipe being cooked again. Optional slot name: the dish, if several are being cooked.",
    COOK_AMOUNT: "Larder cooking mode: how much of an ingredient the recipe being cooked needs (for the chosen servings). Slot product: the ingredient.",
    COOK_TIMER: "Larder cooking mode: start a named kitchen timer. Slot minutes: the minutes (number); optional slot name: what it is for.",
    COOK_TIMER_LEFT: "Larder cooking mode: how long the running kitchen timers still take.",
    HOW_MUCH: "Larder: how much of a product is left in g / ml (opened packs count with what is left, packs by their content), e.g. 'about 600 g – one opened pack and one full'. Slot product: its name as spoken.",
    HAVE: "Larder (household stock): is a food, household item or medicine in stock, how many and where. Slot product: its name as spoken.",
    WHERE: "Larder: where a product is kept (area and compartment). Slot product: its name as spoken.",
    EXPIRING: "Larder: what expires soon or has expired (food in containers, bags and packs).",
    CONTAINER: "Larder: what is inside a storage container, e.g. 'Box 3'. Slot container: its name or number as spoken.",
    RESCUE_MONTH: "Larder: how much food was used up instead of thrown away this month (rescue rate) and how much was rescued just in time.",
    STREAK: "Larder: for how many days nothing was thrown away (the household's streak) and the record.",
    RECIPE_NUTRITION: "Larder: energy (kcal) and protein per portion of a recipe of the recipe book. Slot product: the recipe.",
    OFFERS_NEEDED: "Larder: which offers of this week (from the offer sensors of other integrations) are for products on the shopping list, running low or bought often.",
    OFFER_FOR: "Larder: is this product on offer at a shop (from the offer sensors of other integrations)?",
    COOK_MEALIE: "Larder: which recipe from Mealie (Home Assistant's Mealie integration) uses what expires soon, by the stock – without AI.",
    COOK_TODAY: "Larder: what is planned to cook today; otherwise a recipe that fits the stock or what has to be used up.",
    RUNNING_LOW: "Larder: which products are below their minimum stock.",
    SHOPPING_LIST: "Larder: read the open items of the shopping list.",
    USED_UP: "Larder: a product was used up or eaten – book it out of the stock. Slot product: its name, may start with an amount ('2 yoghurts', '200 g flour', 'half of the chili').",
    THROWN_AWAY: "Larder: a product was thrown away – book it out as waste. Slot product: its name, may start with an amount.",
    OPENED: "Larder: a pack of a product was opened (shortens its best-before date). Slot product: its name.",
    ADD_TO_LIST: "Larder: put a product onto the shopping list. Slot product: its name.",
    FILL: "Larder: fill an empty storage container with something. Slots container (name or number) and content (what was put in).",
    PLAN_SHOW: "Larder week plan: what is planned on a day or this week. Optional slot day: 'today', 'tomorrow', a weekday or 'this week'.",
    PLAN_ADD: "Larder week plan: plan a dish (a recipe of the book or any title) on a day. Slot product: the dish; optional slot day: 'today', 'tomorrow' or a weekday.",
    PLAN_MOVE: "Larder week plan: move a planned dish to another day. Slot product: the dish; optional slot day: the new day (default the next day).",
    COOKED: "Larder week plan: today's planned dish was cooked – book its ingredients out. Optional slot product: the dish if there are several.",
    PLAN_FILL: "Larder week plan: fill the free days of the next week from the household's recipes by its plan rules, without AI.",
    SHOP_LIST: "Larder: what is still on the shopping list for one shop. Slot place: the shop.",
    SHOP_FOR: "Larder: which ingredients of the dishes planned on a day (or this week) are not in stock. Optional slot day.",
    CHANGED: "Larder: something with a change interval was changed (water filter, toothbrush head), or the batteries of a device were replaced ('batteries of the remote'). Slot product: what was changed.",
    CHARGED: "Larder: a rechargeable (drill battery, camera battery) was charged. Slot product: its name.",
    BATTERY_TYPE: "Larder: which batteries a device needs and how many are in stock. Slot product: the device.",
    BATTERY_STOCK: "Larder: how many batteries of a type (AA, AAA, CR2032 …) are in stock and which devices need them. Slot product: the type.",
}

# leading words a spoken name may carry ("the ketchup", "den Joghurt", "le beurre", "de melk")
_ARTICLES = re.compile(
    r"^(?:(?:the|a|an|some|any|der|die|das|den|dem|des|ein|eine|einen|einem|einer|noch|le|la|les|l'|un|une|des|du|de la|de|het|een|nog)\s+|l')+",
    re.IGNORECASE,
)
_CONTAINER_WORDS = r"(?:dose|box|container|beh[aä]lter|bo[iî]te|contenant|bak|doos|pot)"

_MONTHS = {
    "de": ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"],
    "en": ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    "fr": ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
    "nl": ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"],
}

_TEXT: dict[str, dict[str, Any]] = {
    "de": {
        "q_list": "Auf die Einkaufsliste?",
        "q_which": lambda names: f"Welches: {names}?",
        "several": lambda name: f"Ich habe mehrere {name}.",
        "q_plan": "Für heute planen?",
        "planned": lambda title: f"Okay, {title} ist für heute geplant.",
        "no_here": "Ich weiß nicht, wo dieser Lautsprecher steht. Gib ihm in Home Assistant einen Bereich.",
        "yes": ["ja", "ja bitte", "gerne", "okay", "ok", "mach das", "bitte", "klar", "jawohl"],
        "no": ["nein", "nein danke", "lass mal", "nicht nötig", "nö", "später"],
        "and": "und", "more": lambda n: f"und {n} weitere",
        "in": lambda place: f"in {place}", "opened": "angebrochen",
        "today": "läuft heute ab", "tomorrow": "läuft morgen ab", "days": lambda n: f"läuft in {n} Tagen ab", "expired": "ist abgelaufen",
        "have_yes": lambda name, n, places: f"Ja, {name}: {n} – {places}." if n > 1 else f"Ja, {name} – {places}.",
        "have_no": lambda q: f"Nein, {q} habe ich im Vorrat nicht gefunden.",
        "where": lambda name, places: f"{name}: {places}.",
        "first": lambda when: f"Das erste {when}.",
        "ask": lambda names: f"Welches meinst du: {names}? Sag bitte den ganzen Namen.",
        "no_container": lambda q: f"Einen Behälter {q} kenne ich nicht.",
        "container_empty": lambda name: f"{name} ist leer.",
        "container": lambda name, content, until: f"In {name} ist {content}" + (f", haltbar bis {until}." if until else "."),
        "today_plan": lambda titles: f"Heute gibt es {titles}.",
        "today_missing": lambda items: f"Dafür fehlt noch: {items}.",
        "today_thaw": lambda items: f"Noch auftauen: {items}.",
        "fits": lambda title, have, total: f"Geplant ist nichts. Aus dem Vorrat passt {title}, {have} von {total} Zutaten sind da.",
        "rescue": lambda items: f"Geplant ist nichts. Bald verbraucht werden sollte: {items}.",
        "nothing": "Geplant ist nichts, und nichts muss dringend weg.",
        "mealie_fits": lambda title, have, total, soon: f"Aus Mealie passt {title}: {have} von {total} Zutaten sind da" + (f", und {soon} wird verbraucht." if soon else "."),
        "mealie_none": "In Mealie habe ich nichts gefunden, das zum Vorrat passt.",
        "mealie_off": "Mealie ist in Home Assistant nicht eingerichtet.",
        "nutrition": lambda title, kcal, protein, missing: f"{title} hat pro Portion etwa {kcal} Kilokalorien und {protein} Gramm Eiweiß" + (f" – ohne {missing} Zutat{'en' if missing != 1 else ''}, deren Nährwerte fehlen." if missing else "."),
        "nutrition_none": lambda title: f"Für {title} kenne ich keine Nährwerte – den Zutaten im Vorrat fehlen sie.",
        "recipe_unknown": lambda name: f"Ein Rezept {name} habe ich nicht im Rezeptbuch.",
        "low_none": "Nichts ist unter dem Mindestbestand.",
        "low": lambda items: f"Zur Neige gehen: {items}.",
        "used_up": lambda name, left: f"Okay, {name} ist ausgebucht." + (f" Noch {left} da." if left else " Das war das letzte."),
        "thrown": lambda name, left: f"Okay, {name} ist als weggeworfen gebucht." + (f" Noch {left} da." if left else ""),
        "opened_ok": lambda name, until: f"Okay, {name} ist angebrochen" + (f", haltbar bis {until}." if until else "."),
        "listed": lambda text: f"Okay, {text} steht auf der Einkaufsliste.",
        "listed_already": lambda text: f"{text} steht schon auf der Einkaufsliste.",
        "no_list": "Es ist keine Einkaufsliste eingestellt.",
        "not_found": lambda q: f"{q} habe ich im Vorrat nicht gefunden.",
        "not_empty": lambda name, content: f"{name} ist nicht leer, darin ist {content}.",
        "filled": lambda name, content, until: f"Okay, {name} ist mit {content} gefüllt" + (f", haltbar bis {until}." if until else "."),
        "missing_slot": "Das habe ich nicht verstanden. Sag bitte den Namen dazu.",
        "failed": "Das hat leider nicht geklappt.",
        "used_up_n": lambda n, name, left: f"Okay, {n} {name} ausgebucht." + (f" Noch {left} da." if left else " Das waren die letzten."),
        "thrown_n": lambda n, name, left: f"Okay, {n} {name} als weggeworfen gebucht." + (f" Noch {left} da." if left else ""),
        "half_container": lambda name, title: f"Okay, der Rest vom {name} bleibt in {title}.",
        "put_away": lambda n, name, place: f"Okay, {n + ' ' if n else ''}{name} eingeräumt" + (f" – {place}." if place else "."),
        "put_new": "Neu angelegt, Preis und MHD kannst du unter Zuletzt eingeräumt ergänzen.",
        "ticked": "Von der Einkaufsliste abgehakt.",
        "no_place": lambda q: f"Einen Ort {q} kenne ich nicht.",
        "in_place": lambda place, items: f"{place}: {items}.",
        "in_place_empty": lambda place: f"{place}: Dort ist nichts eingetragen.",
        "frozen": lambda name, until: f"Okay, {name} ist eingefroren" + (f", haltbar bis {until}." if until else "."),
        "no_freezer": "Es gibt keinen Ort für den Gefrierschrank.",
        "not_frozen": lambda q: f"{q} ist nicht eingefroren.",
        "already_frozen": lambda name: f"{name} ist schon im Gefrierschrank.",
        "thawed": lambda name, until: f"Okay, {name} taut auf" + (f", verbrauchen bis {until}." if until else "."),
        "shelf": lambda food, parts: f"{food}: {parts}.",
        "shelf_unknown": lambda q: f"Wie lange {q} hält, steht nicht in meiner Tabelle.",
        "shelf_fridge": lambda d: f"im Kühlschrank {d}", "shelf_freezer": lambda d: f"eingefroren {d}", "shelf_pantry": lambda d: f"im Vorrat {d}",
        "shelf_opened": lambda d: f"angebrochen {d}", "shelf_no": "nicht zum Aufbewahren dort",
        "span_days": lambda n: "1 Tag" if n == 1 else f"{n} Tage", "span_weeks": lambda n: "1 Woche" if n == 1 else f"{n} Wochen",
        "span_months": lambda n: "1 Monat" if n == 1 else f"{n} Monate", "span_years": lambda n: "1 Jahr" if n == 1 else f"etwa {n} Jahre",
        "about": "etwa",
        "undone": lambda what: f"Okay, rückgängig gemacht: {what}.",
        "undo_none": "In den letzten 10 Minuten hast du nichts per Sprache gebucht.",
        "kinds": {"added": "eingeräumt", "eaten": "gegessen", "thrown": "weggeworfen", "opened": "angebrochen", "moved": "umgeräumt", "taken": "entnommen"},
        "which_dish": lambda names: f"Welches Gericht meinst du: {names}?",
        "no_session": "Gerade läuft kein Kochmodus. Starte ihn bei einem Rezept mit Kochen starten.",
        "step": lambda n, total, text: f"Schritt {n} von {total}: {text}",
        "last": "Das war der letzte Schritt. Guten Appetit!",
        "cook_amount": lambda line: f"{line}.",
        "cook_amount_none": lambda q: f"{q} steht nicht im Rezept.",
        "timer_set": lambda name, dur: f"Timer {name}: {dur}.",
        "timer_full": "Es laufen schon sechs Timer.",
        "timer_left": lambda items: f"Noch {items}.",
        "timer_none": "Es läuft kein Timer.",
        "timer_item": lambda name, dur: f"{name} {dur}",
        "core_reached": lambda dish, temp: f"{dish}: Die Kerntemperatur ist erreicht, {temp}.",
        "core_lost": lambda dish: f"{dish}: Das Thermometer meldet sich nicht mehr. Bitte nachsehen.",
        "timer_done": lambda name: f"Der Timer {name} ist abgelaufen.",
        "minutes": lambda n: "1 Minute" if n == 1 else f"{n} Minuten",
        "seconds": lambda n: f"{n} Sekunden",
    },
    "en": {
        "q_list": "Onto the shopping list?",
        "q_which": lambda names: f"Which one: {names}?",
        "several": lambda name: f"There are several {name}.",
        "q_plan": "Plan it for today?",
        "planned": lambda title: f"Okay, {title} is planned for today.",
        "no_here": "I don't know where this speaker is. Give it an area in Home Assistant.",
        "yes": ["yes", "yes please", "sure", "okay", "ok", "please", "yeah", "do it"],
        "no": ["no", "no thanks", "not now", "nope", "later"],
        "and": "and", "more": lambda n: f"and {n} more",
        "in": lambda place: f"in the {place}" if place and not place[:1].isupper() else f"in {place}", "opened": "opened",
        "today": "expires today", "tomorrow": "expires tomorrow", "days": lambda n: f"expires in {n} days", "expired": "has expired",
        "have_yes": lambda name, n, places: f"Yes, {name}: {n} – {places}." if n > 1 else f"Yes, {name} – {places}.",
        "have_no": lambda q: f"No, I could not find {q} in the stock.",
        "where": lambda name, places: f"{name}: {places}.",
        "first": lambda when: f"The first one {when}.",
        "ask": lambda names: f"Which one do you mean: {names}? Please say the full name.",
        "no_container": lambda q: f"I don't know a container {q}.",
        "container_empty": lambda name: f"{name} is empty.",
        "container": lambda name, content, until: f"{name} holds {content}" + (f", good until {until}." if until else "."),
        "today_plan": lambda titles: f"Today it's {titles}.",
        "today_missing": lambda items: f"Still missing: {items}.",
        "today_thaw": lambda items: f"Still to thaw: {items}.",
        "fits": lambda title, have, total: f"Nothing is planned. From the stock, {title} fits, {have} of {total} ingredients are there.",
        "rescue": lambda items: f"Nothing is planned. These should be used up soon: {items}.",
        "nothing": "Nothing is planned, and nothing has to go urgently.",
        "mealie_fits": lambda title, have, total, soon: f"From Mealie, {title} fits: {have} of {total} ingredients are there" + (f", and it uses {soon}." if soon else "."),
        "mealie_none": "I found nothing in Mealie that fits the stock.",
        "mealie_off": "Mealie is not set up in Home Assistant.",
        "nutrition": lambda title, kcal, protein, missing: f"{title} has about {kcal} kilocalories and {protein} grams of protein per portion" + (f" – without {missing} ingredient{'s' if missing != 1 else ''} lacking nutrition data." if missing else "."),
        "nutrition_none": lambda title: f"I don't know the nutrition of {title} – the ingredients in stock lack it.",
        "recipe_unknown": lambda name: f"There is no recipe {name} in the recipe book.",
        "low_none": "Nothing is below its minimum stock.",
        "low": lambda items: f"Running low: {items}.",
        "used_up": lambda name, left: f"Okay, {name} is booked out." + (f" {left} left." if left else " That was the last one."),
        "thrown": lambda name, left: f"Okay, {name} is booked as thrown away." + (f" {left} left." if left else ""),
        "opened_ok": lambda name, until: f"Okay, {name} is opened" + (f", good until {until}." if until else "."),
        "listed": lambda text: f"Okay, {text} is on the shopping list.",
        "listed_already": lambda text: f"{text} is already on the shopping list.",
        "no_list": "No shopping list is set up.",
        "not_found": lambda q: f"I could not find {q} in the stock.",
        "not_empty": lambda name, content: f"{name} is not empty, it holds {content}.",
        "filled": lambda name, content, until: f"Okay, {name} is filled with {content}" + (f", good until {until}." if until else "."),
        "missing_slot": "I did not get that. Please say the name too.",
        "failed": "Sorry, that did not work.",
        "used_up_n": lambda n, name, left: f"Okay, {n} {name} booked out." + (f" {left} left." if left else " Those were the last ones."),
        "thrown_n": lambda n, name, left: f"Okay, {n} {name} booked as thrown away." + (f" {left} left." if left else ""),
        "half_container": lambda name, title: f"Okay, the rest of the {name} stays in {title}.",
        "put_away": lambda n, name, place: f"Okay, {n + ' ' if n else ''}{name} put away" + (f" – {place}." if place else "."),
        "put_new": "Created new – add price and date under Recently put away.",
        "ticked": "Ticked off the shopping list.",
        "no_place": lambda q: f"I don't know a place {q}.",
        "in_place": lambda place, items: f"{place}: {items}.",
        "in_place_empty": lambda place: f"{place}: nothing is recorded there.",
        "frozen": lambda name, until: f"Okay, {name} is frozen" + (f", good until {until}." if until else "."),
        "no_freezer": "There is no place for the freezer.",
        "not_frozen": lambda q: f"{q} is not frozen.",
        "already_frozen": lambda name: f"{name} is in the freezer already.",
        "thawed": lambda name, until: f"Okay, {name} is thawing" + (f", use by {until}." if until else "."),
        "shelf": lambda food, parts: f"{food}: {parts}.",
        "shelf_unknown": lambda q: f"How long {q} keeps is not in my table.",
        "shelf_fridge": lambda d: f"in the fridge {d}", "shelf_freezer": lambda d: f"frozen {d}", "shelf_pantry": lambda d: f"in the pantry {d}",
        "shelf_opened": lambda d: f"once opened {d}", "shelf_no": "not to be kept there",
        "span_days": lambda n: "1 day" if n == 1 else f"{n} days", "span_weeks": lambda n: "1 week" if n == 1 else f"{n} weeks",
        "span_months": lambda n: "1 month" if n == 1 else f"{n} months", "span_years": lambda n: "1 year" if n == 1 else f"about {n} years",
        "about": "about",
        "undone": lambda what: f"Okay, undone: {what}.",
        "undo_none": "You have not booked anything by voice in the last 10 minutes.",
        "kinds": {"added": "put away", "eaten": "eaten", "thrown": "thrown away", "opened": "opened", "moved": "moved", "taken": "taken out"},
        "which_dish": lambda names: f"Which dish do you mean: {names}?",
        "no_session": "No cooking mode is running. Start it on a recipe with Start cooking.",
        "step": lambda n, total, text: f"Step {n} of {total}: {text}",
        "last": "That was the last step. Enjoy your meal!",
        "cook_amount": lambda line: f"{line}.",
        "cook_amount_none": lambda q: f"{q} is not in the recipe.",
        "timer_set": lambda name, dur: f"Timer {name}: {dur}.",
        "timer_full": "Six timers are running already.",
        "timer_left": lambda items: f"Still {items}.",
        "timer_none": "No timer is running.",
        "timer_item": lambda name, dur: f"{name} {dur}",
        "core_reached": lambda dish, temp: f"{dish}: core temperature reached, {temp}.",
        "core_lost": lambda dish: f"{dish}: the thermometer does not answer any more. Please check.",
        "timer_done": lambda name: f"The timer {name} is done.",
        "minutes": lambda n: "1 minute" if n == 1 else f"{n} minutes",
        "seconds": lambda n: f"{n} seconds",
    },
    "fr": {
        "q_list": "Sur la liste de courses ?",
        "q_which": lambda names: f"Lequel : {names} ?",
        "several": lambda name: f"Il y a plusieurs {name}.",
        "q_plan": "Je le prévois pour aujourd'hui ?",
        "planned": lambda title: f"D'accord, {title} est prévu pour aujourd'hui.",
        "no_here": "Je ne sais pas où se trouve cette enceinte. Donne-lui une pièce dans Home Assistant.",
        "yes": ["oui", "oui merci", "volontiers", "ok", "bien sûr", "vas y"],
        "no": ["non", "non merci", "pas maintenant", "plus tard"],
        "and": "et", "more": lambda n: f"et {n} autres",
        "in": lambda place: f"dans {place}", "opened": "entamé",
        "today": "périme aujourd'hui", "tomorrow": "périme demain", "days": lambda n: f"périme dans {n} jours", "expired": "est périmé",
        "have_yes": lambda name, n, places: f"Oui, {name} : {n} – {places}." if n > 1 else f"Oui, {name} – {places}.",
        "have_no": lambda q: f"Non, je n'ai pas trouvé {q} dans le stock.",
        "where": lambda name, places: f"{name} : {places}.",
        "first": lambda when: f"Le premier {when}.",
        "ask": lambda names: f"Lequel veux-tu dire : {names} ? Dis le nom complet, s'il te plaît.",
        "no_container": lambda q: f"Je ne connais pas de contenant {q}.",
        "container_empty": lambda name: f"{name} est vide.",
        "container": lambda name, content, until: f"Dans {name}, il y a {content}" + (f", à consommer avant le {until}." if until else "."),
        "today_plan": lambda titles: f"Aujourd'hui, c'est {titles}.",
        "today_missing": lambda items: f"Il manque encore : {items}.",
        "today_thaw": lambda items: f"À décongeler : {items}.",
        "fits": lambda title, have, total: f"Rien n'est prévu. Avec le stock, {title} convient, {have} ingrédients sur {total} sont là.",
        "rescue": lambda items: f"Rien n'est prévu. À consommer bientôt : {items}.",
        "nothing": "Rien n'est prévu, et rien ne presse.",
        "mealie_fits": lambda title, have, total, soon: f"De Mealie, {title} convient : {have} ingrédients sur {total} sont là" + (f", et ça utilise {soon}." if soon else "."),
        "mealie_none": "Je n'ai rien trouvé dans Mealie qui convienne au stock.",
        "mealie_off": "Mealie n'est pas configuré dans Home Assistant.",
        "nutrition": lambda title, kcal, protein, missing: f"{title} a environ {kcal} kilocalories et {protein} grammes de protéines par portion" + (f" – sans {missing} ingrédient{'s' if missing != 1 else ''} sans valeurs nutritionnelles." if missing else "."),
        "nutrition_none": lambda title: f"Je ne connais pas les valeurs nutritionnelles de {title} – elles manquent aux ingrédients en stock.",
        "recipe_unknown": lambda name: f"Il n'y a pas de recette {name} dans le livre de recettes.",
        "low_none": "Rien n'est sous le stock minimum.",
        "low": lambda items: f"Bientôt épuisé : {items}.",
        "used_up": lambda name, left: f"D'accord, {name} est sorti du stock." + (f" Il en reste {left}." if left else " C'était le dernier."),
        "thrown": lambda name, left: f"D'accord, {name} est noté comme jeté." + (f" Il en reste {left}." if left else ""),
        "opened_ok": lambda name, until: f"D'accord, {name} est entamé" + (f", à consommer avant le {until}." if until else "."),
        "listed": lambda text: f"D'accord, {text} est sur la liste de courses.",
        "listed_already": lambda text: f"{text} est déjà sur la liste de courses.",
        "no_list": "Aucune liste de courses n'est configurée.",
        "not_found": lambda q: f"Je n'ai pas trouvé {q} dans le stock.",
        "not_empty": lambda name, content: f"{name} n'est pas vide, il y a {content}.",
        "filled": lambda name, content, until: f"D'accord, {name} est rempli de {content}" + (f", à consommer avant le {until}." if until else "."),
        "missing_slot": "Je n'ai pas compris. Dis aussi le nom, s'il te plaît.",
        "failed": "Désolé, cela n'a pas marché.",
        "used_up_n": lambda n, name, left: f"D'accord, {n} {name} sortis du stock." + (f" Il en reste {left}." if left else " C'étaient les derniers."),
        "thrown_n": lambda n, name, left: f"D'accord, {n} {name} notés comme jetés." + (f" Il en reste {left}." if left else ""),
        "half_container": lambda name, title: f"D'accord, le reste de {name} reste dans {title}.",
        "put_away": lambda n, name, place: f"D'accord, {n + ' ' if n else ''}{name} rangé" + (f" – {place}." if place else "."),
        "put_new": "Créé – ajoute prix et date sous Rangé récemment.",
        "ticked": "Coché sur la liste de courses.",
        "no_place": lambda q: f"Je ne connais pas d'endroit {q}.",
        "in_place": lambda place, items: f"{place} : {items}.",
        "in_place_empty": lambda place: f"{place} : rien n'y est noté.",
        "frozen": lambda name, until: f"D'accord, {name} est congelé" + (f", à consommer avant le {until}." if until else "."),
        "no_freezer": "Il n'y a pas de zone pour le congélateur.",
        "not_frozen": lambda q: f"{q} n'est pas congelé.",
        "already_frozen": lambda name: f"{name} est déjà au congélateur.",
        "thawed": lambda name, until: f"D'accord, {name} décongèle" + (f", à consommer avant le {until}." if until else "."),
        "shelf": lambda food, parts: f"{food} : {parts}.",
        "shelf_unknown": lambda q: f"Combien de temps se conserve {q} n'est pas dans mon tableau.",
        "shelf_fridge": lambda d: f"au frigo {d}", "shelf_freezer": lambda d: f"congelé {d}", "shelf_pantry": lambda d: f"au placard {d}",
        "shelf_opened": lambda d: f"une fois entamé {d}", "shelf_no": "à ne pas conserver là",
        "span_days": lambda n: "1 jour" if n == 1 else f"{n} jours", "span_weeks": lambda n: "1 semaine" if n == 1 else f"{n} semaines",
        "span_months": lambda n: f"{n} mois", "span_years": lambda n: "1 an" if n == 1 else f"environ {n} ans",
        "about": "environ",
        "undone": lambda what: f"D'accord, annulé : {what}.",
        "undo_none": "Tu n'as rien réservé à la voix ces 10 dernières minutes.",
        "kinds": {"added": "rangé", "eaten": "mangé", "thrown": "jeté", "opened": "entamé", "moved": "déplacé", "taken": "retiré"},
        "which_dish": lambda names: f"De quel plat parles-tu : {names} ?",
        "no_session": "Aucun mode cuisine n'est en cours. Lance-le sur une recette avec Commencer à cuisiner.",
        "step": lambda n, total, text: f"Étape {n} sur {total} : {text}",
        "last": "C'était la dernière étape. Bon appétit !",
        "cook_amount": lambda line: f"{line}.",
        "cook_amount_none": lambda q: f"{q} n'est pas dans la recette.",
        "timer_set": lambda name, dur: f"Minuteur {name} : {dur}.",
        "timer_full": "Six minuteurs tournent déjà.",
        "timer_left": lambda items: f"Encore {items}.",
        "timer_none": "Aucun minuteur ne tourne.",
        "timer_item": lambda name, dur: f"{name} {dur}",
        "core_reached": lambda dish, temp: f"{dish} : température à cœur atteinte, {temp}.",
        "core_lost": lambda dish: f"{dish} : le thermomètre ne répond plus. À vérifier.",
        "timer_done": lambda name: f"Le minuteur {name} est terminé.",
        "minutes": lambda n: "1 minute" if n == 1 else f"{n} minutes",
        "seconds": lambda n: f"{n} secondes",
    },
    "nl": {
        "q_list": "Op de boodschappenlijst?",
        "q_which": lambda names: f"Welke: {names}?",
        "several": lambda name: f"Er zijn meerdere {name}.",
        "q_plan": "Voor vandaag plannen?",
        "planned": lambda title: f"Oké, {title} staat voor vandaag gepland.",
        "no_here": "Ik weet niet waar deze speaker staat. Geef hem een ruimte in Home Assistant.",
        "yes": ["ja", "ja graag", "graag", "oké", "ok", "prima", "doe maar"],
        "no": ["nee", "nee dank je", "niet nodig", "laat maar", "later"],
        "and": "en", "more": lambda n: f"en nog {n}",
        "in": lambda place: f"in {place}", "opened": "aangebroken",
        "today": "verloopt vandaag", "tomorrow": "verloopt morgen", "days": lambda n: f"verloopt over {n} dagen", "expired": "is verlopen",
        "have_yes": lambda name, n, places: f"Ja, {name}: {n} – {places}." if n > 1 else f"Ja, {name} – {places}.",
        "have_no": lambda q: f"Nee, {q} heb ik niet in de voorraad gevonden.",
        "where": lambda name, places: f"{name}: {places}.",
        "first": lambda when: f"De eerste {when}.",
        "ask": lambda names: f"Welke bedoel je: {names}? Zeg alsjeblieft de volledige naam.",
        "no_container": lambda q: f"Een bak {q} ken ik niet.",
        "container_empty": lambda name: f"{name} is leeg.",
        "container": lambda name, content, until: f"In {name} zit {content}" + (f", houdbaar tot {until}." if until else "."),
        "today_plan": lambda titles: f"Vandaag eten we {titles}.",
        "today_missing": lambda items: f"Er ontbreekt nog: {items}.",
        "today_thaw": lambda items: f"Nog ontdooien: {items}.",
        "fits": lambda title, have, total: f"Er is niets gepland. Uit de voorraad past {title}, {have} van {total} ingrediënten zijn er.",
        "rescue": lambda items: f"Er is niets gepland. Binnenkort opmaken: {items}.",
        "nothing": "Er is niets gepland en niets moet dringend op.",
        "mealie_fits": lambda title, have, total, soon: f"Uit Mealie past {title}: {have} van {total} ingrediënten zijn er" + (f", en het gebruikt {soon}." if soon else "."),
        "mealie_none": "Ik vond niets in Mealie dat bij de voorraad past.",
        "mealie_off": "Mealie is niet ingesteld in Home Assistant.",
        "nutrition": lambda title, kcal, protein, missing: f"{title} heeft per portie ongeveer {kcal} kilocalorieën en {protein} gram eiwit" + (f" – zonder {missing} ingrediënt{'en' if missing != 1 else ''} zonder voedingswaarden." if missing else "."),
        "nutrition_none": lambda title: f"Ik ken de voedingswaarden van {title} niet – de ingrediënten in voorraad missen ze.",
        "recipe_unknown": lambda name: f"Er staat geen recept {name} in het receptenboek.",
        "low_none": "Niets zit onder de minimumvoorraad.",
        "low": lambda items: f"Bijna op: {items}.",
        "used_up": lambda name, left: f"Oké, {name} is uitgeboekt." + (f" Nog {left} over." if left else " Dat was de laatste."),
        "thrown": lambda name, left: f"Oké, {name} is als weggegooid geboekt." + (f" Nog {left} over." if left else ""),
        "opened_ok": lambda name, until: f"Oké, {name} is aangebroken" + (f", houdbaar tot {until}." if until else "."),
        "listed": lambda text: f"Oké, {text} staat op de boodschappenlijst.",
        "listed_already": lambda text: f"{text} staat al op de boodschappenlijst.",
        "no_list": "Er is geen boodschappenlijst ingesteld.",
        "not_found": lambda q: f"{q} heb ik niet in de voorraad gevonden.",
        "not_empty": lambda name, content: f"{name} is niet leeg, er zit {content} in.",
        "filled": lambda name, content, until: f"Oké, {name} is gevuld met {content}" + (f", houdbaar tot {until}." if until else "."),
        "missing_slot": "Dat heb ik niet begrepen. Zeg alsjeblieft ook de naam.",
        "failed": "Sorry, dat is niet gelukt.",
        "used_up_n": lambda n, name, left: f"Oké, {n} {name} uitgeboekt." + (f" Nog {left} over." if left else " Dat waren de laatste."),
        "thrown_n": lambda n, name, left: f"Oké, {n} {name} als weggegooid geboekt." + (f" Nog {left} over." if left else ""),
        "half_container": lambda name, title: f"Oké, de rest van de {name} blijft in {title}.",
        "put_away": lambda n, name, place: f"Oké, {n + ' ' if n else ''}{name} opgeborgen" + (f" – {place}." if place else "."),
        "put_new": "Nieuw aangemaakt – vul prijs en datum aan onder Onlangs opgeborgen.",
        "ticked": "Afgevinkt op de boodschappenlijst.",
        "no_place": lambda q: f"Een plek {q} ken ik niet.",
        "in_place": lambda place, items: f"{place}: {items}.",
        "in_place_empty": lambda place: f"{place}: daar staat niets.",
        "frozen": lambda name, until: f"Oké, {name} is ingevroren" + (f", houdbaar tot {until}." if until else "."),
        "no_freezer": "Er is geen plek voor de vriezer.",
        "not_frozen": lambda q: f"{q} is niet ingevroren.",
        "already_frozen": lambda name: f"{name} zit al in de vriezer.",
        "thawed": lambda name, until: f"Oké, {name} ontdooit" + (f", opmaken tot {until}." if until else "."),
        "shelf": lambda food, parts: f"{food}: {parts}.",
        "shelf_unknown": lambda q: f"Hoe lang {q} houdbaar is, staat niet in mijn tabel.",
        "shelf_fridge": lambda d: f"in de koelkast {d}", "shelf_freezer": lambda d: f"ingevroren {d}", "shelf_pantry": lambda d: f"in de voorraadkast {d}",
        "shelf_opened": lambda d: f"aangebroken {d}", "shelf_no": "daar niet te bewaren",
        "span_days": lambda n: "1 dag" if n == 1 else f"{n} dagen", "span_weeks": lambda n: "1 week" if n == 1 else f"{n} weken",
        "span_months": lambda n: "1 maand" if n == 1 else f"{n} maanden", "span_years": lambda n: "1 jaar" if n == 1 else f"ongeveer {n} jaar",
        "about": "ongeveer",
        "undone": lambda what: f"Oké, ongedaan gemaakt: {what}.",
        "undo_none": "Je hebt de laatste 10 minuten niets met spraak geboekt.",
        "kinds": {"added": "opgeborgen", "eaten": "gegeten", "thrown": "weggegooid", "opened": "aangebroken", "moved": "verplaatst", "taken": "uitgenomen"},
        "which_dish": lambda names: f"Welk gerecht bedoel je: {names}?",
        "no_session": "Er loopt geen kookmodus. Start die bij een recept met Beginnen met koken.",
        "step": lambda n, total, text: f"Stap {n} van {total}: {text}",
        "last": "Dat was de laatste stap. Eet smakelijk!",
        "cook_amount": lambda line: f"{line}.",
        "cook_amount_none": lambda q: f"{q} staat niet in het recept.",
        "timer_set": lambda name, dur: f"Timer {name}: {dur}.",
        "timer_full": "Er lopen al zes timers.",
        "timer_left": lambda items: f"Nog {items}.",
        "timer_none": "Er loopt geen timer.",
        "timer_item": lambda name, dur: f"{name} {dur}",
        "core_reached": lambda dish, temp: f"{dish}: kerntemperatuur bereikt, {temp}.",
        "core_lost": lambda dish: f"{dish}: de thermometer meldt zich niet meer. Even kijken.",
        "timer_done": lambda name: f"De timer {name} is klaar.",
        "minutes": lambda n: "1 minuut" if n == 1 else f"{n} minuten",
        "seconds": lambda n: f"{n} seconden",
    },
}


def _lang(language: str | None) -> str:
    code = (language or "en").split("-")[0].lower()
    return code if code in _TEXT else "en"


def spoken_date(value: str | date | None, language: str) -> str | None:
    """'14. Dezember' / 'December 14' / '14 décembre' / '14 december' (the year only when it is not this year)."""
    if not value:
        return None
    try:
        day = value if isinstance(value, date) else date.fromisoformat(str(value)[:10])
    except ValueError:
        return None
    lang = _lang(language)
    month = _MONTHS[lang][day.month - 1]
    year = f" {day.year}" if day.year != dt_util.now().date().year else ""
    if lang == "de":
        return f"{day.day}. {month}{year}"
    if lang == "en":
        return f"{month} {day.day}{',' + year if year else ''}"
    return f"{day.day} {month}{year}"


def clean_name(spoken: str | None) -> str:
    """The product name as spoken without articles, quotes and punctuation at the end."""
    text = " ".join(str(spoken or "").replace("“", "").replace("”", "").replace('"', "").split()).strip(" .,!?;:")
    return _ARTICLES.sub("", text).strip()


def _is_number(text: str) -> bool:
    try:
        float(text)
    except (TypeError, ValueError):
        return False
    return True


_HALF = re.compile(
    r"^(?:die\s+|eine\s+|ein\s+)?(?:hälfte|halbe|halbes|half|la\s+moitié|de\s+helft)\b\s*(?:von\s+der|von\s+dem|vom|von|der|des|of\s+the|of|the|du|de\s+la|des|de|l'|van\s+de|van\s+het|van)?\s*",
    re.IGNORECASE,
)
_UNIT_WORDS = {
    "g": ("g", "gramm", "gram", "grams", "grammes", "gr"),
    "ml": ("ml", "milliliter", "millilitre", "millilitres", "milliliters"),
    "pcs": ("stück", "stk", "piece", "pieces", "pcs", "stuks", "stuk", "morceaux", "morceau", "packungen", "packung", "packs",
            "pack", "packets", "packet", "pakjes", "pakje", "paquets", "paquet", "dosen", "gläser", "flaschen", "bottles",
            "cans", "jars", "boîtes", "bouteilles", "flessen", "blikken", "potten"),
}


def split_amount(spoken: str | None) -> tuple[float | None, bool, str | None, str]:
    """7.2 (#363): '2 Joghurts' → (2, False, None, 'Joghurts'), '200 Gramm Mehl' → (200, False, 'g', 'Mehl'),
    'die Hälfte vom Chili' → (None, True, None, 'Chili'), 'zwei Packungen Nudeln' → (2, False, 'pcs', 'Nudeln')."""
    text = " ".join(str(spoken or "").split())
    if half := _HALF.match(text):
        return None, True, None, text[half.end():].strip() or text
    words = text.split(" ")
    if len(words) < 2:
        return None, False, None, text
    value = spoken_number(words[0])
    if value is None:
        return None, False, None, text
    rest = words[1:]
    unit = None
    for key, names in _UNIT_WORDS.items():
        if rest and rest[0].casefold().rstrip(".") in names:
            unit, rest = key, rest[1:]
            break
    if rest and rest[0].casefold() in ("of", "de", "d'", "van"):
        rest = rest[1:]
    return (value, False, unit, " ".join(rest)) if rest else (None, False, None, text)


def _key(text: str | None) -> str:
    return " ".join(str(text or "").split()).casefold()


def _join(words: list[str], conj: str) -> str:
    return words[0] if len(words) == 1 else f"{', '.join(words[:-1])} {conj} {words[-1]}"


def _named(words: list[str], text: dict[str, Any]) -> str:
    shown = words[:MAX_NAMED]
    if len(words) > MAX_NAMED:
        return f"{', '.join(shown)} {text['more'](len(words) - MAX_NAMED)}"
    return _join(shown, text["and"])


@dataclass
class Answer:
    """What to say, and whether something was booked or a question is open."""

    speech: str
    ok: bool = True
    booked: bool = False
    choices: list[str] | None = None
    data: dict[str, Any] | None = None
    # 7.5 (#369): a follow-up question – {"kind": "yes_no"|"choice", "question", "options"?, "then": {...}}
    ask: dict[str, Any] | None = None

    def as_dict(self) -> dict[str, Any]:
        return {
            "speech": self.speech,
            "ok": self.ok,
            "booked": self.booked,
            **({"choices": self.choices} if self.choices else {}),
            **({"ask": self.ask} if self.ask else {}),
            **(self.data or {}),
        }


# ----- what is there -----


def entries(hass: HomeAssistant, include_leisure: bool = False) -> list[dict[str, Any]]:
    """Everything with content (containers, bags, packs, household items, medicines), switched-off kinds left out."""
    from .expiry import _FEATURE_OF  # noqa: PLC0415 - expiry imports a lot
    from .lending import is_lent  # noqa: PLC0415 - avoids an import cycle

    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)

    def state(platform: str, cc: str, key: str):
        entity_id = entity_id_of(hass, platform, cc, key)
        st = hass.states.get(entity_id) if entity_id else None
        return None if st is None or st.state in (STATE_UNKNOWN, STATE_UNAVAILABLE) else st

    from .freezing import _storage_of_area  # noqa: PLC0415
    from .shelf_life import FREEZER  # noqa: PLC0415

    freezers = {a.id for a in ar.async_get(hass).async_list_areas() if _storage_of_area(hass, a) == FREEZER}
    from .household import leisure_area_ids, leisure_everyone  # noqa: PLC0415

    # 7.8.1 (#419): satellites have no user – "Genuss / Hobby" only when everyone may see it
    hidden = set() if include_leisure or leisure_everyone(hass) else leisure_area_ids(hass)
    out: list[dict[str, Any]] = []
    today = dt_util.now().date()
    for entry in hass.config_entries.async_entries(DOMAIN):
        cc = entry.data.get(CONF_CC)
        kind = kind_of(entry)
        if not cc or kind == KIND_VOUCHER or not feature_on(hass, _FEATURE_OF.get(kind, "")):
            continue
        content_state = state("text", cc, "content")
        content = (content_state.state if content_state else "").strip()
        if content and is_lent(hass, cc):
            continue  # 7.60 (#514): not at home
        count = 1
        unit = None
        if kind in PACK_KINDS:
            portions = state("number", cc, "portions")
            unit = state("select", cc, "unit")
            try:
                count = int(float(portions.state)) if portions else 1
            except ValueError:
                count = 1
            if count <= 0 or (unit and unit.state not in ("pieces", "portions")):
                count = 1
        best = state("date", cc, "best_before")
        try:
            best_before = date.fromisoformat(best.state) if best else None
        except ValueError:
            best_before = None
        comp = state("text", cc, "compartment")
        device = device_of(hass, cc, entry)
        area_id = device.area_id if device else None
        if area_id in hidden:
            continue
        out.append(
            {
                "cc": cc,
                "kind": kind,
                "title": entry.title,
                "device_id": device.id if device else None,
                "content": content,
                "count": count,
                "area": storage_context(hass, cc).area_name or "",
                "compartment": (comp.state if comp else "").strip(),
                "best_before": best_before.isoformat() if best_before else None,
                "days_left": (best_before - today).days if best_before else None,
                "opened": bool(content_state and is_open(content_state.attributes)),
                "group": stock.group_of(content) if stock is not None and content else None,
                "area_id": area_id,
                "frozen": area_id in freezers,
                "unit": unit.state if unit else None,
                "amount": float(portions.state) if kind in PACK_KINDS and portions and _is_number(portions.state) else None,
            }
        )
    return out


def match(rows: list[dict[str, Any]], spoken: str) -> tuple[list[dict[str, Any]], list[str]]:
    """The entries meant by a spoken name, and the product names if it is unclear which one.

    Order: the exact name, the group (Milk for whole and semi-skimmed milk – the group is meant, no question),
    the name as a whole word inside product names (one product: it; several: ask), then a close spelling.
    """
    query = _key(clean_name(spoken))
    filled = [r for r in rows if r["content"]]
    if not query:
        return [], []
    exact = [r for r in filled if _key(r["content"]) == query]
    if exact:
        return exact, []
    group = [r for r in filled if _key(r["group"]) == query]
    if group:
        return group, []
    word = re.compile(rf"(?<!\w){re.escape(query)}(?!\w)")
    inside = [r for r in filled if word.search(_key(r["content"]))] or [r for r in filled if query in _key(r["content"])]
    names = sorted({r["content"] for r in inside}, key=str.casefold)
    if len(names) == 1:
        return inside, []
    if len(names) > 1:
        return inside, names
    keys = {_key(r["content"]): r["content"] for r in filled}
    close = difflib.get_close_matches(query, list(keys), n=3, cutoff=0.78)
    if len(close) == 1:
        return [r for r in filled if _key(r["content"]) == close[0]], []
    if close:
        names = sorted({keys[c] for c in close}, key=str.casefold)
        return [r for r in filled if _key(r["content"]) in close], names
    return [], []


def find_container(rows: list[dict[str, Any]], spoken: str) -> dict[str, Any] | None:
    """A container by its name ('Dose 3', 'box 3', '3')."""
    query = _key(clean_name(spoken))
    if not query:
        return None
    containers = [r for r in rows if r["kind"] == KIND_CONTAINER]
    for row in containers:
        if _key(row["title"]) == query:
            return row
    number = re.fullmatch(rf"(?:{_CONTAINER_WORDS}\s*)?(?:nr\.?|nummer|number|numéro|nummer)?\s*(\w+)", query)
    wanted = number.group(1) if number else query
    as_number = spoken_number(wanted)  # 7.2 (#363): "Dose drei"
    if as_number is not None and as_number == int(as_number):
        wanted = str(int(as_number))
    for row in containers:
        title = _key(row["title"])
        last = re.search(r"(\w+)$", title)
        if last and last.group(1) == wanted.casefold():
            return row
    return None


def _place(row: dict[str, Any]) -> str:
    return f"{row['area']}, {row['compartment']}" if row["area"] and row["compartment"] else row["area"] or row["compartment"] or row["title"]


def _when(text: dict[str, Any], days: int | None) -> str | None:
    if days is None:
        return None
    if days < 0:
        return text["expired"]
    if days == 0:
        return text["today"]
    if days == 1:
        return text["tomorrow"]
    return text["days"](days)


def _places_text(rows: list[dict[str, Any]], text: dict[str, Any], with_count: bool) -> str:
    by_place: dict[str, int] = {}
    opened: set[str] = set()
    for row in rows:
        place = _place(row)
        by_place[place] = by_place.get(place, 0) + row["count"]
        if row["opened"]:
            opened.add(place)
    parts = []
    for place, n in sorted(by_place.items(), key=lambda kv: -kv[1]):
        bit = (f"{n} " if with_count and len(by_place) > 1 else "") + text["in"](place)
        if place in opened:
            bit += f" ({text['opened']})"
        parts.append(bit)
    return _named(parts, text)


def _pick(rows: list[dict[str, Any]], area_id: str | None = None) -> dict[str, Any]:
    """The entry to book: (7.5, #370: in the speaker's area first,) opened first, then the earliest date, then the area name."""
    return sorted(rows, key=lambda r: (bool(area_id) and r.get("area_id") != area_id, not r["opened"], r["best_before"] or "9999", r["area"].casefold()))[0]


_HERE = {"hier", "hierher", "hierhin", "hier hin", "da", "here", "over here", "ici", "là"}


def is_here(spoken: str | None) -> bool:
    """7.5 (#370): "hier", "here", "ici" – the area of the speaker."""
    return _key(_PLACE_WORDS.sub("", " ".join(str(spoken or "").split())).strip(" .,!?")) in _HERE or _key(spoken) in _HERE


def _here_place(hass: HomeAssistant, area_id: str | None) -> tuple[str, str | None, str | None] | None:
    area = ar.async_get(hass).async_get_area(area_id) if area_id else None
    return (area.name, area.id, None) if area else None


# ----- answers -----


async def async_answer(
    hass: HomeAssistant,
    intent_type: str,
    slots: dict[str, Any] | None = None,
    language: str | None = None,
    user_id: str | None = None,
    area_id: str | None = None,
) -> Answer:
    """Answer a question or carry out a booking; never raises for things a person may say.

    `area_id` (7.5, #370): the area of the speaker – "here", and bookings prefer entries there."""
    intent_type = _SHORT.get(intent_type, intent_type)
    lang = _lang(language or hass.config.language)
    text = pick(_TEXT, lang)
    raw = {k: " ".join(str(v or "").split()).strip(" .,!?") for k, v in (slots or {}).items() if v}
    slots = {k: clean_name(v) if k not in ("content", "minutes", "name", "place", "day") else v for k, v in raw.items()}
    if "product" in raw:
        slots["_raw"] = raw["product"]
    if area_id:
        slots["_area"] = area_id
    if intent_type not in ALL_INTENTS:
        return Answer(text["failed"], ok=False)
    if any(not slots.get(name) for name in _NEEDS.get(intent_type, ())):
        return Answer(text["missing_slot"], ok=False)
    if intent_type == UNDO:
        return await _undo(hass, slots, lang, text, user_id)
    try:
        handler = _HANDLERS[intent_type]
        if intent_type in BOOKINGS:
            kind = {
                USED_UP: "eaten", THROWN_AWAY: "thrown", OPENED: "opened", FILL: "added", PUT_AWAY: "added", FREEZE: "moved", THAW: "moved",
                COOKED: "cooked", CHANGED: "eaten",
            }.get(intent_type)
            await after_events()
            with journal_scope(kind, user_id, via=VIA):
                answer = await handler(hass, slots, lang, text)
        else:
            answer = await handler(hass, slots, lang, text)
    except HomeAssistantError:
        return Answer(text["failed"], ok=False)
    if answer.choices and not answer.ask:
        # 7.5 (#369): "Which one: Heinz Ketchup or Curry Ketchup?" – answered with a name, the same request again
        _amount, _half, _unit, name = split_amount(raw.get("product") or "")
        keep = {k: v for k, v in raw.items() if k != "product"}
        answer.ask = {
            "kind": "choice",
            "question": text["q_which"](_join(answer.choices, _OR[lang])),
            "options": answer.choices,
            "several": text["several"](clean_name(name) or raw.get("product") or ""),
            "then": {"intent": intent_type, "slots": keep, "raw": raw.get("product") or "", "name": name},
        }
    return answer


async def _have(hass, slots, lang, text, where: bool = False) -> Answer:
    # 7.6 (#371): "Haben wir AA-Batterien?" – the batteries of that type and the devices that need them
    if not where and re.search(r"(?i)batter|\bpiles?\b", slots.get("_raw") or ""):
        from .voice_household import _battery_stock, spoken_battery_type  # noqa: PLC0415

        if spoken_battery_type(slots["_raw"]):
            return await _battery_stock(hass, slots, lang, text)
    rows, names = match(entries(hass), slots["product"])
    if not rows:
        return Answer(text["have_no"](slots["product"]), ok=False)
    if names and len(names) > MAX_NAMED:
        names = names[:MAX_NAMED]
    total = sum(r["count"] for r in rows)
    name = slots["product"] if (names or len({r['content'] for r in rows}) > 1) else rows[0]["content"]
    places = _places_text(rows, text, with_count=True)
    speech = text["where"](name, places) if where else text["have_yes"](name, total, places)
    dated = [r for r in rows if r["days_left"] is not None]
    if dated and not where:
        first = min(dated, key=lambda r: r["days_left"])
        soon = _when(text, first["days_left"])
        if soon and first["days_left"] <= 7:
            speech += " " + text["first"](soon)
    return Answer(speech, data={"products": sorted({r["content"] for r in rows}, key=str.casefold), "count": total})


async def _how_much(hass, slots, lang, text) -> Answer:
    """7.15 (#407): how much flour is left? – the amount with opened packs counted by what is left."""
    from .weight_service import how_much  # noqa: PLC0415

    rows, names = match(entries(hass), slots["product"])
    if not rows:
        return Answer(text["have_no"](slots["product"]), ok=False)
    name = slots["product"] if (names or len({r["content"] for r in rows}) > 1) else rows[0]["content"]
    info = how_much(hass, rows)
    return Answer(speak_how_much(name, info, lang), data={k: info[k] for k in ("amount", "unit", "opened", "full", "containers") if k in info})


_HOW_MUCH_WORDS = {
    "de": {"opened": ("eine angebrochene Packung", "{n} angebrochene Packungen"), "full": ("eine volle", "{n} volle"),
           "full_only": ("eine volle Packung", "{n} volle Packungen"), "box": ("ein Behälter", "{n} Behälter"), "and": " und "},
    "en": {"opened": ("one opened pack", "{n} opened packs"), "full": ("one full", "{n} full"),
           "full_only": ("one full pack", "{n} full packs"), "box": ("one container", "{n} containers"), "and": " and "},
    "fr": {"opened": ("un paquet entamé", "{n} paquets entamés"), "full": ("un plein", "{n} pleins"),
           "full_only": ("un paquet plein", "{n} paquets pleins"), "box": ("un contenant", "{n} contenants"), "and": " et "},
    "nl": {"opened": ("één aangebroken verpakking", "{n} aangebroken verpakkingen"), "full": ("één volle", "{n} volle"),
           "full_only": ("één volle verpakking", "{n} volle verpakkingen"), "box": ("één bak", "{n} bakken"), "and": " en "},
}


def speak_how_much(name: str, info: dict[str, Any], lang: str) -> str:
    """"About 600 g of flour is left – one opened pack and one full." (7.15, #407)"""
    from .weights import amount_text  # noqa: PLC0415

    lang = lang if lang in _HOW_MUCH_WORDS else "en"
    words = _HOW_MUCH_WORDS[lang]
    opened, full, boxes = info.get("opened", 0), info.get("full", 0), info.get("containers", 0)
    counts = [("opened", opened), ("full", full), ("box", boxes)] if opened or boxes else [("full_only", full)]
    parts = [words[k][0] if n == 1 else words[k][1].format(n=n) for k, n in counts if n]
    joined = parts[0] if len(parts) == 1 else (", ".join(parts[:-1]) + words["and"] + parts[-1]) if parts else ""
    tail = f" – {joined}." if joined else "."
    if info.get("amount") is None:
        unknown = {
            "de": f"Von {name} ist noch etwas da ({joined}), die Menge kenne ich aber nicht – trag den Inhalt der Packung ein.",
            "en": f"There is still some {name} ({joined}), but I do not know how much – enter the content of the pack.",
            "fr": f"Il reste du {name} ({joined}), mais je ne connais pas la quantité – indiquez le contenu du paquet.",
            "nl": f"Er is nog {name} ({joined}), maar ik weet niet hoeveel – vul de inhoud van de verpakking in.",
        }
        return unknown[lang]
    amount = amount_text(info["amount"], info["unit"])
    if lang != "en":
        amount = amount.replace(".", ",")
    return {
        "de": f"Von {name} sind noch etwa {amount} da{tail}",
        "en": f"About {amount} of {name} is left{tail}",
        "fr": f"Il reste environ {amount} de {name}{tail}",
        "nl": f"Er is nog ongeveer {amount} {name}{tail}",
    }[lang]


async def _where(hass, slots, lang, text) -> Answer:
    return await _have(hass, slots, lang, text, where=True)


async def _expiring(hass, slots, lang, text) -> Answer:
    from .expiry import build_speech, collect_expiring, soon_days  # noqa: PLC0415
    from .household import leisure_everyone  # noqa: PLC0415

    items = collect_expiring(hass, soon_days(hass), True, leisure=leisure_everyone(hass))
    if slots.get("place"):
        # 7.5 (#370): "What expires here?" – the speaker's area (or a named one)
        place = _here_place(hass, slots.get("_area")) if is_here(slots["place"]) else find_place(hass, entries(hass), slots["place"])
        if place is None:
            return Answer(text["no_here"] if is_here(slots["place"]) else text["no_place"](slots["place"]), ok=False)
        items = [i for i in items if _key(i.get("area") or "") == _key(place[0])]
    return Answer(build_speech(items, lang), data={"count": len(items)})


async def _container(hass, slots, lang, text) -> Answer:
    row = find_container(entries(hass), slots["container"])
    if row is None:
        return Answer(text["no_container"](slots["container"]), ok=False)
    if not row["content"]:
        return Answer(text["container_empty"](row["title"]))
    return Answer(text["container"](row["title"], row["content"], spoken_date(row["best_before"], lang)), data={"content": row["content"]})


async def _cook_today(hass, slots, lang, text) -> Answer:
    from .cooking import rank_recipes, stock_items  # noqa: PLC0415
    from .expiry import soon_days  # noqa: PLC0415
    from .plan import async_meal_today  # noqa: PLC0415
    from .recipe_book import async_get_recipe_book  # noqa: PLC0415
    from .rescue import async_rescue_list  # noqa: PLC0415

    today = await async_meal_today(hass)
    if today["plans"]:
        titles = _join([p["title"] for p in today["plans"]], text["and"])
        speech = text["today_plan"](titles)
        missing = [m for p in today["plans"] for m in p["missing"]]
        thaw = [t for p in today["plans"] for t in p["thaw"]]
        if missing:
            speech += " " + text["today_missing"](_named(missing, text))
        if thaw:
            speech += " " + text["today_thaw"](_named(thaw, text))
        return Answer(speech, data={"plans": [p["title"] for p in today["plans"]]})

    book = await async_get_recipe_book(hass)
    lacking = {r["id"] for r in book.as_list() if book.missing_equipment(r)}  # 7.8 (#395)
    ranked = [r for r in rank_recipes(book.as_list(), stock_items(hass), soon_days(hass)) if r["recipe_id"] not in lacking]
    if ranked and ranked[0]["have"] / ranked[0]["total"] >= 0.5:
        best = ranked[0]
        ask = {"kind": "yes_no", "question": text["q_plan"], "then": {"action": "plan_today", "title": best["title"], "recipe_id": best.get("recipe_id")}}
        return Answer(text["fits"](best["title"], best["have"], best["total"]), data={"recipe": best["title"]}, ask=ask)
    rescue = await async_rescue_list(hass)
    if rescue["items"]:
        return Answer(text["rescue"](_named([i["content"] for i in rescue["items"]], text)))
    return Answer(text["nothing"])


async def _rescue_month(hass, slots, lang, text) -> Answer:
    """7.12 (#385): how much did we rescue this month?"""
    from .rescue_rate import async_rescue_overview, speak_rate  # noqa: PLC0415

    overview = await async_rescue_overview(hass)
    return Answer(speak_rate(overview, lang), data={"rate": overview["month"]["rate"], "rescued": overview["month"]["rescued"]})


async def _streak(hass, slots, lang, text) -> Answer:
    """7.12 (#385): what is our streak?"""
    from .rescue_rate import async_rescue_overview, speak_streak  # noqa: PLC0415

    overview = await async_rescue_overview(hass)
    return Answer(speak_streak(overview, lang), data={"streak": (overview.get("streak") or {}).get("days")})


async def _recipe_nutrition(hass, slots, lang, text) -> Answer:
    """7.12 (#385): how many calories does the lasagne have per portion?"""
    from .cooking import async_recipe_info  # noqa: PLC0415
    from .voice_household import _recipe_named  # noqa: PLC0415

    recipe = await _recipe_named(hass, slots["product"])
    if recipe is None:
        return Answer(text["recipe_unknown"](slots["product"]), ok=False)
    nutrition = (await async_recipe_info(hass, recipe, 1)).get("nutrition")
    if not nutrition:
        return Answer(text["nutrition_none"](recipe["title"]))
    protein = f"{nutrition['protein']:g}".replace(".", "," if lang != "en" else ".")
    return Answer(text["nutrition"](recipe["title"], int(nutrition["kcal"]), protein, nutrition["missing"]), data={"recipe": recipe["title"], **nutrition})


async def _offers_needed(hass, slots, lang, text) -> Answer:
    """7.11 (#382): offers of this week that we need (shopping list, running low, bought often)."""
    from .offers import async_offers_response  # noqa: PLC0415

    res = await async_offers_response(hass)
    return Answer(res["speech"], ok=res["configured"], data={"products": [m["name"] for m in res.get("matches", [])]})


async def _offer_for(hass, slots, lang, text) -> Answer:
    """7.11 (#382): is butter on offer?"""
    from .offers import async_offers_response  # noqa: PLC0415

    res = await async_offers_response(hass, product=slots["product"])
    return Answer(res["speech"], ok=res["configured"], data={"offers": [{k: o.get(k) for k in ("title", "shop", "price")} for o in res.get("offers", [])[:5]]})


async def _cook_mealie(hass, slots, lang, text) -> Answer:
    """7.10 (#377): which Mealie recipe uses what expires soon (without AI)."""
    from .mealie import async_ideas, available  # noqa: PLC0415

    if not available(hass):
        return Answer(text["mealie_off"], ok=False)
    try:
        ideas = await async_ideas(hass, 3)
    except HomeAssistantError:
        ideas = []
    if not ideas:
        return Answer(text["mealie_none"])
    best = ideas[0]
    soon = _join(best["soon_names"][:3], text["and"]) if best["soon_names"] else ""
    return Answer(text["mealie_fits"](best["title"], best["have"], best["total"], soon), data={"recipe": best["title"], "recipes": [r["title"] for r in ideas]})


async def _running_low(hass, slots, lang, text) -> Answer:
    from .stock_data import async_get_stock  # noqa: PLC0415
    from .stock_view import stock_overview  # noqa: PLC0415

    stock = await async_get_stock(hass)
    low = [item["name"] for item in stock_overview(hass, stock.minimums, stock) if item.get("low")]
    return Answer(text["low"](_named(low, text)) if low else text["low_none"], data={"count": len(low)})


async def _shopping_list(hass, slots, lang, text) -> Answer:
    from .together import async_shopping_list  # noqa: PLC0415

    result = await async_shopping_list(hass)
    return Answer(result["message"], data={"count": result["count"]})


async def _take(hass, slots, lang, text, outcome: str) -> Answer:
    from .notify_actions import async_run_action  # noqa: PLC0415
    from .stock import async_take_one  # noqa: PLC0415

    amount, half, unit, name = split_amount(slots.get("_raw") or slots["product"])
    rows, names = match(entries(hass), name)
    if names:
        return Answer(text["ask"](_join(names[:MAX_NAMED], _OR[lang])), ok=False, choices=names[:MAX_NAMED])
    if not rows:
        return Answer(text["not_found"](clean_name(name)), ok=False)
    row = _pick(rows, slots.get("_area"))
    content = row["content"]
    same = lambda: [r for r in entries(hass) if _key(r["content"]) == _key(content)]  # noqa: E731
    if row["kind"] not in PACK_KINDS:
        if half:
            # 7.2 (#363): half of a container – the rest stays, nothing is booked
            return Answer(text["half_container"](content, row["title"]), data={"product": content})
        await async_run_action(hass, "EATEN" if outcome == "eaten" else "THROWN", row["cc"])
        left = sum(r["count"] for r in same())
        say = text["used_up"] if outcome == "eaten" else text["thrown"]
        return Answer(say(content, left), booked=True, data={"product": content, "left": left}, ask=_ask_list(text, content, left) if row["kind"] in PACK_KINDS else None)
    # packs: an amount (2 yoghurts, 200 g, half) across packs, opened and earliest first
    if amount and unit in ("g", "ml") and row.get("unit") == unit and row.get("amount"):
        # an amount of a pack in g or ml: taken from the pack chosen like in the dashboard
        await async_take_one(hass, row["cc"], outcome, int(round(amount)))
        rest = sum(r.get("amount") or 0 for r in same() if r.get("unit") == unit)
        say_n = text["used_up_n"] if outcome == "eaten" else text["thrown_n"]
        return Answer(say_n(f"{amount:g} {unit}", content, f"{rest:g} {unit}" if rest else 0), booked=True, data={"product": content})
    total = sum(r["count"] for r in rows if _key(r["content"]) == _key(content))
    if half:
        wanted = max(1, round(total / 2))
    elif amount and (unit is None or unit == "pcs" or row.get("unit") == unit):
        wanted = int(round(amount))
    else:
        wanted = None
    taken = 0
    if wanted is None:
        await async_take_one(hass, row["cc"], outcome)
        taken = 1
    else:
        while taken < wanted:
            candidates = [r for r in same() if r["kind"] in PACK_KINDS]
            if not candidates:
                break
            step = min(wanted - taken, _pick(candidates, slots.get("_area"))["count"])
            await async_take_one(hass, _pick(candidates, slots.get("_area"))["cc"], outcome, step)
            taken += step
    left = sum(r["count"] for r in same())
    if taken > 1:
        say_n = text["used_up_n"] if outcome == "eaten" else text["thrown_n"]
        return Answer(say_n(taken, content, left), booked=True, data={"product": content, "left": left, "taken": taken}, ask=_ask_list(text, content, left))
    say = text["used_up"] if outcome == "eaten" else text["thrown"]
    return Answer(say(content, left), booked=True, data={"product": content, "left": left, "taken": taken}, ask=_ask_list(text, content, left))


def _ask_list(text: dict[str, Any], content: str, left: int) -> dict[str, Any] | None:
    """7.5 (#369): the last one is gone – onto the shopping list?"""
    if left:
        return None
    return {"kind": "yes_no", "question": text["q_list"], "then": {"intent": ADD_TO_LIST, "slots": {"product": content}}}


_OR = {"de": "oder", "en": "or", "fr": "ou", "nl": "of"}


async def _used_up(hass, slots, lang, text) -> Answer:
    return await _take(hass, slots, lang, text, "eaten")


async def _thrown(hass, slots, lang, text) -> Answer:
    return await _take(hass, slots, lang, text, "thrown")


async def _opened(hass, slots, lang, text) -> Answer:
    rows, names = match(entries(hass), slots["product"])
    if names:
        return Answer(text["ask"](_join(names[:MAX_NAMED], _OR[lang])), ok=False, choices=names[:MAX_NAMED])
    if not rows:
        return Answer(text["not_found"](slots["product"]), ok=False)
    closed = [r for r in rows if not r["opened"]]
    area_id = slots.get("_area")
    row = sorted(closed or rows, key=lambda r: (bool(area_id) and r.get("area_id") != area_id, r["best_before"] or "9999", r["area"].casefold()))[0]
    if closed:
        date_id = entity_id_of(hass, "date", row["cc"], "best_before")
        if not date_id:
            return Answer(text["failed"], ok=False)
        result = await hass.services.async_call(
            DOMAIN, "mark_opened", {"entity_id": date_id}, blocking=True, return_response=True
        )
        until = ((result or {}).get(date_id) or {}).get("best_before") if isinstance(result, dict) else None
    else:
        until = row["best_before"]
    return Answer(text["opened_ok"](row["content"], spoken_date(until, lang)), booked=bool(closed), data={"product": row["content"]})


async def _add_to_list(hass, slots, lang, text) -> Answer:
    from .shopping import async_add_to_shopping_list, shopping_list_for  # noqa: PLC0415
    from .stock import async_shop_product  # noqa: PLC0415
    from .stock_data import async_get_stock  # noqa: PLC0415
    from .stock_view import stock_overview  # noqa: PLC0415

    stock = await async_get_stock(hass)
    known = [{"content": item["name"], "group": None, **item} for item in stock_overview(hass, stock.minimums, stock)]
    rows, names = match([{**r, "count": 1, "kind": "", "title": "", "area": "", "compartment": "", "opened": False} for r in known], slots["product"])
    if names:
        return Answer(text["ask"](_join(names[:MAX_NAMED], _OR[lang])), ok=False, choices=names[:MAX_NAMED])
    try:
        if rows:
            added, item = await async_shop_product(hass, rows[0]["content"])
        else:
            todo = shopping_list_for(hass, slots["product"])
            if not todo:
                return Answer(text["no_list"], ok=False)
            item = slots["product"][:1].upper() + slots["product"][1:]
            added = await async_add_to_shopping_list(hass, todo, item)
    except HomeAssistantError:
        return Answer(text["no_list"], ok=False)
    return Answer((text["listed"] if added else text["listed_already"])(item), booked=added, data={"item": item})


async def _fill(hass, slots, lang, text) -> Answer:
    row = find_container(entries(hass), slots["container"])
    if row is None:
        return Answer(text["no_container"](slots["container"]), ok=False)
    if row["content"]:
        return Answer(text["not_empty"](row["title"], row["content"]), ok=False)
    cc = row["cc"]
    content = slots["content"][:1].upper() + slots["content"][1:]
    text_id = entity_id_of(hass, "text", cc, "content")
    filled_id = entity_id_of(hass, "datetime", cc, "filled_at")
    date_id = entity_id_of(hass, "date", cc, "best_before")
    await hass.services.async_call("text", "set_value", {"entity_id": text_id, "value": content}, blocking=True)
    if filled_id:
        await hass.services.async_call("datetime", "set_value", {"entity_id": filled_id, "datetime": dt_util.now()}, blocking=True)
    until = None
    if date_id:
        try:
            result = await hass.services.async_call(
                DOMAIN, "estimate_best_before", {"entity_id": date_id, "apply": True}, blocking=True, return_response=True
            )
            until = ((result or {}).get(date_id) or {}).get("best_before")
        except HomeAssistantError:
            until = None  # estimate switched off or nothing found: filled without a date, like in the dashboard
    return Answer(text["filled"](row["title"], content, spoken_date(until, lang)), booked=True, data={"container": row["title"]})


# ----- 7.2 (#363–#368): understand more -----

_PLACE_WORDS = re.compile(
    r"^(?:(?:im|in\s+der|in\s+dem|in\s+den|in\s+die|ins|in|auf\s+dem|auf\s+der|aufs|am|zum|zur|the|in\s+the|into\s+the|into|on\s+the|"
    r"dans\s+le|dans\s+la|dans\s+les|dans\s+l'|dans|au|à\s+la|sur\s+le|sur\s+la|in\s+de|in\s+het|op\s+de|naar\s+de|de|het|le|la|les|l')\s+)+",
    re.IGNORECASE,
)


def find_place(hass: HomeAssistant, rows: list[dict[str, Any]], spoken: str) -> tuple[str, str | None, str | None] | None:
    """An area (and maybe a compartment) as spoken: 'im Kühlschrank', 'Keller Regal', 'the basement shelf'.

    Returns (area name, area id, compartment) – the area may be None when only a compartment name fits."""
    query = _key(_PLACE_WORDS.sub("", " ".join(str(spoken or "").split())).strip(" .,!?"))
    if not query:
        return None
    areas = {_key(a.name): a for a in ar.async_get(hass).async_list_areas()}
    comps = {_key(r["compartment"]): r["compartment"] for r in rows if r["compartment"]}
    if query in areas:
        return areas[query].name, areas[query].id, None
    for name, area in sorted(areas.items(), key=lambda kv: -len(kv[0])):
        if query.startswith(name + " ") or query.startswith(name + "-"):
            rest = query[len(name):].strip(" -")
            comp = comps.get(rest) or next((c for k, c in comps.items() if k.startswith(rest)), rest)
            return area.name, area.id, comp
    if query in comps:
        return "", None, comps[query]
    close = difflib.get_close_matches(query, list(areas), n=1, cutoff=0.8)
    if close:
        return areas[close[0]].name, areas[close[0]].id, None
    return None


async def _put_away(hass, slots, lang, text) -> Answer:
    from .automation import async_add_stock  # noqa: PLC0415

    amount, _half, _unit, name = split_amount(slots.get("_raw") or slots["product"])
    name = clean_name(name)
    area_id = compartment = None
    if slots.get("place"):
        if is_here(slots["place"]):
            place = _here_place(hass, slots.get("_area"))
            if place is None:
                return Answer(text["no_here"], ok=False)
        else:
            place = find_place(hass, entries(hass), slots["place"])
        if place is None or place[1] is None:
            return Answer(text["no_place"](slots["place"]), ok=False)
        _area, area_id, compartment = place
    # the known spelling when it is in stock (Heinz Ketchup for "ketchup" only if unique)
    rows, names = match(entries(hass), name)
    if names:
        return Answer(text["ask"](_join(names[:MAX_NAMED], _OR[lang])), ok=False, choices=names[:MAX_NAMED])
    product = rows[0]["content"] if rows else name[:1].upper() + name[1:]
    packs = max(1, min(50, int(round(amount)))) if amount else 1
    try:
        result = await async_add_stock(hass, product, None, packs, None, area_id, compartment, None, via=VIA)
    except HomeAssistantError:
        return Answer(text["failed"], ok=False)
    after = next((r for r in entries(hass) if r["device_id"] == result.get("device_id")), None)
    where = text["in"](_place(after)) if after and (after["area"] or after["compartment"]) else None
    speech = text["put_away"](str(packs) if packs > 1 else "", result["product"], where)
    if result.get("new"):
        speech += " " + text["put_new"]
    if result.get("ticked"):
        speech += " " + text["ticked"]
    return Answer(speech, booked=True, data={"product": result["product"], "added": result.get("added")})


async def _in_place(hass, slots, lang, text) -> Answer:
    rows = entries(hass)
    if is_here(slots["place"]):
        place = _here_place(hass, slots.get("_area"))
        if place is None:
            return Answer(text["no_here"], ok=False)
    else:
        place = find_place(hass, rows, slots["place"])
    if place is None:
        return Answer(text["no_place"](slots["place"]), ok=False)
    area, _area_id, comp = place
    inside = [
        r for r in rows
        if r["content"] and (not area or _key(r["area"]) == _key(area)) and (not comp or _key(r["compartment"]) == _key(comp))
    ]
    label = ", ".join(x for x in (area, comp) if x)
    if not inside:
        return Answer(text["in_place_empty"](label))
    counts: dict[str, int] = {}
    first: dict[str, int] = {}
    for r in inside:
        counts[r["content"]] = counts.get(r["content"], 0) + r["count"]
        if r["days_left"] is not None:
            first[r["content"]] = min(first.get(r["content"], 9999), r["days_left"])
    names = sorted(counts, key=lambda n: (first.get(n, 9999), n.casefold()))
    items = [f"{n} ({counts[n]})" if counts[n] > 1 else n for n in names]
    return Answer(text["in_place"](label, _named(items, text)), data={"count": len(names)})


async def _freeze(hass, slots, lang, text) -> Answer:
    from .freezing import async_freeze, freezer_area  # noqa: PLC0415

    if freezer_area(hass) is None:
        return Answer(text["no_freezer"], ok=False)
    rows, names = match(entries(hass), slots["product"])
    if names:
        return Answer(text["ask"](_join(names[:MAX_NAMED], _OR[lang])), ok=False, choices=names[:MAX_NAMED])
    if not rows:
        return Answer(text["not_found"](slots["product"]), ok=False)
    fresh = [r for r in rows if not r["frozen"]]
    if not fresh:
        return Answer(text["already_frozen"](rows[0]["content"]), ok=False)
    row = _pick(fresh)
    try:
        result = await async_freeze(hass, row["cc"])
    except HomeAssistantError:
        return Answer(text["failed"], ok=False)
    return Answer(text["frozen"](row["content"], spoken_date(result.get("best_before"), lang)), booked=True, data={"product": row["content"]})


async def _thaw(hass, slots, lang, text) -> Answer:
    from .plan import async_get_plan  # noqa: PLC0415

    rows, names = match([r for r in entries(hass) if r["frozen"]], slots["product"])
    if names:
        return Answer(text["ask"](_join(names[:MAX_NAMED], _OR[lang])), ok=False, choices=names[:MAX_NAMED])
    if not rows:
        return Answer(text["not_frozen"](slots["product"]), ok=False)
    row = sorted(rows, key=lambda r: (r["best_before"] or "9999", r["area"].casefold()))[0]
    await (await async_get_plan(hass)).async_mark_thawed([row["cc"]])
    after = next((r for r in entries(hass) if r["cc"] == row["cc"]), row)
    return Answer(text["thawed"](row["content"], spoken_date(after["best_before"], lang)), booked=True, data={"product": row["content"]})


_OPENED_WORDS = re.compile(r"\b(?:offene[nmrs]?|offen|angebrochene[nmrs]?|angebrochen|geöffnete[nmrs]?|geöffnet|opened|open|ouverte?s?|entamée?s?|geopende?|aangebroken|open)\b", re.IGNORECASE)
_STORAGE_WORDS = (
    ("freezer", re.compile(r"\b(?:eingefroren|gefrierschrank|gefrierfach|tiefkühl\w*|frozen|freezer|congelée?s?|congélateur|ingevroren|vriezer|diepvries)\b", re.IGNORECASE)),
    ("fridge", re.compile(r"\b(?:kühlschrank|fridge|frigo|réfrigérateur|koelkast)\b", re.IGNORECASE)),
    ("pantry", re.compile(r"\b(?:vorrat|vorratsschrank|keller|schrank|pantry|cupboard|placard|cave|voorraadkast|kast|kelder)\b", re.IGNORECASE)),
)
_FILLER = re.compile(r"\b(?:im|in|in der|in dem|in the|the|au|dans le|dans la|in de|sich|noch|wenn|when|once|une fois|als)\b", re.IGNORECASE)


def _span(text: dict[str, Any], days: int) -> str:
    if days < 14:
        return text["span_days"](days)
    if days < 60:
        return f"{text['about']} {text['span_weeks'](round(days / 7))}"
    if days < 365:
        return f"{text['about']} {text['span_months'](round(days / 30))}"
    return text["span_years"](max(1, round(days / 365)))


async def _shelf_life(hass, slots, lang, text) -> Answer:
    from . import shelf_life  # noqa: PLC0415

    spoken = slots.get("_raw") or slots["product"]
    opened = bool(_OPENED_WORDS.search(spoken))
    storage = next((key for key, pattern in _STORAGE_WORDS if pattern.search(spoken)), None)
    food = spoken
    for pattern in (_OPENED_WORDS, *(p for _, p in _STORAGE_WORDS)):
        food = pattern.sub(" ", food)
    food = clean_name(" ".join(_FILLER.sub(" ", food).split()))
    entry = shelf_life.find_entry(food, lang) if food else None
    if entry is None:
        return Answer(text["shelf_unknown"](food or spoken), ok=False)
    name = shelf_life.food_name(entry, lang)
    keys = {"fridge": shelf_life.FRIDGE, "freezer": shelf_life.FREEZER, "pantry": shelf_life.PANTRY}
    parts: list[str] = []
    if opened:
        try:
            result = shelf_life.lookup(food, area_name=None, temperature_c=None, label_texts=(), vacuum=False, language=lang,
                                       storage_hint=keys.get(storage or "fridge"), opened=True)
            parts.append(text["shelf_opened"](_span(text, result.days)))
        except (shelf_life.TableNoMatch, shelf_life.TableUnknownStorage, shelf_life.TableUnsuitable):
            pass
    for key in ([storage] if storage and not opened else [] if opened and parts else ["fridge", "freezer", "pantry"]):
        days = entry.days.get(keys[key])
        if days:
            parts.append(text[f"shelf_{key}"](_span(text, days)))
        elif storage:
            parts.append(text[f"shelf_{key}"](text["shelf_no"]))
    if not parts:
        return Answer(text["shelf_unknown"](food), ok=False)
    return Answer(text["shelf"](name, _join(parts, text["and"])), data={"food": name})


UNDO_SECONDS = 600


async def _undo(hass, slots, lang, text, user_id: str | None = None) -> Answer:
    from datetime import timedelta  # noqa: PLC0415

    from .journal import async_get_journal  # noqa: PLC0415

    journal = await async_get_journal(hass)
    await journal.async_flush()
    cutoff = dt_util.now() - timedelta(seconds=UNDO_SECONDS)
    mine = [
        r for r in journal.records
        if r.get("via") == VIA and not r.get("undone") and r.get("kind") != "undo" and r.get("user_id") == user_id
        and (dt_util.parse_datetime(r.get("ts") or "") or cutoff) > cutoff
    ]
    if not mine:
        return Answer(text["undo_none"], ok=False)
    record = max(mine, key=lambda r: (r.get("ts") or "", r.get("seq") or 0))
    try:
        await journal.async_undo(record["id"])
    except HomeAssistantError:
        return Answer(text["failed"], ok=False)
    what = f"{record.get('content') or ''} {text['kinds'].get(record.get('kind'), '')}".strip()
    return Answer(text["undone"](what), booked=True, data={"record": record["id"]})


# ----- 7.1 (#356): the cooking mode -----

_NUMBER_WORDS = {
    **dict.fromkeys(("ein", "eine", "einen", "one", "un", "une", "een"), 1), **dict.fromkeys(("zwei", "two", "deux", "twee"), 2),
    **dict.fromkeys(("drei", "three", "trois", "drie"), 3), **dict.fromkeys(("vier", "four", "quatre"), 4),
    **dict.fromkeys(("fünf", "five", "cinq", "vijf"), 5), **dict.fromkeys(("sechs", "six", "zes"), 6),
    **dict.fromkeys(("sieben", "seven", "sept", "zeven"), 7), **dict.fromkeys(("acht", "eight", "huit"), 8),
    **dict.fromkeys(("neun", "nine", "neuf", "negen"), 9), **dict.fromkeys(("zehn", "ten", "dix", "tien"), 10),
    **dict.fromkeys(("elf", "eleven", "onze"), 11), **dict.fromkeys(("zwölf", "twelve", "douze", "twaalf"), 12),
    **dict.fromkeys(("fünfzehn", "fifteen", "quinze", "vijftien"), 15), **dict.fromkeys(("zwanzig", "twenty", "vingt", "twintig"), 20),
    **dict.fromkeys(("dreißig", "dreissig", "thirty", "trente", "dertig"), 30), **dict.fromkeys(("vierzig", "forty", "quarante", "veertig"), 40),
    **dict.fromkeys(("fünfundvierzig", "forty-five", "forty five", "quarante-cinq", "vijfenveertig"), 45),
    **dict.fromkeys(("sechzig", "sixty", "soixante", "zestig"), 60),
}


def spoken_number(text: str | None) -> float | None:
    """'10', '1,5', 'zehn', 'twenty' → the number (None if it is none)."""
    value = " ".join(str(text or "").casefold().split())
    if re.fullmatch(r"\d+(?:[.,]\d+)?", value):
        return float(value.replace(",", "."))
    return float(_NUMBER_WORDS[value]) if value in _NUMBER_WORDS else None


def _duration(text: dict[str, Any], seconds: int) -> str:
    return text["seconds"](seconds) if seconds < 60 else text["minutes"](max(1, round(seconds / 60)))


def timer_done_text(hass: HomeAssistant, name: str) -> str:
    return pick(_TEXT, _lang(hass.config.language))["timer_done"](name)


def core_text(hass: HomeAssistant, dish: str, celsius: float | None) -> str:
    """7.51 (#505): the core temperature is reached (in the unit of the household) – or the thermometer is silent."""
    text = pick(_TEXT, _lang(hass.config.language))
    if celsius is None:
        return text["core_lost"](dish)
    unit = hass.config.units.temperature_unit
    value = round(celsius * 9 / 5 + 32) if unit == "°F" else round(celsius)
    return text["core_reached"](dish, f"{value} {unit}")


def _cooking(hass: HomeAssistant):
    from .cooking_mode import get_cooking  # noqa: PLC0415

    return get_cooking(hass)


def _read_step(state: dict[str, Any], text: dict[str, Any]) -> str:
    steps = state["steps"]
    if not steps:
        return text["last"]
    return text["step"](state["step"] + 1, len(steps), steps[state["step"]]["text"])


def _dish(mode, slots, text) -> tuple[dict[str, Any] | None, Answer | None]:
    """7.50 (#504): the dish somebody means – named in the slot `name`, else the active one."""
    if mode.session is None:
        return None, Answer(text["no_session"], ok=False)
    name = (slots.get("name") or "").strip()
    if not name or len(mode.dishes) == 1:
        return mode.session, None
    found = mode.find(name)
    if len(found) == 1:
        return found[0], None
    titles = [d["title"] for d in found or mode.dishes]
    return None, Answer(text["which_dish"](_join(titles, text["and"])), ok=False, data={"dishes": titles})


def _of_dish(mode, session: dict[str, Any], speech: str) -> str:
    """With several dishes the answer says which one."""
    return f"{session['title']}: {speech}" if len(mode.dishes) > 1 else speech


async def _cook_move(hass, slots, lang, text, move: int) -> Answer:
    mode = _cooking(hass)
    session, problem = _dish(mode, slots, text)
    if problem:
        return problem
    at_end = move > 0 and session["step"] >= len(session["steps"]) - 1
    state = mode.go(move=move, dish_id=session["id"]) if move or slots.get("name") else mode.state()
    return Answer(_of_dish(mode, session, text["last"] if at_end else _read_step(state, text)), data={"step": state["step"]})


async def _cook_next(hass, slots, lang, text) -> Answer:
    return await _cook_move(hass, slots, lang, text, 1)


async def _cook_back(hass, slots, lang, text) -> Answer:
    return await _cook_move(hass, slots, lang, text, -1)


async def _cook_repeat(hass, slots, lang, text) -> Answer:
    return await _cook_move(hass, slots, lang, text, 0)


async def _cook_amount(hass, slots, lang, text) -> Answer:
    mode = _cooking(hass)
    if mode.session is None:
        return Answer(text["no_session"], ok=False)
    query = _key(slots["product"])
    word = re.compile(rf"(?<!\w){re.escape(query)}")
    found = [(d, lines) for d in mode.dishes if (lines := [line for line in d["lines"] if word.search(_key(line))])]
    if not found:
        return Answer(text["cook_amount_none"](slots["product"]), ok=False)
    speech = " ".join(_of_dish(mode, d, text["cook_amount"](_join(lines, text["and"]))) for d, lines in found)
    return Answer(speech, data={"lines": [line for _d, lines in found for line in lines]})


async def _cook_timer(hass, slots, lang, text) -> Answer:
    mode = _cooking(hass)
    if mode.session is None:
        return Answer(text["no_session"], ok=False)
    minutes = spoken_number(slots.get("minutes"))
    if not minutes or minutes <= 0:
        return Answer(text["missing_slot"], ok=False)
    name = (slots.get("name") or "").strip() or mode.session["title"]
    of = [d for d in mode.dishes if d["title"].casefold() == name.casefold()]  # 7.50 (#504): the timer of another dish
    timer = mode.start_timer(int(minutes * 60), name, of[0]["id"] if of else None)
    if timer is None:
        return Answer(text["timer_full"], ok=False)
    return Answer(text["timer_set"](timer["name"], _duration(text, timer["seconds"])), booked=True, data={"timer": timer["id"]})


async def _cook_timer_left(hass, slots, lang, text) -> Answer:
    left = _cooking(hass).timers_left()
    if not left:
        return Answer(text["timer_none"])
    return Answer(text["timer_left"](_join([text["timer_item"](n, _duration(text, s)) for n, s in left], text["and"])))


_HANDLERS = {
    PUT_AWAY: _put_away, IN_PLACE: _in_place, FREEZE: _freeze, THAW: _thaw, SHELF_LIFE: _shelf_life,
    COOK_NEXT: _cook_next, COOK_BACK: _cook_back, COOK_REPEAT: _cook_repeat, COOK_AMOUNT: _cook_amount,
    COOK_TIMER: _cook_timer, COOK_TIMER_LEFT: _cook_timer_left,
    HAVE: _have, WHERE: _where, EXPIRING: _expiring, CONTAINER: _container, COOK_TODAY: _cook_today, COOK_MEALIE: _cook_mealie, OFFERS_NEEDED: _offers_needed, OFFER_FOR: _offer_for, RESCUE_MONTH: _rescue_month, STREAK: _streak, RECIPE_NUTRITION: _recipe_nutrition,
    HOW_MUCH: _how_much,
    RUNNING_LOW: _running_low, SHOPPING_LIST: _shopping_list, USED_UP: _used_up, THROWN_AWAY: _thrown,
    OPENED: _opened, ADD_TO_LIST: _add_to_list, FILL: _fill,
}


# ----- Assist intents (AI agents) and the action -----


class LarderIntent(intent.IntentHandler):
    """One Larder intent: the slots are plain text as spoken."""

    def __init__(self, intent_type: str) -> None:
        self.intent_type = intent_type
        self.description = _DESCRIPTIONS[intent_type]
        self._slots = _NEEDS.get(intent_type, ())

    @property
    def slot_schema(self) -> dict | None:
        schema = {vol.Required(name): cv.string for name in self._slots}
        for name in _OPTIONAL.get(self.intent_type, ()):
            schema[vol.Optional(name)] = cv.string
        return schema or None

    async def async_handle(self, intent_obj: intent.Intent) -> intent.IntentResponse:
        from .voice_dialog import area_of, async_start_question, can_ask, register_question, satellite_of  # noqa: PLC0415

        hass = intent_obj.hass
        names = (*self._slots, *_OPTIONAL.get(self.intent_type, ()))
        slots = {name: (intent_obj.slots.get(name) or {}).get("value") for name in names}
        user_id = intent_obj.context.user_id if intent_obj.context else None
        satellite = satellite_of(hass, getattr(intent_obj, "satellite_id", None), getattr(intent_obj, "device_id", None))
        area_id = area_of(hass, getattr(intent_obj, "device_id", None), satellite)
        answer = await async_answer(hass, self.intent_type, slots, intent_obj.language, user_id, area_id)
        speech = answer.speech
        if answer.ask:
            if intent_obj.platform == "conversation" and satellite:
                # the built-in agent on a satellite: the satellite asks once the answer is spoken
                speech = async_start_question(hass, satellite, answer, intent_obj.language, user_id, area_id)
            elif answer.ask["kind"] == "yes_no":
                # an AI agent: a question at the end keeps the conversation open, the agent acts on the answer
                speech = f"{speech} {answer.ask['question']}"
            if not (intent_obj.platform == "conversation" and satellite and can_ask(hass, satellite)):
                register_question(hass, answer.ask, intent_obj.language, user_id, area_id)  # 7.13 (#387): the kitchen view
        response = intent_obj.create_response()
        response.async_set_speech(speech)
        response.async_set_speech_slots(answer.as_dict())
        return response


def async_setup_voice(hass: HomeAssistant) -> None:
    """Register the intents and the action `larder.voice` once."""
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get(DATA_VOICE):
        return
    domain_data[DATA_VOICE] = True
    for intent_type in ALL_INTENTS:
        intent.async_register(hass, LarderIntent(intent_type))
    from .voice_dialog import async_setup_question_ws  # noqa: PLC0415

    async_setup_question_ws(hass)  # 7.13 (#387): open follow-up questions in the kitchen view

    async def handle(call: ServiceCall) -> dict[str, Any]:
        from .voice_dialog import area_of, async_start_question, can_ask, register_question, satellite_of  # noqa: PLC0415

        # 7.5 (#369, #370): the satellite (or device) that heard it – its area, and follow-up questions on it
        satellite = satellite_of(hass, call.data.get("satellite"), call.data.get("device_id"))
        area_id = area_of(hass, call.data.get("device_id"), satellite)
        answer = await async_answer(
            hass,
            call.data["intent"],
            {k: call.data.get(k) for k in ("product", "container", "content", "minutes", "name", "place", "day")},
            call.data.get("language"),
            call.context.user_id,
            area_id,
        )
        result = answer.as_dict()
        if answer.ask and satellite and can_ask(hass, satellite):
            result["speech"] = async_start_question(hass, satellite, answer, call.data.get("language"), call.context.user_id, area_id)
            result["asking"] = True
        elif answer.ask:
            # 7.13 (#387): no satellite that asks – the kitchen view can answer it
            result["question_id"] = register_question(hass, answer.ask, call.data.get("language"), call.context.user_id, area_id)
        return result

    text = vol.All(cv.string, vol.Length(max=120))
    hass.services.async_register(
        DOMAIN,
        SERVICE_VOICE,
        handle,
        schema=vol.Schema(
            {
                vol.Required("intent"): vol.In(list(_SHORT)),
                vol.Optional("product"): text,
                vol.Optional("container"): text,
                vol.Optional("content"): text,
                vol.Optional("place"): text,
                vol.Optional("minutes"): vol.All(vol.Coerce(str), vol.Length(max=20)),
                vol.Optional("name"): vol.All(cv.string, vol.Length(max=40)),
                vol.Optional("language"): vol.All(cv.string, vol.Length(max=10)),
                vol.Optional("day"): vol.Any(None, vol.All(cv.string, vol.Length(max=60))),
                vol.Optional("satellite"): vol.Any(None, vol.All(cv.string, vol.Length(max=255))),
                vol.Optional("device_id"): vol.Any(None, vol.All(cv.string, vol.Length(max=64))),
            }
        ),
        supports_response=SupportsResponse.OPTIONAL,
    )


# 7.6 (#371–#373): the handlers of household and planning live in their own module
from .voice_household import HANDLERS as _HOUSEHOLD_HANDLERS  # noqa: E402

_HANDLERS.update(_HOUSEHOLD_HANDLERS)
