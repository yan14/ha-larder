"""Expiry overview of all containers: service `get_expiring` and days-until-date calculation."""

from __future__ import annotations

from datetime import date
from typing import Any

import voluptuous as vol

from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import HomeAssistant, ServiceCall, SupportsResponse
from homeassistant.helpers import config_validation as cv
from homeassistant.util import dt as dt_util

from .const import (
    DEFAULT_LONG_SOON_DAYS,
    DEFAULT_UNIT,
    DOMAIN,
    KIND_VOUCHER,
    NON_FOOD_KINDS,
    SERVICE_GET_EXPIRING,
    SERVICE_GET_EXPIRING_MEDICINES,
    SOON_DAYS,
    UNITS,
    lang_code,
    pick,
)
from .entity import kind_of
from .entries import entity_id_of
from .estimate import feature_on, storage_context

DATA_SERVICE_REGISTERED = "get_expiring_registered"

STATUS_NONE = "none"
STATUS_OK = "ok"
STATUS_SOON = "soon"
STATUS_EXPIRED = "expired"


def soon_days(hass: HomeAssistant, kind: str | None = None) -> int:
    """Setting "expires soon" (days); default as long as the settings are not loaded."""
    estimator = hass.data.get(DOMAIN, {}).get("estimator")
    if kind in NON_FOOD_KINDS:
        return int(getattr(estimator, "long_soon_days", DEFAULT_LONG_SOON_DAYS))
    return getattr(estimator, "soon_days", SOON_DAYS)


def status_for(days_left: int | None, soon: int = SOON_DAYS) -> str:
    if days_left is None:
        return STATUS_NONE
    if days_left < 0:
        return STATUS_EXPIRED
    if days_left <= soon:
        return STATUS_SOON
    return STATUS_OK


def days_left(best_before: date, today: date | None = None) -> int:
    return (best_before - (today or dt_util.now().date())).days


