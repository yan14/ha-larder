"""⏰ The daily reminder without a blueprint (7.63, #517).

A person chooses a phone and a time in Larder; every day at that time the phone gets what expires soon – the same text
and buttons as the blueprint *daily summary*, which stays as it is for everything beyond that (speakers, motion sensors,
recipe ideas). Nothing expires: no message. Larder names automations made from that blueprint, so nobody gets both
without knowing. Was Home Assistant off at the time, the message comes when it is back, up to three hours later.
"""

from __future__ import annotations

from datetime import datetime, time, timedelta
import logging
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.event import async_track_time_change
from homeassistant.helpers.start import async_at_started
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DOMAIN, SERVICE_GET_EXPIRING, pick
from .holiday import is_away
from .journal import journal_user
from .low_alert import MAX_PHONES, PHONE
from .singleton import async_singleton
from .storage_guard import load_guarded

_LOGGER = logging.getLogger(__name__)

STORAGE_KEY = f"{DOMAIN}.daily_reminder"
DATA = "daily_reminder"
BLUEPRINT = "expiry_notification.yaml"
LATE = timedelta(hours=3)

_TEXT = {
    "de": {"title": "🥫 Larder", "nothing": "Heute läuft nichts bald ab. An solchen Tagen kommt keine Erinnerung."},
    "en": {"title": "🥫 Larder", "nothing": "Nothing expires soon. On days like this there is no reminder."},
    "fr": {"title": "🥫 Larder", "nothing": "Rien n'expire bientôt. Ces jours-là, il n'y a pas de rappel."},
    "nl": {"title": "🥫 Larder", "nothing": "Er verloopt binnenkort niets. Op zulke dagen komt er geen herinnering."},
}


def _clock(value: Any) -> time:
    try:
        return time.fromisoformat(str(value)).replace(second=0, microsecond=0, tzinfo=None)
    except ValueError as err:
        raise vol.Invalid("not a time") from err


def _today() -> str:
    return dt_util.now().date().isoformat()


