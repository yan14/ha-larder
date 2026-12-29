"""7.1 (Block 86, #351/#356): the cooking mode – one recipe, step by step, with named timers.

The session lives in Home Assistant, not in one browser: the phone, the kitchen tablet and the voice assistant
see and move the same step. A step's times (*20 Minuten köcheln*) become timer buttons; timers run in Home
Assistant, several at once and with names (*Nudeln*), and fire `larder_cooking_timer` when they are done – the
blueprint *Larder – cooking timer* says it on a speaker. *Cooked* at the end uses the dialog of 6.4.
"""

from __future__ import annotations

from collections.abc import Callable
from functools import partial
import re
import time
from typing import Any
import uuid

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.event import async_call_later
from homeassistant.helpers.start import async_at_started
from homeassistant.helpers.storage import Store

from .const import DOMAIN
from .equipment import missing_cookware, needs, needs_cookware, needs_thermometer
from .errors import send_error
from .journal import journal_user
from .storage_guard import load_guarded

DATA_COOKING = "cooking_mode"
EVENT_TIMER = f"{DOMAIN}_cooking_timer"
MAX_TIMERS = 6
MAX_SECONDS = 24 * 3600  # 7.49 (#503): a smoker takes its time
STORAGE_KEY = f"{DOMAIN}.cooking"  # 7.49: a timer survives a restart of Home Assistant
KEEP_SECONDS = 48 * 3600

# "20 Minuten", "10–12 min", "1 Stunde", "1 1/2 hours", "45 mins", "2 heures", "30 minuten", "1 uur"
_DURATION = re.compile(
    r"(\d+(?:[.,]\d+)?)(?:\s*(?:-|–|bis|to|à|tot)\s*(\d+(?:[.,]\d+)?))?\s*"
    r"(stunden?|std\.?|hours?|hrs?|h|heures?|uur|minuten|minutes?|mins?|min\.?|sekunden|seconds?|secs?|sec\.?)(?![a-zäöü])",
    re.IGNORECASE,
)


_WORD = re.compile(r"[^\W\d_]+", re.UNICODE)


def _stem(word: str) -> str:
    return word[: max(4, len(word) - 2)]


def step_ingredients(step: str, lines: list[str]) -> list[str]:
    """7.8 (#396): the ingredient lines a step names ("Mehl und Eier verrühren" → "200 g Mehl", "2 Eier").

    A word of the ingredient (4+ letters) counts when a word of the step starts with its stem and is not much
    longer – "Zwiebel" finds "Zwiebeln", "Tomatenmark" does not find "Tomaten"."""
    from .product_units import base_name  # noqa: PLC0415

    words = [w.casefold() for w in _WORD.findall(step or "")]
    out = []
    for line in lines:
        names = [w.casefold() for w in _WORD.findall(base_name(line)) if len(w) >= 4]
        if any(any(t.startswith(_stem(n)) and len(t) - len(n) <= 3 for t in words) for n in names):
            out.append(line)
    return out


def step_timers(step: str) -> list[dict[str, Any]]:
    """The times in a step as timer suggestions (the lower value of a range – check early)."""
    out = []
    for match in _DURATION.finditer(step or ""):
        value = float(match.group(1).replace(",", "."))
        unit = match.group(3).casefold()
        factor = 1 if unit.startswith(("sek", "sec")) else 60 if unit.startswith("min") else 3600
        seconds = int(value * factor)
        if 10 <= seconds <= MAX_SECONDS and all(t["seconds"] != seconds for t in out):
            out.append({"seconds": seconds, "label": match.group(0).strip()})
    return out[:3]


def get_ready(recipe: dict[str, Any], book: Any) -> list[dict[str, Any]]:
    """7.49 (#503): what to get ready before the first step: devices, cookware, a thermometer."""
    lacking = {*book.missing_equipment(recipe), *missing_cookware(recipe, book.cookware)}
    names = [*needs(recipe, book.equipment), *needs_cookware(recipe, book.cookware)]
    if needs_thermometer(recipe):
        names.append("thermometer")
    return [{"key": key, **({"missing": True} if key in lacking else {})} for key in names]


