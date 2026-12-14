"""Household and planning by voice (7.6, Block 91, #371–#373).

- **Changes, rechargeables, batteries** (#371): "Water filter changed", "Drill battery charged", "Batteries of the
  remote replaced", "Which batteries does the smoke detector need?", "Do we have AA batteries?" – the same as the
  dialog *Batteries, rechargeables & changes*.
- **The week plan** (#372): "What's for dinner tomorrow?", "What is planned this week?", "Plan lasagne for
  Friday", "Move the curry to tomorrow", "We cooked", "Fill the week" (the plan rules of 7.4).
- **In the shop** (#373): "What is still missing at dm?", "What do I need for Friday?". ("Milk is in the cart"
  is the put-away of 7.2 with new sentences.)

The handlers take (hass, slots, lang, text) like the others in `voice.py`; their own texts are here.
"""

from __future__ import annotations

from datetime import date, timedelta
import re
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.util import dt as dt_util

from .const import pick
from .voice import (
    _OR,
    BATTERY_STOCK,
    BATTERY_TYPE,
    CHANGED,
    CHARGED,
    COOKED,
    PLAN_ADD,
    PLAN_FILL,
    PLAN_MOVE,
    PLAN_SHOW,
    SHOP_FOR,
    SHOP_LIST,
    Answer,
    _join,
    _key,
    _named,
    clean_name,
    spoken_date,
)