_TEXT = {
    "de": {
        "title": "Larder",
        "none": "Nichts läuft bald ab.",
        "head": lambda soon, expired: ", ".join(
            part
            for part in (
                f"{expired} abgelaufen" if expired else "",
                f"{soon} laufen bald ab" if soon and soon != 1 else ("1 läuft bald ab" if soon else ""),
            )
            if part
        ),
        "expired": lambda d: "abgelaufen" if d == -1 else f"seit {-d} Tagen abgelaufen",
        "empty_it": "sollte geleert werden",
        "do_not_eat": "⛔ nicht mehr essen",
        "past_ok": "Mindesthaltbarkeit vorbei, oft noch gut – prüfen",  # 7.33 (#486)
        "use_by_in": lambda when: f"verbrauchen bis {when}",
        "quality_past": lambda d: "beste Qualität seit gestern vorbei" if d == -1 else f"beste Qualität seit {-d} Tagen vorbei",
        "use_soon": "bald verbrauchen",
        "dispose_it": "entsorgen",
        "head_medicine": lambda soon, expired: "💊 " + ", ".join(
            p for p in (f"{soon} {'läuft' if soon == 1 else 'laufen'} bald ab" if soon else "", f"{expired} abgelaufen" if expired else "") if p
        ),
        "today": "heute",
        "tomorrow": "morgen",
        "in_days": lambda d: f"in {d} Tagen",
        "unnamed": "Behälter",
        "opened_for": lambda d: "seit heute angebrochen" if d == 0 else f"seit {d} {'Tag' if d == 1 else 'Tagen'} angebrochen" if d < 14 else f"seit {round(d / 7)} Wochen angebrochen",
        "units": {
            "portions": lambda n: "1 Portion" if n == 1 else f"{n} Portionen",
            "pieces": lambda n: f"{n} Stück",
            "slices": lambda n: "1 Scheibe" if n == 1 else f"{n} Scheiben",
            "grams": lambda n: f"{n} g",
            "milliliters": lambda n: f"{n} ml",
        },
    },
    "en": {
        "title": "Larder",
        "none": "Nothing expires soon.",
        "head": lambda soon, expired: ", ".join(
            part
            for part in (
                f"{expired} expired" if expired else "",
                f"{soon} expiring soon" if soon else "",
            )
            if part
        ),
        "expired": lambda d: "expired yesterday" if d == -1 else f"expired {-d} days ago",
        "empty_it": "should be emptied",
        "do_not_eat": "⛔ do not eat any more",
        "past_ok": "best before passed, often still good – check it",  # 7.33 (#486)
        "use_by_in": lambda when: f"use by {when}",
        "quality_past": lambda d: "past its best quality since yesterday" if d == -1 else f"past its best quality for {-d} days",
        "use_soon": "use it soon",
        "dispose_it": "dispose of it",
        "head_medicine": lambda soon, expired: "💊 " + ", ".join(
            p for p in (f"{soon} expiring soon" if soon else "", f"{expired} expired" if expired else "") if p
        ),
        "today": "today",
        "tomorrow": "tomorrow",
        "in_days": lambda d: f"in {d} days",
        "unnamed": "Container",
        "opened_for": lambda d: "opened today" if d == 0 else f"opened {d} {'day' if d == 1 else 'days'} ago" if d < 14 else f"opened {round(d / 7)} weeks ago",
        "units": {
            "portions": lambda n: "1 portion" if n == 1 else f"{n} portions",
            "pieces": lambda n: "1 piece" if n == 1 else f"{n} pieces",
            "slices": lambda n: "1 slice" if n == 1 else f"{n} slices",
            "grams": lambda n: f"{n} g",
            "milliliters": lambda n: f"{n} ml",
        },
    },
    "fr": {
        "title": "Larder",
        "none": "Rien ne périme bientôt.",
        "head": lambda soon, expired: ", ".join(
            part
            for part in (
                f"{expired} {'périmé' if expired == 1 else 'périmés'}" if expired else "",
                f"{soon} {'périme' if soon == 1 else 'périment'} bientôt" if soon else "",
            )
            if part
        ),
        "expired": lambda d: "périmé depuis hier" if d == -1 else f"périmé depuis {-d} jours",
        "empty_it": "à vider",
        "do_not_eat": "⛔ ne plus consommer",
        "past_ok": "date minimale dépassée, souvent encore bon – à vérifier",  # 7.33 (#486)
        "use_by_in": lambda when: f"à consommer jusqu'à {when}",
        "quality_past": lambda d: "meilleure qualité dépassée depuis hier" if d == -1 else f"meilleure qualité dépassée depuis {-d} jours",
        "use_soon": "à consommer bientôt",
        "dispose_it": "à jeter",
        "head_medicine": lambda soon, expired: "💊 " + ", ".join(
            p for p in (f"{soon} {'périme' if soon == 1 else 'périment'} bientôt" if soon else "", f"{expired} {'périmé' if expired == 1 else 'périmés'}" if expired else "") if p
        ),
        "today": "aujourd'hui",
        "tomorrow": "demain",
        "in_days": lambda d: f"dans {d} jours",
        "unnamed": "Contenant",
        "opened_for": lambda d: "entamé aujourd'hui" if d == 0 else f"entamé depuis {d} {'jour' if d == 1 else 'jours'}" if d < 14 else f"entamé depuis {round(d / 7)} semaines",
        "units": {
            "portions": lambda n: "1 portion" if n == 1 else f"{n} portions",
            "pieces": lambda n: "1 pièce" if n == 1 else f"{n} pièces",
            "slices": lambda n: "1 tranche" if n == 1 else f"{n} tranches",
            "grams": lambda n: f"{n} g",
            "milliliters": lambda n: f"{n} ml",
        },
    },
    "nl": {
        "title": "Larder",
        "none": "Niets verloopt binnenkort.",
        "head": lambda soon, expired: ", ".join(
            part
            for part in (
                f"{expired} verlopen" if expired else "",
                f"{soon} {'verloopt' if soon == 1 else 'verlopen'} binnenkort" if soon else "",
            )
            if part
        ),
        "expired": lambda d: "sinds gisteren verlopen" if d == -1 else f"sinds {-d} dagen verlopen",
        "empty_it": "moet geleegd worden",
        "do_not_eat": "⛔ niet meer eten",
        "past_ok": "houdbaarheid voorbij, vaak nog goed – controleren",  # 7.33 (#486)
        "use_by_in": lambda when: f"te gebruiken tot {when}",
        "quality_past": lambda d: "beste kwaliteit sinds gisteren voorbij" if d == -1 else f"beste kwaliteit sinds {-d} dagen voorbij",
        "use_soon": "snel opmaken",
        "dispose_it": "weggooien",
        "head_medicine": lambda soon, expired: "💊 " + ", ".join(
            p for p in (f"{soon} {'verloopt' if soon == 1 else 'verlopen'} binnenkort" if soon else "", f"{expired} verlopen" if expired else "") if p
        ),
        "today": "vandaag",
        "tomorrow": "morgen",
        "in_days": lambda d: f"over {d} dagen",
        "unnamed": "Doos",
        "opened_for": lambda d: "vandaag aangebroken" if d == 0 else f"{d} {'dag' if d == 1 else 'dagen'} aangebroken" if d < 14 else f"{round(d / 7)} weken aangebroken",
        "units": {
            "portions": lambda n: "1 portie" if n == 1 else f"{n} porties",
            "pieces": lambda n: f"{n} stuks",
            "slices": lambda n: "1 plak" if n == 1 else f"{n} plakken",
            "grams": lambda n: f"{n} g",
            "milliliters": lambda n: f"{n} ml",
        },
    },
}


