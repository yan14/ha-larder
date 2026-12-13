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
from homeassistant.helpers import config_validation as cv, entity_registry as er, intent
from homeassistant.util import dt as dt_util

from .const import CONF_CC, DATA_STOCK, DOMAIN, KIND_CONTAINER, KIND_VOUCHER, PACK_KINDS, pick
from .devices import device_of
from .entity import kind_of
from .estimate import feature_on, storage_context
from .journal import journal_scope

SERVICE_VOICE = "voice"
DATA_VOICE = "voice_registered"
VIA = "voice"
MAX_NAMED = 5  # an answer names this many products or places, the rest is counted

# intent type → (needs product, needs container, needs content)
HAVE, WHERE, EXPIRING, CONTAINER, COOK_TODAY, RUNNING_LOW, SHOPPING_LIST = (
    "LarderHave", "LarderWhere", "LarderExpiring", "LarderContainer", "LarderCookToday", "LarderRunningLow", "LarderShoppingList",
)
USED_UP, THROWN_AWAY, OPENED, ADD_TO_LIST, FILL = "LarderUsedUp", "LarderThrownAway", "LarderOpened", "LarderAddToShoppingList", "LarderFill"
QUESTIONS = (HAVE, WHERE, EXPIRING, CONTAINER, COOK_TODAY, RUNNING_LOW, SHOPPING_LIST)
BOOKINGS = (USED_UP, THROWN_AWAY, OPENED, ADD_TO_LIST, FILL)
# 7.1 (#356): the cooking mode by voice
COOK_NEXT, COOK_BACK, COOK_REPEAT, COOK_AMOUNT, COOK_TIMER, COOK_TIMER_LEFT = (
    "LarderCookNext", "LarderCookBack", "LarderCookRepeat", "LarderCookAmount", "LarderCookTimer", "LarderCookTimerLeft",
)
COOKING = (COOK_NEXT, COOK_BACK, COOK_REPEAT, COOK_AMOUNT, COOK_TIMER, COOK_TIMER_LEFT)
ALL_INTENTS = QUESTIONS + BOOKINGS + COOKING
_SHORT = {  # names for the action and the blueprints
    "cook_next": COOK_NEXT, "cook_back": COOK_BACK, "cook_repeat": COOK_REPEAT, "cook_amount": COOK_AMOUNT,
    "cook_timer": COOK_TIMER, "cook_timer_left": COOK_TIMER_LEFT,
    "have": HAVE, "where": WHERE, "expiring": EXPIRING, "container": CONTAINER, "cook_today": COOK_TODAY,
    "running_low": RUNNING_LOW, "shopping_list": SHOPPING_LIST, "used_up": USED_UP, "thrown_away": THROWN_AWAY,
    "opened": OPENED, "add_to_list": ADD_TO_LIST, "fill": FILL,
}
_NEEDS = {
    COOK_AMOUNT: ("product",), COOK_TIMER: ("minutes",),
    HAVE: ("product",), WHERE: ("product",), CONTAINER: ("container",), USED_UP: ("product",), THROWN_AWAY: ("product",),
    OPENED: ("product",), ADD_TO_LIST: ("product",), FILL: ("container", "content"),
}

