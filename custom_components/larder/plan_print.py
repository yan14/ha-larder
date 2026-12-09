"""6.17 (#295): the meal plan on paper – a plain page to print (A4 landscape, black and white).

`GET /api/larder/week_plan.html?days=7&shopping=1` (a signed link from the dashboard): one column per day, the
meals as rows, per dish the persons and what still has to thaw; optionally the shopping list of the week
below. The page opens in the browser, where *Print* or *Save as PDF* takes it.
"""

from __future__ import annotations

from datetime import date, timedelta
import html
from typing import Any

from aiohttp import web

from homeassistant.components.http import KEY_HASS, HomeAssistantView
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .const import DOMAIN, lang_code, pick

URL = f"/api/{DOMAIN}/week_plan.html"
DATA_VIEW = "week_print_view"
MAX_DAYS = 14

_TEXT: dict[str, dict[str, Any]] = {
    "de": {
        "title": "Wochenplan",
        "print": "🖨 Drucken",
        "persons": lambda n: f"{n} Pers.",
        "thaw": "🧊 auftauen: ",
        "shopping": "Einkaufsliste der Woche",
        "nothing": "—",
        "days": ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"],
        "date": lambda d: f"{d.day}.{d.month}.",
    },
    "en": {
        "title": "Meal plan",
        "print": "🖨 Print",
        "persons": lambda n: f"{n} pers.",
        "thaw": "🧊 thaw: ",
        "shopping": "Shopping list of the week",
        "nothing": "—",
        "days": ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
        "date": lambda d: f"{d.day} {d.strftime('%b')}",
    },
    "fr": {
        "title": "Menu de la semaine",
        "print": "🖨 Imprimer",
        "persons": lambda n: f"{n} pers.",
        "thaw": "🧊 décongeler : ",
        "shopping": "Liste de courses de la semaine",
        "days": ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"],
        "date": lambda d: f"{d.day}/{d.month}",
        "nothing": "—",
    },
    "nl": {
        "title": "Weekmenu",
        "print": "🖨 Afdrukken",
        "persons": lambda n: f"{n} pers.",
        "thaw": "🧊 ontdooien: ",
        "shopping": "Boodschappenlijst van de week",
        "days": ["Ma", "Di", "Wo", "Do", "Vr", "Za", "Zo"],
        "date": lambda d: f"{d.day}-{d.month}",
        "nothing": "—",
    },
}

_STYLE = """
@page { size: A4 landscape; margin: 10mm; }
* { box-sizing: border-box; }
body { font-family: -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #000; margin: 12px; font-size: 12px; }
h1 { font-size: 18px; margin: 0 0 8px; }
.bar { margin-bottom: 10px; }
.bar button { font-size: 14px; padding: 6px 14px; }
table { width: 100%; border-collapse: collapse; table-layout: fixed; }
th, td { border: 1px solid #000; padding: 4px 6px; vertical-align: top; }
td { height: 64px; }
th { background: #eee; text-align: left; }
th.meal { width: 70px; }
.dish { font-weight: 600; }
.sub { font-size: 10px; color: #333; }
.dish + .dish { margin-top: 4px; }
ul.shop { columns: 3; margin: 6px 0 0; padding-left: 18px; }
@media print { .bar { display: none; } body { margin: 0; } th { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
"""


def build_page(plans: list[dict[str, Any]], meals: list[str], start: date, days: int, needs: list[tuple[str, str]] | None, language: str) -> str:
    """The HTML page: columns = days, rows = meals (with a row for entries of a meal no longer in the settings)."""
    text = pick(_TEXT, language)
    esc = html.escape
    dates = [start + timedelta(days=i) for i in range(days)]
    rows = list(meals) + [m for m in dict.fromkeys(p.get("meal") or "" for p in plans) if m and m not in meals]
    cells: dict[tuple[str, str], list[str]] = {}
    for plan in plans:
        meal = plan.get("meal") or (meals[-1] if meals else "")
        parts = [f'<div class="dish">{esc(plan["title"])}</div>']
        sub = []
        if plan.get("servings"):
            sub.append(text["persons"](int(plan["servings"])))
        frozen = [c.get("content") or c.get("name") for c in plan.get("containers", []) if c.get("frozen") and not c.get("thawed")]
        if frozen:
            sub.append(text["thaw"] + ", ".join(frozen))
        if sub:
            parts.append(f'<div class="sub">{esc(" · ".join(sub))}</div>')
        cells.setdefault((plan["date"], meal), []).append("".join(parts))
    head = "".join(f"<th>{esc(text['days'][d.weekday()])} {esc(text['date'](d))}</th>" for d in dates)
    body = []
    for meal in rows:
        tds = "".join(f"<td>{''.join(cells.get((d.isoformat(), meal), [])) or ''}</td>" for d in dates)
        body.append(f'<tr><th class="meal">{esc(meal)}</th>{tds}</tr>')
    title = f"{text['title']} {text['date'](dates[0])} – {text['date'](dates[-1])}"
    shop = ""
    if needs:
        items = "".join(f"<li>{esc(name)}{f' ({esc(amount)})' if amount else ''}</li>" for name, amount in needs)
        shop = f"<h2>{esc(text['shopping'])}</h2><ul class=\"shop\">{items}</ul>"
    lang = lang_code(language)
    return (
        f'<!DOCTYPE html><html lang="{lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
        f"<title>{esc(title)}</title><style>{_STYLE}</style></head><body>"
        f'<div class="bar"><button type="button" onclick="window.print()">{esc(text["print"])}</button></div>'
        f"<h1>{esc(title)}</h1><table><thead><tr><th class=\"meal\"></th>{head}</tr></thead><tbody>{''.join(body)}</tbody></table>"
        f"{shop}</body></html>"
    )


async def async_week_page(hass: HomeAssistant, days: int = 7, shopping: bool = False) -> str:
    from .plan import async_get_plan, meals_of  # noqa: PLC0415 - plan does not import this module

    plan = await async_get_plan(hass)
    start = dt_util.now().date()
    until = (start + timedelta(days=days)).isoformat()
    plans = [plan._public(p) for p in plan.list(start) if p["date"] < until]  # noqa: SLF001
    needs = await plan.async_week_needs(days) if shopping else None
    return build_page(plans, meals_of(hass), start, days, needs, hass.config.language or "en")


class WeekPlanPrintView(HomeAssistantView):
    """GET /api/larder/week_plan.html?days=7&shopping=1 (signed link)."""

    url = URL
    name = f"api:{DOMAIN}:week_plan"

    async def get(self, request: web.Request) -> web.Response:
        hass = request.app[KEY_HASS]
        try:
            days = max(1, min(MAX_DAYS, int(request.query.get("days", "7"))))
        except ValueError:
            days = 7
        page = await async_week_page(hass, days, request.query.get("shopping") == "1")
        return web.Response(text=page, content_type="text/html", headers={"Cache-Control": "no-store"})


def async_setup_week_print(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get(DATA_VIEW):
        return
    hass.http.register_view(WeekPlanPrintView())
    domain_data[DATA_VIEW] = True