def _when(text: dict[str, Any], days: int) -> str:
    if days < 0:
        return text["expired"](days)
    if days == 0:
        return text["today"]
    if days == 1:
        return text["tomorrow"]
    return text["in_days"](days)


def quantity_text(text: dict[str, Any], item: dict[str, Any]) -> str:
    """'4 portions', '5 slices' ... in the language of the summary."""
    return text["units"].get(item.get("unit"), text["units"][DEFAULT_UNIT])(item["quantity"])


def _voucher_value(state) -> float | None:
    try:
        return round(float((state.attributes if state is not None else {}).get("value")), 2)
    except (TypeError, ValueError):
        return None


def _money(value: float | None, de: bool) -> str:
    if not value:
        return ""
    text = str(int(value)) if value == int(value) else f"{value:.2f}"
    return f"{text.replace('.', ',')} €" if de else f"€{text}"


def _voucher_label(item: dict[str, Any], language: str, spoken: bool = False) -> str:
    """"Gutschein Thalia (25 €)" / spoken "der Gutschein Thalia über 25 Euro"."""
    de = language.lower().startswith("de")
    name = (item.get("content") or item.get("name") or "").strip()
    value = item.get("value")
    if spoken:
        amount = (str(int(value)) if value == int(value) else f"{value:.2f}".replace(".", "," if de else ".")) if value else ""
        if de:
            return f"der Gutschein {name}" + (f" über {amount} Euro" if amount else "")
        return f"the {name} voucher" + (f" worth {amount} euros" if amount else "")
    money = _money(value, de)
    return (f"Gutschein {name}" if de else f"{name} voucher") + (f" ({money})" if money else "")


