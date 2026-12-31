"""Week plan: plan dishes for a day, with the containers needed for them.

- Optionally as an all-day event in the chosen calendar ("🍽 Bolognese"), with a marker in the
  description, so it can be removed again when the plan is deleted.
- Thaw reminder: if a needed container is in the freezer, the daily summary names it
  in time (lead adjustable, default: 1 day). The button "Thawed" in the push notification
  (action LARDER_THAWED) or in the dashboard marks it as thawed (date as with the button
  "Thawed"); variable containers move to the fridge if there is exactly one.
"""

from __future__ import annotations

from datetime import date, timedelta
import logging
from math import ceil
from typing import Any
import uuid

import voluptuous as vol

from homeassistant.components import calendar as ha_calendar, websocket_api
from homeassistant.components.calendar import CalendarEntity
from homeassistant.const import STATE_ON
from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import (
    area_registry as ar,
    device_registry as dr,
)
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from . import shelf_life
from .area_storage import area_kind
from .const import DATA_STOCK, DOMAIN, PANEL_URL_PATH, pick
from .devices import cc_of_device, device_of
from .entries import entity_id_of, value_of
from .errors import larder_error
from .estimate import storage_context
from .ingredient_choice import CHOICES, chooser, chosen_index, clean_choices, resolve
from .journal import journal_user
from .keys import product_key
from .plan_shopping import amount_of, async_link_line, async_put, async_unplan
from .planned_stock import async_planned_rows
from .request_ids import REQUEST_ID, idempotent
from .singleton import async_singleton
from .start_time import STARTED_ACTION, clean_time, long_waits, remind_from, start_at, start_word, total_minutes
from .storage_guard import load_guarded

_LOGGER = logging.getLogger(__name__)

DATA_PLAN = "plan"
DATA_WS = "plan_ws_registered"
STORAGE_KEY = f"{DOMAIN}.plan"
STORAGE_VERSION = 1
KEEP_DAYS = 30  # keep past plans this long
THAW_ACTION = "LARDER_THAWED"
COOKED_ACTION = "LARDER_PLAN_COOKED_"  # 6.14 (#187): + plan id
TOMORROW_ACTION = "LARDER_PLAN_TOMORROW_"  # 6.14 (#187): + plan id
WEEK_DAYS = 7
DEFAULT_MEALS = {
    "de": ["Frühstück", "Mittag", "Abend"],
    "en": ["Breakfast", "Lunch", "Dinner"],
    "fr": ["Petit-déjeuner", "Déjeuner", "Dîner"],
    "nl": ["Ontbijt", "Lunch", "Diner"],
}


def meals_of(hass: HomeAssistant) -> list[str]:
    """6.14 (#251): the meals of a day – from the setting, else breakfast, lunch, dinner in the system language."""
    estimator = hass.data.get(DOMAIN, {}).get("estimator")
    own = [m.strip() for m in str(getattr(estimator, "meals", "") or "").split(",") if m.strip()]
    return own or pick(DEFAULT_MEALS, hass.config.language or "en")
MARKER = "larder-plan:"


def storage_kind(hass: HomeAssistant, cc: str) -> str | None:
    """Kind of the storage place by name/label (not by sensor): freezer, fridge, zero, pantry."""
    context = storage_context(hass, cc)
    storage = shelf_life.classify_storage(context.area_name, None, context.label_texts, context.storage_hint)
    return storage.key if storage else None


def fridge_area(hass: HomeAssistant) -> str | None:
    """The one fridge area (by name or label), else None."""
    found = [a.id for a in ar.async_get(hass).async_list_areas() if area_kind(hass, a) == shelf_life.FRIDGE]
    return found[0] if len(found) == 1 else None