TEXT: dict[str, dict[str, Any]] = {
    "de": {
        "weekdays": ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"],
        "today": "heute", "tomorrow": "morgen", "day_after": "übermorgen",
        "on_day": lambda d: d if d in ("heute", "morgen", "übermorgen") else f"am {d}",
        "for_day": lambda d: d if d in ("heute", "morgen", "übermorgen") else f"für {d}",
        "plan_day": lambda when, dishes: f"{when.capitalize()} gibt es {dishes}.",
        "plan_none": lambda when: f"{when.capitalize()} ist nichts geplant.",
        "plan_week": lambda items: f"Geplant: {items}.",
        "plan_week_none": "Für die nächsten sieben Tage ist nichts geplant.",
        "planned": lambda title, when: f"Okay, {title} ist {when} geplant.",
        "planned_also": lambda title, when, other: f"Okay, {title} ist {when} geplant – zusätzlich zu {other}.",
        "q_replace": lambda other: f"{other} streichen?",
        "removed": lambda title: f"Okay, {title} ist gestrichen.",
        "moved": lambda title, when: f"Okay, {title} ist jetzt {when}.",
        "not_planned": lambda title: f"{title} steht nicht im Plan.",
        "cooked": lambda title, emptied: f"Okay, {title} ist gekocht{f' – {emptied} Dosen geleert' if emptied > 1 else ' – eine Dose geleert' if emptied == 1 else ''}.",
        "nothing_today": "Heute ist nichts zum Kochen geplant.",
        "filled": lambda n, items: f"Okay, {n} Tage geplant: {items}.",
        "filled_none": "Ich habe kein passendes Rezept für die freien Tage gefunden.",
        "week_full": "Die nächsten sieben Tage sind schon geplant.",
        "shop_missing": lambda store, items: f"Bei {store}: {items}.",
        "shop_missing_none": lambda store: f"Bei {store} brauchst du nichts.",
        "shop_elsewhere": lambda n: f" {n} weitere woanders." if n > 1 else " Eins woanders." if n == 1 else "",
        "need_for": lambda when, items: f"{when.capitalize()} fehlt noch: {items}.",
        "need_none": lambda when: f"{when.capitalize()} hast du alles da.",
        "need_nothing_planned": lambda when: f"{when.capitalize()} ist nichts geplant.",
        "q_list_all": "Auf die Einkaufsliste?",
        "listed": lambda n: f"Okay, {n} auf der Einkaufsliste." if n != 1 else "Okay, steht auf der Einkaufsliste.",
        "changed": lambda name, when: f"Okay, {name} gewechselt.{f' Der nächste Wechsel ist etwa am {when}.' if when else ''}",
        "change_unknown": lambda name: f"Einen Wechsel {name} kenne ich nicht.",
        "charged": lambda name, cycles: f"Okay, {name} geladen{f' – zum {cycles}. Mal' if cycles > 1 else ''}.",
        "charge_unknown": lambda name: f"Einen Akku {name} kenne ich nicht.",
        "replaced": lambda device, kind, taken: f"Okay, Batterien {device} getauscht{f' – {taken} {kind} aus dem Vorrat' if taken else ''}.",
        "replaced_missing": lambda kind, n: f" Es fehlen {n} {kind}, sie stehen auf der Einkaufsliste.",
        "device_unknown": lambda name: f"Ein Gerät {name} mit Batterie kenne ich nicht.",
        "device_type": lambda device, count, kind, have: f"{device} braucht {count} × {kind} – {have} im Vorrat." if have else f"{device} braucht {count} × {kind} – keine im Vorrat.",
        "device_no_type": lambda device: f"Für {device} ist keine Batterieart eingetragen.",
        "battery_have": lambda kind, n, devices: f"Ja, {n} {kind}.{f' Die brauchen: {devices}.' if devices else ''}",
        "battery_none": lambda kind, devices: f"Nein, keine {kind}.{f' Die brauchen: {devices}.' if devices else ''}",
        "battery_unknown": lambda name: f"Eine Batterieart {name} kenne ich nicht.",
    },
    "en": {
        "weekdays": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
        "today": "today", "tomorrow": "tomorrow", "day_after": "the day after tomorrow",
        "on_day": lambda d: d if d in ("today", "tomorrow", "the day after tomorrow") else f"on {d}",
        "for_day": lambda d: d if d in ("today", "tomorrow", "the day after tomorrow") else f"for {d}",
        "plan_day": lambda when, dishes: f"{when.capitalize()} there is {dishes}.",
        "plan_none": lambda when: f"Nothing is planned {when}.",
        "plan_week": lambda items: f"Planned: {items}.",
        "plan_week_none": "Nothing is planned for the next seven days.",
        "planned": lambda title, when: f"Okay, {title} is planned {when}.",
        "planned_also": lambda title, when, other: f"Okay, {title} is planned {when} – as well as {other}.",
        "q_replace": lambda other: f"Drop {other}?",
        "removed": lambda title: f"Okay, {title} is dropped.",
        "moved": lambda title, when: f"Okay, {title} is now {when}.",
        "not_planned": lambda title: f"{title} is not in the plan.",
        "cooked": lambda title, emptied: f"Okay, {title} is cooked{f' – {emptied} boxes emptied' if emptied > 1 else ' – one box emptied' if emptied == 1 else ''}.",
        "nothing_today": "Nothing is planned to cook today.",
        "filled": lambda n, items: f"Okay, {n} days planned: {items}.",
        "filled_none": "I found no fitting recipe for the free days.",
        "week_full": "The next seven days are planned already.",
        "shop_missing": lambda store, items: f"At {store}: {items}.",
        "shop_missing_none": lambda store: f"You need nothing at {store}.",
        "shop_elsewhere": lambda n: f" {n} more elsewhere." if n > 1 else " One more elsewhere." if n == 1 else "",
        "need_for": lambda when, items: f"{when.capitalize()} you still need: {items}.",
        "need_none": lambda when: f"{when.capitalize()} you have everything.",
        "need_nothing_planned": lambda when: f"Nothing is planned {when}.",
        "q_list_all": "Onto the shopping list?",
        "listed": lambda n: f"Okay, {n} on the shopping list." if n != 1 else "Okay, it is on the shopping list.",
        "changed": lambda name, when: f"Okay, {name} changed.{f' The next change is due around {when}.' if when else ''}",
        "change_unknown": lambda name: f"I don't know a change called {name}.",
        "charged": lambda name, cycles: f"Okay, {name} charged{f' – charge number {cycles}' if cycles > 1 else ''}.",
        "charge_unknown": lambda name: f"I don't know a rechargeable called {name}.",
        "replaced": lambda device, kind, taken: f"Okay, batteries of {device} replaced{f' – {taken} {kind} taken from the stock' if taken else ''}.",
        "replaced_missing": lambda kind, n: f" {n} {kind} are missing, they are on the shopping list.",
        "device_unknown": lambda name: f"I don't know a device with a battery called {name}.",
        "device_type": lambda device, count, kind, have: f"{device} needs {count} × {kind} – {have} in stock." if have else f"{device} needs {count} × {kind} – none in stock.",
        "device_no_type": lambda device: f"No battery type is set for {device}.",
        "battery_have": lambda kind, n, devices: f"Yes, {n} {kind}.{f' They are for: {devices}.' if devices else ''}",
        "battery_none": lambda kind, devices: f"No, no {kind}.{f' They are for: {devices}.' if devices else ''}",
        "battery_unknown": lambda name: f"I don't know a battery type {name}.",
    },
    "fr": {
        "weekdays": ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"],
        "today": "aujourd'hui", "tomorrow": "demain", "day_after": "après-demain",
        "on_day": lambda d: d if d in ("aujourd'hui", "demain", "après-demain") else f"{d}",
        "for_day": lambda d: d if d in ("aujourd'hui", "demain", "après-demain") else f"pour {d}",
        "plan_day": lambda when, dishes: f"{when.capitalize()}, il y a {dishes}.",
        "plan_none": lambda when: f"Rien n'est prévu {when}.",
        "plan_week": lambda items: f"Prévu : {items}.",
        "plan_week_none": "Rien n'est prévu pour les sept prochains jours.",
        "planned": lambda title, when: f"D'accord, {title} est prévu {when}.",
        "planned_also": lambda title, when, other: f"D'accord, {title} est prévu {when} – en plus de {other}.",
        "q_replace": lambda other: f"Je retire {other} ?",
        "removed": lambda title: f"D'accord, {title} est retiré.",
        "moved": lambda title, when: f"D'accord, {title} est maintenant {when}.",
        "not_planned": lambda title: f"{title} n'est pas au planning.",
        "cooked": lambda title, emptied: f"D'accord, {title} est cuisiné{f' – {emptied} boîtes vidées' if emptied > 1 else ' – une boîte vidée' if emptied == 1 else ''}.",
        "nothing_today": "Rien n'est prévu à cuisiner aujourd'hui.",
        "filled": lambda n, items: f"D'accord, {n} jours prévus : {items}.",
        "filled_none": "Je n'ai pas trouvé de recette adaptée pour les jours libres.",
        "week_full": "Les sept prochains jours sont déjà prévus.",
        "shop_missing": lambda store, items: f"Chez {store} : {items}.",
        "shop_missing_none": lambda store: f"Tu n'as besoin de rien chez {store}.",
        "shop_elsewhere": lambda n: f" {n} autres ailleurs." if n > 1 else " Un autre ailleurs." if n == 1 else "",
        "need_for": lambda when, items: f"{when.capitalize()}, il manque : {items}.",
        "need_none": lambda when: f"{when.capitalize()}, tu as tout.",
        "need_nothing_planned": lambda when: f"Rien n'est prévu {when}.",
        "q_list_all": "Sur la liste de courses ?",
        "listed": lambda n: f"D'accord, {n} sur la liste de courses." if n != 1 else "D'accord, c'est sur la liste de courses.",
        "changed": lambda name, when: f"D'accord, {name} changé.{f' Le prochain changement est vers le {when}.' if when else ''}",
        "change_unknown": lambda name: f"Je ne connais pas de changement {name}.",
        "charged": lambda name, cycles: f"D'accord, {name} chargé{f' – {cycles}e charge' if cycles > 1 else ''}.",
        "charge_unknown": lambda name: f"Je ne connais pas d'accu {name}.",
        "replaced": lambda device, kind, taken: f"D'accord, piles de {device} changées{f' – {taken} {kind} pris dans le stock' if taken else ''}.",
        "replaced_missing": lambda kind, n: f" Il manque {n} {kind}, elles sont sur la liste de courses.",
        "device_unknown": lambda name: f"Je ne connais pas d'appareil à piles {name}.",
        "device_type": lambda device, count, kind, have: f"{device} a besoin de {count} × {kind} – {have} en stock." if have else f"{device} a besoin de {count} × {kind} – aucune en stock.",
        "device_no_type": lambda device: f"Aucun type de pile n'est indiqué pour {device}.",
        "battery_have": lambda kind, n, devices: f"Oui, {n} {kind}.{f' Pour : {devices}.' if devices else ''}",
        "battery_none": lambda kind, devices: f"Non, pas de {kind}.{f' Pour : {devices}.' if devices else ''}",
        "battery_unknown": lambda name: f"Je ne connais pas de type de pile {name}.",
    },
    "nl": {
        "weekdays": ["maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag", "zondag"],
        "today": "vandaag", "tomorrow": "morgen", "day_after": "overmorgen",
        "on_day": lambda d: d if d in ("vandaag", "morgen", "overmorgen") else f"op {d}",
        "for_day": lambda d: d if d in ("vandaag", "morgen", "overmorgen") else f"voor {d}",
        "plan_day": lambda when, dishes: f"{when.capitalize()} is er {dishes}.",
        "plan_none": lambda when: f"{when.capitalize()} is niets gepland.",
        "plan_week": lambda items: f"Gepland: {items}.",
        "plan_week_none": "Voor de komende zeven dagen is niets gepland.",
        "planned": lambda title, when: f"Oké, {title} is {when} gepland.",
        "planned_also": lambda title, when, other: f"Oké, {title} is {when} gepland – naast {other}.",
        "q_replace": lambda other: f"{other} schrappen?",
        "removed": lambda title: f"Oké, {title} is geschrapt.",
        "moved": lambda title, when: f"Oké, {title} is nu {when}.",
        "not_planned": lambda title: f"{title} staat niet in de planning.",
        "cooked": lambda title, emptied: f"Oké, {title} is gekookt{f' – {emptied} bakken geleegd' if emptied > 1 else ' – één bak geleegd' if emptied == 1 else ''}.",
        "nothing_today": "Vandaag staat er niets op het menu.",
        "filled": lambda n, items: f"Oké, {n} dagen gepland: {items}.",
        "filled_none": "Ik vond geen passend recept voor de vrije dagen.",
        "week_full": "De komende zeven dagen zijn al gepland.",
        "shop_missing": lambda store, items: f"Bij {store}: {items}.",
        "shop_missing_none": lambda store: f"Bij {store} heb je niets nodig.",
        "shop_elsewhere": lambda n: f" Nog {n} ergens anders." if n > 1 else " Nog één ergens anders." if n == 1 else "",
        "need_for": lambda when, items: f"{when.capitalize()} ontbreekt nog: {items}.",
        "need_none": lambda when: f"{when.capitalize()} heb je alles.",
        "need_nothing_planned": lambda when: f"{when.capitalize()} is niets gepland.",
        "q_list_all": "Op de boodschappenlijst?",
        "listed": lambda n: f"Oké, {n} op de boodschappenlijst." if n != 1 else "Oké, staat op de boodschappenlijst.",
        "changed": lambda name, when: f"Oké, {name} vervangen.{f' De volgende keer is rond {when}.' if when else ''}",
        "change_unknown": lambda name: f"Ik ken geen vervanging {name}.",
        "charged": lambda name, cycles: f"Oké, {name} opgeladen{f' – voor de {cycles}e keer' if cycles > 1 else ''}.",
        "charge_unknown": lambda name: f"Ik ken geen accu {name}.",
        "replaced": lambda device, kind, taken: f"Oké, batterijen van {device} vervangen{f' – {taken} {kind} uit de voorraad' if taken else ''}.",
        "replaced_missing": lambda kind, n: f" Er ontbreken {n} {kind}, ze staan op de boodschappenlijst.",
        "device_unknown": lambda name: f"Ik ken geen apparaat met batterij {name}.",
        "device_type": lambda device, count, kind, have: f"{device} heeft {count} × {kind} nodig – {have} op voorraad." if have else f"{device} heeft {count} × {kind} nodig – geen op voorraad.",
        "device_no_type": lambda device: f"Voor {device} is geen batterijtype ingesteld.",
        "battery_have": lambda kind, n, devices: f"Ja, {n} {kind}.{f' Nodig voor: {devices}.' if devices else ''}",
        "battery_none": lambda kind, devices: f"Nee, geen {kind}.{f' Nodig voor: {devices}.' if devices else ''}",
        "battery_unknown": lambda name: f"Ik ken geen batterijtype {name}.",
    },
}