def build_summary(items: list[dict[str, Any]], language: str, medicines: bool = False, short: bool = False) -> str:
    """Short text for notifications, in Home Assistant's language (`medicines`: wording for medicines).

    `short` (5.8, #157): one line per entry with only what and when – no container, amount, place.
    Frozen food past its date (5.8, #156) is "past its best quality – use it soon", not "expired".
    """
    text = pick(_TEXT, language)
    if not items:
        return text["none"]
    expired = sum(1 for i in items if i["status"] == STATUS_EXPIRED)
    soon = len(items) - expired
    lines = [text["head_medicine" if medicines else "head"](soon, expired) + ":"]
    for item in items:
        label = _voucher_label(item, language) if item.get("kind") == KIND_VOUCHER else item["content"] or item["name"] or text["unnamed"]
        expired_item = item["days_left"] is not None and item["days_left"] < 0
        frozen_past = expired_item and item.get("frozen") and not medicines
        use_by = bool(item.get("use_by")) and not medicines  # 6.25 (#250)
        if short:
            when = text["quality_past"](item["days_left"]) if frozen_past else _when(text, item["days_left"])
            if use_by and item["days_left"] is not None:
                when = text["do_not_eat"] if expired_item else text["use_by_in"](when)
            opened = f" ({text['opened_for'](item['opened_days'])})" if item.get("opened_days") is not None else ""
            lines.append(f"• {label}{opened}: {when}")
            continue
        extras = []
        if expired_item and item["content"] and item["name"] and not medicines and not frozen_past:
            extras.append(item["name"])  # which container has to be emptied
        if item.get("quantity"):
            extras.append(quantity_text(text, item))
        if item.get("opened_days") is not None:
            extras.append(text["opened_for"](item["opened_days"]))  # 5.6 (#152)
        if item["area"]:
            extras.append(item["area"])
        place = f" ({', '.join(extras)})" if extras else ""
        when = _when(text, item["days_left"])
        if frozen_past:
            when = f"{text['quality_past'](item['days_left'])}, {text['use_soon']}"
        elif use_by and item["days_left"] is not None:
            when = f"{when}, {text['do_not_eat']}" if expired_item else text["use_by_in"](when)
        elif expired_item and item.get("past_ok") and not medicines:
            when = f"{when}, {text['past_ok']}"
        elif expired_item:
            when = f"{when}, {text['dispose_it' if medicines else 'empty_it']}"
        lines.append(f"• {label}{place}: {when}")
    return "\n".join(lines)


MAX_SPOKEN = 6  # the speech output names this many containers, the rest is counted

_SPEECH = {
    "de": {
        "none": "Nichts läuft bald ab.",
        "and": "und",
        "more": lambda n: f"{n} weitere",
        "today": lambda names, n: f"Heute {'läuft' if n == 1 else 'laufen'} {names} ab.",
        "tomorrow": lambda names, n: f"Morgen {'läuft' if n == 1 else 'laufen'} {names} ab.",
        "in_days": lambda d, names, n: f"In {d} Tagen {'läuft' if n == 1 else 'laufen'} {names} ab.",
        "expired": lambda names, n: (
            f"{names} ist abgelaufen und sollte geleert werden."
            if n == 1
            else f"{names} sind abgelaufen und sollten geleert werden."
        ),
        "past_ok": lambda names, n: f"Bei {names} ist die Mindesthaltbarkeit vorbei, oft {'ist' if n == 1 else 'sind'} {'das' if n == 1 else 'sie'} noch gut: bitte prüfen.",
        "frozen_past": lambda names, n: f"{names} {'ist' if n == 1 else 'sind'} im Gefrierschrank über die beste Qualität hinaus und {'sollte' if n == 1 else 'sollten'} bald verbraucht werden.",
        "expired_dispose": lambda names, n: (
            f"{names} ist abgelaufen und sollte entsorgt werden."
            if n == 1
            else f"{names} sind abgelaufen und sollten entsorgt werden."
        ),
        "in": "in",
    },
    "en": {
        "none": "Nothing expires soon.",
        "and": "and",
        "more": lambda n: f"{n} more",
        "today": lambda names, n: f"{names} {'expires' if n == 1 else 'expire'} today.",
        "tomorrow": lambda names, n: f"{names} {'expires' if n == 1 else 'expire'} tomorrow.",
        "in_days": lambda d, names, n: f"{names} {'expires' if n == 1 else 'expire'} in {d} days.",
        "expired": lambda names, n: f"{names} {'has' if n == 1 else 'have'} expired and should be emptied.",
        "expired_dispose": lambda names, n: f"{names} {'has' if n == 1 else 'have'} expired and should be disposed of.",
        "past_ok": lambda names, n: f"The best-before date of {names} has passed, often {'it is' if n == 1 else 'they are'} still good: please check.",
        "frozen_past": lambda names, n: f"{names} in the freezer {'is' if n == 1 else 'are'} past {'its' if n == 1 else 'their'} best quality and should be used soon.",
        "in": "in",
    },
    "fr": {
        "none": "Rien ne périme bientôt.",
        "and": "et",
        "more": lambda n: f"{n} autres",
        "today": lambda names, n: f"{names} {'périme' if n == 1 else 'périment'} aujourd'hui.",
        "tomorrow": lambda names, n: f"{names} {'périme' if n == 1 else 'périment'} demain.",
        "in_days": lambda d, names, n: f"{names} {'périme' if n == 1 else 'périment'} dans {d} jours.",
        "expired": lambda names, n: f"{names} {'est périmé et devrait être vidé' if n == 1 else 'sont périmés et devraient être vidés'}.",
        "expired_dispose": lambda names, n: f"{names} {'est périmé et devrait être jeté' if n == 1 else 'sont périmés et devraient être jetés'}.",
        "past_ok": lambda names, n: f"La date minimale est dépassée pour {names}, souvent {'c’est' if n == 1 else 'ils sont'} encore bon{'' if n == 1 else 's'} : à vérifier.",
        "frozen_past": lambda names, n: f"{names} au congélateur {'a' if n == 1 else 'ont'} dépassé la meilleure qualité et {'devrait' if n == 1 else 'devraient'} être consommé{'' if n == 1 else 's'} bientôt.",
        "in": "dans",
    },
    "nl": {
        "none": "Niets verloopt binnenkort.",
        "and": "en",
        "more": lambda n: f"{n} andere",
        "today": lambda names, n: f"Vandaag {'verloopt' if n == 1 else 'verlopen'} {names}.",
        "tomorrow": lambda names, n: f"Morgen {'verloopt' if n == 1 else 'verlopen'} {names}.",
        "in_days": lambda d, names, n: f"Over {d} dagen {'verloopt' if n == 1 else 'verlopen'} {names}.",
        "expired": lambda names, n: f"{names} {'is verlopen en moet' if n == 1 else 'zijn verlopen en moeten'} geleegd worden.",
        "expired_dispose": lambda names, n: f"{names} {'is verlopen en moet' if n == 1 else 'zijn verlopen en moeten'} weggegooid worden.",
        "past_ok": lambda names, n: f"De houdbaarheidsdatum van {names} is voorbij, vaak {'is het' if n == 1 else 'zijn ze'} nog goed: graag controleren.",
        "frozen_past": lambda names, n: f"{names} in de vriezer {'is' if n == 1 else 'zijn'} over de beste kwaliteit heen en {'moet' if n == 1 else 'moeten'} snel op.",
        "in": "in",
    },
}

