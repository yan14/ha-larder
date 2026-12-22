"""Money (7.19, Block 104): what was spent, the monthly budget and what a dish really cost.

* **Spending** (#336): the value of what was put into stock – food by section, household in one sum. The price is that
  of the pack, else the remembered one; what has no price is counted, not guessed. Medicine, vouchers and
  "Genuss / Hobby" are left out (nobody learns about the latter from a sum).
* **Budget** (#114): one amount per month for food and household; the event `larder_budget` once at 80 % and at 100 %.
* **Cost of a dish** (#433): from the bookings of *Cooked* – the amount really taken times the price per amount.
"""

from __future__ import annotations

from collections.abc import Iterable
from datetime import date
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.util import dt as dt_util

from .const import DATA_STOCK, DOMAIN, KIND_HOUSEHOLD, KIND_PACK, PACK_KINDS
from .journal import journal_user

EVENT_BUDGET = f"{DOMAIN}_budget"
LEVELS = (100, 80)
MONTHS = 6


def _price(product: dict[str, Any] | None, remembered: dict[str, Any] | None) -> tuple[float, bool] | None:
    """(price of a pack, is it only an average of others?)"""
    from .consumption import price_of  # noqa: PLC0415

    found = price_of(product or {}, remembered)
    return (found["price"], found["source"] == "openprices") if found else None


def bought(record: dict[str, Any], leisure: set[str]) -> list[dict[str, Any]]:
    """What a booking of the journal put into stock, as entries of the log (packs of food and household only)."""
    from .journal import _count  # noqa: PLC0415 - avoids an import cycle

    # 7.19.1: a wrongly recognised product that was deleted takes its value back (a negative entry, so undo works too)
    sign = {"added": 1, "removed": -1}.get(record.get("kind") or "")
    if sign is None or record.get("undone"):
        return []
    out = []
    for part in record.get("parts") or []:
        after = part.get("after" if sign > 0 else "before") or {}
        more = sign * (_count(part.get("after")) - _count(part.get("before")))
        if more <= 0 or after.get("kind") not in (KIND_PACK, KIND_HOUSEHOLD) or after.get("area_id") in leisure:
            continue
        product = after.get("product") or {}
        found = _price(product, None)
        out.append(
            {
                "id": record["id"],
                "ts": record["ts"],
                "product": after["content"],
                "kind": after["kind"],
                "packs": sign * round(more / max(1, int(product.get("pack_size") or 1)), 3),
                **({"price": found[0]} if found else {}),
                **({"est": True} if found and found[1] else {}),
            }
        )
    return out


def _month_keys(today: date, months: int) -> list[str]:
    index = today.year * 12 + today.month - 1
    return [f"{i // 12:04d}-{i % 12 + 1:02d}" for i in range(index - months + 1, index + 1)]


def overview(
    buys: list[dict[str, Any]], prices: dict[str, dict[str, Any]], section: Any, today: date, months: int = MONTHS, budget: float = 0
) -> dict[str, Any]:
    """The months (newest last), the sections of this month next to the last one, and the budget."""
    from .stock import product_key  # noqa: PLC0415

    keys = _month_keys(today, max(2, months))
    now, before = keys[-1], keys[-2]
    rows = {k: {"month": k, "food": 0.0, "household": 0.0, "unpriced": 0} for k in keys}
    sections: dict[str, dict[str, float]] = {}
    same_day = 0.0
    estimated = False
    names: dict[str, str] = {}
    for buy in buys:
        parsed = dt_util.parse_datetime(str(buy.get("ts") or ""))
        if parsed is None:
            continue
        day = dt_util.as_local(parsed).date()
        if (row := rows.get(month := day.strftime("%Y-%m"))) is None:
            continue
        price, est = buy.get("price"), bool(buy.get("est"))
        if not price and (found := _price(None, prices.get(product_key(buy["product"])))):
            price, est = found  # the price came later (receipt, by hand)
        if not price:
            row["unpriced"] += 1 if float(buy.get("packs") or 1) > 0 else -1
            continue
        value = float(price) * float(buy.get("packs") or 1)
        estimated = estimated or (est and month == now)
        household = buy.get("kind") == KIND_HOUSEHOLD
        row["household" if household else "food"] += value
        if month == before and day.day <= today.day:
            same_day += value
        if month in (now, before) and not household:
            name = names.setdefault(buy["product"], section(buy["product"], buy.get("kind")))
            sections.setdefault(name, {now: 0.0, before: 0.0})[month] += value
    out_months = [
        {**r, "food": round(r["food"], 2), "household": round(r["household"], 2), "total": round(r["food"] + r["household"], 2)} for r in rows.values()
    ]
    current = out_months[-1]
    return {
        "months": out_months,
        "month": current,
        "previous": out_months[-2],
        "previous_same_day": round(same_day, 2),
        "estimated": estimated,
        "sections": sorted(
            ({"section": s, "value": round(v[now], 2), "before": round(v[before], 2)} for s, v in sections.items() if round(v[now], 2) or round(v[before], 2)),
            key=lambda s: (-s["value"], -s["before"], s["section"]),
        ),
        "budget": _budget(current["total"], budget),
    }


