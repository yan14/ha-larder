"""Bookings are not done twice (6.34, #333).

When the connection drops right after a tap on *Eaten* or *Put away*, the dashboard does not know whether the booking
arrived. It sends the same booking again with the same `request_id` when the user taps again. Larder remembers the
answers of the last bookings for a few minutes: a repeated request gets the first answer again instead of a second
booking. A request that is still running is answered when it is done.

Applied with `@idempotent` between `websocket_command` (whose schema takes `vol.Optional("request_id"): REQUEST_ID`)
and `async_response`. Only the answer of a successful booking is kept; an error may be retried.

Kept in memory: after a restart of Home Assistant the list is empty – a booking cut off by the restart itself is rare
(the call fails before it reaches Larder in nearly every case).
"""

from __future__ import annotations

import asyncio
from collections import OrderedDict
from collections.abc import Callable
import functools
import time
from typing import Any

import voluptuous as vol

from homeassistant.core import HomeAssistant, callback

from .const import DOMAIN

REQUEST_ID = vol.All(str, vol.Length(min=1, max=64))
KEEP_SECONDS = 600
KEEP_MAX = 300
DATA_REQUESTS = "requests"


class _Remember:
    """The connection for the handler: forwards everything, remembers the result."""

    def __init__(self, connection: Any, done: Callable[[Any], None]) -> None:
        self._connection = connection
        self._done = done

    def send_result(self, msg_id: int, result: Any = None) -> None:
        self._done(result)
        self._connection.send_result(msg_id, result)

    def __getattr__(self, name: str) -> Any:
        return getattr(self._connection, name)


def _store(hass: HomeAssistant) -> OrderedDict[tuple[str, str], tuple[float, Any]]:
    data = hass.data.setdefault(DOMAIN, {})
    store = data.get(DATA_REQUESTS)
    if store is None:
        store = data[DATA_REQUESTS] = OrderedDict()
    now = time.monotonic()
    while store and (len(store) > KEEP_MAX or now - next(iter(store.values()))[0] > KEEP_SECONDS):
        store.popitem(last=False)
    return store


def idempotent(handler: Callable[..., None]) -> Callable[..., None]:
    """A WebSocket booking with `request_id` runs once; repeats get the same answer."""

    @functools.wraps(handler)
    @callback
    def wrapper(hass: HomeAssistant, connection: Any, msg: dict[str, Any]) -> None:
        request_id = msg.get("request_id")
        if not request_id:
            handler(hass, connection, msg)
            return
        user = getattr(connection, "user", None)
        key = (user.id if user is not None else "", request_id)
        store = _store(hass)
        if key in store:
            _when, answer = store[key]
            if isinstance(answer, asyncio.Future):

                async def later() -> None:
                    try:
                        result = await asyncio.wait_for(asyncio.shield(answer), 60)
                    except Exception:  # noqa: BLE001 - the first one failed: this one may try again
                        handler(hass, connection, msg)
                        return
                    connection.send_result(msg["id"], result)

                hass.async_create_task(later())
            else:
                connection.send_result(msg["id"], answer)
            return
        pending: asyncio.Future = hass.loop.create_future()
        store[key] = (time.monotonic(), pending)

        def done(result: Any) -> None:
            store[key] = (time.monotonic(), result)
            if not pending.done():
                pending.set_result(result)

        def failed(_result: Any = None) -> None:
            if store.get(key, (0, None))[1] is pending:
                store.pop(key, None)
            if not pending.done():
                pending.set_exception(RuntimeError("failed"))
                pending.exception()  # retrieved: no "never retrieved" warning

        remember = _Remember(connection, done)
        original_error = connection.send_error

        def send_error(*args: Any, **kwargs: Any) -> None:
            failed()
            original_error(*args, **kwargs)

        def handle_exception(*args: Any, **kwargs: Any) -> None:
            failed()
            original_exception(*args, **kwargs)

        original_exception = connection.async_handle_exception
        remember.send_error = send_error  # type: ignore[attr-defined]
        remember.async_handle_exception = handle_exception  # type: ignore[attr-defined]
        handler(hass, remember, msg)

    return wrapper
