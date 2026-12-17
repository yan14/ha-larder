"""Nutrition overview of the week plan (7.12, #384) – orientation, not a diet tracker.

Adds up the dishes planned for the next 7 days per portion: energy and protein (from the nutrition of the matched
products, like a recipe since 6.15; dishes without it or with gaps are counted as *incomplete*), the share of
vegetables and fruit among the ingredients, and the days with meat or fish (from the ingredients, like the plan rules
of 7.4). Hints while planning: *4× meat this week*, *no fish yet*, *little vegetables*, and a weekday rule of the
plan rules that a planned dish does not keep (*Friday is fish – planned: goulash*).
"""

from __future__ import annotations

from datetime import date, timedelta
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .const import DOMAIN, lang_code
from .journal import journal_user

DAYS = 7
MEAT_DAYS_HINT = 4
LOW_VEG_SHARE = 25  # %
MIN_LINES_FOR_VEG = 8

TEXT = {
    "de": {
        "meat": lambda n: f"{n}× Fleisch diese Woche",
        "no_fish": "noch kein Fisch diese Woche",
        "low_veg": lambda p: f"wenig Gemüse und Obst ({p} % der Zutaten)",
        "rule": lambda day, rule, title: f"{day} ist {rule} – geplant: {title}",
        "rules": {"fish": "Fischtag", "vegetarian": "vegetarisch", "vegan": "vegan", "meat": "Fleischtag", "quick": "schnell", "favorite": "Lieblingsessen"},
        "weekdays": ("Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"),
    },
    "en": {
        "meat": lambda n: f"{n}× meat this week",
        "no_fish": "no fish this week yet",
        "low_veg": lambda p: f"little vegetables and fruit ({p} % of the ingredients)",
        "rule": lambda day, rule, title: f"{day} is {rule} – planned: {title}",
        "rules": {"fish": "fish day", "vegetarian": "vegetarian", "vegan": "vegan", "meat": "meat day", "quick": "quick", "favorite": "favourite"},
        "weekdays": ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"),
    },
    "fr": {
        "meat": lambda n: f"{n}× viande cette semaine",
        "no_fish": "pas encore de poisson cette semaine",
        "low_veg": lambda p: f"peu de légumes et de fruits ({p} % des ingrédients)",
        "rule": lambda day, rule, title: f"{day} est {rule} – prévu : {title}",
        "rules": {"fish": "jour du poisson", "vegetarian": "végétarien", "vegan": "végan", "meat": "jour de viande", "quick": "rapide", "favorite": "favori"},
        "weekdays": ("lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"),
    },
    "nl": {
        "meat": lambda n: f"{n}× vlees deze week",
        "no_fish": "nog geen vis deze week",
        "low_veg": lambda p: f"weinig groente en fruit ({p} % van de ingrediënten)",
        "rule": lambda day, rule, title: f"{day} is {rule} – gepland: {title}",
        "rules": {"fish": "visdag", "vegetarian": "vegetarisch", "vegan": "veganistisch", "meat": "vleesdag", "quick": "snel", "favorite": "favoriet"},
        "weekdays": ("maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag", "zondag"),
    },
}


def _texts(language: str | None) -> dict[str, Any]:
    code = lang_code(language)
    return TEXT[code] if code in TEXT else TEXT["en"]


def dish_facts(recipe: dict[str, Any], items: list[dict[str, Any]], servings: int) -> dict[str, Any]:
    """Nutrition per portion, kinds (meat, fish …) and the vegetable lines of one dish."""
    from .cooking import match_ingredients, recipe_nutrition  # noqa: PLC0415
    from .plan_rules import recipe_kinds  # noqa: PLC0415
    from .product_units import base_name, ingredient_lines  # noqa: PLC0415
    from .shelf_life import find_entry  # noqa: PLC0415

    lines = ingredient_lines(recipe.get("ingredients"))
    rows = match_ingredients(lines, items)
    counted = [r for r in rows if not r["staple"]]
    produce = 0
    for row in counted:
        entry = find_entry(base_name(row["line"]))
        if entry is not None and entry.cat == "produce":
            produce += 1
    return {
        "nutrition": recipe_nutrition(rows, max(1, servings)) if rows else None,
        "kinds": recipe_kinds({**recipe, "ingredients": lines}),
        "lines": len(counted),
        "produce": produce,
    }


