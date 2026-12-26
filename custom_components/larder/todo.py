"""The meal plan as a to-do list (6.21, #305): `todo.larder_meal_plan` on the main entry "Larder".

One item per planned meal from today on (due: its day). Ticking it off means *cooked* – the ingredients are taken
out like with *Cooked* in the dashboard (a note takes nothing). Renaming, moving to another day and deleting work
too; a new item is a note for that day. The plan and the list stay in sync both ways.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Any

from homeassistant.components.todo import TodoItem, TodoItemStatus, TodoListEntity, TodoListEntityFeature
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.util import dt as dt_util

from .const import pick
from .entity import LarderConfigEntry, is_main
from .estimate import feature_on
from .plan import async_get_plan, meals_of

NAMES = {"de": "Larder Wochenplan", "en": "Larder meal plan", "fr": "Larder menu de la semaine", "nl": "Larder weekmenu"}


async def async_setup_entry(hass: HomeAssistant, entry: LarderConfigEntry, async_add_entities: AddEntitiesCallback) -> None:
    if is_main(entry):
        async_add_entities([LarderMealPlanTodo(hass, entry)])


def _split(hass: HomeAssistant, summary: str) -> tuple[str | None, str]:
    """"Mittag: Bolognese" → ("Mittag", "Bolognese") when the part before the colon is one of the meals."""
    head, sep, rest = summary.partition(":")
    if sep and rest.strip():
        meal = next((m for m in meals_of(hass) if m.casefold() == head.strip().casefold()), None)
        if meal:
            return meal, rest.strip()
    return None, summary.strip()


class LarderMealPlanTodo(TodoListEntity):
    _attr_has_entity_name = False
    _attr_should_poll = False
    _attr_icon = "mdi:silverware-fork-knife"
    _attr_supported_features = (
        TodoListEntityFeature.CREATE_TODO_ITEM
        | TodoListEntityFeature.UPDATE_TODO_ITEM
        | TodoListEntityFeature.DELETE_TODO_ITEM
        | TodoListEntityFeature.SET_DUE_DATE_ON_ITEM
    )

    def __init__(self, hass: HomeAssistant, entry: LarderConfigEntry) -> None:
        self._attr_name = pick(NAMES, hass.config.language or "en")
        self._attr_unique_id = f"{entry.unique_id or entry.entry_id}_meal_plan"
        self.entity_id = "todo.larder_meal_plan"
        self._plan = None

    async def async_added_to_hass(self) -> None:
        self._plan = await async_get_plan(self.hass)
        self.async_on_remove(self._plan.async_add_listener(self._changed))
        self._update_items()

    @callback
    def _changed(self) -> None:
        self._update_items()
        self.async_write_ha_state()

    @callback
    def _update_items(self) -> None:
        if self._plan is None or not feature_on(self.hass, "meal_plan"):
            self._attr_todo_items = []
            return
        today = dt_util.now().date()
        meals = meals_of(self.hass)
        order = {m.casefold(): i for i, m in enumerate(meals)}
        plans = sorted(
            self._plan.in_range(today, today + timedelta(days=366)),
            key=lambda p: (p["date"], order.get(str(p.get("meal") or meals[-1]).casefold(), len(meals)), p["title"].casefold()),
        )
        self._attr_todo_items = [
            TodoItem(
                uid=p["id"],
                summary=f"{p.get('meal') or meals[-1]}: {p['title']}",
                status=TodoItemStatus.COMPLETED if p.get("cooked") else TodoItemStatus.NEEDS_ACTION,
                due=date.fromisoformat(p["date"]),
                description=", ".join(p.get("ingredients") or []) or None,
            )
            for p in plans
        ]

    async def async_create_todo_item(self, item: TodoItem) -> None:
        meal, title = _split(self.hass, item.summary or "")
        due = item.due or dt_util.now().date()
        if isinstance(due, datetime):
            due = due.date()
        await self._plan.async_add(due, title, [], meal=meal)

    async def async_update_todo_item(self, item: TodoItem) -> None:
        plan = self._plan.get(item.uid or "")
        if plan is None:
            return
        if item.summary:
            meal, title = _split(self.hass, item.summary)
            if title != plan["title"]:
                await self._plan.async_rename(plan["id"], title)
            if meal and meal != plan.get("meal"):
                plan["meal"] = meal
                self._plan._save()  # noqa: SLF001
        if item.due is not None:
            due = item.due.date() if isinstance(item.due, datetime) else item.due
            days = (due - date.fromisoformat(plan["date"])).days
            if days:
                await self._plan.async_move(plan["id"], days)
        if item.status == TodoItemStatus.COMPLETED and not plan.get("cooked"):
            await self._cooked(plan["id"])
        elif item.status == TodoItemStatus.NEEDS_ACTION and plan.get("cooked"):
            await self._plan.async_reopen(plan["id"])

    async def _cooked(self, plan_id: str) -> None:
        from .journal import after_events, journal_scope  # noqa: PLC0415

        await after_events()
        with journal_scope("cooked", via="automation"):
            await self._plan.async_cooked(plan_id)

    async def async_delete_todo_items(self, uids: list[str]) -> None:
        for uid in uids:
            await self._plan.async_delete(uid)

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        return {"today": [i.summary for i in self._attr_todo_items or [] if i.due == dt_util.now().date()]}
