"""Ready texts for the events that blueprints pass on (7.47, Block 132): in the language of Home Assistant.

Like `larder_replace_due` or `larder_shopping_started`, `larder_budget`, `larder_shopping_done` and `larder_put_away` bring
a title and a message, so that a blueprint needs no text of its own in four languages.
"""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.util import dt as dt_util

from .const import DOMAIN, pick

DATA_RECENT = "put_away_recent"
# what was put away with less than two minutes in between belongs together
TOGETHER = timedelta(minutes=2)
RECENT_MAX = 50

_TEXT: dict[str, dict[str, Any]] = {
    "de": {
        "budget_title": "💶 Budget",
        "budget": lambda spent, amount, percent, left: f"{spent} von {amount} ausgegeben ({percent} %), {left} übrig.",
        "budget_over": lambda spent, amount, percent, over: f"{spent} von {amount} ausgegeben ({percent} %), {over} darüber.",
        "done_title": "🏁 Einkauf fertig",
        "someone": "Jemand",
        "done": lambda who, store, n: f"{who} war {'bei ' + store if store else 'einkaufen'}: {n} Artikel",
        "open": lambda n: f"Noch offen: {n}." if n else "Die Liste ist leer.",
        "put_away": "📥 Einräumen",
        "put_title": "📥 Eingeräumt",
    },
    "en": {
        "budget_title": "💶 Budget",
        "budget": lambda spent, amount, percent, left: f"{spent} of {amount} spent ({percent} %), {left} left.",
        "budget_over": lambda spent, amount, percent, over: f"{spent} of {amount} spent ({percent} %), {over} over it.",
        "done_title": "🏁 Shopping done",
        "someone": "Someone",
        "done": lambda who, store, n: f"{who} was {'at ' + store if store else 'shopping'}: {n} {'items' if n != 1 else 'item'}",
        "open": lambda n: f"Still open: {n}." if n else "The list is empty.",
        "put_away": "📥 Put away",
        "put_title": "📥 Put away",
    },
    "fr": {
        "budget_title": "💶 Budget",
        "budget": lambda spent, amount, percent, left: f"{spent} sur {amount} dépensés ({percent} %), il reste {left}.",
        "budget_over": lambda spent, amount, percent, over: f"{spent} sur {amount} dépensés ({percent} %), {over} de trop.",
        "done_title": "🏁 Courses terminées",
        "someone": "Quelqu'un",
        "done": lambda who, store, n: f"{who} a fait les courses{' chez ' + store if store else ''} : {n} {'articles' if n != 1 else 'article'}",
        "open": lambda n: f"Encore sur la liste : {n}." if n else "La liste est vide.",
        "put_away": "📥 Ranger",
        "put_title": "📥 Rangé",
    },
    "nl": {
        "budget_title": "💶 Budget",
        "budget": lambda spent, amount, percent, left: f"{spent} van {amount} uitgegeven ({percent} %), nog {left} over.",
        "budget_over": lambda spent, amount, percent, over: f"{spent} van {amount} uitgegeven ({percent} %), {over} erboven.",
        "done_title": "🏁 Boodschappen klaar",
        "someone": "Iemand",
        "done": lambda who, store, n: f"{who} was {'bij ' + store if store else 'boodschappen doen'}: {n} {'artikelen' if n != 1 else 'artikel'}",
        "open": lambda n: f"Nog open: {n}." if n else "De lijst is leeg.",
        "put_away": "📥 Opbergen",
        "put_title": "📥 Opgeborgen",
    },
}


def money(hass: HomeAssistant, value: float) -> str:
    text = f"{value:.2f}"
    if not (hass.config.language or "en").startswith("en"):
        text = text.replace(".", ",")
    currency = hass.config.currency
    return f"{text} {'€' if currency == 'EUR' else currency}"


def budget_text(hass: HomeAssistant, budget: dict[str, Any]) -> dict[str, str]:
    text = pick(_TEXT, hass.config.language)
    over = budget["left"] < 0
    return {
        "title": text["budget_title"],
        "message": text["budget_over" if over else "budget"](
            money(hass, budget["spent"]), money(hass, budget["amount"]), budget["percent"], money(hass, abs(budget["left"]))
        ),
        "url": "/larder?view=stats",
    }


def shopping_done_text(hass: HomeAssistant, who: str | None, store: str | None, count: int, total: float | None, left: int | None) -> dict[str, str]:
    text = pick(_TEXT, hass.config.language)
    message = text["done"](who or text["someone"], store, count) + (f", {money(hass, total)}" if total else "") + "."
    return {
        "title": text["done_title"],
        "message": message if left is None else f"{message} {text['open'](left)}",
        "button": text["put_away"],
        "url": "/larder?putaway=1",
    }


@callback
def put_away_text(hass: HomeAssistant, row: dict[str, Any], now: datetime | None = None) -> dict[str, Any]:
    """The title and, as `recent`, everything put away since the last pause – so one message can name it all."""
    now = now or dt_util.utcnow()
    last, rows = hass.data.setdefault(DOMAIN, {}).get(DATA_RECENT) or (None, [])
    rows = [*(rows if last is not None and now - last < TOGETHER else []), row][-RECENT_MAX:]
    hass.data[DOMAIN][DATA_RECENT] = (now, rows)
    return {"title": pick(_TEXT, hass.config.language)["put_title"], "recent": rows}
