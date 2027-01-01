"""Larder's own calendar (6.21, #306): `calendar.larder` on the main entry "Larder".

Best-before dates (food, medicines and household items with a date), thawing for the meal plan and the planned
meals – read live from Larder, nothing has to be set up or synchronised. By default it is there only while no
calendar is chosen under *Hints & notifications* (that one keeps getting the entries as before); the setting
*Larder's own calendar* switches it on or off for good.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Any

from homeassistant.components.calendar import CalendarEntity, CalendarEvent
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.event import async_track_time_interval
from homeassistant.util import dt as dt_util

from .const import DOMAIN, SIGNAL_SETTINGS_CHANGED, pick
from .entity import LarderConfigEntry, is_main

REFRESH = timedelta(minutes=15)
NAMES = {"de": "Larder", "en": "Larder", "fr": "Larder", "nl": "Larder"}
TEXT = {
    "de": {"best_before": "⏳", "thaw": "🧊 Auftauen", "meal": "🍽"},
    "en": {"best_before": "⏳", "thaw": "🧊 Thaw", "meal": "🍽"},
    "fr": {"best_before": "⏳", "thaw": "🧊 Décongeler", "meal": "🍽"},
    "nl": {"best_before": "⏳", "thaw": "🧊 Ontdooien", "meal": "🍽"},
}


def own_calendar_on(hass: HomeAssistant) -> bool:
    """The setting; without one: on while no calendar is chosen for the best-before dates."""
    estimator = hass.data.get(DOMAIN, {}).get("estimator")
    value = getattr(estimator, "own_calendar", None)
    if value is None:
        return not getattr(estimator, "calendar_entity", None)
    return bool(value)


async def async_setup_entry(hass: HomeAssistant, entry: LarderConfigEntry, async_add_entities: AddEntitiesCallback) -> None:
    if not is_main(entry):
        return
    from .estimate import async_get_estimator  # noqa: PLC0415

    await async_get_estimator(hass)
    state: dict[str, LarderCalendar | None] = {"entity": None}

    @callback
    def sync() -> None:
        wanted = own_calendar_on(hass)
        entity = state["entity"]
        if wanted and entity is None:
            state["entity"] = LarderCalendar(hass, entry)
            async_add_entities([state["entity"]])
        elif not wanted and entity is not None:
            state["entity"] = None
            registry = er.async_get(hass)
            if entity.entity_id and registry.async_get(entity.entity_id):
                registry.async_remove(entity.entity_id)
            else:
                hass.async_create_task(entity.async_remove())

    sync()
    entry.async_on_unload(async_dispatcher_connect(hass, SIGNAL_SETTINGS_CHANGED, sync))


def _day_event(day: date, summary: str, description: str | None, uid: str) -> CalendarEvent:
    return CalendarEvent(start=day, end=day + timedelta(days=1), summary=summary, description=description, uid=uid)


async def async_events(hass: HomeAssistant, start: date, end: date) -> list[CalendarEvent]:
    """Everything Larder knows between `start` and `end` (all-day events)."""
    from .appliances import async_calendar_days  # noqa: PLC0415
    from .estimate import feature_on  # noqa: PLC0415
    from .expiry import collect_expiring  # noqa: PLC0415
    from .lending import async_calendar_days as lent_days  # noqa: PLC0415
    from .plan import async_get_plan, meals_of  # noqa: PLC0415

    text = pick(TEXT, hass.config.language or "en")
    events: list[CalendarEvent] = []
    items = collect_expiring(hass, None, include_expired=True, vouchers=False)
    items += collect_expiring(hass, 36500, include_expired=True, medicines=True, vouchers=False)
    for item in items:
        if not item.get("best_before"):
            continue
        day = date.fromisoformat(item["best_before"])
        if start <= day < end:
            what = item.get("content") or item["name"]
            where = " · ".join(x for x in (item["name"], item.get("area")) if x)
            events.append(_day_event(day, f"{text['best_before']} {what}", where, f"bb-{item['cc']}"))
    if feature_on(hass, "meal_plan"):
        plan = await async_get_plan(hass)
        meals = meals_of(hass)
        lead = int(getattr(hass.data.get(DOMAIN, {}).get("estimator"), "thaw_days", 1) or 0)
        for entry in plan.in_range(start - timedelta(days=lead), end + timedelta(days=lead + 1)):
            day = date.fromisoformat(entry["date"])
            if start <= day < end:
                events.append(
                    _day_event(day, f"{text['meal']} {entry.get('meal') or meals[-1]}: {entry['title']}", ", ".join(entry.get("ingredients") or []) or None, f"plan-{entry['id']}")
                )
            if entry.get("cooked"):
                continue
            frozen = [c["content"] or c["name"] for c in plan._public(entry)["containers"] if c["frozen"] and not c["thawed"]]  # noqa: SLF001
            thaw_day = day - timedelta(days=lead)
            if frozen and start <= thaw_day < end:
                events.append(_day_event(thaw_day, f"{text['thaw']}: {', '.join(frozen)}", entry["title"], f"thaw-{entry['id']}"))
    for day, summary, item_id in await async_calendar_days(hass, start, end):  # 7.34 (Block 119)
        events.append(_day_event(day, summary, None, f"warranty-{item_id}"))
    for day, summary, ident in await lent_days(hass, start, end):  # 7.60 (#514)
        events.append(_day_event(day, summary, None, f"lent-{ident}"))
    events.sort(key=lambda e: (e.start, e.summary))
    return events


class LarderCalendar(CalendarEntity):
    _attr_has_entity_name = False
    _attr_should_poll = False
    _attr_icon = "mdi:calendar-clock"

    def __init__(self, hass: HomeAssistant, entry: LarderConfigEntry) -> None:
        self._attr_name = pick(NAMES, hass.config.language or "en")
        self._attr_unique_id = f"{entry.unique_id or entry.entry_id}_calendar"
        self.entity_id = "calendar.larder"
        self._next: CalendarEvent | None = None

    @property
    def event(self) -> CalendarEvent | None:
        return self._next

    async def async_get_events(self, hass: HomeAssistant, start_date: datetime, end_date: datetime) -> list[CalendarEvent]:
        start = dt_util.as_local(start_date).date()
        end = dt_util.as_local(end_date).date() + timedelta(days=1)
        return await async_events(hass, start, end)

    async def async_added_to_hass(self) -> None:
        from .plan import async_get_plan  # noqa: PLC0415

        plan = await async_get_plan(self.hass)
        self.async_on_remove(plan.async_add_listener(self._schedule))
        self.async_on_remove(async_track_time_interval(self.hass, self._refresh, REFRESH))
        await self._refresh()

    @callback
    def _schedule(self) -> None:
        self.hass.async_create_task(self._refresh())

    async def _refresh(self, _now: Any = None) -> None:
        today = dt_util.now().date()
        upcoming = await async_events(self.hass, today, today + timedelta(days=366))
        self._next = upcoming[0] if upcoming else None
        if self.hass is not None and self.entity_id:
            self.async_write_ha_state()
