"""What happens to the stock, for automations (7.17, Block 102).

* **Events** (#414): `larder_put_away` (something new in the stock), `larder_cooked` (a dish was cooked) and
  `larder_shopping_done` (together.py). They carry what an automation needs, no templates over entities.
* **Device triggers** (#413, device_trigger.py): *filled*, *emptied* and *opened* come from here.

Both hang on the journal: it already sees every change, puts what belongs together into one booking and knows a move
from a take. Undoing a booking fires nothing.
"""

from __future__ import annotations

from typing import Any

from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers.dispatcher import async_dispatcher_send

from .const import DOMAIN, KIND_CONTAINER, KIND_VOUCHER
from .entries import entity_id_of
from .event_texts import put_away_text

EVENT_PUT_AWAY = f"{DOMAIN}_put_away"
EVENT_COOKED = f"{DOMAIN}_cooked"
FILLED, EMPTIED, OPENED = "filled", "emptied", "opened"


def signal_for(device_id: str) -> str:
    return f"{DOMAIN}_happened_{device_id}"


def happened(part: dict[str, Any], kind: str | None) -> list[str]:
    """filled, emptied, opened – what a change means for one entry (`kind`: of the whole booking)."""
    before, after = part["before"] or {}, part["after"] or {}
    had, has = bool(before.get("content")), bool(after.get("content"))
    container = (after or before).get("kind") == KIND_CONTAINER
    out = []
    if container and has and (not had or before["content"].casefold() != after["content"].casefold()):
        out.append(FILLED)
    # a pack that only moved (or joined another one) or was a mistake is not used up
    if had and not has and (container or kind not in ("moved", "removed")):
        out.append(EMPTIED)
    opened = bool((after.get("product") or {}).get("opened")) and not (before.get("product") or {}).get("opened")
    # opening one of several packs makes an entry of its own: the pack it came from was opened too
    if (had and has and opened) or (had and kind == "opened"):
        out.append(OPENED)
    return out


def _area_name(hass: HomeAssistant, area_id: str | None) -> str | None:
    area = ar.async_get(hass).async_get_area(area_id) if area_id else None
    return area.name if area else None


@callback
def async_tell(hass: HomeAssistant, parts: list[dict[str, Any]], pending: dict[str, Any], records: list[dict[str, Any]]) -> None:
    """From the journal, after a booking: the triggers of each entry, and `larder_put_away`."""
    from .low_alert import async_low_alerts_booked  # noqa: PLC0415 - avoids an import cycle

    async_low_alerts_booked(hass, parts)  # 7.55 (#509): also after an undo
    if pending.get("kind") == "undo":
        return
    from .lending import async_lending_booked  # noqa: PLC0415 - avoids an import cycle

    async_lending_booked(hass, parts)  # 7.60 (#514): filled again – it is back
    from .household import leisure_area_ids  # noqa: PLC0415
    from .journal import _count  # noqa: PLC0415 - avoids an import cycle
    from .label_print import async_label_new  # noqa: PLC0415

    by_cc = {p["cc"]: r for r in records for p in r["parts"]}
    leisure: set[str] | None = None
    for part in parts:
        before, after = part["before"] or {}, part["after"] or {}
        record = by_cc.get(part["cc"]) or {}
        kind = record.get("kind") or pending.get("kind")
        snap = after if after.get("content") else before
        device_id = snap.get("device_id") or before.get("device_id")
        if not snap.get("content") or not device_id:
            continue
        date_id = entity_id_of(hass, "date", part["cc"], "best_before")
        date_state = hass.states.get(date_id) if date_id else None
        # 7.47: for something new the date is set last, after the journal looked
        best_before = date_state.state if date_state is not None and date_state.state not in (STATE_UNKNOWN, STATE_UNAVAILABLE) else None
        details = {
            "product": snap["content"],
            "device_id": device_id,
            "name": snap.get("name"),
            "area_id": snap.get("area_id"),
            "area": _area_name(hass, snap.get("area_id")),
            "compartment": snap.get("compartment") or None,
            "best_before": best_before or snap.get("best_before"),
        }
        for what in happened(part, kind):
            async_dispatcher_send(hass, signal_for(device_id), what, details)
        more = _count(after) - _count(before)
        if kind == "added" and more > 0 and (before.get("content") or "").casefold() != snap["content"].casefold():
            async_label_new(hass, part["cc"], record.get("user_id"), snap.get("kind"), snap.get("area_id"))  # 7.44 (#268)
        if kind == "added" and more > 0 and snap.get("kind") != KIND_VOUCHER:
            leisure = leisure_area_ids(hass) if leisure is None else leisure
            in_leisure = snap.get("area_id") in leisure
            row = {"product": snap["content"], "count": more, "leisure": in_leisure, "date_entity": date_id, **{k: details[k] for k in ("area_id", "area", "best_before")}}
            hass.bus.async_fire(
                EVENT_PUT_AWAY,
                {
                    **details,
                    "kind": snap.get("kind"),
                    "brand": (snap.get("product") or {}).get("brand"),
                    "count": more,
                    "who": record.get("user"),
                    "user_id": record.get("user_id"),
                    "leisure": in_leisure,  # an announcement may want to leave these out
                    **put_away_text(hass, row),  # 7.47 (#500)
                },
            )


@callback
def async_fire_cooked(
    hass: HomeAssistant, recipe: str | None, recipe_id: str | None, servings: int | None, who: str | None, user_id: str | None,
    result: dict[str, Any] | None = None,
) -> None:
    hass.bus.async_fire(
        EVENT_COOKED,
        {
            "recipe": recipe,
            "recipe_id": recipe_id,
            "servings": int(servings) if servings else None,
            "who": who,
            "user_id": user_id,
            "emptied": int((result or {}).get("emptied") or 0),
            **{k: result[k] for k in ("undo_id", "undo_action") if (result or {}).get(k)},  # 7.23 (#440)
        },
    )