class CookingMode:
    """The one cooking session of the household (a new start replaces it)."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self.session: dict[str, Any] | None = None
        self._listeners: list[Callable[[dict[str, Any] | None], None]] = []
        self._cancel: dict[str, Callable[[], None]] = {}
        self._store: Store[dict[str, Any]] = Store(hass, 1, STORAGE_KEY)

    # ----- state -----

    def state(self) -> dict[str, Any] | None:
        if self.session is None:
            return None
        now = time.time()
        return {
            **{k: v for k, v in self.session.items() if k != "timers"},
            "timers": [
                {**t, "left": max(0, round(t["ends"] - now)) if not t.get("done") else 0} for t in self.session["timers"]
            ],
        }

    @callback
    def subscribe(self, listener: Callable[[dict[str, Any] | None], None]) -> Callable[[], None]:
        self._listeners.append(listener)

        @callback
        def remove() -> None:
            if listener in self._listeners:
                self._listeners.remove(listener)

        return remove

    async def async_load(self) -> None:
        """7.49 (#503): go on after a restart. What ended meanwhile is said as soon as Home Assistant runs."""
        load_guarded(await self._store.async_load(), self._load_data, "cooking")
        if self.session is not None:
            async_at_started(self.hass, self._resume)

    def _load_data(self, data: dict[str, Any]) -> None:
        session = data.get("session")
        if not isinstance(session, dict) or not isinstance(session.get("steps"), list):
            return
        timers = [
            t for t in session.get("timers") or []
            if isinstance(t, dict) and t.get("id") and isinstance(t.get("ends"), int | float) and isinstance(t.get("name"), str)
        ]
        newest = max([float(session.get("started") or 0), *(t["ends"] for t in timers)])
        if time.time() - newest < KEEP_SECONDS:
            self.session = {**session, "timers": timers, "step": int(session.get("step") or 0), "title": str(session.get("title") or "")}

    @callback
    def _resume(self, _hass: HomeAssistant) -> None:
        now = time.time()
        for timer in list((self.session or {}).get("timers") or []):
            if timer.get("done") or timer["id"] in self._cancel:
                continue
            if timer["ends"] <= now:
                self._finish(timer["id"])
            else:
                self._cancel[timer["id"]] = async_call_later(self.hass, timer["ends"] - now, partial(self._finished_at, timer["id"]))

    @callback
    def _changed(self) -> None:
        self.hass.async_create_task(self._store.async_save({"session": self.session} if self.session else {}), "larder cooking")
        state = self.state()
        for listener in list(self._listeners):
            listener(state)

    # ----- session -----

    async def async_start(self, recipe: dict[str, Any], servings: int | None, user: str | None) -> dict[str, Any]:
        from .cooking import async_recipe_info  # noqa: PLC0415 - avoids an import cycle
        from .preheat import step_heat  # noqa: PLC0415
        from .recipe_book import async_get_recipe_book, notes_for_cooking  # noqa: PLC0415

        info = await async_recipe_info(self.hass, recipe, servings)
        book = await async_get_recipe_book(self.hass)
        self.stop(notify=False)
        steps = info.get("steps") or []
        self.session = {
            "recipe_id": recipe.get("id"),
            "title": recipe.get("title") or "",
            **notes_for_cooking(recipe),  # 7.18 (#416)
            "servings": info.get("for"),
            "lines": info.get("lines") or [],
            "parts": info.get("parts") or [],
            # 7.8 (#396): the ingredients a step names, with the scaled amount
            "steps": [
                {
                    "text": step, "timers": step_timers(step), "ingredients": step_ingredients(step, info.get("lines") or []),
                    # 7.17 (#415): only for equipment with a script
                    **({"heat": heat} if (heat := step_heat(step, book.equipment)) and heat["equipment"] in book.equipment_scripts else {}),
                }
                for step in steps
            ],
            "step": 0,
            "timers": [],
            "user": user,
            "started": time.time(),
            **({"ready": ready} if (ready := get_ready(recipe, book)) else {}),  # 7.49 (#503)
        }
        self._changed()
        return self.state()

    @callback
    def stop(self, notify: bool = True) -> None:
        for cancel in self._cancel.values():
            cancel()
        self._cancel.clear()
        self.session = None
        if notify:
            self._changed()

    @callback
    def go(self, step: int | None = None, move: int = 0) -> dict[str, Any] | None:
        if self.session is None:
            return None
        last = max(0, len(self.session["steps"]) - 1)
        target = self.session["step"] + move if step is None else step
        self.session["step"] = min(max(0, target), last)
        self._changed()
        return self.state()

    # ----- timers -----

    @callback
    def start_timer(self, seconds: int, name: str | None = None) -> dict[str, Any] | None:
        if self.session is None:
            return None
        timers = self.session["timers"]
        running = [t for t in timers if not t.get("done")]
        if len(running) >= MAX_TIMERS:
            return None
        seconds = max(10, min(MAX_SECONDS, int(seconds)))
        timer = {
            "id": uuid.uuid4().hex[:8],
            "name": (name or "").strip()[:40] or self.session["title"],
            "seconds": seconds,
            "ends": time.time() + seconds,
            "step": self.session["step"],
        }
        # finished timers make room
        self.session["timers"] = [t for t in timers if not t.get("done")] + [timer]
        self._cancel[timer["id"]] = async_call_later(self.hass, seconds, partial(self._finished_at, timer["id"]))
        self._changed()
        return timer

    @callback
    def cancel_timer(self, timer_id: str) -> bool:
        if self.session is None:
            return False
        before = len(self.session["timers"])
        self.session["timers"] = [t for t in self.session["timers"] if t["id"] != timer_id]
        if cancel := self._cancel.pop(timer_id, None):
            cancel()
        self._changed()
        return len(self.session["timers"]) != before

    @callback
    def _finished_at(self, timer_id: str, _now: Any) -> None:
        self._finish(timer_id)

    @callback
    def _finish(self, timer_id: str) -> None:
        self._cancel.pop(timer_id, None)
        if self.session is None:
            return
        timer = next((t for t in self.session["timers"] if t["id"] == timer_id), None)
        if timer is None:
            return
        timer["done"] = True
        from .voice import timer_done_text  # noqa: PLC0415

        late = round(time.time() - timer["ends"])
        self.hass.bus.async_fire(
            EVENT_TIMER,
            {
                "name": timer["name"], "recipe": self.session["title"], "message": timer_done_text(self.hass, timer["name"]),
                **({"late": late} if late > 60 else {}),  # 7.49: it ended while Home Assistant was restarting
            },
        )
        self._changed()

    def timers_left(self) -> list[tuple[str, int]]:
        state = self.state() or {"timers": []}
        return [(t["name"], t["left"]) for t in state["timers"] if not t.get("done")]


def get_cooking(hass: HomeAssistant) -> CookingMode:
    data = hass.data.setdefault(DOMAIN, {})
    if DATA_COOKING not in data:
        data[DATA_COOKING] = CookingMode(hass)
    return data[DATA_COOKING]


# ----- WebSocket -----


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/cooking_start",
        vol.Required("recipe_id"): str,
        vol.Optional("servings"): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=1, max=100))),
    }
)
@websocket_api.async_response
@journal_user
async def ws_cooking_start(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    from .recipe_book import async_get_recipe_book  # noqa: PLC0415

    recipe = next((r for r in (await async_get_recipe_book(hass)).as_list() if r.get("id") == msg["recipe_id"]), None)
    if recipe is None:
        connection.send_error(msg["id"], "not_found", "recipe not found")
        return
    user = connection.user.name if connection.user else None
    connection.send_result(msg["id"], await get_cooking(hass).async_start(recipe, msg.get("servings"), user))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/cooking_step",
        vol.Optional("step"): vol.All(vol.Coerce(int), vol.Range(min=0, max=500)),
        vol.Optional("move", default=0): vol.All(vol.Coerce(int), vol.Range(min=-1, max=1)),
    }
)
@callback
def ws_cooking_step(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], get_cooking(hass).go(msg.get("step"), msg["move"]))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/cooking_timer",
        vol.Optional("seconds"): vol.All(vol.Coerce(int), vol.Range(min=10, max=MAX_SECONDS)),
        vol.Optional("name"): vol.All(str, vol.Length(max=40)),
        vol.Optional("cancel"): str,
    }
)
@callback
def ws_cooking_timer(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    mode = get_cooking(hass)
    if msg.get("cancel"):
        connection.send_result(msg["id"], {"cancelled": mode.cancel_timer(msg["cancel"])})
        return
    if not msg.get("seconds"):
        connection.send_error(msg["id"], "invalid", "seconds or cancel")
        return
    connection.send_result(msg["id"], {"timer": mode.start_timer(msg["seconds"], msg.get("name"))})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/cooking_heat", vol.Required("step"): vol.All(vol.Coerce(int), vol.Range(min=0, max=500))})
@websocket_api.async_response
async def ws_cooking_heat(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """7.17 (#415): run the script of the equipment a step names – with the rights of the person who tapped."""
    from .recipe_book import async_get_recipe_book  # noqa: PLC0415

    session = get_cooking(hass).session or {}
    steps = session.get("steps") or []
    heat = steps[msg["step"]].get("heat") if msg["step"] < len(steps) else None
    script = (await async_get_recipe_book(hass)).equipment_scripts.get(heat["equipment"]) if heat else None
    if not script or hass.states.get(script) is None:
        connection.send_error(msg["id"], "no_script", "no script for this step")
        return
    try:
        await hass.services.async_call(
            "script",
            "turn_on",
            {"entity_id": script, "variables": {**heat, "recipe": session.get("title"), "step": msg["step"] + 1}},
            blocking=True,
            context=connection.context(msg),
        )
    except HomeAssistantError as err:
        send_error(connection, msg["id"], "script_failed", err)
        return
    connection.send_result(msg["id"], {"script": script, **heat})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/cooking_stop"})
@callback
def ws_cooking_stop(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    get_cooking(hass).stop()
    connection.send_result(msg["id"], None)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/cooking_subscribe"})
@callback
def ws_cooking_subscribe(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """The session now and after every change (step, timer, voice) – for every open cooking view."""
    mode = get_cooking(hass)

    @callback
    def send(state: dict[str, Any] | None) -> None:
        connection.send_message(websocket_api.event_message(msg["id"], {"session": state}))

    connection.subscriptions[msg["id"]] = mode.subscribe(send)
    connection.send_result(msg["id"])
    send(mode.state())


def async_setup_cooking_mode(hass: HomeAssistant) -> None:
    for command in (ws_cooking_start, ws_cooking_step, ws_cooking_timer, ws_cooking_heat, ws_cooking_stop, ws_cooking_subscribe):
        websocket_api.async_register_command(hass, command)
