"""7.1 (Block 86, #351/#356): the cooking mode – step by step, with named timers; several dishes since 7.50.

The session lives in Home Assistant, not in one browser: the phone, the kitchen tablet and the voice assistant
see and move the same step. A step's times (*20 Minuten köcheln*) become timer buttons; timers run in Home
Assistant, several at once and with names (*Nudeln*), and fire `larder_cooking_timer` when they are done – the
blueprint *Larder – cooking timer* says it on a speaker. *Cooked* at the end uses the dialog of 6.4.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import timedelta
from functools import partial
import math
import re
import time
from typing import Any
import uuid

import voluptuous as vol

from homeassistant.auth.permissions.const import POLICY_READ
from homeassistant.components import websocket_api
from homeassistant.const import UnitOfTemperature
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.event import async_call_later, async_track_state_change_event, async_track_time_interval
from homeassistant.helpers.start import async_at_started
from homeassistant.helpers.storage import Store
from homeassistant.util.unit_conversion import TemperatureConverter

from .const import DOMAIN
from .core_temp import MAX_C as CORE_MAX, MIN_C as CORE_MIN, kind_of, step_core, table as core_table
from .equipment import missing_cookware, needs, needs_cookware, needs_thermometer
from .errors import send_error
from .ingredient_choice import CHOICES
from .journal import journal_user
from .storage_guard import load_guarded

DATA_COOKING = "cooking_mode"
EVENT_TIMER = f"{DOMAIN}_cooking_timer"
MAX_TIMERS = 6  # per dish
MAX_DISHES = 6  # 7.50 (#504)
MAX_SECONDS = 24 * 3600  # 7.49 (#503): a smoker takes its time
STORAGE_KEY = f"{DOMAIN}.cooking"  # 7.49: a timer survives a restart of Home Assistant
KEEP_SECONDS = 48 * 3600
PROBE_EVERY = timedelta(minutes=1)  # 7.51 (#505): how long a thermometer has been quiet
PROBE_QUIET = 15 * 60  # seconds without a new value
PROBE_LOST = 5 * 60  # seconds without any value: said aloud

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


def swaps_of(rows: list[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    """7.51 (#505): per ingredient line what can stand in: an own substitute, or – for what is missing – something in stock."""
    out: dict[str, dict[str, Any]] = {}
    for row in rows:
        there = next(iter(row.get("substitutes") or []), None)
        own = next(iter(row.get("own_substitutes") or []), None)
        if there and (there.get("own") or not own):
            out[row["line"]] = {"use": there["content"], "there": True, **({"note": there["note"]} if there.get("note") else {})}
        elif own:
            out[row["line"]] = {"use": " / ".join(own["use"]), **({"note": own["note"]} if own.get("note") else {})}
        elif not row.get("matches") and (idea := next(iter(row.get("ideas") or []), None)):
            out[row["line"]] = {**idea, "idea": True}  # 7.62 (#516): missing – from the table
    return out


class CookingMode:
    """What the household cooks: one dish, or several side by side (7.50, #504).

    One of them is the active one – every view shows it and the voice assistant means it. `session` and everything
    that knew one dish go on with the active one; a command may name another by its `id`."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self.dishes: list[dict[str, Any]] = []
        self._active: str | None = None
        self._listeners: list[Callable[[dict[str, Any] | None], None]] = []
        self._cancel: dict[str, Callable[[], None]] = {}
        self._unprobe: Callable[[], None] | None = None
        self._store: Store[dict[str, Any]] = Store(hass, 1, STORAGE_KEY)

    # ----- state -----

    @property
    def session(self) -> dict[str, Any] | None:
        """The active dish."""
        return next((d for d in self.dishes if d["id"] == self._active), self.dishes[0] if self.dishes else None)

    def dish(self, dish_id: str | None = None) -> dict[str, Any] | None:
        """A dish by its id; without one the active dish."""
        return self.session if not dish_id else next((d for d in self.dishes if d["id"] == dish_id), None)

    def find(self, name: str) -> list[dict[str, Any]]:
        """Dishes whose title contains a name ("Rotkohl")."""
        want = " ".join(name.casefold().split())
        exact = [d for d in self.dishes if d["title"].casefold() == want]
        return exact or [d for d in self.dishes if want and (want in d["title"].casefold() or d["title"].casefold() in want)]

    def state(self, dish_id: str | None = None) -> dict[str, Any] | None:
        session = self.dish(dish_id)
        if session is None:
            return None
        now = time.time()
        several = len(self.dishes) > 1
        # every timer of every dish: nothing boils over while another dish is on the screen
        ordered = [session, *(d for d in self.dishes if d is not session)]
        return {
            **{k: v for k, v in session.items() if k not in ("timers", "probe")},
            # 7.51 (#505): the thermometers of all dishes
            **({"probes": [self._probe_state(d) for d in ordered if d.get("probe")]} if any(d.get("probe") for d in ordered) else {}),
            "timers": [
                {
                    **t, "left": max(0, round(t["ends"] - now)) if not t.get("done") else 0,
                    **({"session": d["id"], "dish": d["title"]} if several else {}),
                }
                for d in ordered for t in d["timers"]
            ],
            **(
                {
                    "dishes": [
                        {"id": d["id"], "recipe_id": d.get("recipe_id"), "title": d["title"], "step": d["step"], "steps": len(d["steps"]), "active": d is session}
                        for d in self.dishes
                    ]
                }
                if several
                else {}
            ),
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
        stored = data.get("dishes")
        for session in stored if isinstance(stored, list) else [data.get("session")]:  # one dish before 7.50
            if not isinstance(session, dict) or not isinstance(session.get("steps"), list):
                continue
            timers = [
                t for t in session.get("timers") or []
                if isinstance(t, dict) and t.get("id") and isinstance(t.get("ends"), int | float) and isinstance(t.get("name"), str)
            ]
            newest = max([float(session.get("started") or 0), *(t["ends"] for t in timers)])
            if time.time() - newest < KEEP_SECONDS and len(self.dishes) < MAX_DISHES:
                self.dishes.append(
                    {
                        **session, "id": str(session.get("id") or uuid.uuid4().hex[:8]), "timers": timers,
                        "step": int(session.get("step") or 0), "title": str(session.get("title") or ""),
                    }
                )
        active = data.get("active")
        self._active = active if any(d["id"] == active for d in self.dishes) else None

    @callback
    def _resume(self, _hass: HomeAssistant) -> None:
        now = time.time()
        self._watch_probes()
        for timer in [t for d in self.dishes for t in d["timers"]]:
            if timer.get("done") or timer["id"] in self._cancel:
                continue
            if timer["ends"] <= now:
                self._finish(timer["id"])
            else:
                self._cancel[timer["id"]] = async_call_later(self.hass, timer["ends"] - now, partial(self._finished_at, timer["id"]))

    def _stored(self) -> dict[str, Any]:
        session = self.session
        if session is None:
            return {}
        # "session" stays for an older version
        return {"session": session, **({"dishes": self.dishes, "active": session["id"]} if len(self.dishes) > 1 else {})}

    @callback
    def _changed(self) -> None:
        self.hass.async_create_task(self._store.async_save(self._stored()), "larder cooking")
        state = self.state()
        for listener in list(self._listeners):
            listener(state)

    # ----- session -----

    async def async_start(
        self, recipe: dict[str, Any], servings: int | None, user: str | None, add: bool = False, scale: float | None = None, tin: str | None = None,
        choices: dict[str, str] | None = None,
    ) -> dict[str, Any] | None:
        """Cook a recipe: in place of what is cooked now, or (`add`) beside it. None = too many dishes."""
        from .cooking import async_recipe_info  # noqa: PLC0415 - avoids an import cycle
        from .preheat import step_heat  # noqa: PLC0415
        from .recipe_book import async_get_recipe_book, notes_for_cooking  # noqa: PLC0415

        info = await async_recipe_info(self.hass, recipe, servings, scale, choices)
        book = await async_get_recipe_book(self.hass)
        if not add:
            self.stop(notify=False)
        elif same := next((d for d in self.dishes if d.get("recipe_id") and d.get("recipe_id") == recipe.get("id") and d.get("servings") == info.get("for") and d.get("scale") == scale and (d.get("choices") or None) == (choices or None)), None):
            return self.switch(same["id"])  # it is being cooked already
        elif len(self.dishes) >= MAX_DISHES:
            return None
        steps = info.get("steps") or []
        session = {
            "id": uuid.uuid4().hex[:8],
            "recipe_id": recipe.get("id"),
            "title": recipe.get("title") or "",
            **notes_for_cooking(recipe),  # 7.18 (#416)
            "servings": info.get("for"),
            "lines": info.get("lines") or [],
            "parts": info.get("parts") or [],
            **({"choices": choices} if choices else {}),  # 7.59 (#513): of the ingredients to choose
            **({"scale": scale, "tin": (tin or "")[:60]} if scale else {}),  # 7.51 (#505): for another baking tin
            **({"core_kind": kind} if (kind := kind_of(str(recipe.get("title") or "")) or kind_of(" · ".join(recipe.get("ingredients") or []))) else {}),
            **({"swaps": swaps} if (swaps := swaps_of(info.get("ingredients") or [])) else {}),
            # 7.8 (#396): the ingredients a step names, with the scaled amount
            "steps": [
                {
                    "text": step, "timers": step_timers(step), "ingredients": step_ingredients(step, info.get("lines") or []),
                    # 7.17 (#415): only for equipment with a script
                    **({"heat": heat} if (heat := step_heat(step, book.equipment)) and heat["equipment"] in book.equipment_scripts else {}),
                    # 7.51 (#505): the temperature inside – from the step as it was written (°F below 200 is not converted)
                    **({"core": core} if (core := step_core(written, recipe)) else {}),
                }
                for step, written in zip(steps, recipe.get("steps") or [], strict=False)
            ],
            "step": 0,
            "timers": [],
            "user": user,
            "started": time.time(),
            **({"ready": ready} if (ready := get_ready(recipe, book)) else {}),  # 7.49 (#503)
        }
        self.dishes.append(session)
        self._active = session["id"]
        self._changed()
        return self.state()

    @callback
    def stop(self, notify: bool = True, dish_id: str | None = None) -> None:
        """End everything, or only one dish."""
        gone = self.dishes if dish_id is None else [d for d in self.dishes if d["id"] == dish_id]
        for timer in [t for d in gone for t in d["timers"]]:
            if cancel := self._cancel.pop(timer["id"], None):
                cancel()
        self.dishes = [d for d in self.dishes if d not in gone]
        if self._active not in [d["id"] for d in self.dishes]:
            self._active = self.dishes[0]["id"] if self.dishes else None
        self._watch_probes()
        if notify:
            self._changed()

    @callback
    def switch(self, dish_id: str) -> dict[str, Any] | None:
        """Another dish onto every screen."""
        if self.dish(dish_id) is None:
            return None
        self._active = dish_id
        self._changed()
        return self.state()

    @callback
    def go(self, step: int | None = None, move: int = 0, dish_id: str | None = None) -> dict[str, Any] | None:
        session = self.dish(dish_id)
        if session is None:
            return None
        last = max(0, len(session["steps"]) - 1)
        target = session["step"] + move if step is None else step
        session["step"] = min(max(0, target), last)
        self._active = session["id"]
        self._changed()
        return self.state()

    @callback
    def tick(self, kind: str, index: int, done: bool, dish_id: str | None = None) -> dict[str, Any] | None:
        """7.50 (#504): tick off an ingredient or a step – on every device, gone when the dish ends."""
        session = self.dish(dish_id)
        if session is None:
            return None
        if index < len(session["steps"] if kind == "steps" else session["parts"] or session["lines"]):
            ticked = {**(session.get("ticked") or {})}
            keep = {i for i in ticked.get(kind) or [] if i != index} | ({index} if done else set())
            session["ticked"] = {**ticked, kind: sorted(keep)}
            self._changed()
        return self.state(dish_id)

    # ----- timers -----

    @callback
    def start_timer(self, seconds: int, name: str | None = None, dish_id: str | None = None) -> dict[str, Any] | None:
        session = self.dish(dish_id)
        if session is None:
            return None
        timers = session["timers"]
        running = [t for t in timers if not t.get("done")]
        if len(running) >= MAX_TIMERS:
            return None
        seconds = max(10, min(MAX_SECONDS, int(seconds)))
        timer = {
            "id": uuid.uuid4().hex[:8],
            "name": (name or "").strip()[:40] or session["title"],
            "seconds": seconds,
            "ends": time.time() + seconds,
            "step": session["step"],
        }
        # finished timers make room
        session["timers"] = [t for t in timers if not t.get("done")] + [timer]
        self._cancel[timer["id"]] = async_call_later(self.hass, seconds, partial(self._finished_at, timer["id"]))
        self._changed()
        return timer

    def _timer(self, timer_id: str) -> tuple[dict[str, Any], dict[str, Any]] | tuple[None, None]:
        return next(((d, t) for d in self.dishes for t in d["timers"] if t["id"] == timer_id), (None, None))

    @callback
    def cancel_timer(self, timer_id: str) -> bool:
        session, timer = self._timer(timer_id)
        if session is not None:
            session["timers"] = [t for t in session["timers"] if t is not timer]
        if cancel := self._cancel.pop(timer_id, None):
            cancel()
        if self.dishes:
            self._changed()
        return session is not None

    @callback
    def _finished_at(self, timer_id: str, _now: Any) -> None:
        self._finish(timer_id)

    def _called(self, session: dict[str, Any], timer: dict[str, Any]) -> str:
        """The name of a timer – with its dish when several are cooked."""
        if len(self.dishes) < 2 or timer["name"] == session["title"]:
            return timer["name"]
        return f"{timer['name']} ({session['title']})"

    @callback
    def _finish(self, timer_id: str) -> None:
        self._cancel.pop(timer_id, None)
        session, timer = self._timer(timer_id)
        if session is None or timer is None:
            return
        timer["done"] = True
        from .voice import timer_done_text  # noqa: PLC0415

        late = round(time.time() - timer["ends"])
        self.hass.bus.async_fire(
            EVENT_TIMER,
            {
                "name": timer["name"], "recipe": session["title"], "message": timer_done_text(self.hass, self._called(session, timer)),
                **({"late": late} if late > 60 else {}),  # 7.49: it ended while Home Assistant was restarting
            },
        )
        self._changed()

    # ----- 7.51 (#505): a thermometer inside the food -----

    def _probe_value(self, probe: dict[str, Any]) -> tuple[float | None, float | None]:
        """(°C, seconds since the sensor last reported) – (None, …) while it says nothing."""
        state = self.hass.states.get(probe["entity_id"])
        if state is None:
            return None, None
        quiet = max(0.0, time.time() - state.last_reported.timestamp())
        try:
            value = float(state.state)
        except ValueError:  # unknown, unavailable
            return None, quiet
        if state.attributes.get("unit_of_measurement") == UnitOfTemperature.FAHRENHEIT:
            value = TemperatureConverter.convert(value, UnitOfTemperature.FAHRENHEIT, UnitOfTemperature.CELSIUS)
        return (round(value, 1), quiet) if math.isfinite(value) else (None, quiet)

    def _probe_state(self, session: dict[str, Any]) -> dict[str, Any]:
        probe = session["probe"]
        value, quiet = self._probe_value(probe)
        state = self.hass.states.get(probe["entity_id"])
        return {
            "session": session["id"], "dish": session["title"], "entity_id": probe["entity_id"],
            "name": state.name if state else probe["entity_id"], "target": probe["target"],
            **({"now": value, "to_go": round(max(0.0, probe["target"] - value), 1)} if value is not None else {"lost": True}),
            **({"quiet": round(quiet / 60)} if value is not None and quiet is not None and quiet > PROBE_QUIET else {}),
            **({"reached": True} if probe.get("reached") else {}),
        }

    @callback
    def set_probe(self, entity_id: str | None, target: float | None, dish_id: str | None = None) -> dict[str, Any] | None:
        """Watch a temperature sensor for a dish (None ends it). Larder only reads it."""
        session = self.dish(dish_id)
        if session is None:
            return None
        if entity_id and target:
            session["probe"] = {"entity_id": entity_id, "target": round(float(target), 1)}
        else:
            session.pop("probe", None)
        self._watch_probes()
        if session.get("probe"):
            self._check_probe(session)
        self._changed()
        return self.state(dish_id)

    @callback
    def _watch_probes(self) -> None:
        if self._unprobe:
            self._unprobe()
            self._unprobe = None
        entities = sorted({d["probe"]["entity_id"] for d in self.dishes if d.get("probe")})
        if not entities:
            return
        stops = [async_track_state_change_event(self.hass, entities, self._probe_changed), async_track_time_interval(self.hass, self._probe_changed, PROBE_EVERY)]

        def stop() -> None:
            for cancel in stops:
                cancel()

        self._unprobe = stop

    @callback
    def _probe_changed(self, _event: Any) -> None:
        said = [self._check_probe(d) for d in self.dishes if d.get("probe")]
        if any(said):
            self._changed()  # also into the file
            return
        state = self.state()
        for listener in list(self._listeners):
            listener(state)

    @callback
    def _check_probe(self, session: dict[str, Any]) -> bool:
        """Reached, or lost for minutes: said once, with the event of the cooking timers."""
        from .voice import core_text  # noqa: PLC0415

        probe = session["probe"]
        value, _quiet = self._probe_value(probe)
        if value is None:
            since = probe.setdefault("lost_since", time.time())
            if probe.get("lost") or time.time() - since < PROBE_LOST:
                return False
            probe["lost"] = True
            self._fire_core(session, core_text(self.hass, session["title"], None), None)
            return True
        back = probe.pop("lost_since", None) is not None
        probe.pop("lost", None)
        if value < probe["target"] or probe.get("reached"):
            return back
        probe["reached"] = True
        self._fire_core(session, core_text(self.hass, session["title"], value), value)
        return True

    @callback
    def _fire_core(self, session: dict[str, Any], message: str, value: float | None) -> None:
        # the event of the timers, so that the blueprint a household has already says it
        core = {"entity_id": session["probe"]["entity_id"], "target": session["probe"]["target"], "temperature": value, "lost": value is None}
        self.hass.bus.async_fire(EVENT_TIMER, {"name": session["title"], "recipe": session["title"], "message": message, "core": core})

    def timers_left(self) -> list[tuple[str, int]]:
        now = time.time()
        first = self.session
        ordered = [first, *(d for d in self.dishes if d is not first)] if first else []
        return [(self._called(d, t), max(0, round(t["ends"] - now))) for d in ordered for t in d["timers"] if not t.get("done")]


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
        vol.Optional("add", default=False): bool,  # 7.50 (#504): beside what is cooked now
        vol.Optional("scale"): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0.1, max=10))),  # 7.51 (#505): another baking tin
        vol.Optional("tin"): vol.All(str, vol.Length(max=60)),
        vol.Optional("choices"): CHOICES,  # 7.59 (#513)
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
    state = await get_cooking(hass).async_start(recipe, msg.get("servings"), user, msg["add"], msg.get("scale"), msg.get("tin"), msg.get("choices"))
    if state is None:
        connection.send_error(msg["id"], "too_many", "too many dishes at once")
        return
    connection.send_result(msg["id"], state)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/cooking_step",
        vol.Optional("step"): vol.All(vol.Coerce(int), vol.Range(min=0, max=500)),
        vol.Optional("move", default=0): vol.All(vol.Coerce(int), vol.Range(min=-1, max=1)),
        vol.Optional("session"): str,
    }
)
@callback
def ws_cooking_step(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], get_cooking(hass).go(msg.get("step"), msg["move"], msg.get("session")))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/cooking_timer",
        vol.Optional("seconds"): vol.All(vol.Coerce(int), vol.Range(min=10, max=MAX_SECONDS)),
        vol.Optional("name"): vol.All(str, vol.Length(max=40)),
        vol.Optional("cancel"): str,
        vol.Optional("session"): str,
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
    connection.send_result(msg["id"], {"timer": mode.start_timer(msg["seconds"], msg.get("name"), msg.get("session"))})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/cooking_tick",
        vol.Required("kind"): vol.In(["lines", "steps"]),
        vol.Required("index"): vol.All(vol.Coerce(int), vol.Range(min=0, max=500)),
        vol.Required("done"): bool,
        vol.Optional("session"): str,
    }
)
@callback
def ws_cooking_tick(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """7.50 (#504): an ingredient or a step is done."""
    connection.send_result(msg["id"], get_cooking(hass).tick(msg["kind"], msg["index"], msg["done"], msg.get("session")))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/cooking_switch", vol.Required("session"): str})
@callback
def ws_cooking_switch(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """7.50 (#504): show another dish that is being cooked."""
    connection.send_result(msg["id"], get_cooking(hass).switch(msg["session"]))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/cooking_heat",
        vol.Required("step"): vol.All(vol.Coerce(int), vol.Range(min=0, max=500)),
        vol.Optional("session"): str,
    }
)
@websocket_api.async_response
async def ws_cooking_heat(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """7.17 (#415): run the script of the equipment a step names – with the rights of the person who tapped."""
    from .recipe_book import async_get_recipe_book  # noqa: PLC0415

    session = get_cooking(hass).dish(msg.get("session")) or {}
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


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/cooking_stop", vol.Optional("session"): str})
@callback
def ws_cooking_stop(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    mode = get_cooking(hass)
    mode.stop(dish_id=msg.get("session"))
    connection.send_result(msg["id"], mode.state() if msg.get("session") else None)  # what is left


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


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/core_temperatures"})
@callback
def ws_core_temperatures(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """7.51 (#505): the table with its sources."""
    connection.send_result(msg["id"], core_table())


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/cooking_probe",
        vol.Optional("entity_id"): vol.Any(None, vol.All(str, vol.Match(r"^sensor\.[a-z0-9_]+$"))),  # None: no thermometer any more
        vol.Optional("target"): vol.All(vol.Coerce(float), vol.Range(min=CORE_MIN, max=CORE_MAX)),  # °C
        vol.Optional("session"): str,
    }
)
@callback
def ws_cooking_probe(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """7.51 (#505): a temperature sensor of Home Assistant for a dish – only read, never controlled."""
    entity_id = msg.get("entity_id")
    if entity_id:
        state = hass.states.get(entity_id)
        units = (UnitOfTemperature.CELSIUS, UnitOfTemperature.FAHRENHEIT)
        if state is None or not connection.user.permissions.check_entity(entity_id, POLICY_READ) or state.attributes.get("unit_of_measurement") not in units:
            connection.send_error(msg["id"], "not_found", "no temperature sensor")
            return
        if msg.get("target") is None:
            connection.send_error(msg["id"], "invalid_format", "target missing")
            return
    connection.send_result(msg["id"], get_cooking(hass).set_probe(entity_id, msg.get("target"), msg.get("session")))


def async_setup_cooking_mode(hass: HomeAssistant) -> None:
    for command in (ws_cooking_start, ws_cooking_step, ws_cooking_timer, ws_cooking_heat, ws_cooking_stop, ws_cooking_subscribe, ws_cooking_tick, ws_cooking_switch, ws_cooking_probe, ws_core_temperatures):
        websocket_api.async_register_command(hass, command)
