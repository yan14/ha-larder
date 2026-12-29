"""7.50 (Block 135, #504): start in time – long waiting times in the steps, when to start for a time to eat.

Everything here is an estimate from what the recipe says. Without a total time there is no start time, without a long
waiting time there is no reminder.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta
import math
import re
from typing import Any

from homeassistant.util import dt as dt_util

from .const import pick

LONG_WAIT = 4 * 60  # minutes: from here on somebody has to think of it in time
OVERNIGHT = 12 * 60  # "über Nacht" – an assumption, the texts say "about"
EARLY_HOUR = 9  # a start before nine is better prepared the evening before
MAX_WAIT = 14 * 1440
STARTED_ACTION = "LARDER_STARTED"

_LONG = re.compile(
    r"(\d+(?:[.,]\d+)?)(?:\s*(?:-|–|bis|to|à|tot)\s*\d+(?:[.,]\d+)?)?\s*"
    r"(tagen?|tage|days?|jours?|dagen|dag|stunden?|std\.?|hours?|hrs?|h|heures?|uur|uren)(?![a-zäöüé])",
    re.IGNORECASE,
)
_NIGHT = re.compile(
    r"über\s+nacht|ueber\s+nacht|am\s+vor(?:tag|abend)|overnight|the\s+(?:day|night)\s+before|(?:toute\s+)?(?:la|une)\s+nuit\b|la\s+veille|"
    r"een\s+nacht|'s\s+nachts|de\s+(?:dag|avond)\s+(?:ervoor|van\s+tevoren)|nachtje",
    re.IGNORECASE,
)
# how long something keeps is no waiting time
_KEEPS = re.compile(
    r"hält\s+(?:sich|er|sie|es)|haltbar|verbrauchen|aufbrauchen|\bkeeps?\s+(?:for|in|up)|\bstore\b|use\s+within|eat\s+within|\bse\s+(?:garde|conserve)|"
    r"à\s+consommer|houdbaar|blijft\s+\w*\s*goed|opeten\s+binnen|binnen\s+\d+\s+(?:dagen|uur)|innerhalb\s+(?:von\s+)?\d+|einfrieren|\bfreeze\s+for",
    re.IGNORECASE,
)
_WAITS = re.compile(
    r"marinier|einleg|beiz|pökel|ruhen|rasten|gehen\s+lassen|gehen\.?$|\baufgehen|quell|einweich|zieh|kalt\s*stell|kühl|smok|räucher|gären|reifen|abtropf|"
    r"fest\s+werden|trockn|dörr|marinat|\brest|soak|chill|refrigerat|\bris(?:e|ing)\b|\bpro(?:of|ve)|brin|cur(?:e|ing)|ferment|\bdry|\bset\b|steep|"
    r"marin|repos|tremp|lever|réfrig|frais|fumer|infus|sécher|rust|rijzen|weken|koel|trekken|roken|drog",
    re.IGNORECASE,
)


def step_wait(step: str) -> int:
    """The long waiting time a step names, in minutes (0 = none). A range counts with its lower value."""
    text = step or ""
    if _KEEPS.search(text):
        return 0
    best = 0
    waits = _WAITS.search(text) is not None
    for match in _LONG.finditer(text):
        value = float(match.group(1).replace(",", "."))
        days = match.group(2).casefold().startswith(("tag", "day", "jour", "dag"))
        if days and not waits:  # "am 2. Tag" is no waiting time
            continue
        best = max(best, round(value * (1440 if days else 60)))
    if not best and _NIGHT.search(text):
        best = OVERNIGHT
    return best if LONG_WAIT <= best <= MAX_WAIT else 0


def long_waits(steps: list[str] | None) -> list[dict[str, Any]]:
    return [{"step": i, "text": str(s)[:160], "minutes": m} for i, s in enumerate(steps or []) if (m := step_wait(str(s)))]


def total_minutes(minutes: int | None, steps: list[str] | None) -> int | None:
    """From the start until it is ready. A total time shorter than the waiting times does not count them – then both
    together. None without a total time: no guess."""
    if not minutes:
        return None
    waits = sum(w["minutes"] for w in long_waits(steps))
    return int(minutes) if minutes >= waits else int(minutes) + waits


def clean_time(value: Any) -> str | None:
    """'18:00' (None if it is no time)."""
    match = re.fullmatch(r"([01]?\d|2[0-3]):([0-5]\d)(?::\d\d)?", str(value or "").strip())
    return f"{int(match.group(1)):02d}:{match.group(2)}" if match else None


def start_at(day: str, time: str | None, minutes: int | None) -> datetime | None:
    """When to start to eat at `time`, in local time – across a change of the clocks too."""
    if not time or not minutes:
        return None
    eat = datetime.combine(date.fromisoformat(day), datetime.strptime(time, "%H:%M").time(), dt_util.get_default_time_zone())  # noqa: DTZ007
    return dt_util.as_local(dt_util.as_utc(eat) - timedelta(minutes=minutes))


def remind_from(day: str, waits: list[dict[str, Any]], start: datetime | None) -> date | None:
    """The day a planned dish with a long waiting time is named: the start day, the day before for an early start."""
    if not waits:
        return None
    if start is not None:
        return start.date() - timedelta(days=1 if start.hour < EARLY_HOUR else 0)
    waiting = sum(w["minutes"] for w in waits)
    return date.fromisoformat(day) - timedelta(days=math.ceil(waiting / 1440) if waiting >= 8 * 60 else 0)


_TEXT = {
    "de": {
        "head": "Rechtzeitig anfangen:", "for": "für", "at": lambda d, t: f"{d} etwa {t} Uhr anfangen",
        "when": lambda d: "heute" if d == 0 else "morgen" if d == 1 else "gestern" if d == -1 else f"in {d} Tagen" if d > 0 else f"vor {-d} Tagen",
        "waits": lambda s: f"braucht {s} Vorlauf",
        "speech": lambda items: "Rechtzeitig anfangen: " + ", ".join(items) + ".", "button": "Angefangen",
        "hours": lambda n: f"{n} Std.", "days": lambda n: "1 Tag" if n == 1 else f"{n} Tage", "start": lambda t: f"gegen {t} Uhr anfangen",
    },
    "en": {
        "head": "Start in time:", "for": "for", "at": lambda d, t: f"start {d} at about {t}",
        "when": lambda d: "today" if d == 0 else "tomorrow" if d == 1 else "yesterday" if d == -1 else f"in {d} days" if d > 0 else f"{-d} days ago",
        "waits": lambda s: f"needs {s} ahead",
        "speech": lambda items: "Start in time: " + ", ".join(items) + ".", "button": "Started",
        "hours": lambda n: f"{n} h", "days": lambda n: "1 day" if n == 1 else f"{n} days", "start": lambda t: f"start at about {t}",
    },
    "fr": {
        "head": "Commencer à temps :", "for": "pour", "at": lambda d, t: f"commencer {d} vers {t}",
        "when": lambda d: "aujourd'hui" if d == 0 else "demain" if d == 1 else "hier" if d == -1 else f"dans {d} jours" if d > 0 else f"il y a {-d} jours",
        "waits": lambda s: f"demande {s} d'avance",
        "speech": lambda items: "Commencer à temps : " + ", ".join(items) + ".", "button": "Commencé",
        "hours": lambda n: f"{n} h", "days": lambda n: "1 jour" if n == 1 else f"{n} jours", "start": lambda t: f"commencer vers {t}",
    },
    "nl": {
        "head": "Op tijd beginnen:", "for": "voor", "at": lambda d, t: f"{d} rond {t} beginnen",
        "when": lambda d: "vandaag" if d == 0 else "morgen" if d == 1 else "gisteren" if d == -1 else f"over {d} dagen" if d > 0 else f"{-d} dagen geleden",
        "waits": lambda s: f"heeft {s} vooraf nodig",
        "speech": lambda items: "Op tijd beginnen: " + ", ".join(items) + ".", "button": "Begonnen",
        "hours": lambda n: f"{n} uur", "days": lambda n: "1 dag" if n == 1 else f"{n} dagen", "start": lambda t: f"rond {t} beginnen",
    },
}


def span(text: dict[str, Any], minutes: int) -> str:
    if minutes >= 2880 and minutes % 1440 == 0:
        return text["days"](minutes // 1440)
    hours = minutes / 60
    return text["hours"](int(hours) if hours == int(hours) else f"{hours:.1f}")


def start_word(language: str, start: datetime) -> str:
    return pick(_TEXT, language)["start"](start.strftime("%H:%M"))


def start_texts(items: list[dict[str, Any]], language: str, today: date | None = None) -> tuple[str, str, str]:
    """(Text for the push, speech, title of the button) – like the thaw reminder."""
    text = pick(_TEXT, language)
    if not items:
        return "", "", text["button"]
    today = today or dt_util.now().date()
    lines, spoken = [text["head"]], []
    for item in items:
        if item.get("start"):
            start = datetime.fromisoformat(item["start"])
            how = text["at"](text["when"]((start.date() - today).days), start.strftime("%H:%M"))
        else:
            how = text["waits"](span(text, sum(w["minutes"] for w in item["waits"])))
        what = f"{item['title']} ({text['when'](item['days_until'])})"
        lines.append(f"⏳ {what}: {how}")
        spoken.append(f"{item['title']}, {how}")
    return "\n".join(lines), text["speech"](spoken), text["button"]
