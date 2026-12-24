"""Rescue rate, streak and milestones (7.12, #383).

* **Rescue rate** of a month: how much of the food that was used up was eaten (eaten / (eaten + thrown away)).
* **Streak**: days since something was last thrown away (and the best streak so far).
* **Milestones** of the household (no ranking between people; setting *Milestones*, on by default): things rescued
  (10, 25, 50 …), streaks (7, 14, 30 … days) and the first month with a rescue rate of at least 90 %. Each one is
  told once when it is new (statistics, weekly and monthly review).

Shown in the statistics, the weekly and monthly review and as `sensor.larder_rescue_rate` (%, attributes with the
month, the streak and the milestones); by voice *How much did we rescue this month?* and *What is our streak?*.
"""

from __future__ import annotations

from datetime import date
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DOMAIN, lang_code
from .days import local_day
from .singleton import async_singleton
from .storage_guard import load_guarded

STORAGE_KEY = f"{DOMAIN}.milestones"
STORAGE_VERSION = 1
DATA_MILESTONES = "milestones"
MONTHS = 6
RESCUED_STEPS = (10, 25, 50, 100, 250, 500, 1000)
STREAK_STEPS = (7, 14, 30, 60, 100, 182, 365)
GOOD_RATE = 90


def _food_days(records: list[dict[str, Any]]) -> tuple[list[date], list[date]]:
    """The days food was used up, and the days something was thrown away."""
    from .balance import _food, _wasted  # noqa: PLC0415

    used, thrown = [], []
    for record in _food(records):
        if (day := local_day(record.get("emptied"))) is None:
            continue
        used.append(day)
        if _wasted(record):
            thrown.append(day)
    return sorted(used), sorted(thrown)


def streak(records: list[dict[str, Any]], today: date) -> dict[str, Any] | None:
    """Days without throwing anything away (until today) and the best streak; None without any history."""
    used, thrown = _food_days(records)
    if not used:
        return None
    start = used[0]
    since = thrown[-1] if thrown else start
    days = max(0, (today - since).days)
    gaps = [days]
    previous = start
    for day in thrown:
        gaps.append((day - previous).days)
        previous = day
    return {"days": days, "since": since.isoformat(), "best": max(gaps), "ever_thrown": bool(thrown)}


def _month_bounds(year: int, month: int, today: date) -> tuple[date, date]:
    first = date(year, month, 1)
    nxt = date(year + (month == 12), month % 12 + 1, 1)
    return first, min(today, date.fromordinal(nxt.toordinal() - 1))


def month_rates(records: list[dict[str, Any]], rescues: list[dict[str, Any]], soon: int, today: date, months: int = MONTHS) -> list[dict[str, Any]]:
    """The rescue rate of this month and the months before (newest first)."""
    from .balance import balance  # noqa: PLC0415

    out = []
    year, month = today.year, today.month
    for _ in range(months):
        first, last = _month_bounds(year, month, today)
        result = balance(records, rescues, soon, first, last)
        decided = result["eaten"] + result["thrown"]
        out.append(
            {
                "month": f"{year:04d}-{month:02d}",
                "rate": round(100 * result["eaten"] / decided) if decided else None,
                "eaten": result["eaten"],
                "thrown": result["thrown"],
                "rescued": result["rescued"],
                "rescued_value": result["rescued_value"],
            }
        )
        year, month = (year - 1, 12) if month == 1 else (year, month - 1)
    return out


def reached_milestones(records: list[dict[str, Any]], rescues: list[dict[str, Any]], soon: int, today: date,
                       current: dict[str, Any] | None, rates: list[dict[str, Any]]) -> list[str]:
    """The ids of the milestones reached: rescued_N, streak_N, rate_90."""
    from .balance import rescued  # noqa: PLC0415

    total = len(rescued(records, rescues, soon, date(2000, 1, 1), today))
    out = [f"rescued_{n}" for n in RESCUED_STEPS if total >= n]
    best = (current or {}).get("best") or 0
    out += [f"streak_{n}" for n in STREAK_STEPS if best >= n]
    if any(r["rate"] is not None and r["rate"] >= GOOD_RATE and (r["eaten"] + r["thrown"]) >= 10 for r in rates[1:]):
        out.append(f"rate_{GOOD_RATE}")  # a finished month with enough entries
    return out


def next_milestone(ids: list[str], total: int, current: dict[str, Any] | None) -> dict[str, Any] | None:
    """The nearest milestone ahead (rescued or streak)."""
    ahead = []
    if (n := next((s for s in RESCUED_STEPS if f"rescued_{s}" not in ids), None)) is not None:
        ahead.append({"id": f"rescued_{n}", "missing": max(1, n - total)})
    if current and (n := next((s for s in STREAK_STEPS if f"streak_{s}" not in ids), None)) is not None:
        ahead.append({"id": f"streak_{n}", "missing": max(1, n - current["days"])})
    return min(ahead, key=lambda a: a["missing"]) if ahead else None