LABELS = {
    "de": {"recipes": "Rezepte", "dashboard": "Dashboard", "more": "… und {n} weitere im Dashboard", "use_first": "Bitte zuerst aufbrauchen"},
    "en": {"recipes": "Recipes", "dashboard": "Dashboard", "more": "… and {n} more in the dashboard", "use_first": "Please use up first"},
    "fr": {"recipes": "Recettes", "dashboard": "Tableau de bord", "more": "… et {n} autres dans le tableau de bord", "use_first": "À consommer en premier"},
    "nl": {"recipes": "Recepten", "dashboard": "Dashboard", "more": "… en {n} meer in het dashboard", "use_first": "Eerst opmaken a.u.b."},
}


def _join(words: list[str], conj: str) -> str:
    if len(words) <= 1:
        return "".join(words)
    return f"{', '.join(words[:-1])} {conj} {words[-1]}"


def build_speech(items: list[dict[str, Any]], language: str, limit: int = MAX_SPOKEN, medicines: bool = False) -> str:
    """Short text to read aloud (Alexa, Assist): full sentences, no symbols, at most `limit` containers.

    Order: today, tomorrow, later, expired last.
    """
    text = pick(_SPEECH, language)
    if not items:
        return text["none"]
    unnamed = pick(_TEXT, language)["unnamed"]
    groups: dict[int, list[str]] = {}
    expired: list[str] = []
    past_ok: list[str] = []  # 7.33 (#486): closed cans and dry goods – to look at, not to empty
    frozen: list[str] = []  # 5.8 (#156): past the best quality in the freezer, not "expired"
    for item in items:
        name = _voucher_label(item, language, spoken=True) if item.get("kind") == KIND_VOUCHER else (item["content"] or item["name"] or unnamed).strip()
        if item["days_left"] is None:
            continue
        if item["days_left"] < 0 and item.get("frozen") and not medicines:
            frozen.append(name)
        elif item["days_left"] < 0 and item.get("past_ok") and not medicines:
            past_ok.append(name)
        elif item["days_left"] < 0:
            # name the container for expired food too, so it is clear which one to empty
            box = (item.get("name") or "").strip()
            expired.append(f"{name} {text['in']} {box}" if item["content"] and box and box != name and not medicines else name)
        else:
            groups.setdefault(item["days_left"], []).append(name)
    ordered = [(d, groups[d]) for d in sorted(groups)] + ([(-3, past_ok)] if past_ok else []) + ([(-2, frozen)] if frozen else []) + ([(-1, expired)] if expired else [])
    sentences: list[str] = []
    spoken = 0
    skipped = 0
    for days, names in ordered:
        room = limit - spoken
        if room <= 0:
            skipped += len(names)
            continue
        shown = names[:room]
        spoken += len(shown)
        skipped += len(names) - len(shown)
        joined = _join(shown, text["and"])
        count = len(shown)
        if days == -3:
            sentences.append(text["past_ok"](joined, count))
        elif days == -2:
            sentences.append(text["frozen_past"](joined, count))
        elif days < 0:
            sentences.append(text["expired_dispose" if medicines else "expired"](joined, count))
        elif days == 0:
            sentences.append(text["today"](joined, count))
        elif days == 1:
            sentences.append(text["tomorrow"](joined, count))
        else:
            sentences.append(text["in_days"](days, joined, count))
    if skipped:
        extra = text["more"](skipped)
        sentences.append(f"{'Dazu' if language.lower().startswith('de') else 'Plus'} {extra}.")
    return " ".join(s[0].upper() + s[1:] for s in sentences)


