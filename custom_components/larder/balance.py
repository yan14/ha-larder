"""6.17 (Block 67): balance and goals – rescued, a goal for the share thrown away, trends per category, year review.

* **Rescued** (#288): eaten within its "expires soon" days before the date (from the rescue list, *Cooked*,
  *Eaten* on the start page) or frozen in that time with 🧊 Freeze. With its value where the price is known.
* **Goal** (#287): setting *Goal: thrown away below … %*; the month so far against it.
* **Trends per category** (#289): what is thrown away per category of the shelf-life table, the last three
  months against the three before, with one tip each.
* **Year review** (#286): eaten, rescued and thrown away in a year, top products, the share thrown away and
  the year before; action `larder.get_year_review`.
"""

from __future__ import annotations

from collections import Counter
from datetime import date
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, ServiceCall, SupportsResponse
from homeassistant.util import dt as dt_util

from .const import DOMAIN, lang_code, pick
from .days import local_day
from .shelf_life import category_for, split_items

DATA_BALANCE = "balance_registered"
SERVICE_GET_YEAR_REVIEW = "get_year_review"
NON_FOOD = ("household", "medicine", "voucher")
TREND_MONTHS = 3  # the last three months against the three before
TREND_MIN = 2  # a category needs this many thrown away to show
TOP = 5


