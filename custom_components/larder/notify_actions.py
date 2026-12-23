"""Buttons in push notifications (5.2, #127): act on an expiring entry without opening the app.

The daily summary (blueprint, *one push per entry*) adds to each entry the buttons Used up · Thrown away ·
+2 days · On the list. The Home Assistant app reports a tap as the event `mobile_app_notification_action`
with the action `LARDER_<WHAT>_<container ID>`; Larder carries it out here:

* **Used up / Thrown away:** a pack is one less (the last one empties it), a container or bag is emptied,
  with the answer in the history.
* **+2 days:** the best-before date two days later.
* **On the list:** the product onto its shopping list (with brand and package, remembered for "bought").
* **Undo** (7.23, #440): `LARDER_UNDO_<undo_id>` takes a booking back – for the person who booked it or an administrator.
  The app names the person of the phone with the event. `larder.take`, `larder.cooked` and the event below answer with
  `undo_action`, ready to be put into the `actions` of a push.
"""

from __future__ import annotations

from datetime import timedelta
import logging
import re
from typing import Any

from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util

from .const import DOMAIN, PACK_KINDS, pick
from .devices import entry_of
from .journal import async_get_journal, journal_scope, undo_id_of

_LOGGER = logging.getLogger(__name__)

PREFIX = "LARDER_"
WHATS = ("EATEN", "THROWN", "PLUS2", "SHOP", "FREEZE")
ACTION_RE = re.compile(rf"^{PREFIX}({'|'.join(WHATS)})_(.+)$")
UNDO_RE = re.compile(rf"^{PREFIX}UNDO_([0-9a-f]{{6,64}})$")
DATA_UNSUB = "notify_actions_unsub"
EVENT_DONE = f"{DOMAIN}_notification_action_done"
EXTEND_DAYS = 2

TITLES = {
    "de": {"EATEN": "Verbraucht", "THROWN": "Weggeworfen", "PLUS2": "MHD +2 Tage", "SHOP": "Auf die Liste", "FREEZE": "🧊 Einfrieren"},
    "en": {"EATEN": "Used up", "THROWN": "Thrown away", "PLUS2": "Best-before +2 days", "SHOP": "On the list", "FREEZE": "🧊 Freeze"},
    "fr": {"EATEN": "Consommé", "THROWN": "Jeté", "PLUS2": "Date +2 jours", "SHOP": "Sur la liste", "FREEZE": "🧊 Congeler"},
    "nl": {"EATEN": "Op", "THROWN": "Weggegooid", "PLUS2": "THT +2 dagen", "SHOP": "Op de lijst", "FREEZE": "🧊 Invriezen"},
}


UNDO_TITLES = {"de": "↩ Rückgängig", "en": "↩ Undo", "fr": "↩ Annuler", "nl": "↩ Ongedaan maken"}


def undo_action(hass: HomeAssistant, undo_id: str) -> dict[str, str]:
    """The button for a push that confirms a booking."""
    return {"action": f"{PREFIX}UNDO_{undo_id}", "title": pick(UNDO_TITLES, hass.config.language)}


async def async_undo_from_push(hass: HomeAssistant, undo_id: str, user_id: str | None) -> dict[str, Any]:
    """Undo for the one who booked it or an administrator; the answer says why it did not work."""
    journal = await async_get_journal(hass)
    await journal.async_flush()
    records = journal.booking(undo_id)
    user = await hass.auth.async_get_user(user_id) if user_id else None
    result: dict[str, Any] = {"what": "UNDO", "action": f"{PREFIX}UNDO_{undo_id}", "undo_id": undo_id, "undone": False}
    if not records:
        return {**result, "reason": "not_found"}
    result["content"] = ", ".join(dict.fromkeys(r["content"] for r in records))
    if user is None or not (user.is_admin or all(r.get("user_id") == user.id for r in records)):
        return {**result, "reason": "not_allowed"}
    if all(r.get("undone") for r in records):
        return {**result, "reason": "already_undone"}
    try:
        await journal.async_undo_booking(undo_id)
    except HomeAssistantError:
        return {**result, "reason": "changed"}
    return {**result, "undone": True}