class MealPlan:
    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self.plans: list[dict[str, Any]] = []
        self.mealie_skip: list[str] = []  # 7.10 (#375): Mealie entries deleted in Larder stay away
        self._unsub = None
        self.shop_links: list[dict[str, Any]] = []
        self.unplanned: dict[str, list[str]] = {"removed": [], "updated": []}  # what the last deletion changed on the list
        self._listeners: list[Any] = []  # 6.21: to-do list and calendar follow every change

    async def async_load(self) -> None:
        load_guarded(await self._store.async_load(), self._load_data, "plan")  # 6.34 (#334)

    def _load_data(self, data: dict[str, Any]) -> None:
        """Read the stored data (also old or broken data, see storage_guard)."""
        # 6.34 (#334): a plan needs its id and day; anything else is skipped
        self.plans = [p for p in data.get("plans", []) if isinstance(p, dict) and isinstance(p.get("id"), str) and isinstance(p.get("date"), str)]
        self.shop_links = [  # 7.18 (#417): items on the shopping lists and the plans they are for
            li for li in data.get("shop_links") or []
            if isinstance(li, dict) and isinstance(li.get("list"), str) and isinstance(li.get("summary"), str) and isinstance(li.get("plans"), dict)
        ]
        self.mealie_skip = [str(s) for s in data.get("mealie_skip", []) if isinstance(s, (str, int))][-200:]

    def _save(self) -> None:
        cutoff = (dt_util.now().date() - timedelta(days=KEEP_DAYS)).isoformat()
        self.plans = [p for p in self.plans if p.get("date", "") >= cutoff]
        self.save_links()
        for listener in list(self._listeners):
            listener()

    @callback
    def save_links(self) -> None:
        """Store everything – without telling the listeners (the plans themselves did not change)."""
        ids = {p["id"] for p in self.plans}
        self.shop_links = [li for li in self.shop_links if ids & set(li["plans"])]
        self._store.async_delay_save(
            lambda: {
                "plans": self.plans,
                **({"mealie_skip": self.mealie_skip[-200:]} if self.mealie_skip else {}),
                **({"shop_links": self.shop_links} if self.shop_links else {}),
            },
            1,
        )

    @callback
    def async_add_listener(self, listener: Any) -> Any:
        """6.21 (#305, #306): called after every change of the plans; returns the function to stop."""
        self._listeners.append(listener)

        def remove() -> None:
            if listener in self._listeners:
                self._listeners.remove(listener)

        return remove

    async def async_reopen(self, plan_id: str) -> bool:
        """6.21 (#305): ticked off by mistake in the to-do list – open again (the stock stays as it is)."""
        plan = self.get(plan_id)
        if plan is None:
            return False
        plan.pop("cooked", None)
        self._save()
        return True

    async def async_rename(self, plan_id: str, title: str) -> bool:
        plan = self.get(plan_id)
        if plan is None or not title.strip():
            return False
        plan["title"] = title.strip()[:120]
        self._save()
        return True

    def in_range(self, start: date, end: date) -> list[dict[str, Any]]:
        """6.21: all plans (cooked ones too) from `start` up to, not including, `end`."""
        return [p for p in self.plans if start.isoformat() <= p.get("date", "") < end.isoformat()]

    @callback
    def async_start(self) -> None:
        if self._unsub is None:
            self._unsub = self.hass.bus.async_listen("mobile_app_notification_action", self._notification_action)

    @callback
    def async_stop(self) -> None:
        if self._unsub:
            self._unsub()
            self._unsub = None

    async def _notification_action(self, event: Event) -> None:
        action = str(event.data.get("action") or "")
        if action == THAW_ACTION:
            await self.async_mark_thawed([item["cc"] for item in self.thaw_items()])
        elif action == STARTED_ACTION:  # 7.50 (#504)
            await self.async_started([item["plan_id"] for item in await self.async_start_items()])
        elif action.startswith(COOKED_ACTION):
            await self.async_cooked(action[len(COOKED_ACTION):])
        elif action.startswith(TOMORROW_ACTION):
            await self.async_move(action[len(TOMORROW_ACTION):], 1)

    # ----- Plans -----

    def list(self, since: date | None = None) -> list[dict[str, Any]]:
        """Open plans from today on (cooked ones no longer)."""
        since_iso = (since or dt_util.now().date()).isoformat()
        meals = meals_of(self.hass)
        order = {m.casefold(): i for i, m in enumerate(meals)}
        return sorted(
            (p for p in self.plans if p["date"] >= since_iso and not p.get("cooked")),
            key=lambda p: (p["date"], order.get(str(p.get("meal") or meals[-1]).casefold(), len(meals)), p["title"].casefold()),
        )

    def _public(self, plan: dict[str, Any]) -> dict[str, Any]:
        dr.async_get(self.hass)
        containers = []
        for cc in plan.get("ccs", []):
            device = device_of(self.hass, cc)
            containers.append(
                {
                    "cc": cc,
                    "device_id": device.id if device else None,
                    "name": (device.name_by_user or device.name) if device else cc,
                    "content": value_of(self.hass, "text", cc, "content") or "",
                    "frozen": storage_kind(self.hass, cc) == shelf_life.FREEZER,
                    "thawed": cc in plan.get("thawed", []),
                }
            )
        meals = meals_of(self.hass)
        kind = "dish" if plan.get("recipe_id") or plan.get("ingredients") else "products" if plan.get("ccs") else "note"
        return {k: v for k, v in plan.items() if k not in ("ccs", "thawed")} | {
            "containers": containers,
            "missing": self.missing_ingredients(plan),
            "meal": plan.get("meal") or meals[-1],  # 6.14 (#251): older entries are dinner
            "kind": kind,  # 6.14 (#252): a dish, products from the stock or just a note
        }

    async def async_add(
        self,
        day: date,
        title: str,
        ccs: list[str],
        recipe_id: str | None = None,
        ingredients: list[str] | None = None,
        meal: str | None = None,
        servings: int | None = None,
        steps: list[str] | None = None,
        extra: dict[str, Any] | None = None,
        time: str | None = None,
        choices: dict[str, str] | None = None,
    ) -> dict[str, Any]:
        plan = {
            "id": uuid.uuid4().hex[:12],
            "date": day.isoformat(),
            "title": title.strip()[:120],
            "ccs": list(dict.fromkeys(ccs)),
            "thawed": [],
            "created": dt_util.now().isoformat(timespec="seconds"),
        }
        if meal and meal.strip():
            plan["meal"] = meal.strip()[:40]
        if servings:
            plan["servings"] = int(servings)
        if steps:  # 6.15.1 (#290): how an AI dish is made
            plan["steps"] = [str(s).strip()[:300] for s in steps if str(s).strip()][:40]
        if recipe_id:
            plan["recipe_id"] = recipe_id
        if ingredients:
            plan["ingredients"] = [str(i).strip()[:120] for i in ingredients if str(i).strip()][:40]
        if chosen := await self._async_clean_choices(recipe_id, ingredients, choices):  # 7.59 (#513)
            plan["choices"] = chosen
        if extra:  # 7.10 (#375): from Mealie (source, mealie_plan_id, url, note)
            plan.update({k: v for k, v in extra.items() if k in ("source", "mealie_plan_id", "url", "note") and v})
        self.plans.append(plan)
        if time := clean_time(time):
            self._set_time(plan["date"], plan.get("meal"), time)
        elif same := next((p["time"] for p in self._of_meal(plan["date"], plan.get("meal")) if p.get("time")), None):
            plan["time"] = same  # 7.50 (#504): one more dish for the same meal
        self._save()
        await self._async_calendar_add(plan)
        return plan

    # ----- 7.50 (#504): start in time -----

    def _of_meal(self, day: str, meal: str | None) -> list[dict[str, Any]]:
        last = meals_of(self.hass)[-1]
        return [p for p in self.plans if p["date"] == day and not p.get("cooked") and (p.get("meal") or last) == (meal or last)]

    def _set_time(self, day: str, meal: str | None, time: str | None) -> int:
        plans = self._of_meal(day, meal)
        for plan in plans:
            if time:
                plan["time"] = time
            else:
                plan.pop("time", None)
        return len(plans)

    async def async_set_time(self, plan_id: str, time: str | None) -> int:
        """When a meal is eaten – for all its dishes, so that they are ready together."""
        plan = self.get(plan_id)
        if plan is None:
            return 0
        done = self._set_time(plan["date"], plan.get("meal"), clean_time(time))
        self._save()
        return done

    async def async_started(self, plan_ids: list[str]) -> int:
        """Marinated, soaked … – no reminder for these dishes any more."""
        done = 0
        for plan in self.plans:
            if plan["id"] in plan_ids and not plan.get("started"):
                plan["started"] = True
                done += 1
        if done:
            self._save()
        return done

    @staticmethod
    def timing(plan: dict[str, Any], recipe: dict[str, Any] | None) -> dict[str, Any]:
        """What is known about the time of a planned dish: total and working time, long waits, when to start."""
        source = recipe or plan
        total = total_minutes((recipe or {}).get("minutes"), source.get("steps"))
        start = start_at(plan["date"], plan.get("time"), total)
        return {
            **({"total_minutes": total} if total else {}),
            **({"work_minutes": recipe["work_minutes"]} if recipe and recipe.get("work_minutes") else {}),
            **({"waits": waits} if (waits := long_waits(source.get("steps"))) else {}),
            **({"start": start.isoformat(timespec="minutes")} if start else {}),
        }

    async def _recipes(self) -> dict[str, dict[str, Any]]:
        from .recipe_book import async_get_recipe_book  # noqa: PLC0415 - avoids an import cycle

        return {r["id"]: r for r in (await async_get_recipe_book(self.hass)).as_list() if r.get("id")}

    async def async_start_items(self, today: date | None = None) -> list[dict[str, Any]]:
        """Planned dishes with a long waiting time that have to be started now (until somebody taps "Started")."""
        today = today or dt_util.now().date()
        estimator = self.hass.data.get(DOMAIN, {}).get("estimator")
        if not getattr(estimator, "feature_meal_plan", True) or not getattr(estimator, "start_reminder", True):
            return []
        recipes, out = await self._recipes(), []
        for plan in self.list(today):
            if plan.get("started"):
                continue
            timing = self.timing(plan, recipes.get(plan.get("recipe_id")))
            waits = timing.get("waits") or []
            start = timing.get("start")
            since = remind_from(plan["date"], waits, dt_util.parse_datetime(start) if start else None)
            if since is None or today < since:
                continue
            out.append(
                {
                    "plan_id": plan["id"], "title": plan["title"], "date": plan["date"],
                    "days_until": (date.fromisoformat(plan["date"]) - today).days, "waits": waits, **({"start": start} if start else {}),
                }
            )
        return out

    async def async_delete(self, plan_id: str, remote: bool = True) -> bool:
        plan = next((p for p in self.plans if p["id"] == plan_id), None)
        if plan is None:
            return False
        # 7.18 (#417): first the list – what only this dish needed goes, unless it is bought already
        self.unplanned = await async_unplan(self.hass, self, plan_id, cooked=bool(plan.get("cooked")))
        if plan not in self.plans:
            return False
        self.plans.remove(plan)
        if plan.get("mealie_plan_id") and remote:
            # 7.10 (#375): deleted here – it does not come back from Mealie, and goes there too
            self.mealie_skip.append(plan["mealie_plan_id"])
            from .mealie import async_unplan_in_mealie  # noqa: PLC0415

            await async_unplan_in_mealie(self.hass, plan["mealie_plan_id"])
        self._save()
        await self._async_calendar_delete(plan)
        return True

    async def async_mark_mealie(self, plan_id: str, mealie_plan_id: str) -> None:
        """7.10 (#375): planned in Mealie too – remember its id, so it does not come back as a second entry."""
        if (plan := self.get(plan_id)) is not None:
            plan["mealie_plan_id"] = mealie_plan_id
            self._save()

    def get(self, plan_id: str) -> dict[str, Any] | None:
        return next((p for p in self.plans if p["id"] == plan_id), None)

    async def async_move(self, plan_id: str, days: int) -> dict[str, Any] | None:
        """6.14 (#187): move a plan by some days ("Tomorrow" in the push), with its calendar entry."""
        plan = self.get(plan_id)
        if plan is None:
            return None
        await self._async_calendar_delete(plan)
        plan["date"] = (date.fromisoformat(plan["date"]) + timedelta(days=days)).isoformat()
        if same := next((p["time"] for p in self._of_meal(plan["date"], plan.get("meal")) if p is not plan and p.get("time")), None):
            plan["time"] = same  # 7.50 (#504): one time per meal
        self._save()
        await self._async_calendar_add(plan)
        return plan

    async def _async_clean_choices(self, recipe_id: str | None, ingredients: list[str] | None, choices: dict[str, str] | None) -> dict[str, str]:
        """7.59 (#513): of what was chosen only what belongs to the dish (also to a recipe in the recipe)."""
        if not choices:
            return {}
        from .recipe_book import async_get_recipe_book  # noqa: PLC0415 - avoids an import cycle

        lines = list(ingredients or [])
        if recipe_id:
            lines += [line for r in (await async_get_recipe_book(self.hass)).as_list() for line in r.get("ingredients") or []]
        return clean_choices(lines, choices)

    async def async_plan_lines(self, plan: dict[str, Any], items: list[dict[str, Any]] | None = None) -> list[str]:
        """Ingredient lines of a planned dish, scaled to its servings (recipe of the book or the plan's own)."""
        choose = chooser(self.hass, plan.get("choices"), items)  # 7.59 (#513)
        from .cooking import async_recipe_lines  # noqa: PLC0415 - avoids an import cycle
        from .recipe_book import async_get_recipe_book  # noqa: PLC0415

        if plan.get("recipe_id"):
            recipe = next((r for r in (await async_get_recipe_book(self.hass)).as_list() if r.get("id") == plan["recipe_id"]), None)
            if recipe is not None:
                return await async_recipe_lines(self.hass, recipe, plan.get("servings"), choose)
        from .product_units import ingredient_lines  # noqa: PLC0415

        return [resolve(line, choose) for line in ingredient_lines(plan.get("ingredients"))]  # 7.7 (#393): without headings

    async def async_cost(
        self, plan: dict[str, Any], items: list[dict[str, Any]], products: dict[str, dict[str, Any]] | None = None
    ) -> dict[str, Any] | None:
        """6.14 (#253): roughly what a plan costs – the dish from its ingredients, products by their price per piece."""
        from .cooking import recipe_cost  # noqa: PLC0415 - avoids an import cycle
        from .stock_view import pack_entries, stock_overview  # noqa: PLC0415

        lines = await self.async_plan_lines(plan, items)
        if lines:
            return recipe_cost(self.hass, lines, items, products)
        if not plan.get("ccs"):
            return None  # a note costs nothing
        stock = self.hass.data.get(DOMAIN, {}).get(DATA_STOCK)
        prices = products
        if prices is None:
            prices = {p["key"]: p for p in stock_overview(self.hass, stock.minimums, stock)} if stock is not None else {}
        packs = {p["cc"]: p for p in pack_entries(self.hass)}
        total, priced, unpriced = 0.0, 0, 0
        for cc in plan["ccs"]:
            pack = packs.get(cc)
            product = prices.get(product_key(pack["content"])) if pack else None
            price = ((product or {}).get("price") or {}).get("price")
            if not price:
                unpriced += 1
                continue
            total += price / max(1, int(product.get("pack_size") or 1))
            priced += 1
        return {"total": round(total, 2) if priced else None, "unpriced": unpriced}

    async def async_overview(self) -> dict[str, Any]:
        """The plans with their cost, the meals and what the next 7 days cost (#251/#253)."""
        from .cooking import stock_items  # noqa: PLC0415 - avoids an import cycle
        from .mealie import async_sync_plan  # noqa: PLC0415

        await async_sync_plan(self.hass, self)  # 7.10 (#375): the Mealie meal plan, when switched on
        from .recipe_pictures import async_get_recipe_pictures  # noqa: PLC0415
        from .stock_view import stock_overview  # noqa: PLC0415

        pictures = await async_get_recipe_pictures(self.hass)
        recipes = await self._recipes()
        images = {r["id"]: pictures.url(r["id"]) or r.get("image_url") for r in recipes.values()}
        items = stock_items(self.hass)
        today = dt_util.now().date()
        until = (today + timedelta(days=WEEK_DAYS)).isoformat()
        plans, total, unpriced, counted = [], 0.0, 0, 0
        from .recipe_book import async_get_recipe_book  # noqa: PLC0415 - avoids an import cycle

        book = await async_get_recipe_book(self.hass)
        listed = self.list(today)
        # 7.33 (#490): the prices once for all dishes, not once per dish
        stock = self.hass.data.get(DOMAIN, {}).get(DATA_STOCK)
        products = {p["key"]: p for p in stock_overview(self.hass, stock.minimums, stock)} if listed and stock is not None else None
        _pool, checked = await async_planned_rows(self.hass, self, items)  # 7.59 (#513): what two dishes need is there once
        for plan in listed:
            public = {**self._public(plan), **self.timing(plan, recipes.get(plan.get("recipe_id")))}  # 7.50 (#504)
            if image := images.get(plan.get("recipe_id")):  # 7.16 (#411): the week-plan card
                public["image"] = image
            if taken := [{"line": row["line"], **row["taken"]} for row in checked.get(plan["id"], []) if row.get("taken")]:
                public["taken"] = taken
            if swaps := self.stand_ins(public["missing"], items, book.substitutes, plan.get("recipe_id")):  # 7.51 (#505)
                public["stand_ins"] = swaps
            cost = await self.async_cost(plan, items, products)
            if cost is not None:
                public["cost"] = cost
                if plan["date"] < until:
                    if cost["total"] is not None:
                        total += cost["total"]
                        counted += 1
                    unpriced += cost["unpriced"] + (1 if cost["total"] is None and not cost["unpriced"] else 0)
            plans.append(public)
        return {
            "plans": plans,
            "thaw": self.thaw_items(),
            "start": await self.async_start_items(),  # 7.50 (#504)
            "meals": meals_of(self.hass),
            "meal_times": self.meal_times(),
            "week_cost": {"total": round(total, 2) if counted else None, "unpriced": unpriced},
        }

    def meal_times(self) -> dict[str, str]:
        """7.50 (#504): the time each meal was eaten at last – the suggestion for the next one."""
        last = meals_of(self.hass)[-1]
        return {p.get("meal") or last: p["time"] for p in sorted(self.plans, key=lambda p: p["date"]) if p.get("time")}

    async def async_week_wanted(self, days: int = WEEK_DAYS, start: date | None = None) -> list[dict[str, Any]]:
        """6.14 (#185): what the planned dishes of the next days still need – merged, without what is in stock.

        A line that the stock covers is left out; one with too little puts the rest on the list. The same
        ingredient of several dishes becomes one item ("Sahne" with 400 ml or 2×). Products are never merged:
        only the same ingredient name counts. 7.59 (#513): what a dish before takes is not there for the next one.
        Returns [{"name", "plans": {plan id: what it needs}}] (7.18).
        """
        from .cooking import stock_items  # noqa: PLC0415 - avoids an import cycle
        from .product_units import base_name, line_amount, line_count  # noqa: PLC0415

        today = dt_util.now().date()
        start = max(start or today, today)  # 7.6 (#373): from a day on ("What do I need for Friday?")
        until = start + timedelta(days=days)
        _pool, checked = await async_planned_rows(self.hass, self, stock_items(self.hass), until)
        wanted: dict[str, dict[str, Any]] = {}
        for plan in self.list(start):
            for row in checked.get(plan["id"], []):
                taken = row.get("taken")
                if row["staple"] or (row["matches"] and not row.get("short") and not taken):
                    continue
                name = base_name(row["line"])
                key = product_key(name)
                if not key:
                    continue
                need = wanted.setdefault(key, {"name": name, "plans": {}})["plans"].setdefault(plan["id"], {"amounts": {}, "count": 0.0, "times": 0})
                need["times"] += 1
                if taken and taken["need"]:  # 7.59 (#513): there, but another dish needs it
                    rest = taken["need"] - taken["left"]
                    if taken["unit"] in ("g", "ml"):
                        need["amounts"][taken["unit"]] = need["amounts"].get(taken["unit"], 0) + rest
                    else:
                        need["count"] += ceil(rest)
                elif row.get("short") and not taken:
                    rest = row["short"]["need"] - row["short"]["have"]
                    need["amounts"][row["short"]["unit"]] = need["amounts"].get(row["short"]["unit"], 0) + rest
                elif amount := line_amount(row["line"]):
                    need["amounts"][amount[1]] = need["amounts"].get(amount[1], 0) + amount[0]
                elif count := line_count(row["line"]):
                    need["count"] += count
        return list(wanted.values())

    async def async_week_needs(self, days: int = WEEK_DAYS, start: date | None = None) -> list[tuple[str, str]]:
        """What the planned dishes still need as (name, amount) pairs (6.17: also for the print view)."""
        return [(w["name"], amount_of(list(w["plans"].values()))) for w in await self.async_week_wanted(days, start)]

    async def async_week_shopping(self, days: int = WEEK_DAYS, start: date | None = None) -> dict[str, Any]:
        """Put what the planned dishes of the next days still need on the shopping list (nothing twice)."""
        from .shopping import any_list  # noqa: PLC0415

        if not any_list(self.hass):
            raise larder_error("no_shopping_list")
        out: dict[str, list[str]] = {"added": [], "already": [], "updated": []}
        for want in await self.async_week_wanted(days, start):
            name, amount = want["name"], amount_of(list(want["plans"].values()))
            how = await async_put(self.hass, self, name, want["plans"])  # 7.18 (#417): remembers for which dish
            out[how].append(f"{name} ({amount})" if amount and how == "added" else name)
            if how == "updated":
                out["already"].append(name)
        return out

    def today(self) -> list[dict[str, Any]]:
        """6.14 (#187): today's planned dishes (not cooked yet), in the order of the meals."""
        today = dt_util.now().date().isoformat()
        return [p for p in self.list() if p["date"] == today]

    async def async_cooked(self, plan_id: str) -> dict[str, int] | None:
        """Dish cooked: empty the used containers (eaten) or take one portion if there are several."""

        plan = self.get(plan_id)
        if plan is None:
            return None
        # 6.4: the same as "Cooked" on a recipe – packs count as consumption
        from .cooking import async_use_up  # noqa: PLC0415 - avoids an import cycle

        result = await async_use_up(self.hass, list(plan.get("ccs", [])))
        emptied, taken = result["emptied"], result["taken"]
        plan["cooked"] = dt_util.now().isoformat(timespec="seconds")
        self._save()
        from .recipe_book import async_note_cooked  # noqa: PLC0415

        await async_note_cooked(self.hass, plan.get("recipe_id"), plan.get("servings"), title=plan.get("title"), result=result)  # 7.8 (#394)
        return {"emptied": emptied, "taken": taken, **({"recipe_id": plan["recipe_id"]} if plan.get("recipe_id") else {})}

    @staticmethod
    def stand_ins(missing: list[str], items: list[dict[str, Any]], own: list[dict[str, Any]], recipe_id: str | None) -> dict[str, str]:
        """7.51 (#505): missing line → the household's own substitute that is in stock."""
        from .kitchen import substitutes_for  # noqa: PLC0415
        from .product_units import base_name  # noqa: PLC0415
        from .recipe_versions import rules_for  # noqa: PLC0415 - avoids an import cycle

        out = {}
        for line in missing if own else []:
            name = base_name(line)
            subs = substitutes_for(name, items, own=rules_for(name, own, recipe_id))
            if subs and subs[0].get("own"):
                out[line] = subs[0]["item"]["content"]
        return out

    def missing_ingredients(self, plan: dict[str, Any]) -> list[str]:
        """Ingredients of the plan that are in none of the chosen containers (rough comparison of words)."""
        contents = [value_of(self.hass, "text", cc, "content") or "" for cc in plan.get("ccs", [])]
        stock = self.hass.data.get(DOMAIN, {}).get(DATA_STOCK)
        if stock is not None:  # 6.11 (#254): the group of a chosen product counts too ("Milch" for "Fettarme Milch")
            contents += [g for c in contents if (g := stock.group_of(c))]
        have = " ".join(c.casefold() for c in contents)

        def there(option: dict[str, Any]) -> bool:
            return any(w in shelf_life.norm(have) for w in shelf_life.norm(option["name"]).split() if len(w) > 2)

        def pick(choice: dict[str, Any]) -> int:
            """7.59 (#513): the choice made, else what was picked for the dish, else what is in stock."""
            found = next((n for n, o in enumerate(choice["options"]) if there(o)), None)
            return choose(choice) if found is None or chosen_index(choice, plan.get("choices")) is not None else found

        choose = chooser(self.hass, plan.get("choices"))
        out = []
        for item in (resolve(line, pick) for line in plan.get("ingredients", [])):
            words = [w for w in shelf_life.norm(item).split() if len(w) > 2 and not w.isdigit()]
            if words and any(w in shelf_life.norm(have) for w in words):
                continue
            out.append(item)
        return out

    async def async_shopping(self, plan_id: str) -> dict[str, int] | None:
        """Put missing ingredients on the chosen shopping list (open items not twice)."""
        from .shopping import any_list, async_add_to_shopping_list, shopping_list_for

        plan = self.get(plan_id)
        if plan is None:
            return None
        if not any_list(self.hass):
            raise larder_error("no_shopping_list")
        missing = self.missing_ingredients(plan)
        from .cooking import stock_items  # noqa: PLC0415 - avoids an import cycle

        # 7.59 (#513): and what is there, but needed by another planned dish
        _pool, checked = await async_planned_rows(self.hass, self, stock_items(self.hass))
        missing += [row["line"] for row in checked.get(plan_id, []) if row.get("taken") and row["line"] not in missing]
        added = 0
        for item in missing:
            # an ingredient with a list of its own (e.g. the butcher) goes there, the rest to the food list
            todo = shopping_list_for(self.hass, item, "container")
            if not todo:
                continue
            new = await async_add_to_shopping_list(self.hass, todo, item)
            added += new
            await async_link_line(self.hass, self, plan_id, todo, item, new)  # 7.18 (#417)
        return {"added": added, "missing": len(missing)}

    # ----- Kalender -----

    def _calendar(self) -> CalendarEntity | None:
        estimator = self.hass.data.get(DOMAIN, {}).get("estimator")
        entity_id = getattr(estimator, "meal_calendar", None)
        component = self.hass.data.get(ha_calendar.DATA_COMPONENT)
        if not entity_id or component is None:
            return None
        return component.get_entity(entity_id)

    async def _async_calendar_add(self, plan: dict[str, Any]) -> None:
        entity = self._calendar()
        if entity is None:
            return
        day = date.fromisoformat(plan["date"])
        try:
            await self.hass.services.async_call(
                "calendar",
                "create_event",
                {
                    "entity_id": entity.entity_id,
                    "summary": f"🍽 {plan['title']}",
                    "description": f"Larder\n{MARKER}{plan['id']}",
                    "start_date": day.isoformat(),
                    "end_date": (day + timedelta(days=1)).isoformat(),
                },
                blocking=True,
            )
        except HomeAssistantError:
            _LOGGER.warning("Termin für den Wochenplan konnte nicht in %s angelegt werden", entity.entity_id, exc_info=True)

    async def _async_calendar_delete(self, plan: dict[str, Any]) -> None:
        from .calendar_sync import backend_for

        entity = self._calendar()
        if entity is None:
            return
        backend = backend_for(self.hass, entity)
        if not backend.can_delete:
            return
        day = date.fromisoformat(plan["date"])
        start = dt_util.start_of_local_day(day) - timedelta(days=1)
        try:
            for item in await backend.async_scan(start, start + timedelta(days=3)):
                if f"{MARKER}{plan['id']}" in (item.description or ""):
                    await backend.async_delete(item)
        except HomeAssistantError:
            _LOGGER.warning("Termin des Wochenplans konnte nicht gelöscht werden", exc_info=True)

    # ----- Auftauen -----

    def thaw_items(self, today: date | None = None) -> list[dict[str, Any]]:
        """Containers in the freezer that have to be thawed for a day planned soon."""
        today = today or dt_util.now().date()
        estimator = self.hass.data.get(DOMAIN, {}).get("estimator")
        if not getattr(estimator, "feature_meal_plan", True):
            return []  # 6.16 (#263): meal plan switched off
        lead = int(getattr(estimator, "thaw_days", 1))
        dr.async_get(self.hass)
        items: list[dict[str, Any]] = []
        seen: set[str] = set()
        for plan in self.list(today):
            day = date.fromisoformat(plan["date"])
            until = (day - today).days
            if until > lead:
                continue
            for cc in plan.get("ccs", []):
                if cc in seen or cc in plan.get("thawed", []):
                    continue
                content = value_of(self.hass, "text", cc, "content")
                if not content or storage_kind(self.hass, cc) != shelf_life.FREEZER:
                    continue
                seen.add(cc)
                device = device_of(self.hass, cc)
                items.append(
                    {
                        "cc": cc,
                        "device_id": device.id if device else None,
                        "name": (device.name_by_user or device.name) if device else cc,
                        "content": content,
                        "plan": plan["title"],
                        "date": plan["date"],
                        "days_until": until,
                    }
                )
        return items

    async def async_mark_thawed(self, ccs: list[str]) -> int:
        """Mark as thawed: date as with the button "Thawed", variable containers to the fridge."""
        devices = dr.async_get(self.hass)
        fridge = fridge_area(self.hass)
        done = 0
        for cc in dict.fromkeys(ccs):
            date_id = entity_id_of(self.hass, "date", cc, "best_before")
            if date_id:
                try:
                    await self.hass.services.async_call(DOMAIN, "mark_thawed", {"entity_id": date_id}, blocking=True)
                except HomeAssistantError:
                    _LOGGER.debug("Aufgetaut für %s nicht möglich", cc, exc_info=True)
            if fridge and value_of(self.hass, "switch", cc, "flexible") == STATE_ON:
                device = device_of(self.hass, cc)
                if device is not None:
                    devices.async_update_device(device.id, area_id=fridge)
            for plan in self.plans:
                if cc in plan.get("ccs", []) and cc not in plan.setdefault("thawed", []):
                    plan["thawed"].append(cc)
            done += 1
        self._save()
        return done


