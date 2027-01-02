"""🧳 Away: on holiday Larder keeps quiet and counts right afterwards (7.64, #518).

The household enters from when it is away and when it is back. From the first day until the day before coming back

* reminders about dates, *running low*, recurring purchases, buying again by consumption, replacing and stocktakes wait
  (recalls and "too warm" still report). `larder.get_expiring` answers as always, with `away` added: the daily reminder
  and the blueprints keep quiet by it;
* the days do not count for the consumption, so that "lasts x more days" is right afterwards.

Before, the dashboard shows what expires while nobody is there; from the last days on, what the first days need.
A period over stays known for the consumption (`past`). Without a period, nothing here does anything.
"""

from __future__ import annotations

from datetime import date, timedelta
import logging
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DATA_STOCK, DOMAIN
from .journal import journal_user
from .keys import product_key
from .singleton import async_singleton
from .storage_guard import load_guarded

_LOGGER = logging.getLogger(__name__)

STORAGE_KEY = f"{DOMAIN}.holiday"
DATA = "holiday"
MAX_DAYS = 365
BACK_DAYS = 7  # the overview afterwards
KEEP_DAYS = 365  # as long as the consumption looks back
MAX_BASICS = 30
MAX_NEEDED = 40


class Holiday:
    """The current period, those before, and what the first days always need."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._store: Store[dict[str, Any]] = Store(hass, 1, STORAGE_KEY)
        # {"start", "back"}: away from `start`, home again on `back`; "done": overview read; "resumed": reminders again;
        # "gone": key → name of what was used regularly and expired meanwhile
        self.current: dict[str, Any] | None = None
        self.past: list[dict[str, str]] = []
        self.basics: list[str] = []
        self._ages: tuple[date | None, tuple[int, ...]] = (None, ())

    async def async_load(self) -> None:
        load_guarded(await self._store.async_load(), self._load_data, DATA)

    def _load_data(self, data: dict[str, Any]) -> None:
        current = data.get("current")
        self.current = dict(current) if _valid(current) else None
        self.past = [{"start": p["start"], "back": p["back"]} for p in data.get("past") or [] if _valid(p)]
        self.basics = [str(b) for b in data.get("basics") or [] if b][:MAX_BASICS]

    async def async_write(self) -> None:
        self._ages = (None, ())
        await self._store.async_save({"current": self.current, "past": self.past, "basics": self.basics})

    # ----- the period -----

    def _archive(self) -> None:
        """What is over stays for the consumption."""
        if self.current:
            self.past.append({"start": self.current["start"], "back": self.current["back"]})
        oldest = (dt_util.now().date() - timedelta(days=KEEP_DAYS)).isoformat()
        self.past = [p for p in self.past if p["back"] > oldest]
        self.current = None

    async def async_set(self, start: date, back: date, basics: list[str] | None = None) -> None:
        today = dt_util.now().date()
        # another one after it: the old one stays known; an overlapping one corrects it
        if self.current and date.fromisoformat(self.current["back"]) <= min(today, start):
            self._archive()
        kept = self.current or {}
        self.current = {"start": start.isoformat(), "back": back.isoformat(), **({"gone": kept["gone"]} if kept.get("gone") else {})}
        if basics is not None:
            self.basics = basics
        await self.async_write()

    async def async_end(self) -> None:
        """Before: cancelled. Meanwhile: back today. Afterwards: the overview is read."""
        if not self.current:
            return
        today, phase = dt_util.now().date(), self.phase()
        if phase == "planned" or (phase == "away" and self.current["start"] == today.isoformat()):
            self.current = None
        elif phase == "away":
            self.current["back"] = today.isoformat()
        else:
            self.current["done"] = True
        await self.async_write()

    def phase(self) -> str | None:
        """planned, away, back (the days after) or None."""
        if not self.current:
            return None
        today = dt_util.now().date()
        start, back = date.fromisoformat(self.current["start"]), date.fromisoformat(self.current["back"])
        if today < start:
            return "planned"
        if today < back:
            return "away"
        return "back" if not self.current.get("done") and (today - back).days < BACK_DAYS else None

    def ages(self) -> tuple[int, ...]:
        """How many days ago nobody was there – asked for with every state, so kept for the day."""
        today = dt_util.now().date()
        if self._ages[0] != today:
            days: set[int] = set()
            for period in [*self.past, *([self.current] if self.current else [])]:
                first = (today - date.fromisoformat(period["start"])).days
                last = (today - date.fromisoformat(period["back"])).days + 1
                days.update(range(max(0, last), min(first, KEEP_DAYS) + 1))
            self._ages = (today, tuple(sorted(days)))
        return self._ages[1]


def _valid(period: Any) -> bool:
    try:
        return date.fromisoformat(period["start"]) < date.fromisoformat(period["back"])
    except (KeyError, TypeError, ValueError):
        return False


def _holiday(hass: HomeAssistant) -> Holiday | None:
    found = hass.data.get(DOMAIN, {}).get(DATA)
    return found if isinstance(found, Holiday) else None


@callback
def is_away(hass: HomeAssistant) -> bool:
    """Is nobody at home today? Reminders wait."""
    return (holiday := _holiday(hass)) is not None and holiday.phase() == "away"


@callback
def away_info(hass: HomeAssistant) -> dict[str, Any]:
    """`away` for the answers of the services; nothing while the household is at home."""
    if not is_away(hass):
        return {}
    current = _holiday(hass).current  # type: ignore[union-attr]
    return {"away": {"start": current["start"], "back": current["back"]}}


@callback
def away_ages(hass: HomeAssistant) -> tuple[int, ...]:
    return holiday.ages() if (holiday := _holiday(hass)) is not None and (holiday.current or holiday.past) else ()


@callback
def holiday_status(hass: HomeAssistant) -> dict[str, Any] | None:
    """For the dashboard: the phase and both days; None without a period."""
    holiday = _holiday(hass)
    if holiday is None or (phase := holiday.phase()) is None:
        return None
    return {"phase": phase, "start": holiday.current["start"], "back": holiday.current["back"]}  # type: ignore[index]


# ----- back again -----


async def async_resume(hass: HomeAssistant, now: bool = False) -> bool:
    """Once after coming back: what waited and has no daily check of its own; `now`: the daily checks as well."""
    holiday = _holiday(hass)
    if holiday is None or not holiday.current:
        return False
    if holiday.phase() in ("planned", "away"):
        if holiday.phase() == "away" and remember_gone(hass, holiday):
            await holiday.async_write()
        return False
    if holiday.current.get("resumed"):
        return False
    holiday.current["resumed"] = True
    await holiday.async_write()
    from .stock import async_check_running_low  # noqa: PLC0415 - the bookings ask this module

    await async_check_running_low(hass)
    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
    if now and stock is not None:
        stock._check_replace_due()  # noqa: SLF001
    return True


def _expired(hass: HomeAssistant, days: int) -> dict[str, int]:
    """Product → pieces whose date is over within `days` days (negative: was over so long ago)."""
    from .expiry import collect_expiring  # noqa: PLC0415 - avoids an import cycle

    out: dict[str, int] = {}
    for item in collect_expiring(hass, days=days, vouchers=False):
        if not item.get("frozen") and (key := product_key(item.get("content"))):
            out[key] = out.get(key, 0) + max(1, int(item.get("quantity") or 1))
    return out


def remember_gone(hass: HomeAssistant, holiday: Holiday) -> bool:
    """What the household uses regularly and is all expired: still needed after it was thrown away."""
    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
    if stock is None or not holiday.current:
        return False
    from .stock_view import stock_overview  # noqa: PLC0415

    over = _expired(hass, -1)
    if not over:
        return False
    known = dict(holiday.current.get("gone") or {})
    for product in stock_overview(hass, stock.minimums, stock, set(over)):
        if stock.takes_of(product["key"]) and product["count"] <= over.get(product["key"], 0):
            known[product["key"]] = product["name"]
    if known == (holiday.current.get("gone") or {}):
        return False
    holiday.current["gone"] = known
    return True


def needed(hass: HomeAssistant, holiday: Holiday, hidden: set[str]) -> list[dict[str, Any]]:
    """For the first days: what always is, what expired, what is below its minimum or nearly used up."""
    from .stock_view import stock_overview  # noqa: PLC0415

    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
    if stock is None:
        return []
    left = max(0, (date.fromisoformat(holiday.current["back"]) - dt_util.now().date()).days) if holiday.current else 0
    lead = int(getattr(hass.data[DOMAIN].get("estimator"), "stock_lead_days", 7) or 7)
    over = _expired(hass, left - 1)
    leisure = set(stock.leisure_keys)
    products = {
        p["key"]: p
        for p in stock_overview(hass, stock.minimums, stock)
        if p["key"] not in leisure and not (p["places"] and all(place.get("area_id") in hidden for place in p["places"]))
    }
    good = {key: p["count"] - over.get(key, 0) for key, p in products.items()}
    out: dict[str, dict[str, Any]] = {}

    def add(key: str, name: str, why: str) -> None:
        if key and key not in out and key not in on_list:
            out[key] = {"name": name, "why": why}

    on_list = {product_key(info.get("content")) for info in stock.tracked.values()}
    for name in holiday.basics:
        if good.get(product_key(name), 0) <= 0:
            add(product_key(name), name, "basic")
    for key, name in ((holiday.current or {}).get("gone") or {}).items():
        if good.get(key, 0) <= 0:
            add(key, name, "expired")
    for key, product in products.items():
        usage = product.get("usage") or {}
        if over.get(key) and good[key] <= 0 and stock.takes_of(key):
            add(key, product["name"], "expired")
        elif product["low"] or (product["min"] and good[key] < product["min"]):
            add(key, product["name"], "low")
        elif product["min"] and usage.get("lasts_days") is not None and usage["lasts_days"] <= lead:
            add(key, product["name"], "low")
    return list(out.values())[:MAX_NEEDED]


# ----- WebSocket -----


async def async_get_holiday(hass: HomeAssistant) -> Holiday:
    async def create() -> Holiday:
        holiday = Holiday(hass)
        await holiday.async_load()
        return holiday

    return await async_singleton(hass, DATA, create)


async def _answer(hass: HomeAssistant, user: Any) -> dict[str, Any]:
    from .daily_reminder import blueprint_automations  # noqa: PLC0415 - asks this module
    from .devices import device_of  # noqa: PLC0415
    from .expiry import collect_expiring  # noqa: PLC0415
    from .freezing import freezable  # noqa: PLC0415
    from .household import hidden_areas  # noqa: PLC0415

    holiday = await async_get_holiday(hass)
    status = holiday_status(hass)
    answer: dict[str, Any] = {"holiday": status, "basics": list(holiday.basics), "automations": [a["name"] for a in blueprint_automations(hass) if a["on"]]}
    if status is None:
        return answer
    if status["phase"] != "back":
        left = (date.fromisoformat(status["back"]) - dt_util.now().date()).days
        answer["freezable"] = [
            device.id
            for item in collect_expiring(hass, days=left - 1, include_expired=False, vouchers=False)
            if freezable(hass, item, left - 1) and (device := device_of(hass, item["cc"])) is not None
        ]
    if status["phase"] == "planned":
        answer["recipes"] = await _recipes(hass, left)
    else:
        if remember_gone(hass, holiday):
            await holiday.async_write()
        answer["needed"] = needed(hass, holiday, hidden_areas(hass, user))
    return answer


async def _recipes(hass: HomeAssistant, left: int) -> list[dict[str, Any]]:
    """From the own book: what uses up most of what expires while nobody is there."""
    from .cooking import rank_recipes, stock_items  # noqa: PLC0415
    from .estimate import feature_on  # noqa: PLC0415
    from .recipe_book import async_get_recipe_book  # noqa: PLC0415

    if not feature_on(hass, "recipes"):
        return []
    book = await async_get_recipe_book(hass)
    recipes = [r for r in book.as_list() if not book.missing_equipment(r)]
    items = [i for i in stock_items(hass) if not i.get("frozen") and (i["days_left"] is None or i["days_left"] >= 0)]
    ranked = [r for r in rank_recipes(recipes, items, max(0, left - 1), book.substitutes) if r["soon"]]
    ranked.sort(key=lambda r: (-r["soon"], -(r["have"] / r["total"])))
    return [{k: r[k] for k in ("recipe_id", "title", "have", "total", "soon")} for r in ranked[:5]]


def _day(value: Any) -> date:
    try:
        return date.fromisoformat(str(value))
    except ValueError as err:
        raise vol.Invalid("not a day") from err


_NAME = vol.All(str, lambda v: " ".join(v.split()), vol.Length(min=1, max=120))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/holiday"})
@websocket_api.async_response
@journal_user
async def ws_holiday(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], await _answer(hass, connection.user))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/holiday_set",
        vol.Required("start"): vol.All(str, _day),
        vol.Required("back"): vol.All(str, _day),
        vol.Optional("basics"): vol.All([_NAME], vol.Length(max=MAX_BASICS)),
    }
)
@websocket_api.async_response
@journal_user
async def ws_holiday_set(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """For everyone in the household. A period that is over can be entered, too: for the consumption."""
    today, start, back = dt_util.now().date(), msg["start"], msg["back"]
    if not 0 < (back - start).days <= MAX_DAYS or abs((start - today).days) > MAX_DAYS:
        connection.send_error(msg["id"], "invalid_format", "back must be after the first day away, within a year")
        return
    holiday = await async_get_holiday(hass)
    was_away = is_away(hass)
    await holiday.async_set(start, back, msg.get("basics"))
    if was_away and not is_away(hass):
        await async_resume(hass, now=True)
    _tell(hass)
    connection.send_result(msg["id"], await _answer(hass, connection.user))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/holiday_end"})
@websocket_api.async_response
@journal_user
async def ws_holiday_end(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    holiday = await async_get_holiday(hass)
    was_away = is_away(hass)
    await holiday.async_end()
    if was_away:
        await async_resume(hass, now=True)
    _tell(hass)
    connection.send_result(msg["id"], await _answer(hass, connection.user))


@callback
def _tell(hass: HomeAssistant) -> None:
    """"Lasts x more days" changes on every card."""
    if (stock := hass.data.get(DOMAIN, {}).get(DATA_STOCK)) is not None:
        stock.touch(None)
        stock.announce()


async def async_setup_holiday(hass: HomeAssistant) -> None:
    await async_get_holiday(hass)
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get("holiday_ws"):
        return
    domain_data["holiday_ws"] = True
    for command in (ws_holiday, ws_holiday_set, ws_holiday_end):
        websocket_api.async_register_command(hass, command)
