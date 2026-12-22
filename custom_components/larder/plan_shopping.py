"""What on the shopping list is for which planned dish (7.18, #417).

The week plan keeps, for every item it put on a list, which plan needs how much of it. So the Shopping page says
*for Lasagne (Wed)* – read from the plan as it is now, a moved or renamed dish shows right away. A deleted dish takes
its items along: gone when nobody else needs them, else less of them.

Only what Larder wrote itself is ever changed: an item that was on the list before, or whose amount or note somebody
edited, stays as it is. So does everything already bought.
"""

from __future__ import annotations

import logging
from typing import TYPE_CHECKING, Any

from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError

if TYPE_CHECKING:
    from .plan import MealPlan

_LOGGER = logging.getLogger(__name__)
MAX_LINKS = 500


def amount_of(needs: list[dict[str, Any]]) -> str:
    """The needs of several dishes as one amount: "400 ml + 2×" ("" when none names one)."""
    from .product_units import amount_text  # noqa: PLC0415

    amounts: dict[str, float] = {}
    count, times = 0.0, 0
    for need in needs:
        for unit, value in (need.get("amounts") or {}).items():
            amounts[unit] = amounts.get(unit, 0) + value
        count += need.get("count") or 0
        times += need.get("times") or 0
    parts = [amount_text(round(v, 1), u) for u, v in amounts.items()]
    if count:
        parts.append(f"{count:g}×")
    elif not parts and times > 1:
        parts.append(f"{times}×")
    return " + ".join(parts)


def _find(items: list[dict[str, Any]], link: dict[str, Any]) -> dict[str, Any] | None:
    """The open item of a link: by its uid, else (a list that gave none) by its text."""
    if link.get("uid"):
        return next((i for i in items if i.get("uid") == link["uid"]), None)
    return next((i for i in items if str(i.get("summary") or "").strip() == link["summary"]), None)


def _untouched(item: dict[str, Any], link: dict[str, Any]) -> bool:
    """Still as Larder wrote it?"""
    return str(item.get("summary") or "").strip() == link["summary"] and str(item.get("description") or "").strip() == link.get("description", "")


async def async_put(hass: HomeAssistant, plan: MealPlan, name: str, needs: dict[str, dict[str, Any]]) -> str:
    """One ingredient of the plans `needs` onto its list: "added", "updated" (more or less of it) or "already"."""
    from .shopping import _base, shopping_list_for  # noqa: PLC0415
    from .shopping_mode import TODO_SET_DESCRIPTION, _open_items  # noqa: PLC0415

    todo = shopping_list_for(hass, name, "container")
    state = hass.states.get(todo) if todo else None
    if state is None:
        return "already"
    try:
        items = await _open_items(hass, todo)
    except HomeAssistantError:
        _LOGGER.debug("Einkaufsliste %s nicht lesbar", todo, exc_info=True)
        return "already"
    described = bool(int(state.attributes.get("supported_features") or 0) & TODO_SET_DESCRIPTION)

    def text(amount: str) -> tuple[str, str]:
        return (name, amount) if described else (f"{name} ({amount})" if amount else name, "")

    # what was bought or struck off in the meantime starts anew
    plan.shop_links = [link for link in plan.shop_links if link["list"] != todo or _base(link["summary"]) != _base(name) or _find(items, link)]
    link = next((li for li in plan.shop_links if li["list"] == todo and _base(li["summary"]) == _base(name)), None)
    if link is not None:
        link["plans"].update(needs)
        changed = await _async_rewrite(hass, link, _find(items, link), *text(amount_of(list(link["plans"].values()))))
        plan.save_links()
        return "updated" if changed else "already"

    item = next((i for i in items if _base(str(i.get("summary") or "")) == _base(name)), None)
    summary, description = text(amount_of(list(needs.values())))
    if own := item is None:
        try:
            await hass.services.async_call(
                "todo", "add_item", {"entity_id": todo, "item": summary, **({"description": description} if description else {})}, blocking=True
            )
            items = await _open_items(hass, todo)
        except HomeAssistantError:
            _LOGGER.warning("Eintrag konnte nicht auf %s gesetzt werden", todo, exc_info=True)
            return "already"
        item = next((i for i in items if str(i.get("summary") or "").strip() == summary), None) or {}
    else:
        summary, description = str(item.get("summary") or "").strip(), str(item.get("description") or "").strip()
    plan.shop_links.append(
        {"list": todo, "uid": item.get("uid"), "summary": summary, "description": description, "own": own, "plans": dict(needs)}
    )
    plan.shop_links = plan.shop_links[-MAX_LINKS:]
    plan.save_links()
    return "added" if own else "already"