TEXT = {
    "de": {
        "rescued": lambda n: f"{n} Sachen gerettet",
        "streak": lambda n: f"{n} Tage nichts weggeworfen",
        "rate": lambda n: f"Ein Monat mit mindestens {n} % Rettungsquote",
        "rate_line": lambda month, r, e, t: f"🛟 Rettungsquote {month}: {r} % ({e} gegessen, {t} weggeworfen)",
        "streak_line": lambda n: f"🔥 Seit {n} Tag{'en' if n != 1 else ''} nichts weggeworfen" if n else "🔥 Heute wurde etwas weggeworfen – die Serie beginnt neu",
        "new": lambda names: f"🏅 Neu: {names}",
        "speak_rate": lambda month, r, n: f"Im {month} habt ihr bisher {r} Prozent verbraucht statt weggeworfen" + (f" und {n} Sachen gerade noch gerettet." if n else "."),
        "speak_none": "Diesen Monat gibt es noch nichts zu zählen.",
        "speak_streak": lambda n, best: (f"Seit {n} Tag{'en' if n != 1 else ''} habt ihr nichts weggeworfen." if n else "Heute wurde etwas weggeworfen.") + (f" Der Rekord sind {best} Tage." if best > n else " Das ist euer Rekord." if n else ""),
        "speak_no_history": "Dafür gibt es noch keinen Verlauf.",
        "months": ("Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"),
    },
    "en": {
        "rescued": lambda n: f"{n} things rescued",
        "streak": lambda n: f"{n} days nothing thrown away",
        "rate": lambda n: f"A month with a rescue rate of at least {n} %",
        "rate_line": lambda month, r, e, t: f"🛟 Rescue rate {month}: {r} % ({e} eaten, {t} thrown away)",
        "streak_line": lambda n: f"🔥 Nothing thrown away for {n} day{'s' if n != 1 else ''}" if n else "🔥 Something was thrown away today – the streak starts again",
        "new": lambda names: f"🏅 New: {names}",
        "speak_rate": lambda month, r, n: f"In {month} you have used up {r} percent instead of throwing it away" + (f" and rescued {n} things just in time." if n else "."),
        "speak_none": "There is nothing to count this month yet.",
        "speak_streak": lambda n, best: (f"You have thrown nothing away for {n} day{'s' if n != 1 else ''}." if n else "Something was thrown away today.") + (f" The record is {best} days." if best > n else " That is your record." if n else ""),
        "speak_no_history": "There is no history for that yet.",
        "months": ("January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"),
    },
    "fr": {
        "rescued": lambda n: f"{n} choses sauvées",
        "streak": lambda n: f"{n} jours sans rien jeter",
        "rate": lambda n: f"Un mois avec au moins {n} % sauvé",
        "rate_line": lambda month, r, e, t: f"🛟 Taux de sauvetage {month} : {r} % ({e} mangés, {t} jetés)",
        "streak_line": lambda n: f"🔥 Rien jeté depuis {n} jour{'s' if n != 1 else ''}" if n else "🔥 Quelque chose a été jeté aujourd'hui – la série recommence",
        "new": lambda names: f"🏅 Nouveau : {names}",
        "speak_rate": lambda month, r, n: f"En {month}, vous avez consommé {r} pour cent au lieu de jeter" + (f" et sauvé {n} choses juste à temps." if n else "."),
        "speak_none": "Il n'y a encore rien à compter ce mois-ci.",
        "speak_streak": lambda n, best: (f"Vous n'avez rien jeté depuis {n} jour{'s' if n != 1 else ''}." if n else "Quelque chose a été jeté aujourd'hui.") + (f" Le record est de {best} jours." if best > n else " C'est votre record." if n else ""),
        "speak_no_history": "Il n'y a pas encore d'historique pour cela.",
        "months": ("janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"),
    },
    "nl": {
        "rescued": lambda n: f"{n} dingen gered",
        "streak": lambda n: f"{n} dagen niets weggegooid",
        "rate": lambda n: f"Een maand met minstens {n} % gered",
        "rate_line": lambda month, r, e, t: f"🛟 Reddingspercentage {month}: {r} % ({e} opgegeten, {t} weggegooid)",
        "streak_line": lambda n: f"🔥 Al {n} dag{'en' if n != 1 else ''} niets weggegooid" if n else "🔥 Vandaag is er iets weggegooid – de reeks begint opnieuw",
        "new": lambda names: f"🏅 Nieuw: {names}",
        "speak_rate": lambda month, r, n: f"In {month} hebben jullie {r} procent opgebruikt in plaats van weggegooid" + (f" en {n} dingen net op tijd gered." if n else "."),
        "speak_none": "Deze maand is er nog niets te tellen.",
        "speak_streak": lambda n, best: (f"Jullie hebben al {n} dag{'en' if n != 1 else ''} niets weggegooid." if n else "Vandaag is er iets weggegooid.") + (f" Het record is {best} dagen." if best > n else " Dat is jullie record." if n else ""),
        "speak_no_history": "Daar is nog geen geschiedenis voor.",
        "months": ("januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"),
    },
}