# ----- days -----

_DAY_WORDS = {
    0: ("heute", "today", "tonight", "aujourd'hui", "aujourdhui", "soir", "vandaag", "vanavond"),
    1: ("morgen", "tomorrow", "demain"),
    2: ("übermorgen", "the day after tomorrow", "day after tomorrow", "après-demain", "après demain", "overmorgen"),
}
_WEEKDAYS = {
    0: ("montag", "monday", "lundi", "maandag"), 1: ("dienstag", "tuesday", "mardi", "dinsdag"),
    2: ("mittwoch", "wednesday", "mercredi", "woensdag"), 3: ("donnerstag", "thursday", "jeudi", "donderdag"),
    4: ("freitag", "friday", "vendredi", "vrijdag"), 5: ("samstag", "sonnabend", "saturday", "samedi", "zaterdag", "wochenende", "weekend", "week-end"),
    6: ("sonntag", "sunday", "dimanche", "zondag"),
}
_WEEK_WORDS = ("diese woche", "die woche", "this week", "the week", "cette semaine", "la semaine", "deze week", "de week")
def parse_day(spoken: str | None, today: date | None = None) -> date | None:
    """The first day said: 'morgen', 'am Freitag', 'next Friday', 'vendredi', 'zaterdag' → its date.

    Also a whole sentence ("was gibt es morgen") – the blueprint hands it over when no day slot was spoken. A
    weekday is the next one (today counts).
    """
    today = today or dt_util.now().date()
    text = f" {re.sub(r'[^\w\s-]', ' ', _key(spoken))} "
    if not text.strip():
        return None
    for phrase in ("the day after tomorrow", "day after tomorrow", "après-demain", "après demain"):
        if f" {phrase} " in text:
            return today + timedelta(days=2)
    for token in text.split():
        for offset, words in _DAY_WORDS.items():
            if token in words:
                return today + timedelta(days=offset)
        for weekday, words in _WEEKDAYS.items():
            if token in words or (len(token) > 4 and any(token.startswith(w) for w in words)):
                return today + timedelta(days=(weekday - today.weekday()) % 7)
    return None


