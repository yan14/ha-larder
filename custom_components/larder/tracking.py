"""7.24.1: one listener for all entries instead of one per entry.

Every container and pack is a config entry of its own. A listener per entry that looks at every state or device makes
the start of Home Assistant slower with the square (or worse) of their number. Here one listener finds the entry an
event belongs to and only calls that one.
"""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

from homeassistant.const import EVENT_STATE_CHANGED
from homeassistant.core import CALLBACK_TYPE, Event, HomeAssistant, callback
from homeassistant.helpers import area_registry as ar, device_registry as dr, entity_registry as er

from .const import DOMAIN, larder_id

DATA_TRACKING = "tracking"


@callback
def track_domains(hass: HomeAssistant, domains: tuple[str, ...], action: Callable[[Event], Any]) -> CALLBACK_TYPE:
    """Call `action` for every state change in these domains.

    `async_track_state_change_filtered` registers all entities of a domain again for each new one – at the start that
    is a lot of work for nothing.
    """
    prefixes = tuple(f"{domain}." for domain in domains)

    @callback
    def wanted(data: Any) -> bool:
        return data["entity_id"].startswith(prefixes)

    return hass.bus.async_listen(EVENT_STATE_CHANGED, action, event_filter=wanted)


class _Tracking:
    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self.dates: dict[str, list[Callable[[], None]]] = {}
        self.places: dict[str, list[Callable[[Event], None]]] = {}
        self.unsubs: list[CALLBACK_TYPE] = []

    @callback
    def start(self) -> None:
        if self.unsubs:
            return
        bus = self.hass.bus
        self.unsubs = [
            track_domains(self.hass, ("date",), self._date_changed),
            bus.async_listen(dr.EVENT_DEVICE_REGISTRY_UPDATED, self._device_updated),
            bus.async_listen(ar.EVENT_AREA_REGISTRY_UPDATED, self._area_updated),
        ]

    @callback
    def add(self, table: dict[str, list[Any]], cc: str, action: Any) -> CALLBACK_TYPE:
        table.setdefault(cc, []).append(action)
        self.start()

        @callback
        def remove() -> None:
            actions = table.get(cc) or []
            if action in actions:
                actions.remove(action)
            if not actions:
                table.pop(cc, None)
            if not self.dates and not self.places:
                for unsub in self.unsubs:
                    unsub()
                self.unsubs = []

        return remove

    @callback
    def _date_changed(self, event: Event) -> None:
        entity = er.async_get(self.hass).async_get(event.data["entity_id"])
        if entity is None or entity.platform != DOMAIN or not entity.unique_id.endswith("_best_before"):
            return
        for action in list(self.dates.get(entity.unique_id.removesuffix("_best_before"), ())):
            action()

    @callback
    def _device_updated(self, event: Event) -> None:
        device = dr.async_get(self.hass).async_get(event.data.get("device_id") or "")
        if device is not None and (cc := larder_id(device)):
            for action in list(self.places.get(cc, ())):
                action(event)

    @callback
    def _area_updated(self, event: Event) -> None:
        for actions in list(self.places.values()):
            for action in list(actions):
                action(event)


def _tracking(hass: HomeAssistant) -> _Tracking:
    data = hass.data.setdefault(DOMAIN, {})
    if DATA_TRACKING not in data:
        data[DATA_TRACKING] = _Tracking(hass)
    return data[DATA_TRACKING]


@callback
def track_date(hass: HomeAssistant, cc: str, action: Callable[[], None]) -> CALLBACK_TYPE:
    """The best-before date of this entry changed."""
    tracking = _tracking(hass)
    return tracking.add(tracking.dates, cc, action)


@callback
def track_place(hass: HomeAssistant, cc: str, action: Callable[[Event], None]) -> CALLBACK_TYPE:
    """The device of this entry or any area changed."""
    tracking = _tracking(hass)
    return tracking.add(tracking.places, cc, action)