_THAW_TEXT = {
    "de": {
        "head": "Zum Auftauen in den Kühlschrank:",
        "for": "für",
        "when": lambda d: "heute" if d == 0 else "morgen" if d == 1 else f"in {d} Tagen",
        "speech": lambda items: "Bitte in den Kühlschrank stellen: " + ", ".join(f"{i['content']} aus {i['name']}" for i in items) + ".",
        "button": "Aufgetaut",
    },
    "en": {
        "head": "Move to the fridge to thaw:",
        "for": "for",
        "when": lambda d: "today" if d == 0 else "tomorrow" if d == 1 else f"in {d} days",
        "speech": lambda items: "Please move to the fridge: " + ", ".join(f"{i['content']} from {i['name']}" for i in items) + ".",
        "button": "Thawed",
    },
    "fr": {
        "head": "À mettre au réfrigérateur pour décongeler :",
        "for": "pour",
        "when": lambda d: "aujourd'hui" if d == 0 else "demain" if d == 1 else f"dans {d} jours",
        "speech": lambda items: "Merci de mettre au réfrigérateur : " + ", ".join(f"{i['content']} de {i['name']}" for i in items) + ".",
        "button": "Décongelé",
    },
    "nl": {
        "head": "Naar de koelkast om te ontdooien:",
        "for": "voor",
        "when": lambda d: "vandaag" if d == 0 else "morgen" if d == 1 else f"over {d} dagen",
        "speech": lambda items: "Graag in de koelkast zetten: " + ", ".join(f"{i['content']} uit {i['name']}" for i in items) + ".",
        "button": "Ontdooid",
    },
}


