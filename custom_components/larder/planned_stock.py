"""What the planned dishes take out of the stock (7.59, #513).

Two planned dishes that need the same cream count it once. Dish by dish, in the order of the days, their amounts are
taken off a copy of the stock; the stock itself does not change. Only what is known counts: g and ml, pieces of a pack
with a known number, packs when a line names them (*2 cans of tomatoes*). Where it cannot be told, there is enough –
as before. A leftover planned on its own is not there for another dish.
"""

from __future__ import annotations

from datetime import date, timedelta
import re
from typing import TYPE_CHECKING, Any

from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .conversions import need_amount
from .product_units import line_amount, line_count

if TYPE_CHECKING:
    from .plan import MealPlan

_PACKS = re.compile(
    r"^\s*(\d+(?:[.,]\d+)?|½)\s*(?:dosen?|gläser|glas|becher|pck\.?|päckchen|packung(?:en)?|flaschen?|beutel|cans?|tins?|jars?|packs?|packets?|bottles?|bags?|"
    r"boîtes?|pots?|paquets?|bouteilles?|blik(?:ken|je|jes)?|potten|pakken|pakjes?|flessen|fles)\s+\S",
    re.IGNORECASE,
)
_EPS = 0.05


def packs_named(line: str) -> float | None:
    """ "2 cans of tomatoes" → 2."""
    match = _PACKS.match(line or "")
    return (0.5 if match.group(1) == "½" else float(match.group(1).replace(",", "."))) if match else None


class PlannedStock:
    """A copy of the stock; `take` books one line of a dish."""

    def __init__(self, items: list[dict[str, Any]]) -> None:
        self._total: dict[str, tuple[float, str]] = {}
        self._share: dict[str, float] = {}  # how much of an entry is left (1 = all)
        self._users: dict[str, list[dict[str, Any]]] = {}
        self._items = {i["cc"]: i for i in items}
        for item in items:
            size = item.get("size")
            if item.get("amount"):
                self._total[item["cc"]] = (float(item["amount"][0]), item["amount"][1])
            elif item.get("count") and size and size["unit"] == "pcs":
                self._total[item["cc"]] = (item["count"] * float(size["amount"]), "pcs")

    def _use(self, cc: str, share: float, dish: dict[str, Any]) -> None:
        self._share[cc] = max(0.0, self._share.get(cc, 1.0) - share)
        users = self._users.setdefault(cc, [])
        if dish not in users:
            users.append(dish)

    def reserve(self, ccs: list[str], dish: dict[str, Any]) -> None:
        """Something planned as it is (a leftover, a pizza): one piece, a container as a whole."""
        for cc in ccs:
            item = self._items.get(cc)
            if item is None:
                continue
            if item.get("count"):
                self._use(cc, 1 / item["count"], dish)
            else:
                try:
                    several = float(item.get("quantity") or 0) > 1 and not item.get("amount")
                except (TypeError, ValueError):
                    several = False
                if not several:  # one of several portions: nobody knows how many stay
                    self._use(cc, 1.0, dish)

    def _have(self, matches: list[dict[str, Any]], line: str) -> tuple[float, str, dict[str, float]] | None:
        """(need, unit, amount of each entry when full) – None when it cannot be told."""
        if packs := packs_named(line):
            return (packs, "packs", {m["cc"]: float(m["count"]) for m in matches}) if all(m.get("count") for m in matches) else None
        totals = [self._total.get(m["cc"]) for m in matches]
        if not all(totals) or len({t[1] for t in totals if t}) != 1:
            return None
        unit = totals[0][1]  # type: ignore[index]
        if exact := line_amount(line):
            need = exact[0] if exact[1] == unit else None
        elif unit == "pcs":
            need = line_count(line)
        else:
            guess = need_amount(line, matches[0].get("content"), matches[0].get("conversions"))
            need = guess["amount"] if guess and guess["unit"] == unit else None
        return (need, unit, {m["cc"]: t[0] for m, t in zip(matches, totals, strict=True) if t}) if need else None

    def take(self, line: str, matches: list[dict[str, Any]], dish: dict[str, Any], ccs: list[str] | None = None) -> dict[str, Any] | None:
        """Book a line. {"need", "left", "unit", "for"} when the other dishes leave too little for it (`unit` None: nothing is left)."""
        there = [m for m in matches if self._share.get(m["cc"], 1.0) > 0.001]
        others = [u for m in matches for u in self._users.get(m["cc"], []) if u["id"] != dish["id"]]
        others = [{"title": u["title"], "date": u["date"]} for n, u in enumerate(others) if u not in others[:n]]
        known = self._have(there or matches, line)
        if not there:
            return {"need": known[0] if known else None, "left": 0.0, "unit": known[1] if known else None, "for": others} if others else None
        if known is None:
            return None
        need, unit, full = known
        left = sum(full[m["cc"]] * self._share.get(m["cc"], 1.0) for m in there)
        open_need = need
        for match in sorted(there, key=lambda m: m["cc"] not in (ccs or [])):  # what was chosen for the dish first
            here = full[match["cc"]] * self._share.get(match["cc"], 1.0)
            used = min(here, open_need)
            if used > 0 and full[match["cc"]]:
                self._use(match["cc"], used / full[match["cc"]], dish)
            open_need -= used
            if open_need <= 0:
                break
        if others and left < need - _EPS:
            return {"need": round(need, 1), "left": round(left, 1), "unit": unit, "for": others}
        return None


def dish_of(plan: dict[str, Any]) -> dict[str, Any]:
    return {"id": plan["id"], "title": plan["title"], "date": plan["date"]}


async def async_planned_rows(
    hass: HomeAssistant, plan: MealPlan, items: list[dict[str, Any]], until: date | None = None, but_recipe: str | None = None
) -> tuple[PlannedStock, dict[str, list[dict[str, Any]]]]:
    """The stock after all planned dishes before `until`, and per plan the checked lines (`taken` where others leave too little)."""
    from .cooking import match_ingredients  # noqa: PLC0415 - avoids an import cycle

    pool = PlannedStock(items)
    plans = [p for p in plan.list() if (until is None or p["date"] < until.isoformat()) and not (but_recipe and p.get("recipe_id") == but_recipe)]
    lines = {p["id"]: await plan.async_plan_lines(p, items) for p in plans}
    for entry in plans:
        if not lines[entry["id"]]:
            pool.reserve(entry.get("ccs") or [], dish_of(entry))
    rows = {}
    for entry in plans:
        rows[entry["id"]] = checked = match_ingredients(lines[entry["id"]], items, stand_ins=False)
        for row in checked:
            if row["matches"] and (taken := pool.take(row["line"], row["_all"], dish_of(entry), entry.get("ccs"))):
                row["taken"] = taken
    return pool, rows


async def async_mark_planned(hass: HomeAssistant, recipe: dict[str, Any], rows: list[dict[str, Any]], items: list[dict[str, Any]], days: int) -> None:
    """The check of a recipe: `planned` on the lines whose stock the dishes of the next days need."""
    from .plan import async_get_plan  # noqa: PLC0415 - avoids an import cycle

    plan = await async_get_plan(hass)
    if not plan.list():
        return
    until = dt_util.now().date() + timedelta(days=days)
    pool, _rows = await async_planned_rows(hass, plan, items, until, recipe.get("id") or "-")
    me = {"id": "", "title": "", "date": ""}
    for row in rows:
        if row["matches"] and not row["staple"] and (taken := pool.take(row["line"], row["_all"], me)):
            row["planned"] = taken