class DailyReminder:
    """Which phone is reminded when, and on which day it was last."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._store: Store[dict[str, Any]] = Store(hass, 1, STORAGE_KEY)
        self.phones: dict[str, dict[str, str]] = {}  # notify.mobile_app_… → {time, last}
        self._unsubs: list[Any] = []

    async def async_load(self) -> None:
        load_guarded(await self._store.async_load(), self._load_data, DATA)

    def _load_data(self, data: dict[str, Any]) -> None:
        for phone, info in (data.get("phones") or {}).items():
            try:
                at = _clock(info["time"])
            except (KeyError, TypeError, vol.Invalid):
                continue
            self.phones[str(phone)] = {"time": at.strftime("%H:%M"), "last": str(info.get("last") or "")}

    async def async_write(self) -> None:
        await self._store.async_save({"phones": self.phones})

    async def async_set(self, phone: str, at: time | None) -> None:
        if at is None:
            self.phones.pop(phone, None)
        else:
            # the time is over for today: the first one comes tomorrow (also after a restart)
            over = dt_util.now().time().replace(tzinfo=None) >= at
            self.phones[phone] = {"time": at.strftime("%H:%M"), "last": _today() if over else ""}
        await self.async_write()
        self.async_plan()

    @callback
    def async_plan(self) -> None:
        """One listener per time of day."""
        self.async_stop()
        for clock in sorted({p["time"] for p in self.phones.values()}):
            at = _clock(clock)
            self._unsubs.append(async_track_time_change(self.hass, self._tick, hour=at.hour, minute=at.minute, second=0))

    @callback
    def async_stop(self) -> None:
        while self._unsubs:
            self._unsubs.pop()()

    async def _tick(self, _now: datetime) -> None:
        await self.async_send_due()

    async def async_send_due(self) -> int:
        """Send to the phones whose time has come today (at most `LATE` ago), once a day."""
        if is_away(self.hass):
            return 0  # 7.64 (#518): nobody is at home
        now, today = dt_util.now(), _today()
        due = [
            phone
            for phone, info in self.phones.items()
            if info["last"] != today and timedelta() <= now - now.replace(hour=int(info["time"][:2]), minute=int(info["time"][3:]), second=0, microsecond=0) <= LATE
        ]
        if not due:
            return 0
        for phone in due:
            self.phones[phone]["last"] = today
        await self.async_write()
        try:
            message = await async_message(self.hass)
        except Exception:  # noqa: BLE001 - must not stop the next day
            _LOGGER.warning("The daily reminder could not be put together", exc_info=True)
            return 0
        return sum([await async_send(self.hass, phone, message) for phone in due]) if message else 0


async def async_message(hass: HomeAssistant) -> dict[str, Any] | None:
    """Title, text and buttons like the blueprint; None when there is nothing to say."""
    result = await hass.services.async_call(DOMAIN, SERVICE_GET_EXPIRING, {}, blocking=True, return_response=True)
    if not (result["count"] or result["thaw"] or result["start"]):
        return None
    labels = result["labels"]
    actions = [
        *([{"action": "LARDER_THAWED", "title": labels["thawed"]}] if result["thaw"] else []),
        *([{"action": "LARDER_STARTED", "title": labels["started"]}] if result["start"] else []),
        {"action": "URI", "title": labels["recipes"], "uri": "/larder?view=recipes"},
        {"action": "URI", "title": labels["dashboard"], "uri": "/larder"},
    ]
    return {
        "title": pick(_TEXT, hass.config.language or "en")["title"],
        "message": result["summary"],
        "data": {"url": "/larder", "clickAction": "/larder", "tag": f"{DOMAIN}_daily", "actions": actions},
    }


async def async_send(hass: HomeAssistant, phone: str, message: dict[str, Any]) -> bool:
    service = phone.removeprefix("notify.")
    if not hass.services.has_service("notify", service):
        _LOGGER.debug("The phone %s is not there any more", phone)
        return False
    try:
        await hass.services.async_call("notify", service, message, blocking=True)
    except Exception as err:  # noqa: BLE001 - one phone must not keep the others from their message
        _LOGGER.warning("The daily reminder for %s could not be sent: %s", phone, err)
        return False
    return True


@callback
def blueprint_automations(hass: HomeAssistant) -> list[dict[str, Any]]:
    """Automations made from the blueprint *daily summary*: they send the same."""
    from homeassistant.components.automation import blueprint_in_automation  # noqa: PLC0415

    return [
        {"entity_id": state.entity_id, "name": state.name, "on": state.state == "on"}
        for state in hass.states.async_all("automation")
        if (blueprint_in_automation(hass, state.entity_id) or "").rsplit("/", 1)[-1] == BLUEPRINT
    ]


async def async_get_daily(hass: HomeAssistant) -> DailyReminder:
    async def create() -> DailyReminder:
        daily = DailyReminder(hass)
        await daily.async_load()
        return daily

    return await async_singleton(hass, DATA, create)


async def _answer(hass: HomeAssistant) -> dict[str, Any]:
    daily = await async_get_daily(hass)
    return {
        "reminders": [{"phone": phone, "time": info["time"]} for phone, info in sorted(daily.phones.items())],
        "automations": blueprint_automations(hass),
    }


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/daily_reminder"})
@websocket_api.async_response
@journal_user
async def ws_daily_reminder(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], await _answer(hass))


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/daily_reminder_set", vol.Required("phone"): PHONE, vol.Required("time"): vol.Any(None, vol.All(str, _clock))}
)
@websocket_api.async_response
@journal_user
async def ws_daily_reminder_set(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """For everyone in the household, like "Tell me when it runs low" (no time: off)."""
    daily = await async_get_daily(hass)
    if msg["time"] is not None and msg["phone"] not in daily.phones and len(daily.phones) >= MAX_PHONES:
        connection.send_error(msg["id"], "invalid_format", "too many phones")
        return
    await daily.async_set(msg["phone"], msg["time"])
    connection.send_result(msg["id"], await _answer(hass))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/daily_reminder_test", vol.Required("phone"): PHONE})
@websocket_api.async_response
@journal_user
async def ws_daily_reminder_test(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Right now, with what the next reminder would say."""
    text = pick(_TEXT, hass.config.language or "en")
    message = await async_message(hass)
    sent = await async_send(hass, msg["phone"], message or {"title": text["title"], "message": text["nothing"], "data": {"url": "/larder", "clickAction": "/larder"}})
    connection.send_result(msg["id"], {"sent": sent, "nothing": message is None})


async def async_setup_daily_reminder(hass: HomeAssistant) -> None:
    daily = await async_get_daily(hass)
    daily.async_plan()
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get("daily_reminder_ws"):
        return
    domain_data["daily_reminder_ws"] = True
    for command in (ws_daily_reminder, ws_daily_reminder_set, ws_daily_reminder_test):
        websocket_api.async_register_command(hass, command)

    async def started(_hass: HomeAssistant) -> None:
        await daily.async_send_due()

    async_at_started(hass, started)


@callback
def async_stop_daily_reminder(hass: HomeAssistant) -> None:
    if isinstance(daily := hass.data.get(DOMAIN, {}).get(DATA), DailyReminder):
        daily.async_stop()