def _budget(spent: float, amount: float) -> dict[str, Any] | None:
    if not amount or amount <= 0:
        return None
    percent = round(100 * spent / amount)
    return {
        "amount": round(float(amount), 2),
        "spent": spent,
        "left": round(amount - spent, 2),
        "percent": percent,
        "level": "over" if spent > amount else "near" if spent >= 0.8 * amount else "ok",
    }


async def async_spending(hass: HomeAssistant, months: int = MONTHS, today: date | None = None) -> dict[str, Any] | None:
    """None while prices are switched off."""
    from .estimate import async_get_estimator, feature_on  # noqa: PLC0415
    from .leisure_log import async_get_leisure_log  # noqa: PLC0415
    from .sections import section_of  # noqa: PLC0415
    from .stock import async_get_stock  # noqa: PLC0415

    estimator = await async_get_estimator(hass)
    if not feature_on(hass, "prices"):
        return None
    log = await async_get_leisure_log(hass)
    stock = await async_get_stock(hass)
    return overview(
        log.buys, stock.prices, lambda name, kind: section_of(hass, name, kind), today or dt_util.now().date(), months,
        float(getattr(estimator, "monthly_budget", 0) or 0),
    )


async def async_month_value(hass: HomeAssistant) -> tuple[float | None, dict[str, Any]]:
    """For the sensor – and the event when 80 % or all of the budget is used (once per month each)."""
    data = await async_spending(hass, 2)
    if data is None:
        return None, {}
    month, budget = data["month"], data["budget"]
    attrs = {**{k: month[k] for k in ("month", "food", "household", "unpriced")}, "previous_month": data["previous"]["total"]}
    if budget:
        attrs.update({"budget": budget["amount"], "budget_left": budget["left"], "budget_percent": budget["percent"]})
        await _async_tell(hass, month["month"], budget)
    return month["total"], attrs


async def _async_tell(hass: HomeAssistant, month: str, budget: dict[str, Any]) -> None:
    from .leisure_log import async_get_leisure_log  # noqa: PLC0415

    level = next((n for n in LEVELS if budget["spent"] >= budget["amount"] * n / 100), None)
    log = await async_get_leisure_log(hass)
    told = log.budget_told if log.budget_told.get("month") == month else {}
    if level is None or level <= int(told.get("level") or 0):
        return
    log.budget_told = {"month": month, "level": level}
    log.save()
    hass.bus.async_fire(EVENT_BUDGET, {"month": month, "level": level, **{k: budget[k] for k in ("amount", "spent", "left", "percent")}})


# ----- what a dish cost (#433) -----


def dish_cost(hass: HomeAssistant, records: Iterable[dict[str, Any]]) -> dict[str, Any]:
    """{"total", "unpriced", "contents", "estimated"} of the bookings of one cooking."""
    from .journal import _count  # noqa: PLC0415 - avoids an import cycle
    from .stock import product_key  # noqa: PLC0415

    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
    total, unpriced, estimated = 0.0, 0, False
    contents: list[str] = []
    for part in (p for r in records for p in r.get("parts") or []):
        before, after = part.get("before") or {}, part.get("after") or {}
        content = before.get("content")
        if not content or stock is None:
            continue
        same = after.get("content") == content
        held, left = before.get("held"), after.get("held") if same else [0, None]
        used = held[0] - left[0] if held and left else 0
        fewer = _count(before) - (_count(after) if same else 0)
        if used <= 0 and fewer <= 0:
            continue
        contents.append(content)
        product = before.get("product") or {}
        found = _price(product, stock.prices.get(product_key(content)))
        size = stock.size_of(content, product.get("package"))
        pack = max(1, int(product.get("pack_size") or 1))
        if found is None:
            unpriced += 1
        elif used > 0 and size and size["unit"] == held[1] and size["amount"]:
            total += found[0] * used / (float(size["amount"]) * pack)
            estimated = estimated or found[1]
        elif before.get("kind") in PACK_KINDS and fewer > 0:
            total += found[0] * fewer / pack
            estimated = estimated or found[1]
        else:
            unpriced += 1  # a portion of a container: how much of the pack that was is not known
    return {"total": round(total, 2), "unpriced": unpriced, "contents": contents, "estimated": estimated}


def cost_entry(hass: HomeAssistant, recipe: dict[str, Any], cost: dict[str, Any] | None) -> dict[str, Any]:
    """For the cooked history: {"cost", "cost_exact"} – exact only when every ingredient was booked and has a price (else: at least)."""
    from .cooking import _staple, section_line, servings_line  # noqa: PLC0415 - avoids an import cycle
    from .week_plan import uses_content  # noqa: PLC0415

    if not cost or not cost["total"]:
        return {}
    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
    names = [n for c in cost["contents"] for n in (c, stock.group_of(c) if stock is not None else None) if n]
    covered = all(
        servings_line(line) or section_line(line) or _staple(line) or any(uses_content(line, n) for n in names)
        for line in recipe.get("ingredients") or []
    )
    return {"cost": cost["total"], "cost_exact": covered and not cost["unpriced"], **({"cost_estimated": True} if cost["estimated"] else {})}


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/spending", vol.Optional("months", default=MONTHS): vol.All(vol.Coerce(int), vol.Range(min=2, max=24))}
)
@websocket_api.async_response
@journal_user
async def ws_spending(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], await async_spending(hass, msg["months"]) or {"off": True})


@callback
def async_setup_spending(hass: HomeAssistant) -> None:
    websocket_api.async_register_command(hass, ws_spending)