async def async_week_nutrition(hass: HomeAssistant, days: int = DAYS, start: date | None = None) -> dict[str, Any]:
    """The planned dishes of the next `days` days, added up per portion, with hints."""
    from .cooking import stock_items  # noqa: PLC0415
    from .plan import async_get_plan  # noqa: PLC0415
    from .plan_rules import async_get_plan_rules, fits_rule  # noqa: PLC0415
    from .recipe_book import async_get_recipe_book, servings_of  # noqa: PLC0415

    start = start or dt_util.now().date()
    end = start + timedelta(days=days)
    plan = await async_get_plan(hass)
    book = await async_get_recipe_book(hass)
    items = stock_items(hass)
    t = _texts(hass.config.language)
    dishes = []
    for entry in plan.plans:
        if not (start.isoformat() <= entry.get("date", "") < end.isoformat()):
            continue
        recipe = book.get(entry["recipe_id"]) if entry.get("recipe_id") else None
        if recipe is None:
            if not entry.get("ingredients"):
                continue  # a note ("eating out") has nothing to add up
            recipe = {"title": entry["title"], "ingredients": entry["ingredients"]}
        servings = servings_of(recipe) or 1
        dishes.append({"entry": entry, "recipe": recipe, **dish_facts(recipe, items, servings)})
    total = {"kcal": 0.0, "protein": 0.0}
    with_nutrition = complete = 0
    lines = produce = 0
    meat_days: set[str] = set()
    fish_days: set[str] = set()
    for dish in dishes:
        lines += dish["lines"]
        produce += dish["produce"]
        if "meat" in dish["kinds"]:
            meat_days.add(dish["entry"]["date"])
        if "fish" in dish["kinds"]:
            fish_days.add(dish["entry"]["date"])
        if (nutrition := dish["nutrition"]) is not None:
            with_nutrition += 1
            complete += 1 if nutrition["complete"] else 0
            for key in total:
                total[key] += nutrition.get(key) or 0
    veg_share = round(100 * produce / lines) if lines else None
    hints = []
    if len(meat_days) >= MEAT_DAYS_HINT:
        hints.append(t["meat"](len(meat_days)))
    planned_days = {d["entry"]["date"] for d in dishes}
    if len(planned_days) >= 3 and not fish_days:
        hints.append(t["no_fish"])
    if veg_share is not None and lines >= MIN_LINES_FOR_VEG and veg_share < LOW_VEG_SHARE:
        hints.append(t["low_veg"](veg_share))
    rules = (await async_get_plan_rules(hass)).rules.get("weekdays") or {}
    for dish in dishes:
        day = date.fromisoformat(dish["entry"]["date"])
        rule = rules.get(str(day.weekday())) or rules.get(day.weekday())
        if rule and rule in t["rules"] and not fits_rule({**dish["recipe"], "ingredients": dish["recipe"].get("ingredients")}, rule):
            hints.append(t["rule"](t["weekdays"][day.weekday()], t["rules"][rule], dish["entry"]["title"]))
    return {
        "days": days,
        "dishes": len(dishes),
        "with_nutrition": with_nutrition,
        "complete": bool(dishes) and complete == len(dishes),
        "kcal": round(total["kcal"]) if with_nutrition else None,
        "protein": round(total["protein"], 1) if with_nutrition else None,
        "kcal_avg": round(total["kcal"] / with_nutrition) if with_nutrition else None,
        "protein_avg": round(total["protein"] / with_nutrition, 1) if with_nutrition else None,
        "veg_share": veg_share,
        "meat_days": len(meat_days),
        "fish_days": len(fish_days),
        "veggie_days": len(planned_days - meat_days - fish_days),
        "hints": hints,
    }


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/plan_nutrition", vol.Optional("days", default=DAYS): vol.All(vol.Coerce(int), vol.Range(min=1, max=14))}
)
@websocket_api.async_response
@journal_user
async def ws_plan_nutrition(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], await async_week_nutrition(hass, msg["days"]))


def async_setup_week_nutrition(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get("week_nutrition_ws"):
        return
    domain_data["week_nutrition_ws"] = True
    websocket_api.async_register_command(hass, ws_plan_nutrition)