def is_week(spoken: str | None) -> bool:
    text = f" {_key(spoken)} "
    return any(f" {w} " in text for w in _WEEK_WORDS)


def day_text(t: dict[str, Any], day: date, today: date | None = None) -> str:
    today = today or dt_util.now().date()
    delta = (day - today).days
    if delta == 0:
        return t["today"]
    if delta == 1:
        return t["tomorrow"]
    if delta == 2:
        return t["day_after"]
    return t["weekdays"][day.weekday()]


def _match(name: str, candidates: list[tuple[str, Any]]) -> Any | None:
    """The best match by name: exact, then all spoken words contained (whole words or starts), then contained."""
    def norm(text: str) -> str:  # "Bohrer-Akku" = "Bohrer Akku"
        return " ".join(re.sub(r"[-_/]", " ", _key(text)).split())

    want = norm(clean_name(name))
    if not want:
        return None
    for label, value in candidates:
        if norm(label) == want:
            return value
    words = want.split()
    for label, value in candidates:
        have = norm(label).split()
        if all(any(h.startswith(w[:-1] if len(w) > 4 else w) for h in have) for w in words):
            return value
    return next((value for label, value in candidates if want in norm(label) or norm(label) in want), None)


# ----- #372: the week plan -----


def _dishes(plans: list[dict[str, Any]], t: dict[str, Any], and_word: str) -> str:
    return _join([p["title"] for p in plans], and_word)