def item_actions(item: dict[str, Any], language: str) -> list[dict[str, str]]:
    """The buttons for one expiring entry (not for vouchers); used up first (Android shows only three)."""
    if item.get("kind") == "voucher" or not item.get("cc"):
        return []
    titles = pick(TITLES, language)
    if item.get("use_by") and (item.get("days_left") or 0) < 0:
        # 6.25 (#250): past its use-by date – no "+2 days", no freezing: thrown away (or used up)
        whats = ["THROWN", "EATEN"]
        return [{"action": f"{PREFIX}{what}_{item['cc']}", "title": titles[what]} for what in whats]
    if item.get("freezable"):
        # 6.5 (#179): freeze instead of throwing away – right after "used up" (Android shows only three)
        whats = ["EATEN", "FREEZE", "THROWN", "PLUS2"] + (["SHOP"] if item.get("content") else [])
        return [{"action": f"{PREFIX}{what}_{item['cc']}", "title": titles[what]} for what in whats]
    whats = ["EATEN", "THROWN", "PLUS2"] + (["SHOP"] if item.get("content") else [])
    return [{"action": f"{PREFIX}{what}_{item['cc']}", "title": titles[what]} for what in whats]


def parse_action(action: Any) -> tuple[str, str] | None:
    match = ACTION_RE.match(str(action or ""))
    return (match.group(1), match.group(2)) if match else None


def _entity(hass: HomeAssistant, platform: str, cc: str, key: str) -> str | None:
    return er.async_get(hass).async_get_entity_id(platform, DOMAIN, f"{cc}_{key}")


async def async_run_action(hass: HomeAssistant, what: str, cc: str) -> dict[str, Any]:
    """Carry out one button of a notification; raises HomeAssistantError if the entry is gone."""
    from .entity import kind_of  # noqa: PLC0415
    from .history import async_get_history  # noqa: PLC0415
    from .stock import async_shop_product, async_take_one  # noqa: PLC0415

    entry = entry_of(hass, cc)
    if entry is None:
        raise HomeAssistantError(translation_domain=DOMAIN, translation_key="move_invalid")
    content_id = _entity(hass, "text", cc, "content")
    state = hass.states.get(content_id) if content_id else None
    content = (state.state if state and state.state not in ("unknown", "unavailable") else "").strip()
    kind = kind_of(entry)
    if what in ("EATEN", "THROWN"):
        outcome = "eaten" if what == "EATEN" else "thrown"
        if kind in PACK_KINDS:
            return {"what": what, "content": content, **(await async_take_one(hass, cc, outcome))}
        button = _entity(hass, "button", cc, "empty_container")
        if not button:
            raise HomeAssistantError(translation_domain=DOMAIN, translation_key="move_invalid")
        history = await async_get_history(hass)
        history.set_pending(cc, outcome)
        try:
            await hass.services.async_call("button", "press", {"entity_id": button}, blocking=True)
        finally:
            history.pop_pending(cc)
        return {"what": what, "content": content}
    if what == "FREEZE":
        from .freezing import async_freeze  # noqa: PLC0415

        return await async_freeze(hass, cc)
    if what == "PLUS2":
        date_id = _entity(hass, "date", cc, "best_before")
        date_state = hass.states.get(date_id) if date_id else None
        try:
            base = dt_util.parse_date(date_state.state) if date_state else None
        except ValueError:
            base = None
        base = base or dt_util.now().date()
        new = base + timedelta(days=EXTEND_DAYS)
        await hass.services.async_call("date", "set_value", {"entity_id": date_id, "date": new.isoformat()}, blocking=True)
        return {"what": what, "content": content, "best_before": new.isoformat()}
    if not content:
        raise HomeAssistantError(translation_domain=DOMAIN, translation_key="move_invalid")
    added, text = await async_shop_product(hass, content)
    return {"what": what, "content": content, "added": added, "item": text}


@callback
def async_setup_notify_actions(hass: HomeAssistant) -> None:
    """Listen once for taps on Larder's buttons in notifications."""
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get(DATA_UNSUB):
        return

    async def handle(event: Event) -> None:
        if undo := UNDO_RE.match(str(event.data.get("action") or "")):
            result = await async_undo_from_push(hass, undo.group(1), event.context.user_id)
            hass.bus.async_fire(EVENT_DONE, {**result, "user_id": event.context.user_id})
            return
        parsed = parse_action(event.data.get("action"))
        if parsed is None:
            return
        what, cc = parsed
        try:
            # 7.23 (#440): booked by the person of the phone, so it can be undone from the next push
            with journal_scope(user_id=event.context.user_id) as scope:
                result = await async_run_action(hass, what, cc)
            if what in ("EATEN", "THROWN") and (undo_id := undo_id_of(await (await async_get_journal(hass)).async_flush(scope["group"]))):
                result = {**result, "undo_id": undo_id, "undo_action": undo_action(hass, undo_id)}
        except HomeAssistantError:
            _LOGGER.debug("Notification action %s for %s not possible", what, cc, exc_info=True)
            return
        hass.bus.async_fire(EVENT_DONE, {"cc": cc, **result})

    domain_data[DATA_UNSUB] = hass.bus.async_listen("mobile_app_notification_action", handle)