def _opened_info(content_state: Any) -> dict[str, Any]:
    """5.6 (#152): day of opening and days since, for opened packs and containers."""
    opened = (content_state.attributes.get("opened") if content_state is not None else None) or None
    if not opened:
        return {}
    try:
        since = (dt_util.now().date() - date.fromisoformat(str(opened)[:10])).days
    except ValueError:
        return {}
    return {"opened": str(opened)[:10], "opened_days": max(0, since)}


_FEATURE_OF = {"medicine": "medicines", "voucher": "vouchers", "household": "household"}


def collect_expiring(
    hass: HomeAssistant,
    days: int | None = SOON_DAYS,
    include_expired: bool = True,
    include_undated: bool = False,
    medicines: bool = False,
    vouchers: bool = True,
    leisure: bool = False,
) -> list[dict[str, Any]]:
    """All containers with a date within the next `days` days (and expired ones if wanted), earliest first.

    `days=None` means no time limit; with `include_undated` containers without a date are added too
    (then with `best_before` and `days_left` = None, sorted last). With `medicines` only medicines and household
    items (with a date) are listed instead, and `days=None` means their own warning period.

    7.8.1 (#419): what lies in a "Genuss / Hobby" area is left out (no reminders, recipes, overviews) unless `leisure`.
    """
    from .devices import device_of  # noqa: PLC0415
    from .household import leisure_area_ids  # noqa: PLC0415
    from .lending import is_lent  # noqa: PLC0415

    hidden = set() if leisure else leisure_area_ids(hass)
    soon = soon_days(hass, "medicine" if medicines else None)
    if medicines and days is None:
        days = soon
    items: list[dict[str, Any]] = []
    for entry in hass.config_entries.async_entries(DOMAIN):
        cc = entry.data.get("cc")
        # food: medicines and household items are only on the start page (and in their own reminder)
        if not cc or (kind_of(entry) in NON_FOOD_KINDS) != medicines:
            continue
        voucher = kind_of(entry) == KIND_VOUCHER
        if voucher and not vouchers:
            continue
        if not feature_on(hass, _FEATURE_OF.get(kind_of(entry), "")):
            continue  # 6.16 (#263): switched off – no reminders either
        if hidden and (device := device_of(hass, cc, entry)) is not None and device.area_id in hidden:
            continue
        if is_lent(hass, cc):
            continue  # 7.60 (#514): not at home
        date_id = entity_id_of(hass, "date", cc, "best_before")
        state = hass.states.get(date_id) if date_id else None
        best: date | None = None
        if state is not None and state.state not in (STATE_UNKNOWN, STATE_UNAVAILABLE):
            try:
                best = date.fromisoformat(state.state)
            except ValueError:
                best = None
        if best is None:
            if not include_undated or state is None or state.state == STATE_UNAVAILABLE:
                continue
            left = None
        else:
            left = days_left(best)
            # expired vouchers are worth nothing any more: never in the reminder
            if (days is not None and left > days) or (left < 0 and (not include_expired or voucher)):
                continue
        content_id = entity_id_of(hass, "text", cc, "content")
        content_state = hass.states.get(content_id) if content_id else None
        content = (
            content_state.state
            if content_state is not None
            and content_state.state not in (STATE_UNKNOWN, STATE_UNAVAILABLE)
            else ""
        )
        quantity_id = entity_id_of(hass, "number", cc, "portions")
        quantity_state = hass.states.get(quantity_id) if quantity_id else None
        try:
            quantity = int(float(quantity_state.state)) if quantity_state is not None else 0
        except ValueError:
            quantity = 0
        unit_id = entity_id_of(hass, "select", cc, "unit")
        unit_state = hass.states.get(unit_id) if unit_id else None
        unit = unit_state.state if unit_state is not None and unit_state.state in UNITS else DEFAULT_UNIT
        items.append(
            {
                "name": entry.title,
                "cc": cc,
                "kind": kind_of(entry),
                "content": content,
                "quantity": quantity or None,
                "unit": unit if quantity else None,
                "area": storage_context(hass, cc).area_name,
                "best_before": best.isoformat() if best else None,
                "days_left": left,
                "status": status_for(left, soon),
                "entity_id": date_id,
                **_opened_info(content_state),
                **({"frozen": True} if state is not None and state.attributes.get("storage") == "freezer" else {}),
                # 6.25 (#250, #189): use-by date (no grace days) and thawed on this day
                **({"use_by": True} if state is not None and state.attributes.get("use_by") else {}),
                # 7.33 (#486): closed, often still good after the best-before date
                **({"past_ok": state.attributes["past_ok"]} if state is not None and state.attributes.get("past_ok") else {}),
                **({"thawed": state.attributes["thawed"]} if state is not None and state.attributes.get("thawed") else {}),
                **({"value": _voucher_value(content_state)} if voucher else {}),
            }
        )
    items.sort(
        key=lambda i: (i["days_left"] is None, i["days_left"] or 0, i["name"].casefold())
    )
    return items