async def _plan_show(hass, slots, lang, text) -> Answer:
    from .plan import async_get_plan  # noqa: PLC0415

    t = pick(TEXT, lang)
    plan = await async_get_plan(hass)
    today = dt_util.now().date()
    spoken = slots.get("day") or ""
    if is_week(spoken):
        upcoming = [p for p in plan.list(today) if p["date"] < (today + timedelta(days=7)).isoformat()]
        if not upcoming:
            return Answer(t["plan_week_none"])
        items = [f"{day_text(t, date.fromisoformat(p['date']), today)} {p['title']}" for p in upcoming]
        return Answer(t["plan_week"](_named(items, text)), data={"count": len(upcoming)})
    day = parse_day(spoken, today) or today
    plans = [p for p in plan.list(today) if p["date"] == day.isoformat()]
    when = day_text(t, day, today)
    if not plans:
        return Answer(t["plan_none"](t["on_day"](when) if lang != "de" else when))
    return Answer(t["plan_day"](t["on_day"](when) if lang == "fr" else when, _dishes(plans, t, text["and"])), data={"plans": [p["title"] for p in plans]})


async def _recipe_named(hass, name: str) -> dict[str, Any] | None:
    from .recipe_book import async_get_recipe_book  # noqa: PLC0415

    recipes = (await async_get_recipe_book(hass)).as_list()
    return _match(name, [(r["title"], r) for r in recipes])