_DESCRIPTIONS = {
    COOK_NEXT: "Larder cooking mode: go to the next step of the recipe being cooked and read it.",
    COOK_BACK: "Larder cooking mode: go back one step of the recipe being cooked and read it.",
    COOK_REPEAT: "Larder cooking mode: read the current step of the recipe being cooked again.",
    COOK_AMOUNT: "Larder cooking mode: how much of an ingredient the recipe being cooked needs (for the chosen servings). Slot product: the ingredient.",
    COOK_TIMER: "Larder cooking mode: start a named kitchen timer. Slot minutes: the minutes (number); optional slot name: what it is for.",
    COOK_TIMER_LEFT: "Larder cooking mode: how long the running kitchen timers still take.",
    HAVE: "Larder (household stock): is a food, household item or medicine in stock, how many and where. Slot product: its name as spoken.",
    WHERE: "Larder: where a product is kept (area and compartment). Slot product: its name as spoken.",
    EXPIRING: "Larder: what expires soon or has expired (food in containers, bags and packs).",
    CONTAINER: "Larder: what is inside a storage container, e.g. 'Box 3'. Slot container: its name or number as spoken.",
    COOK_TODAY: "Larder: what is planned to cook today; otherwise a recipe that fits the stock or what has to be used up.",
    RUNNING_LOW: "Larder: which products are below their minimum stock.",
    SHOPPING_LIST: "Larder: read the open items of the shopping list.",
    USED_UP: "Larder: one pack or container of a product was used up or eaten – book it out of the stock. Slot product: its name.",
    THROWN_AWAY: "Larder: one pack or container of a product was thrown away – book it out as waste. Slot product: its name.",
    OPENED: "Larder: a pack of a product was opened (shortens its best-before date). Slot product: its name.",
    ADD_TO_LIST: "Larder: put a product onto the shopping list. Slot product: its name.",
    FILL: "Larder: fill an empty storage container with something. Slots container (name or number) and content (what was put in).",
}

# leading words a spoken name may carry ("the ketchup", "den Joghurt", "le beurre", "de melk")
_ARTICLES = re.compile(
    r"^(?:(?:the|a|an|some|any|der|die|das|den|dem|des|ein|eine|einen|einem|einer|noch|le|la|les|l'|un|une|des|du|de la|de|het|een|nog)\s+|l')+",
    re.IGNORECASE,
)
_CONTAINER_WORDS = r"(?:dose|box|container|beh[aä]lter|bo[iî]te|bak|doos|pot)"

_MONTHS = {
    "de": ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"],
    "en": ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    "fr": ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
    "nl": ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"],
}