def _food(records: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [r for r in records if r.get("kind") not in NON_FOOD]


def _wasted(record: dict[str, Any]) -> bool:
    return record.get("outcome") == "thrown" or (record.get("outcome") is None and bool(record.get("expired")))


def _value(records: list[dict[str, Any]]) -> tuple[float | None, int]:
    from .stats import record_value  # noqa: PLC0415 - stats imports this module

    return record_value(records)


def is_rescued(record: dict[str, Any], soon: int) -> bool:
    """Eaten within the last `soon` days before its date (not after it)."""
    if record.get("outcome") != "eaten" or not record.get("best_before"):
        return False
    emptied = local_day(record.get("emptied"))
    try:
        best = date.fromisoformat(str(record["best_before"]))
    except ValueError:
        return False
    return emptied is not None and 0 <= (best - emptied).days <= soon


def rescued(records: list[dict[str, Any]], rescues: list[dict[str, Any]], soon: int, start: date, end: date) -> list[dict[str, Any]]:
    """Everything rescued between `start` and `end` (both included): eaten just in time and frozen just in time."""
    inside = lambda r: (d := local_day(r.get("emptied"))) is not None and start <= d <= end  # noqa: E731
    return [r for r in _food(records) if inside(r) and is_rescued(r, soon)] + [r for r in _food(rescues) if inside(r)]


def balance(records: list[dict[str, Any]], rescues: list[dict[str, Any]], soon: int, start: date, end: date) -> dict[str, Any]:
    """Eaten, rescued and thrown away in a period, with values and the share thrown away."""
    chosen = [r for r in _food(records) if (d := local_day(r.get("emptied"))) is not None and start <= d <= end]
    eaten = [r for r in chosen if r.get("outcome") == "eaten"]
    thrown = [r for r in chosen if _wasted(r)]
    saved = rescued(records, rescues, soon, start, end)
    eaten_value, _ = _value(eaten)
    thrown_value, thrown_priced = _value(thrown)
    saved_value, saved_priced = _value(saved)
    decided = len(eaten) + len(thrown)
    return {
        "eaten": len(eaten),
        "eaten_value": eaten_value,
        "thrown": len(thrown),
        "thrown_value": thrown_value,
        "thrown_priced": thrown_priced,
        "rescued": len(saved),
        "rescued_value": saved_value,
        "rescued_priced": saved_priced,
        "waste_percent": round(100 * len(thrown) / decided) if decided else None,
        "_eaten": eaten,
        "_thrown": thrown,
    }


def public(result: dict[str, Any]) -> dict[str, Any]:
    return {k: v for k, v in result.items() if not k.startswith("_")}


def waste_goal(hass: HomeAssistant) -> int:
    """The goal for the share thrown away in % (0 = none)."""
    estimator = hass.data.get(DOMAIN, {}).get("estimator")
    return int(getattr(estimator, "waste_goal", 0) or 0)


def goal_progress(records: list[dict[str, Any]], rescues: list[dict[str, Any]], soon: int, today: date, goal: int) -> dict[str, Any] | None:
    """The month so far against the goal; None without a goal."""
    if goal <= 0:
        return None
    month = balance(records, rescues, soon, today.replace(day=1), today)
    percent = month["waste_percent"]
    return {
        "goal": goal,
        "month": today.strftime("%Y-%m"),
        "percent": percent,
        "eaten": month["eaten"],
        "thrown": month["thrown"],
        "reached": None if percent is None else percent < goal,
    }


# ---------- trends per category ----------

_TIPS: dict[str, dict[str, str]] = {
    "de": {
        "bread": "Kleiner kaufen oder die Hälfte einfrieren und scheibenweise auftauen.",
        "produce": "Öfter und weniger kaufen; Weiches gleich verkochen (Suppe, Smoothie).",
        "dairy": "Kleinere Packungen; Angebrochenes nach vorne stellen.",
        "raw_meat": "Gleich portionsweise einfrieren und rechtzeitig auftauen.",
        "fish": "Am Kauftag essen oder sofort einfrieren.",
        "deli": "Weniger auf Vorrat kaufen; Angebrochenes zuerst essen.",
        "dish": "Kleinere Mengen kochen oder Reste gleich portionsweise einfrieren.",
        "egg": "Kleinere Packungen; Eier zum Backen und Kochen zuerst verbrauchen.",
        "plant": "Kleiner kaufen; Tofu & Co. lassen sich gut einfrieren.",
        "sweet": "Seltener auf Vorrat kaufen.",
        "condiment": "Kleinere Gläser kaufen.",
        "drink": "Kleinere Flaschen kaufen.",
        "dry": "Vorrat prüfen, bevor du nachkaufst.",
        "coffee": "Kleinere Packungen, luftdicht lagern.",
        "other": "Kleiner kaufen oder rechtzeitig einplanen.",
    },
    "en": {
        "bread": "Buy smaller or freeze half and thaw it slice by slice.",
        "produce": "Buy less more often; cook soft produce right away (soup, smoothie).",
        "dairy": "Smaller packs; move opened ones to the front.",
        "raw_meat": "Freeze in portions right away and thaw in time.",
        "fish": "Eat it on the day you buy it or freeze it at once.",
        "deli": "Buy less in advance; eat opened packs first.",
        "dish": "Cook smaller amounts or freeze leftovers in portions right away.",
        "egg": "Smaller packs; use eggs for baking and cooking first.",
        "plant": "Buy smaller; tofu and the like freeze well.",
        "sweet": "Stock up less often.",
        "condiment": "Buy smaller jars.",
        "drink": "Buy smaller bottles.",
        "dry": "Check the stock before buying more.",
        "coffee": "Smaller packs, stored airtight.",
        "other": "Buy smaller or plan it in time.",
    },
    "fr": {
        "bread": "Acheter plus petit ou congeler la moitié et décongeler tranche par tranche.",
        "produce": "Acheter moins et plus souvent ; cuisiner tout de suite ce qui ramollit.",
        "dairy": "Petits formats ; mettre les produits entamés devant.",
        "raw_meat": "Congeler tout de suite en portions et décongeler à temps.",
        "fish": "Le manger le jour de l'achat ou le congeler aussitôt.",
        "dish": "Cuisiner moins ou congeler les restes en portions tout de suite.",
        "other": "Acheter plus petit ou le prévoir à temps.",
        "coffee": "Petits paquets, conservés hermétiquement.",
        "condiment": "Acheter de plus petits pots.",
        "drink": "Acheter de plus petites bouteilles.",
        "deli": "Acheter moins à l'avance ; manger d'abord les paquets entamés.",
        "dry": "Vérifier le stock avant d'en racheter.",
        "egg": "Petites boîtes ; utiliser d'abord les œufs pour la pâtisserie et la cuisine.",
        "plant": "Acheter plus petit ; le tofu et autres se congèlent bien.",
        "sweet": "Faire des réserves moins souvent.",
    },
    "nl": {
        "bread": "Kleiner kopen of de helft invriezen en per snee ontdooien.",
        "produce": "Vaker en minder kopen; zacht geworden groente meteen verwerken.",
        "dairy": "Kleinere verpakkingen; aangebroken naar voren zetten.",
        "raw_meat": "Meteen in porties invriezen en op tijd ontdooien.",
        "fish": "Op de dag van aankoop eten of meteen invriezen.",
        "dish": "Kleinere hoeveelheden koken of restjes meteen in porties invriezen.",
        "other": "Kleiner kopen of op tijd inplannen.",
        "coffee": "Kleinere verpakkingen, luchtdicht bewaard.",
        "condiment": "Kleinere potten kopen.",
        "drink": "Kleinere flessen kopen.",
        "deli": "Minder op voorraad kopen; aangebroken verpakkingen eerst opeten.",
        "dry": "Eerst de voorraad bekijken voordat je meer koopt.",
        "egg": "Kleinere doosjes; eieren eerst voor bakken en koken gebruiken.",
        "plant": "Kleiner kopen; tofu en dergelijke kun je goed invriezen.",
        "sweet": "Minder vaak voorraad inslaan.",
    },
}


def _month_index(day: date, today: date) -> int:
    """0 = this month, 1 = the month before, …"""
    return (today.year - day.year) * 12 + today.month - day.month


def category_trends(records: list[dict[str, Any]], today: date, language: str) -> list[dict[str, Any]]:
    """Per category: thrown away in the last three months against the three before, with a tip."""
    tips = pick(_TIPS, language)
    now: Counter[str] = Counter()
    before: Counter[str] = Counter()
    eaten: Counter[str] = Counter()
    for r in _food(records):
        day = local_day(r.get("emptied"))
        if day is None:
            continue
        months_ago = _month_index(day, today)
        if months_ago >= 2 * TREND_MONTHS:
            continue
        cat = category_for(r.get("content") or "", (r.get("product") or {}).get("table")) or "other"
        if cat == "mixed":
            cat = "dish"
        if _wasted(r):
            (now if months_ago < TREND_MONTHS else before)[cat] += 1
        elif r.get("outcome") == "eaten" and months_ago < TREND_MONTHS:
            eaten[cat] += 1
    out = []
    for cat, count in now.items():
        if count < TREND_MIN:
            continue
        was = before.get(cat, 0)
        trend = "up" if count > was else "down" if count < was else "same"
        share = round(100 * count / (count + eaten[cat])) if count + eaten[cat] else None
        out.append({"category": cat, "thrown": count, "before": was, "trend": trend, "share": share, "tip": tips.get(cat) or tips["other"]})
    out.sort(key=lambda c: (-c["thrown"], c["category"]))
    return out[:TOP]


# ---------- year review ----------

_YEAR_TEXT: dict[str, dict[str, Any]] = {
    "de": {
        "title": lambda y: f"Larder: Jahresrückblick {y}",
        "eaten": lambda n: f"✅ {n} gegessen",
        "rescued": lambda n, v: f"🛟 {n} gerettet" + (f" (ca. {v})" if v else ""),
        "thrown": lambda n, v: f"🗑 {n} weggeworfen" + (f" (ca. {v})" if v else ""),
        "waste": lambda w, b: f"Weggeworfen: {w} %" + (f" (Vorjahr {b} %)" if b is not None else ""),
        "top_eaten": "Am meisten gegessen: ",
        "top_thrown": "Am häufigsten weggeworfen: ",
        "speech": lambda y, e, r, t: f"Im Jahr {y} wurden {e} Sachen gegessen, {r} davon gerade noch rechtzeitig, und {t} weggeworfen.",
        "speech_trend": {
            "better": lambda w, b: f" Das sind {w} Prozent, weniger als im Vorjahr mit {b} Prozent.",
            "worse": lambda w, b: f" Das sind {w} Prozent, mehr als im Vorjahr mit {b} Prozent.",
            "same": lambda w, b: f" Das sind {w} Prozent, genauso viel wie im Vorjahr.",
        },
        "speech_rescued": lambda v: f" Gerettet wurde Essen für etwa {v} Euro.",
    },
    "en": {
        "title": lambda y: f"Larder: year review {y}",
        "eaten": lambda n: f"✅ {n} eaten",
        "rescued": lambda n, v: f"🛟 {n} rescued" + (f" (about {v})" if v else ""),
        "thrown": lambda n, v: f"🗑 {n} thrown away" + (f" (about {v})" if v else ""),
        "waste": lambda w, b: f"Thrown away: {w} %" + (f" (year before {b} %)" if b is not None else ""),
        "top_eaten": "Eaten most: ",
        "top_thrown": "Thrown away most: ",
        "speech": lambda y, e, r, t: f"In {y}, {e} things were eaten, {r} of them just in time, and {t} thrown away.",
        "speech_trend": {
            "better": lambda w, b: f" That is {w} percent, less than {b} percent the year before.",
            "worse": lambda w, b: f" That is {w} percent, more than {b} percent the year before.",
            "same": lambda w, b: f" That is {w} percent, the same as the year before.",
        },
        "speech_rescued": lambda v: f" Food worth about {v} euros was rescued.",
    },
    "fr": {
        "title": lambda y: f"Larder : bilan de l'année {y}",
        "eaten": lambda n: f"✅ {n} mangés",
        "rescued": lambda n, v: f"🛟 {n} sauvés" + (f" (environ {v})" if v else ""),
        "thrown": lambda n, v: f"🗑 {n} jetés" + (f" (environ {v})" if v else ""),
        "waste": lambda w, b: f"Jeté : {w} %" + (f" (année précédente {b} %)" if b is not None else ""),
        "top_eaten": "Le plus mangé : ",
        "top_thrown": "Le plus jeté : ",
        "speech": lambda y, e, r, t: f"En {y}, {e} produits ont été mangés, dont {r} juste à temps, et {t} jetés.",
        "speech_trend": {
            "better": lambda w, b: f" Cela fait {w} pour cent, moins que les {b} pour cent de l'année précédente.",
            "worse": lambda w, b: f" Cela fait {w} pour cent, plus que les {b} pour cent de l'année précédente.",
            "same": lambda w, b: f" Cela fait {w} pour cent, autant que l'année précédente.",
        },
        "speech_rescued": lambda v: f" De la nourriture d'environ {v} euros a été sauvée.",
    },
    "nl": {
        "title": lambda y: f"Larder: jaaroverzicht {y}",
        "eaten": lambda n: f"✅ {n} opgegeten",
        "rescued": lambda n, v: f"🛟 {n} gered" + (f" (ongeveer {v})" if v else ""),
        "thrown": lambda n, v: f"🗑 {n} weggegooid" + (f" (ongeveer {v})" if v else ""),
        "waste": lambda w, b: f"Weggegooid: {w} %" + (f" (vorig jaar {b} %)" if b is not None else ""),
        "top_eaten": "Meest gegeten: ",
        "top_thrown": "Meest weggegooid: ",
        "speech": lambda y, e, r, t: f"In {y} werden {e} dingen opgegeten, waarvan {r} net op tijd, en {t} weggegooid.",
        "speech_trend": {
            "better": lambda w, b: f" Dat is {w} procent, minder dan de {b} procent van vorig jaar.",
            "worse": lambda w, b: f" Dat is {w} procent, meer dan de {b} procent van vorig jaar.",
            "same": lambda w, b: f" Dat is {w} procent, net zoveel als vorig jaar.",
        },
        "speech_rescued": lambda v: f" Er werd voedsel van ongeveer {v} euro gered.",
    },
}


def _top(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    counter: Counter[str] = Counter()
    names: dict[str, str] = {}
    for r in items:
        for part in split_items(r.get("content") or ""):
            counter[part.casefold()] += 1
            names.setdefault(part.casefold(), part)
    return [{"content": names[k], "count": n} for k, n in counter.most_common(TOP)]


def default_year(today: date) -> int:
    """In January the year before (the push on 1 January), else the current year so far."""
    return today.year - 1 if today.month == 1 else today.year


def build_year_review(
    records: list[dict[str, Any]], rescues: list[dict[str, Any]], year: int, soon: int, language: str, prices: bool = True
) -> dict[str, Any]:
    from .stats import _money  # noqa: PLC0415 - stats imports this module

    lang = lang_code(language)
    this = balance(records, rescues, soon, date(year, 1, 1), date(year, 12, 31))
    last = balance(records, rescues, soon, date(year - 1, 1, 1), date(year - 1, 12, 31))
    waste, waste_before = this["waste_percent"], last["waste_percent"]
    trend = None
    if waste is not None and waste_before is not None:
        trend = "better" if waste < waste_before else "worse" if waste > waste_before else "same"
    top_eaten, top_thrown = _top(this["_eaten"]), _top(this["_thrown"])
    text = pick(_YEAR_TEXT, language)
    money = (lambda v: _money(v, lang) if v and prices else None)  # noqa: E731
    lines = [text["eaten"](this["eaten"]), text["rescued"](this["rescued"], money(this["rescued_value"])), text["thrown"](this["thrown"], money(this["thrown_value"]))]
    if waste is not None:
        lines.append(text["waste"](waste, waste_before))
    if top_eaten:
        lines.append(text["top_eaten"] + ", ".join(f"{t['content']} ({t['count']}×)" for t in top_eaten[:3]))
    if top_thrown:
        lines.append(text["top_thrown"] + ", ".join(f"{t['content']} ({t['count']}×)" for t in top_thrown[:3]))
    speech = text["speech"](year, this["eaten"], this["rescued"], this["thrown"])
    if trend:
        speech += text["speech_trend"][trend](waste, waste_before)
    if prices and this["rescued_value"]:
        speech += text["speech_rescued"](round(this["rescued_value"]))
    return {
        "year": year,
        "title": text["title"](year),
        **public(this),
        "top_eaten": top_eaten,
        "top_thrown": top_thrown,
        "previous": {"year": year - 1, **{k: last[k] for k in ("eaten", "thrown", "thrown_value", "rescued", "rescued_value", "waste_percent")}},
        "trend": trend,
        "summary": "\n".join(lines),
        "summary_short": " · ".join(lines[:3]),
        "speech": speech,
        "empty": not this["eaten"] and not this["thrown"] and not this["rescued"],
    }


async def async_year_review(hass: HomeAssistant, year: int | None = None) -> dict[str, Any]:
    from .estimate import feature_on  # noqa: PLC0415
    from .expiry import soon_days  # noqa: PLC0415
    from .history import async_get_history  # noqa: PLC0415

    history = await async_get_history(hass)
    year = year or default_year(dt_util.now().date())
    return build_year_review(history.records, history.rescues, year, soon_days(hass), hass.config.language or "en", feature_on(hass, "prices"))


async def async_goal(hass: HomeAssistant) -> dict[str, Any] | None:
    from .expiry import soon_days  # noqa: PLC0415
    from .history import async_get_history  # noqa: PLC0415

    history = await async_get_history(hass)
    return goal_progress(history.records, history.rescues, soon_days(hass), dt_util.now().date(), waste_goal(hass))


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/year_review", vol.Optional("year"): vol.All(int, vol.Range(min=2000, max=2100))}
)
@websocket_api.async_response
async def ws_year_review(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], await async_year_review(hass, msg.get("year")))


def async_setup_balance(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get(DATA_BALANCE):
        return
    domain_data[DATA_BALANCE] = True

    async def handle(call: ServiceCall) -> dict[str, Any]:
        return await async_year_review(hass, call.data.get("year"))

    hass.services.async_register(
        DOMAIN,
        SERVICE_GET_YEAR_REVIEW,
        handle,
        schema=vol.Schema({vol.Optional("year"): vol.All(vol.Coerce(int), vol.Range(min=2000, max=2100))}),
        supports_response=SupportsResponse.ONLY,
    )
    websocket_api.async_register_command(hass, ws_year_review)