async def _plan_add(hass, slots, lang, text) -> Answer:
    from .plan import async_get_plan, meals_of  # noqa: PLC0415

    t = pick(TEXT, lang)
    today = dt_util.now().date()
    day = parse_day(slots.get("day"), today) or today
    plan = await async_get_plan(hass)
    meal = meals_of(hass)[-1]
    recipe = await _recipe_named(hass, slots["product"])
    title = recipe["title"] if recipe else clean_name(slots.get("_raw") or slots["product"])
    taken = [p for p in plan.list(today) if p["date"] == day.isoformat() and str(p.get("meal") or meal).casefold() == meal.casefold()]
    await plan.async_add(day, title, [], recipe_id=recipe["id"] if recipe else None, ingredients=(recipe or {}).get("ingredients"), meal=meal)
    when = t["for_day"](day_text(t, day, today))
    if taken:
        other = taken[0]
        ask = {"kind": "yes_no", "question": t["q_replace"](other["title"]), "then": {"action": "plan_delete", "plan_id": other["id"], "title": other["title"]}}
        return Answer(t["planned_also"](title, when, other["title"]), booked=True, ask=ask)
    return Answer(t["planned"](title, when), booked=True, data={"recipe": bool(recipe)})


async def _plan_move(hass, slots, lang, text) -> Answer:
    from .plan import async_get_plan  # noqa: PLC0415

    t = pick(TEXT, lang)
    today = dt_util.now().date()
    plan = await async_get_plan(hass)
    entry = _match(slots["product"], [(p["title"], p) for p in plan.list(today)])
    if entry is None:
        return Answer(t["not_planned"](slots["product"]), ok=False)
    day = parse_day(slots.get("day"), today)
    if day is None:
        day = date.fromisoformat(entry["date"]) + timedelta(days=1)
    moved = await plan.async_move(entry["id"], (day - date.fromisoformat(entry["date"])).days)
    return Answer(t["moved"](moved["title"], t["on_day"](day_text(t, day, today))), booked=True)


async def _cooked(hass, slots, lang, text) -> Answer:
    from .plan import async_get_plan  # noqa: PLC0415

    t = pick(TEXT, lang)
    plan = await async_get_plan(hass)
    dishes = [p for p in plan.today() if p.get("recipe_id") or p.get("ingredients") or p.get("ccs")]
    if slots.get("product"):
        entry = _match(slots["product"], [(p["title"], p) for p in dishes])
        if entry is None:
            return Answer(t["not_planned"](slots["product"]), ok=False)
        dishes = [entry]
    if not dishes:
        return Answer(t["nothing_today"], ok=False)
    if len(dishes) > 1:
        names = [p["title"] for p in dishes]
        return Answer(text["ask"](_join(names, _OR[lang])), ok=False, choices=names)
    result = await plan.async_cooked(dishes[0]["id"]) or {}
    return Answer(t["cooked"](dishes[0]["title"], int(result.get("emptied") or 0)), booked=True)


async def _plan_fill(hass, slots, lang, text) -> Answer:
    from .plan import _cc_of_device as cc_of_device, async_get_plan  # noqa: PLC0415
    from .plan_rules import async_fill_week  # noqa: PLC0415

    t = pick(TEXT, lang)
    today = dt_util.now().date()
    preview = await async_fill_week(hass, 7)
    if not preview["days"]:
        return Answer(t["week_full"] if not preview["empty"] else t["filled_none"], ok=bool(not preview["empty"]))
    plan = await async_get_plan(hass)
    for day in preview["days"]:
        ccs = [cc for u in day["uses"] if u.get("device_id") and (cc := cc_of_device(hass, u["device_id"]))]
        await plan.async_add(
            date.fromisoformat(day["date"]), day["title"], ccs, recipe_id=day["recipe_id"], ingredients=day["ingredients"], meal=day["meal"],
            servings=day.get("servings"),
        )
    items = [f"{day_text(t, date.fromisoformat(d['date']), today)} {d['title']}" for d in preview["days"]]
    return Answer(t["filled"](len(items), _named(items, text)), booked=True, data={"days": len(items)})


# ----- #373: in the shop -----