def texts(language: str | None) -> dict[str, Any]:
    return TEXT[lang_code(language)] if lang_code(language) in TEXT else TEXT["en"]


def milestone_label(mid: str, language: str | None) -> str:
    t = texts(language)
    kind, _, n = mid.partition("_")
    return t[kind](int(n)) if kind in ("rescued", "streak", "rate") and n.isdigit() else mid


class Milestones:
    """The milestones already told (id → day), so each new one is told once."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._store: Store = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self.reached: dict[str, str] = {}

    async def async_load(self) -> None:
        load_guarded(await self._store.async_load(), self._load_data, "milestones")

    def _load_data(self, data: dict[str, Any]) -> None:
        self.reached = {str(k): str(v) for k, v in (data.get("reached") or {}).items()}

    def note(self, ids: list[str], today: date) -> list[str]:
        """Remember the milestones reached; returns those reached in the last 7 days (new)."""
        changed = False
        for mid in ids:
            if mid not in self.reached:
                self.reached[mid] = today.isoformat()
                changed = True
        if changed:
            self._store.async_delay_save(lambda: {"reached": self.reached}, 1)
        week_ago = date.fromordinal(today.toordinal() - 7).isoformat()
        return [m for m in ids if self.reached.get(m, "") > week_ago]


async def async_get_milestones(hass: HomeAssistant) -> Milestones:
    async def create() -> Milestones:
        store = Milestones(hass)
        await store.async_load()
        return store

    return await async_singleton(hass, DATA_MILESTONES, create)


def milestones_on(hass: HomeAssistant) -> bool:
    estimator = hass.data.get(DOMAIN, {}).get("estimator")
    return bool(getattr(estimator, "milestones", True))


async def async_rescue_overview(hass: HomeAssistant) -> dict[str, Any]:
    """Everything for the statistics, the reviews, the sensor and voice."""
    from .expiry import soon_days  # noqa: PLC0415
    from .history import async_get_history  # noqa: PLC0415

    history = await async_get_history(hass)
    today = dt_util.now().date()
    soon = soon_days(hass)
    rates = month_rates(history.records, history.rescues, soon, today)
    current = streak(history.records, today)
    out: dict[str, Any] = {"month": rates[0], "months": rates, "streak": current}
    if milestones_on(hass):
        from .balance import rescued  # noqa: PLC0415

        ids = reached_milestones(history.records, history.rescues, soon, today, current, rates)
        store = await async_get_milestones(hass)
        new = store.note(ids, today)
        total = len(rescued(history.records, history.rescues, soon, date(2000, 1, 1), today))
        language = hass.config.language
        out["milestones"] = [{"id": m, "label": milestone_label(m, language), "day": store.reached.get(m)} for m in ids]
        out["new_milestones"] = [{"id": m, "label": milestone_label(m, language)} for m in new]
        if ahead := next_milestone(ids, total, current):
            out["next_milestone"] = {**ahead, "label": milestone_label(ahead["id"], language)}
        out["rescued_total"] = total
    return out


def month_name(month: str, language: str | None) -> str:
    return texts(language)["months"][int(month[5:7]) - 1]


def review_lines(overview: dict[str, Any], language: str | None) -> list[str]:
    """The lines for the weekly and monthly review: rate, streak, new milestones."""
    t = texts(language)
    lines = []
    month = overview["month"]
    if month["rate"] is not None:
        lines.append(t["rate_line"](month_name(month["month"], language), month["rate"], month["eaten"], month["thrown"]))
    if overview.get("streak") and overview["streak"]["ever_thrown"]:
        lines.append(t["streak_line"](overview["streak"]["days"]))
    if overview.get("new_milestones"):
        lines.append(t["new"](", ".join(m["label"] for m in overview["new_milestones"])))
    return lines


def speak_rate(overview: dict[str, Any], language: str | None) -> str:
    t = texts(language)
    month = overview["month"]
    if month["rate"] is None:
        return t["speak_none"]
    return t["speak_rate"](month_name(month["month"], language), month["rate"], month["rescued"])


def speak_streak(overview: dict[str, Any], language: str | None) -> str:
    t = texts(language)
    if not overview.get("streak"):
        return t["speak_no_history"]
    return t["speak_streak"](overview["streak"]["days"], overview["streak"]["best"])