def thaw_texts(items: list[dict[str, Any]], language: str) -> tuple[str, str, str]:
    """(Text for the push notification, speech text, title of the button) for the thaw reminder."""
    text = pick(_THAW_TEXT, language)
    if not items:
        return "", "", text["button"]
    lines = [text["head"]]
    for item in items:
        lines.append(f"🧊 {item['content']} ({item['name']}) {text['for']} {item['plan']}, {text['when'](item['days_until'])}")
    return "\n".join(lines), text["speech"](items), text["button"]


async def async_get_plan(hass: HomeAssistant) -> MealPlan:
    async def create() -> MealPlan:
        plan = MealPlan(hass)
        await plan.async_load()
        return plan

    return await async_singleton(hass, DATA_PLAN, create)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/plan_list"})
@websocket_api.async_response
@journal_user
async def ws_plan_list(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    plan = await async_get_plan(hass)
    connection.send_result(msg["id"], await plan.async_overview())


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/plan_add",
        vol.Required("date"): str,
        vol.Required("title"): vol.All(str, vol.Length(min=1, max=120)),
        vol.Optional("device_ids", default=[]): [str],
        vol.Optional("recipe_id"): str,
        vol.Optional("ingredients", default=[]): [str],
        vol.Optional("meal"): vol.Any(None, vol.All(str, vol.Length(max=40))),
        vol.Optional("servings"): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=1, max=100))),
        vol.Optional("steps", default=[]): [str],
        vol.Optional("time"): vol.Any(None, vol.All(str, vol.Length(max=8))),
        vol.Optional("choices"): CHOICES,  # 7.59 (#513)
    }
)
@websocket_api.async_response
@journal_user
async def ws_plan_add(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    try:
        day = date.fromisoformat(msg["date"])
    except ValueError:
        connection.send_error(msg["id"], "invalid_date", "invalid date")
        return
    ccs = [cc for d in msg["device_ids"] if (cc := cc_of_device(hass, d))]
    plan = await async_get_plan(hass)
    added = await plan.async_add(day, msg["title"], ccs, msg.get("recipe_id"), msg["ingredients"], msg.get("meal"), msg.get("servings"), msg["steps"], time=msg.get("time"), choices=msg.get("choices"))
    from .mealie import async_plan_in_mealie  # noqa: PLC0415

    await async_plan_in_mealie(hass, plan, added)  # 7.10 (#375): into the Mealie meal plan too
    connection.send_result(msg["id"], {"plan": plan._public(added)})  # noqa: SLF001


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/plan_delete", vol.Required("plan_id"): str})
@websocket_api.async_response
@journal_user
async def ws_plan_delete(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    plan = await async_get_plan(hass)
    if not await plan.async_delete(msg["plan_id"]):
        connection.send_error(msg["id"], "not_found", "plan not found")
        return
    connection.send_result(msg["id"], {"shopping": plan.unplanned})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/thawed", vol.Optional("request_id"): REQUEST_ID, vol.Required("device_ids"): [str]})
@idempotent
@websocket_api.async_response
@journal_user
async def ws_thawed(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    ccs = [cc for d in msg["device_ids"] if (cc := cc_of_device(hass, d))]
    plan = await async_get_plan(hass)
    connection.send_result(msg["id"], {"thawed": await plan.async_mark_thawed(ccs)})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/plan_cooked", vol.Optional("request_id"): REQUEST_ID, vol.Required("plan_id"): str})
@idempotent
@websocket_api.async_response
@journal_user
async def ws_plan_cooked(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    plan = await async_get_plan(hass)
    result = await plan.async_cooked(msg["plan_id"])
    if result is None:
        connection.send_error(msg["id"], "not_found", "plan not found")
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/plan_shopping", vol.Optional("request_id"): REQUEST_ID, vol.Required("plan_id"): str})
@idempotent
@websocket_api.async_response
@journal_user
async def ws_plan_shopping(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    plan = await async_get_plan(hass)
    try:
        result = await plan.async_shopping(msg["plan_id"])
    except HomeAssistantError:
        connection.send_error(msg["id"], "no_shopping_list", "no shopping list chosen")
        return
    if result is None:
        connection.send_error(msg["id"], "not_found", "plan not found")
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/plan_week_shopping", vol.Optional("request_id"): REQUEST_ID})
@idempotent
@websocket_api.async_response
@journal_user
async def ws_plan_week_shopping(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """6.14 (#185): the missing ingredients of the next 7 days onto the shopping list."""
    plan = await async_get_plan(hass)
    try:
        result = await plan.async_week_shopping()
    except HomeAssistantError:
        connection.send_error(msg["id"], "no_shopping_list", "no shopping list chosen")
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/plan_move", vol.Required("plan_id"): str, vol.Optional("days", default=1): vol.All(int, vol.Range(min=-14, max=14))}
)
@websocket_api.async_response
@journal_user
async def ws_plan_move(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    plan = await async_get_plan(hass)
    moved = await plan.async_move(msg["plan_id"], msg["days"])
    if moved is None:
        connection.send_error(msg["id"], "not_found", "plan not found")
        return
    connection.send_result(msg["id"], {"date": moved["date"]})


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/plan_time", vol.Required("plan_id"): str, vol.Required("time"): vol.Any(None, vol.All(str, vol.Length(max=8)))}
)
@websocket_api.async_response
@journal_user
async def ws_plan_time(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """7.50 (#504): "Dinner at 18:00" – for all dishes of that meal; None takes it back."""
    if msg["time"] and clean_time(msg["time"]) is None:
        connection.send_error(msg["id"], "invalid_format", "time as HH:MM")
        return
    done = await (await async_get_plan(hass)).async_set_time(msg["plan_id"], msg["time"])
    if not done:
        connection.send_error(msg["id"], "not_found", "plan not found")
        return
    connection.send_result(msg["id"], {"plans": done})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/plan_started", vol.Required("plan_ids"): vol.All([str], vol.Length(max=100))})
@websocket_api.async_response
@journal_user
async def ws_plan_started(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], {"started": await (await async_get_plan(hass)).async_started(msg["plan_ids"])})


def async_setup_plan_websocket(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get(DATA_WS):
        return
    for command in (ws_plan_list, ws_plan_add, ws_plan_delete, ws_thawed, ws_plan_cooked, ws_plan_shopping, ws_plan_week_shopping, ws_plan_move, ws_plan_time, ws_plan_started):
        websocket_api.async_register_command(hass, command)
    domain_data[DATA_WS] = True



# ----- 6.14 (#187): what's for dinner today? -----

SERVICE_GET_MEAL_TODAY = "get_meal_today"
_TODAY_TEXT = {
    "de": {"title": "🍽 Was gibt's heute?", "missing": "fehlt", "thaw": "noch auftauen", "cooked": "Gekocht", "tomorrow": "Morgen"},
    "en": {"title": "🍽 What's for dinner today?", "missing": "missing", "thaw": "still to thaw", "cooked": "Cooked", "tomorrow": "Tomorrow"},
    "fr": {"title": "🍽 Qu'est-ce qu'on mange aujourd'hui ?", "missing": "manque", "thaw": "à décongeler", "cooked": "Cuisiné", "tomorrow": "Demain"},
    "nl": {"title": "🍽 Wat eten we vandaag?", "missing": "ontbreekt", "thaw": "nog ontdooien", "cooked": "Gekookt", "tomorrow": "Morgen"},
}


async def async_meal_today(hass: HomeAssistant) -> dict[str, Any]:
    """Today's planned dishes with what is missing and what still has to thaw; buttons for the main dish."""
    plan = await async_get_plan(hass)
    text = pick(_TODAY_TEXT, hass.config.language or "en")
    thaw = {item["cc"]: item for item in plan.thaw_items()}
    rows, lines = [], []
    recipes = await plan._recipes()  # noqa: SLF001
    estimator = hass.data.get(DOMAIN, {}).get("estimator")
    for entry in plan.today() if getattr(estimator, "feature_meal_plan", True) else []:  # 6.16 (#263)
        public = plan._public(entry)  # noqa: SLF001
        frozen = [thaw[cc]["content"] for cc in entry.get("ccs", []) if cc in thaw and thaw[cc]["days_until"] == 0]
        line = f"{public['meal']}: {entry['title']}"
        if public["missing"]:
            line += f" – {text['missing']}: {', '.join(public['missing'][:5])}"
        if frozen:
            line += f" – 🧊 {text['thaw']}: {', '.join(frozen)}"
        start = plan.timing(entry, recipes.get(entry.get("recipe_id"))).get("start")  # 7.50 (#504)
        if start and (begin := dt_util.parse_datetime(start)).date().isoformat() == entry["date"]:
            line += f" – ⏱ {start_word(hass.config.language or 'en', begin)}"
        lines.append(line)
        rows.append({"id": entry["id"], "title": entry["title"], "meal": public["meal"], "missing": public["missing"], "thaw": frozen, **({"start": start, "time": entry["time"]} if start else {})})
    main = rows[-1] if rows else None  # the last meal of the day (dinner) gets the buttons
    return {
        "count": len(rows),
        "title": text["title"],
        "message": "\n".join(lines),
        "plans": rows,
        "actions": [
            {"action": f"{COOKED_ACTION}{main['id']}", "title": f"✓ {text['cooked']}"},
            {"action": f"{TOMORROW_ACTION}{main['id']}", "title": f"→ {text['tomorrow']}"},
        ] if main else [],
        "url": f"/{PANEL_URL_PATH}?view=recipes",
    }


def async_setup_meal_today_service(hass: HomeAssistant) -> None:
    from homeassistant.core import ServiceCall, SupportsResponse  # noqa: PLC0415

    if hass.services.has_service(DOMAIN, SERVICE_GET_MEAL_TODAY):
        return

    async def handle(_call: ServiceCall) -> dict[str, Any]:
        return await async_meal_today(hass)

    hass.services.async_register(DOMAIN, SERVICE_GET_MEAL_TODAY, handle, schema=vol.Schema({}), supports_response=SupportsResponse.ONLY)