async def _shop_list(hass, slots, lang, text) -> Answer:
    from .shopping_mode import async_shopping_view  # noqa: PLC0415
    from .stock import async_get_stock  # noqa: PLC0415

    t = pick(TEXT, lang)
    stock = await async_get_stock(hass)
    spoken = clean_name(slots["place"])
    store = _match(spoken, [(v["name"], v["name"]) for v in stock.stores.values()]) or spoken
    view = await async_shopping_view(hass, store)
    items = [i for i in view.get("items") or [] if not i.get("kept")]
    here = [i for i in items if i.get("here") is not False]
    elsewhere = len(items) - len(here)
    if not here:
        return Answer(t["shop_missing_none"](store) + t["shop_elsewhere"](elsewhere), data={"count": 0})
    names = [i["summary"] for i in here]
    return Answer(t["shop_missing"](store, _named(names, text)) + t["shop_elsewhere"](elsewhere), data={"count": len(here), "store": store})


async def _shop_for(hass, slots, lang, text) -> Answer:
    from .plan import async_get_plan  # noqa: PLC0415

    t = pick(TEXT, lang)
    today = dt_util.now().date()
    plan = await async_get_plan(hass)
    if is_week(slots.get("day")):
        start, days, when = today, 7, ""
    else:
        day = parse_day(slots.get("day"), today) or today
        start, days, when = day, 1, t["for_day"](day_text(t, day, today))
    if not any(start.isoformat() <= p["date"] < (start + timedelta(days=days)).isoformat() for p in plan.list(today)):
        return Answer(t["need_nothing_planned"](when or t["for_day"](t["today"])), data={"count": 0})
    needs = await plan.async_week_needs(days, start)
    if not needs:
        return Answer(t["need_none"](when or t["for_day"](t["today"])), data={"count": 0})
    names = [f"{name} ({amount})" if amount else name for name, amount in needs]
    ask = {"kind": "yes_no", "question": t["q_list_all"], "then": {"action": "shop_add", "start": start.isoformat(), "days": days}}
    return Answer(t["need_for"](when or t["for_day"](t["today"]), _named(names, text)), data={"count": len(needs)}, ask=ask)


# ----- #371: changes, rechargeables, batteries -----

_BATTERY_WORDS = re.compile(
    r"^(?:die\s+|the\s+|les\s+|de\s+)?(?:batterien|batterie|akkus|battery|batteries|piles|pile|batterijen|batterij)\s+(?:(?:der|des|vom|von\s+der|von\s+dem|vom|im|in\s+der|in\s+dem|for\s+the|of\s+the|in\s+the|of|in|for|de\s+la|du|de|des|dans\s+la|dans\s+le|van\s+de|van\s+het|van|in\s+de|in\s+het)\s+)?",
    re.IGNORECASE,
)


def battery_device_name(spoken: str) -> str | None:
    """'Batterien der Fernbedienung' → 'Fernbedienung'; None if it does not talk about batteries."""
    text = " ".join(str(spoken or "").split())
    match = _BATTERY_WORDS.match(text)
    return clean_name(text[match.end():]) if match and text[match.end():].strip() else None


def spoken_battery_type(spoken: str) -> str | None:
    """'AA-Batterien', 'Mignon', '9 Volt', 'CR 2032' → the type; None if it names none."""
    from .batteries import parse_battery  # noqa: PLC0415

    text = re.sub(r"(?i)(\d)\s*volt\b", r"\1V", " ".join(str(spoken or "").split()))
    kind, _count = parse_battery(text.replace("-", " "))
    if kind is None and len(text) <= 3:  # "C", "D": only with the word battery
        kind, _count = parse_battery(f"{text} Batterie")
    return kind