async def _async_rewrite(hass: HomeAssistant, link: dict[str, Any], item: dict[str, Any] | None, summary: str, description: str) -> bool:
    if item is None or not link["own"] or not _untouched(item, link) or (summary, description) == (link["summary"], link.get("description", "")):
        return False
    data: dict[str, Any] = {"entity_id": link["list"], "item": item.get("uid") or link["summary"]}
    if description != link.get("description", ""):
        data["description"] = description
    if summary != link["summary"]:
        data["rename"] = summary
    try:
        await hass.services.async_call("todo", "update_item", data, blocking=True)
    except HomeAssistantError:
        _LOGGER.debug("Eintrag %s nicht änderbar", link["summary"], exc_info=True)
        return False
    link.update({"summary": summary, "description": description})
    return True


async def async_unplan(hass: HomeAssistant, plan: MealPlan, plan_id: str, cooked: bool = False) -> dict[str, list[str]]:
    """A dish was deleted: its items not bought yet go, or become less. After cooking the list stays as it is."""
    from .shopping_mode import _base_name, _open_items  # noqa: PLC0415

    out: dict[str, list[str]] = {"removed": [], "updated": []}
    open_items: dict[str, list[dict[str, Any]] | None] = {}
    touched = [link for link in plan.shop_links if plan_id in link["plans"]]
    for link in touched:
        link["plans"].pop(plan_id)
        todo = link["list"]
        if todo not in open_items:
            try:
                open_items[todo] = await _open_items(hass, todo) if hass.states.get(todo) else None
            except HomeAssistantError:
                open_items[todo] = None
        item = _find(open_items[todo] or [], link)
        name = _base_name(link["summary"])
        if item is not None and not cooked:
            if link["plans"]:
                amount = amount_of(list(link["plans"].values()))
                described = bool(link.get("description"))
                new = (link["summary"], amount) if described else (f"{name} ({amount})" if amount else name, "")
                if link.get("line"):
                    new = (link["summary"], "")  # a line of the recipe as it is ("400 ml Sahne")
                if await _async_rewrite(hass, link, item, *new):
                    out["updated"].append(name)
            elif link["own"] and _untouched(item, link):
                try:
                    await hass.services.async_call("todo", "remove_item", {"entity_id": todo, "item": item.get("uid") or link["summary"]}, blocking=True)
                    out["removed"].append(name)
                except HomeAssistantError:
                    _LOGGER.debug("Eintrag %s nicht löschbar", link["summary"], exc_info=True)
    plan.shop_links = [link for link in plan.shop_links if link["plans"]]
    if touched:
        plan.save_links()
    return out


async def async_link_line(hass: HomeAssistant, plan: MealPlan, plan_id: str, todo: str, line: str, added: bool) -> None:
    """One missing ingredient of a single dish, on the list as the recipe writes it."""
    from .shopping import _base  # noqa: PLC0415
    from .shopping_mode import _open_items  # noqa: PLC0415

    try:
        items = await _open_items(hass, todo)
    except HomeAssistantError:
        return
    item = next((i for i in items if _base(str(i.get("summary") or "")) == _base(line)), None)
    if item is None:
        return
    need = {"times": 1}
    link = next((li for li in plan.shop_links if li["list"] == todo and _find([item], li)), None)
    if link is not None and not added:
        link["plans"].setdefault(plan_id, need)
    else:
        plan.shop_links = [li for li in plan.shop_links if li is not link]
        plan.shop_links.append({
            "list": todo, "uid": item.get("uid"), "summary": str(item.get("summary") or "").strip(),
            "description": str(item.get("description") or "").strip(), "own": added, "line": True, "plans": {plan_id: need},
        })
    plan.save_links()


def dishes_for(plan: MealPlan | None, todo: str, item: dict[str, Any]) -> list[dict[str, Any]]:
    """[{"title", "date"}] of the planned dishes (not cooked yet) an open item is for, soonest first."""
    if plan is None:
        return []
    ids: list[str] = []
    for link in plan.shop_links:
        if link["list"] == todo and _find([item], link) is not None:
            ids += list(link["plans"])
    plans = [p for i in dict.fromkeys(ids) if (p := plan.get(i)) is not None and not p.get("cooked")]
    return [{"title": p["title"], "date": p["date"]} for p in sorted(plans, key=lambda p: p["date"])]