def async_setup_services(hass: HomeAssistant) -> None:
    """Domain-Service `get_expiring` einmalig registrieren (idempotent)."""
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get(DATA_SERVICE_REGISTERED):
        return
    from .holiday import away_info  # noqa: PLC0415 - avoids an import cycle

    async def handle(call: ServiceCall) -> dict[str, Any]:
        from .notify_actions import item_actions  # noqa: PLC0415
        from .plan import async_get_plan, thaw_texts  # noqa: PLC0415 - plan does not import expiry

        language = hass.config.language
        items = collect_expiring(hass, call.data.get("days", soon_days(hass)), call.data["include_expired"])
        # 5.2 (#127): buttons per entry for the push (Used up · Thrown away · +2 days · On the list)
        from .freezing import freezable  # noqa: PLC0415

        # 6.5 (#179): freezable things get "🧊 Freeze" as a button
        items = [{**item, "freezable": True} if freezable(hass, item) else item for item in items]
        items = [
            {
                **item,
                "actions": item_actions(item, language),
                "line": build_summary([item], language).split("\n", 1)[1].removeprefix("• "),
                "line_short": build_summary([item], language, short=True).split("\n", 1)[1].removeprefix("• "),
            }
            for item in items
        ]
        thaw = (await async_get_plan(hass)).thaw_items()
        thaw_summary, thaw_speech, thaw_button = thaw_texts(thaw, language)
        # 7.50 (#504): dishes with a long waiting time – after what has to thaw
        from .start_time import start_texts  # noqa: PLC0415

        start = await (await async_get_plan(hass)).async_start_items()
        start_summary, start_speech, start_button = start_texts(start, language)
        ahead = bool(thaw or start)
        thaw_summary = "\n\n".join(p for p in (thaw_summary, start_summary) if p)
        thaw_speech = " ".join(p for p in (thaw_speech, start_speech) if p)
        summary = build_summary(items, language)
        speech = build_speech(items, language)
        if ahead:
            # thaw reminder first; without expiring containers only that
            summary = f"{thaw_summary}\n\n{summary}" if items else thaw_summary
            speech = f"{thaw_speech} {speech}" if items else thaw_speech
        pushes: dict[str, Any] = {}
        if "targets" in call.data:
            # 7.45 (#53): one message per phone – everybody hears of what they put away, and of what nobody is known for
            from .people import async_share_out  # noqa: PLC0415 - avoids an import cycle

            pushes["pushes"] = [
                {
                    "target": target,
                    "everyone": everyone,  # one of `targets`: also gets what is for all
                    "count": len(mine),
                    "items": mine,
                    "summary": "\n\n".join(p for p in (thaw_summary if ahead and everyone else "", build_summary(mine, language) if mine else "") if p),
                    "summary_short": "\n\n".join(p for p in (thaw_summary if ahead and everyone else "", build_summary(mine, language, short=True) if mine else "") if p),
                }
                for target, everyone, mine in await async_share_out(hass, items, call.data["targets"])
                if mine or (ahead and everyone)
            ]
        return {
            "count": len(items),
            "expired": sum(1 for i in items if i["status"] == STATUS_EXPIRED),
            "items": items,
            **pushes,
            "thaw": thaw,
            "start": start,  # 7.50 (#504)
            "summary": summary,
            "summary_short": f"{thaw_summary}\n\n{build_summary(items, language, short=True)}" if ahead and items else (thaw_summary if ahead else build_summary(items, language, short=True)),
            "speech": speech,
            "labels": {**pick(LABELS, language), "thawed": thaw_button, "started": start_button},
            "language": lang_code(language),  # 7.47 (#500): for texts of a blueprint
            **away_info(hass),  # 7.64 (#518)
        }

    async def handle_medicines(call: ServiceCall) -> dict[str, Any]:
        """Medicines and household items with a date within their (longer) warning period (#97)."""
        language = hass.config.language
        items = collect_expiring(
            hass, call.data.get("days"), call.data["include_expired"], medicines=True, vouchers=call.data["include_vouchers"]
        )
        if not call.data["include_medicines"]:  # 7.47 (#500): only the vouchers
            items = [i for i in items if i["kind"] == KIND_VOUCHER]
        return {
            "count": len(items),
            "expired": sum(1 for i in items if i["status"] == STATUS_EXPIRED),
            "items": items,
            "summary": build_summary(items, language, medicines=True),
            "summary_short": build_summary(items, language, medicines=True, short=True),
            "speech": build_speech(items, language, medicines=True),
            "days": call.data.get("days") or soon_days(hass, "medicine"),
            **away_info(hass),  # 7.64 (#518)
        }

    hass.services.async_register(
        DOMAIN,
        SERVICE_GET_EXPIRING_MEDICINES,
        handle_medicines,
        schema=vol.Schema(
            {
                vol.Optional("days"): vol.All(vol.Coerce(int), vol.Range(min=1, max=365)),
                vol.Optional("include_expired", default=True): cv.boolean,
                vol.Optional("include_vouchers", default=True): cv.boolean,
                vol.Optional("include_medicines", default=True): cv.boolean,
            }
        ),
        supports_response=SupportsResponse.ONLY,
    )
    hass.services.async_register(
        DOMAIN,
        SERVICE_GET_EXPIRING,
        handle,
        schema=vol.Schema(
            {
                vol.Optional("days"): vol.All(
                    vol.Coerce(int), vol.Range(min=0, max=365)
                ),
                vol.Optional("include_expired", default=True): cv.boolean,
                vol.Optional("targets"): vol.All(cv.ensure_list, [vol.All(cv.string, vol.Match(r"^[a-z0-9_]+\.[a-z0-9_]+$"))], vol.Length(max=50)),
            }
        ),
        supports_response=SupportsResponse.ONLY,
    )
    domain_data[DATA_SERVICE_REGISTERED] = True