async def _changed(hass, slots, lang, text) -> Answer:
    from .batteries import async_replaced as battery_replaced, battery_devices  # noqa: PLC0415
    from .changes import async_replaced  # noqa: PLC0415
    from .stock import async_get_stock  # noqa: PLC0415

    t = pick(TEXT, lang)
    stock = await async_get_stock(hass)
    raw = slots.get("_raw") or slots["product"]
    if (device_name := battery_device_name(raw)) is not None:
        device = _match(device_name, [(d["name"], d) for d in battery_devices(hass, stock)])
        if device is None:
            return Answer(t["device_unknown"](device_name), ok=False)
        result = await battery_replaced(hass, device["device_id"])
        say = t["replaced"](device["name"], result.get("type") or "", result.get("taken") or 0)
        if result.get("missing"):
            say += t["replaced_missing"](result["type"], result["missing"])
        return Answer(say, booked=True, data=result)
    key = _match(slots["product"], [(info.get("name") or k, k) for k, info in stock.intervals.items()])
    if key is None:
        # "Akku geladen" said as "gewechselt"? a rechargeable with the name
        return Answer(t["change_unknown"](slots["product"]), ok=False)
    name = stock.intervals[key].get("name") or key
    result = await async_replaced(hass, name)
    due = (result.get("interval") or {}).get("due")
    return Answer(t["changed"](name, spoken_date(due, lang) if due else None), booked=True, data={"taken": result.get("taken")})


async def _charged(hass, slots, lang, text) -> Answer:
    from .batteries import async_charged  # noqa: PLC0415
    from .stock import async_get_stock  # noqa: PLC0415

    t = pick(TEXT, lang)
    stock = await async_get_stock(hass)
    key = _match(slots["product"], [(v["name"], k) for k, v in stock.rechargeables.items()])
    if key is None:
        return Answer(t["charge_unknown"](slots["product"]), ok=False)
    item = await async_charged(hass, key)
    return Answer(t["charged"](item["name"], item["cycles"]), booked=True, data={"cycles": item["cycles"]})


async def _battery_type(hass, slots, lang, text) -> Answer:
    from .batteries import battery_devices  # noqa: PLC0415
    from .stock import async_get_stock  # noqa: PLC0415

    t = pick(TEXT, lang)
    stock = await async_get_stock(hass)
    name = battery_device_name(slots.get("_raw") or "") or slots["product"]
    device = _match(name, [(d["name"], d) for d in battery_devices(hass, stock)])
    if device is None:
        return Answer(t["device_unknown"](name), ok=False)
    if not device["type"]:
        return Answer(t["device_no_type"](device["name"]), data={"device": device["name"]})
    return Answer(t["device_type"](device["name"], device["count"], device["type"], device["in_stock"]), data={"type": device["type"], "count": device["count"], "in_stock": device["in_stock"]})


async def _battery_stock(hass, slots, lang, text) -> Answer:
    from .batteries import battery_devices, stock_by_type  # noqa: PLC0415
    from .stock import async_get_stock  # noqa: PLC0415

    t = pick(TEXT, lang)
    kind = spoken_battery_type(slots.get("_raw") or slots["product"])
    if not kind:
        return Answer(t["battery_unknown"](slots["product"]), ok=False)
    stock = await async_get_stock(hass)
    count = stock_by_type(hass).get(kind, {}).get("count", 0)
    devices = [d["name"] for d in battery_devices(hass, stock) if d["type"] == kind]
    named = _named(devices, text) if devices else ""
    say = t["battery_have"](kind, count, named) if count else t["battery_none"](kind, named)
    return Answer(say, data={"type": kind, "count": count, "devices": devices})


HANDLERS = {
    PLAN_SHOW: _plan_show, PLAN_ADD: _plan_add, PLAN_MOVE: _plan_move, COOKED: _cooked, PLAN_FILL: _plan_fill,
    SHOP_LIST: _shop_list, SHOP_FOR: _shop_for, CHANGED: _changed, CHARGED: _charged, BATTERY_TYPE: _battery_type,
    BATTERY_STOCK: _battery_stock,
}


async def async_follow_up_action(hass: HomeAssistant, then: dict[str, Any], lang: str) -> Answer | None:
    """The actions behind a "yes" of this module: drop a plan, put a day's needs on the list."""
    from .plan import _async_add_with_amount, async_get_plan  # noqa: PLC0415

    t = pick(TEXT, lang)
    plan = await async_get_plan(hass)
    if then.get("action") == "plan_delete":
        await plan.async_delete(then["plan_id"])
        return Answer(t["removed"](then.get("title") or ""), booked=True)
    if then.get("action") == "shop_add":
        added = 0
        try:
            for name, amount in await plan.async_week_needs(int(then.get("days") or 1), date.fromisoformat(then["start"])):
                added += bool(await _async_add_with_amount(hass, name, amount))
        except HomeAssistantError:
            return None
        return Answer(t["listed"](added), booked=True)
    return None