_TEXT: dict[str, dict[str, Any]] = {
    "de": {
        "and": "und", "more": lambda n: f"und {n} weitere",
        "in": lambda place: f"in {place}", "opened": "angebrochen",
        "today": "läuft heute ab", "tomorrow": "läuft morgen ab", "days": lambda n: f"läuft in {n} Tagen ab", "expired": "ist abgelaufen",
        "have_yes": lambda name, n, places: f"Ja, {name}: {n} – {places}." if n > 1 else f"Ja, {name} – {places}.",
        "have_no": lambda q: f"Nein, {q} habe ich im Vorrat nicht gefunden.",
        "where": lambda name, places: f"{name}: {places}.",
        "first": lambda when: f"Das erste {when}.",
        "ask": lambda names: f"Welches meinst du: {names}? Sag bitte den ganzen Namen.",
        "no_container": lambda q: f"Eine Dose {q} kenne ich nicht.",
        "container_empty": lambda name: f"{name} ist leer.",
        "container": lambda name, content, until: f"In {name} ist {content}" + (f", haltbar bis {until}." if until else "."),
        "today_plan": lambda titles: f"Heute gibt es {titles}.",
        "today_missing": lambda items: f"Dafür fehlt noch: {items}.",
        "today_thaw": lambda items: f"Noch auftauen: {items}.",
        "fits": lambda title, have, total: f"Geplant ist nichts. Aus dem Vorrat passt {title}, {have} von {total} Zutaten sind da.",
        "rescue": lambda items: f"Geplant ist nichts. Bald verbraucht werden sollte: {items}.",
        "nothing": "Geplant ist nichts, und nichts muss dringend weg.",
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
        "timer_done": lambda name: f"Der Timer {name} ist abgelaufen.",
        "minutes": lambda n: "1 Minute" if n == 1 else f"{n} Minuten",
        "seconds": lambda n: f"{n} Sekunden",
    },
    "en": {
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
        "timer_done": lambda name: f"The timer {name} is done.",
        "minutes": lambda n: "1 minute" if n == 1 else f"{n} minutes",
        "seconds": lambda n: f"{n} seconds",
    },
    "fr": {
        "and": "et", "more": lambda n: f"et {n} autres",
        "in": lambda place: f"dans {place}", "opened": "entamé",
        "today": "périme aujourd'hui", "tomorrow": "périme demain", "days": lambda n: f"périme dans {n} jours", "expired": "est périmé",
        "have_yes": lambda name, n, places: f"Oui, {name} : {n} – {places}." if n > 1 else f"Oui, {name} – {places}.",
        "have_no": lambda q: f"Non, je n'ai pas trouvé {q} dans le stock.",
        "where": lambda name, places: f"{name} : {places}.",
        "first": lambda when: f"Le premier {when}.",
        "ask": lambda names: f"Lequel veux-tu dire : {names} ? Dis le nom complet, s'il te plaît.",
        "no_container": lambda q: f"Je ne connais pas de boîte {q}.",
        "container_empty": lambda name: f"{name} est vide.",
        "container": lambda name, content, until: f"Dans {name}, il y a {content}" + (f", à consommer avant le {until}." if until else "."),
        "today_plan": lambda titles: f"Aujourd'hui, c'est {titles}.",
        "today_missing": lambda items: f"Il manque encore : {items}.",
        "today_thaw": lambda items: f"À décongeler : {items}.",
        "fits": lambda title, have, total: f"Rien n'est prévu. Avec le stock, {title} convient, {have} ingrédients sur {total} sont là.",
        "rescue": lambda items: f"Rien n'est prévu. À consommer bientôt : {items}.",
        "nothing": "Rien n'est prévu, et rien ne presse.",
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
        "timer_done": lambda name: f"Le minuteur {name} est terminé.",
        "minutes": lambda n: "1 minute" if n == 1 else f"{n} minutes",
        "seconds": lambda n: f"{n} secondes",
    },
    "nl": {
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

    def as_dict(self) -> dict[str, Any]:
        return {
            "speech": self.speech,
            "ok": self.ok,
            "booked": self.booked,
            **({"choices": self.choices} if self.choices else {}),
            **(self.data or {}),
        }


# ----- what is there -----


def entries(hass: HomeAssistant) -> list[dict[str, Any]]:
    """Everything with content (containers, bags, packs, household items, medicines), switched-off kinds left out."""
    from .expiry import _FEATURE_OF  # noqa: PLC0415 - expiry imports a lot

    registry = er.async_get(hass)
    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)

    def state(platform: str, cc: str, key: str):
        entity_id = registry.async_get_entity_id(platform, DOMAIN, f"{cc}_{key}")
        st = hass.states.get(entity_id) if entity_id else None
        return None if st is None or st.state in (STATE_UNKNOWN, STATE_UNAVAILABLE) else st

    out: list[dict[str, Any]] = []
    today = dt_util.now().date()
    for entry in hass.config_entries.async_entries(DOMAIN):
        cc = entry.data.get(CONF_CC)
        kind = kind_of(entry)
        if not cc or kind == KIND_VOUCHER or not feature_on(hass, _FEATURE_OF.get(kind, "")):
            continue
        content_state = state("text", cc, "content")
        content = (content_state.state if content_state else "").strip()
        count = 1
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
                "opened": bool(content_state and content_state.attributes.get("opened")),
                "group": stock.group_of(content) if stock is not None and content else None,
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


def _pick(rows: list[dict[str, Any]]) -> dict[str, Any]:
    """The entry to book: opened first, then the earliest date, then the area name (like the dashboard)."""
    return sorted(rows, key=lambda r: (not r["opened"], r["best_before"] or "9999", r["area"].casefold()))[0]


# ----- answers -----


async def async_answer(
    hass: HomeAssistant,
    intent_type: str,
    slots: dict[str, Any] | None = None,
    language: str | None = None,
    user_id: str | None = None,
) -> Answer:
    """Answer a question or carry out a booking; never raises for things a person may say."""
    intent_type = _SHORT.get(intent_type, intent_type)
    lang = _lang(language or hass.config.language)
    text = pick(_TEXT, lang)
    slots = {
        k: clean_name(v) if k not in ("content", "minutes", "name") else " ".join(str(v or "").split()).strip(" .,!?")
        for k, v in (slots or {}).items()
        if v
    }
    if intent_type not in ALL_INTENTS:
        return Answer(text["failed"], ok=False)
    if any(not slots.get(name) for name in _NEEDS.get(intent_type, ())):
        return Answer(text["missing_slot"], ok=False)
    try:
        handler = _HANDLERS[intent_type]
        if intent_type in BOOKINGS:
            kind = {USED_UP: "eaten", THROWN_AWAY: "thrown", OPENED: "opened", FILL: "added"}.get(intent_type)
            with journal_scope(kind, user_id, via=VIA):
                return await handler(hass, slots, lang, text)
        return await handler(hass, slots, lang, text)
    except HomeAssistantError:
        return Answer(text["failed"], ok=False)


async def _have(hass, slots, lang, text, where: bool = False) -> Answer:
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


async def _where(hass, slots, lang, text) -> Answer:
    return await _have(hass, slots, lang, text, where=True)


async def _expiring(hass, slots, lang, text) -> Answer:
    from .expiry import build_speech, collect_expiring, soon_days  # noqa: PLC0415

    items = collect_expiring(hass, soon_days(hass), True)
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
    ranked = rank_recipes((await async_get_recipe_book(hass)).as_list(), stock_items(hass), soon_days(hass))
    if ranked and ranked[0]["have"] / ranked[0]["total"] >= 0.5:
        best = ranked[0]
        return Answer(text["fits"](best["title"], best["have"], best["total"]), data={"recipe": best["title"]})
    rescue = await async_rescue_list(hass)
    if rescue["items"]:
        return Answer(text["rescue"](_named([i["content"] for i in rescue["items"]], text)))
    return Answer(text["nothing"])


async def _running_low(hass, slots, lang, text) -> Answer:
    from .stock import async_get_stock, stock_overview  # noqa: PLC0415

    stock = await async_get_stock(hass)
    low = [item["name"] for item in stock_overview(hass, stock.minimums, stock) if item.get("low")]
    return Answer(text["low"](_named(low, text)) if low else text["low_none"], data={"count": len(low)})


async def _shopping_list(hass, slots, lang, text) -> Answer:
    from .together import async_shopping_list  # noqa: PLC0415

    result = await async_shopping_list(hass)
    return Answer(result["message"], data={"count": result["count"]})


async def _take(hass, slots, lang, text, outcome: str) -> Answer:
    from .notify_actions import async_run_action  # noqa: PLC0415

    rows, names = match(entries(hass), slots["product"])
    if names:
        return Answer(text["ask"](_join(names[:MAX_NAMED], _OR[lang])), ok=False, choices=names[:MAX_NAMED])
    if not rows:
        return Answer(text["not_found"](slots["product"]), ok=False)
    row = _pick(rows)
    await async_run_action(hass, "EATEN" if outcome == "eaten" else "THROWN", row["cc"])
    left = sum(r["count"] for r in entries(hass) if _key(r["content"]) == _key(row["content"]))
    say = text["used_up"] if outcome == "eaten" else text["thrown"]
    return Answer(say(row["content"], left), booked=True, data={"product": row["content"], "left": left})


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
    row = sorted(closed or rows, key=lambda r: (r["best_before"] or "9999", r["area"].casefold()))[0]
    if closed:
        date_id = er.async_get(hass).async_get_entity_id("date", DOMAIN, f"{row['cc']}_best_before")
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
    from .stock import async_get_stock, async_shop_product, stock_overview  # noqa: PLC0415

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
    registry = er.async_get(hass)
    cc = row["cc"]
    content = slots["content"][:1].upper() + slots["content"][1:]
    text_id = registry.async_get_entity_id("text", DOMAIN, f"{cc}_content")
    filled_id = registry.async_get_entity_id("datetime", DOMAIN, f"{cc}_filled_at")
    date_id = registry.async_get_entity_id("date", DOMAIN, f"{cc}_best_before")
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


def _cooking(hass: HomeAssistant):
    from .cooking_mode import get_cooking  # noqa: PLC0415

    return get_cooking(hass)


def _read_step(state: dict[str, Any], text: dict[str, Any]) -> str:
    steps = state["steps"]
    if not steps:
        return text["last"]
    return text["step"](state["step"] + 1, len(steps), steps[state["step"]]["text"])


async def _cook_move(hass, slots, lang, text, move: int) -> Answer:
    mode = _cooking(hass)
    if mode.session is None:
        return Answer(text["no_session"], ok=False)
    at_end = move > 0 and mode.session["step"] >= len(mode.session["steps"]) - 1
    state = mode.go(move=move) if move else mode.state()
    return Answer(text["last"] if at_end else _read_step(state, text), data={"step": state["step"]})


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
    lines = [line for line in mode.session["lines"] if word.search(_key(line))]
    if not lines:
        return Answer(text["cook_amount_none"](slots["product"]), ok=False)
    return Answer(text["cook_amount"](_join(lines, text["and"])), data={"lines": lines})


async def _cook_timer(hass, slots, lang, text) -> Answer:
    mode = _cooking(hass)
    if mode.session is None:
        return Answer(text["no_session"], ok=False)
    minutes = spoken_number(slots.get("minutes"))
    if not minutes or minutes <= 0:
        return Answer(text["missing_slot"], ok=False)
    name = (slots.get("name") or "").strip() or mode.session["title"]
    timer = mode.start_timer(int(minutes * 60), name)
    if timer is None:
        return Answer(text["timer_full"], ok=False)
    return Answer(text["timer_set"](timer["name"], _duration(text, timer["seconds"])), booked=True, data={"timer": timer["id"]})


async def _cook_timer_left(hass, slots, lang, text) -> Answer:
    left = _cooking(hass).timers_left()
    if not left:
        return Answer(text["timer_none"])
    return Answer(text["timer_left"](_join([text["timer_item"](n, _duration(text, s)) for n, s in left], text["and"])))


_HANDLERS = {
    COOK_NEXT: _cook_next, COOK_BACK: _cook_back, COOK_REPEAT: _cook_repeat, COOK_AMOUNT: _cook_amount,
    COOK_TIMER: _cook_timer, COOK_TIMER_LEFT: _cook_timer_left,
    HAVE: _have, WHERE: _where, EXPIRING: _expiring, CONTAINER: _container, COOK_TODAY: _cook_today,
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
        if self.intent_type == COOK_TIMER:
            schema[vol.Optional("name")] = cv.string
        return schema or None

    async def async_handle(self, intent_obj: intent.Intent) -> intent.IntentResponse:
        names = (*self._slots, "name") if self.intent_type == COOK_TIMER else self._slots
        slots = {name: (intent_obj.slots.get(name) or {}).get("value") for name in names}
        user_id = intent_obj.context.user_id if intent_obj.context else None
        answer = await async_answer(intent_obj.hass, self.intent_type, slots, intent_obj.language, user_id)
        response = intent_obj.create_response()
        response.async_set_speech(answer.speech)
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

    async def handle(call: ServiceCall) -> dict[str, Any]:
        answer = await async_answer(
            hass,
            call.data["intent"],
            {k: call.data.get(k) for k in ("product", "container", "content", "minutes", "name")},
            call.data.get("language"),
            call.context.user_id,
        )
        return answer.as_dict()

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
                vol.Optional("minutes"): vol.All(vol.Coerce(str), vol.Length(max=20)),
                vol.Optional("name"): vol.All(cv.string, vol.Length(max=40)),
                vol.Optional("language"): vol.All(cv.string, vol.Length(max=10)),
            }
        ),
        supports_response=SupportsResponse.OPTIONAL,
    )
