"""7.22 (Block 105): what something was taken for, why it was thrown away, which dish used it.

* #434 a booking of the journal gets a reason afterwards (one tap in the message after taking): `why` is a key, or
  "own" with the person's own words as the `note`. Never required; the feature "reasons" switches the question off.
* The reasons live next to the takes in the log (leisure_log.py, two years), so statistics and monthly report count them.
* #435 "Cooked" writes the dish as the note of its bookings – from there comes "used in".

Things in "Genuss / Hobby" are left out of statistics and report, as everywhere.
"""

from __future__ import annotations

from collections import Counter
from datetime import timedelta
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.util import dt as dt_util

from .const import DOMAIN, lang_code
from .journal import async_get_journal
from .request_ids import REQUEST_ID, idempotent

WHY_THROWN = ("mouldy", "too_much", "forgotten", "taste")
WHY_TAKEN = ("baking", "gift")
OWN = "own"
WHY = (*WHY_THROWN, *WHY_TAKEN, OWN)
TAKES = ("taken", "eaten", "thrown")
RECENT_MINUTES = 10  # without an id: the person's newest booking of the last minutes
MAX_RECENT = 5
TIP_AFTER = 3  # the same reason this often for one product
TIP_DAYS = 120

_TEXT = {
    "de": {"title": "🗒 Weggeworfen, weil", "mouldy": "verschimmelt", "too_much": "zu viel gekauft", "forgotten": "vergessen", "taste": "schmeckte nicht",
           "tip": lambda p, w, n: f"💡 {p}: {n}× {w}", "advice": {"mouldy": "kleiner kaufen oder einfrieren?", "too_much": "kleiner kaufen?", "forgotten": "weiter nach vorn stellen?", "taste": "etwas anderes kaufen?"}},
    "en": {"title": "🗒 Thrown away because", "mouldy": "mouldy", "too_much": "bought too much", "forgotten": "forgotten", "taste": "did not taste good",
           "tip": lambda p, w, n: f"💡 {p}: {n}× {w}", "advice": {"mouldy": "buy smaller or freeze?", "too_much": "buy smaller?", "forgotten": "put it further to the front?", "taste": "buy something else?"}},
    "fr": {"title": "🗒 Jeté parce que", "mouldy": "moisi", "too_much": "trop acheté", "forgotten": "oublié", "taste": "pas bon",
           "tip": lambda p, w, n: f"💡 {p} : {n}× {w}", "advice": {"mouldy": "acheter plus petit ou congeler ?", "too_much": "acheter plus petit ?", "forgotten": "ranger plus devant ?", "taste": "acheter autre chose ?"}},
    "nl": {"title": "🗒 Weggegooid omdat", "mouldy": "beschimmeld", "too_much": "te veel gekocht", "forgotten": "vergeten", "taste": "niet lekker",
           "tip": lambda p, w, n: f"💡 {p}: {n}× {w}", "advice": {"mouldy": "kleiner kopen of invriezen?", "too_much": "kleiner kopen?", "forgotten": "verder naar voren zetten?", "taste": "iets anders kopen?"}},
}


def summarize(entries: list[dict[str, Any]], leisure: set[str], since: str | None = None, until: str | None = None) -> dict[str, Any] | None:
    """The reasons between two days (ISO, both included): counts, and products where one keeps coming back.

    `tips` look further back than a short period: the same reason for a product `TIP_AFTER` times in `TIP_DAYS` days.
    """
    from .stock import product_key  # noqa: PLC0415 - avoids an import cycle

    last = until or dt_util.now().date().isoformat()
    tip_since = (dt_util.parse_date(last) - timedelta(days=TIP_DAYS)).isoformat()
    thrown: Counter[str] = Counter()
    taken: Counter[str] = Counter()
    own: Counter[str] = Counter()
    repeated: Counter[tuple[str, str]] = Counter()
    names: dict[str, str] = {}
    for entry in entries:
        why, day = entry.get("why"), entry["ts"][:10]
        if not why or entry.get("area_id") in leisure or day > last:
            continue
        key = product_key(entry["product"])
        if entry.get("outcome") == "thrown" and why in WHY_THROWN and day >= tip_since:
            repeated[(key, why)] += 1
            names[key] = entry["product"]
        if since and day < since:
            continue
        if why == OWN:
            own[(entry.get("note") or "").strip()] += 1
        elif entry.get("outcome") == "thrown":
            thrown[why] += 1
        else:
            taken[why] += 1
    tips = [{"product": names[key], "why": why, "n": n} for (key, why), n in repeated.most_common(5) if n >= TIP_AFTER]
    if not (thrown or taken or own or tips):
        return None
    return {
        "thrown": [{"why": w, "n": n} for w, n in thrown.most_common()],
        "taken": [{"why": w, "n": n} for w, n in taken.most_common()],
        "own": [{"text": w, "n": n} for w, n in own.most_common(5) if w],
        "tips": tips,
    }


async def async_reasons(hass: HomeAssistant, since: str | None = None, until: str | None = None) -> dict[str, Any] | None:
    from .household import leisure_area_ids  # noqa: PLC0415 - avoids an import cycle
    from .leisure_log import async_get_leisure_log  # noqa: PLC0415 - avoids an import cycle

    return summarize((await async_get_leisure_log(hass)).entries, leisure_area_ids(hass), since, until)


def report_lines(found: dict[str, Any] | None, language: str | None) -> list[str]:
    """For the monthly report: the most common reasons and the product that stands out."""
    if not found:
        return []
    t = _TEXT[lang_code(language)]
    lines = []
    if found["thrown"]:
        lines.append(f"{t['title']}: " + ", ".join(f"{t[r['why']]} {r['n']}×" for r in found["thrown"][:3]))
    if found["tips"]:
        tip = found["tips"][0]
        lines.append(f"{t['tip'](tip['product'], t[tip['why']], tip['n'])} – {t['advice'][tip['why']]}")
    return lines


def used_in(entries: list[dict[str, Any]], key: str) -> list[dict[str, Any]]:
    """#435: the dishes (and own mixes) a product went into, most often first: {"title", "n"}."""
    from .stock import product_key  # noqa: PLC0415 - avoids an import cycle

    dishes: Counter[str] = Counter()
    for entry in entries:
        note = (entry.get("note") or "").strip()
        if note and entry.get("outcome") in ("cooked", "transfer") and product_key(entry["product"]) == key and product_key(note) != key:
            dishes[note] += 1
    return [{"title": title, "n": n} for title, n in dishes.most_common(8)]


# ---------- WebSocket ----------


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/take_why",
        vol.Optional("request_id"): REQUEST_ID,
        vol.Optional("record_id"): vol.All(str, vol.Length(min=1, max=64)),
        vol.Optional("device_id"): str,
        vol.Required("why"): vol.Any(None, vol.In(WHY)),
        vol.Optional("note"): vol.All(str, vol.Length(max=120)),  # with "own"
    }
)
@idempotent
@websocket_api.async_response
async def ws_take_why(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """The reason of a booking: by its id (from the journal), else the person's newest take of the last minutes."""
    from .leisure_log import async_get_leisure_log  # noqa: PLC0415 - avoids an import cycle
    from .stock import _cc_of  # noqa: PLC0415 - avoids an import cycle

    user = connection.user
    journal = await async_get_journal(hass)
    await journal.async_flush()
    mine = [r for r in journal.records if r.get("kind") in TAKES and not r.get("undone") and (user.is_admin and msg.get("record_id") or r.get("user_id") == user.id)]
    if msg.get("record_id"):
        record = next((r for r in mine if r["id"] == msg["record_id"]), None)
    else:
        cutoff = dt_util.now() - timedelta(minutes=RECENT_MINUTES)
        mine = [r for r in mine if (dt_util.parse_datetime(r.get("ts") or "") or cutoff) > cutoff]
        if cc := _cc_of(hass, msg["device_id"]) if msg.get("device_id") else None:
            mine = [r for r in mine if any(p.get("cc") == cc for p in r.get("parts") or [])]
        record = max(mine, key=lambda r: (r.get("ts") or "", r.get("seq") or 0), default=None)
    note = " ".join((msg.get("note") or "").split())
    if record is None or (msg["why"] == OWN and not note):
        connection.send_error(msg["id"], "not_found", "no booking")
        return
    log = await async_get_leisure_log(hass)
    entry = next((e for e in reversed(log.entries) if e.get("id") == record["id"]), None)
    for target in (record, entry):
        if target is None:
            continue
        if target.get("why") == OWN:
            target.pop("note", None)  # the person's own words belong to the old reason
        target.pop("why", None)
        if msg["why"]:
            target["why"] = msg["why"]
            if msg["why"] == OWN:
                target["note"] = note
    journal._save()  # noqa: SLF001
    log.save()
    connection.send_result(msg["id"], {"id": record["id"], "content": record["content"], "kind": record["kind"], "why": msg["why"], **({"note": note} if msg["why"] == OWN else {})})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/why_recent"})
@websocket_api.async_response
async def ws_why_recent(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """The person's own words used last, to choose again (each once, newest first)."""
    from .household import hidden_areas  # noqa: PLC0415 - avoids an import cycle
    from .leisure_log import async_get_leisure_log  # noqa: PLC0415 - avoids an import cycle

    hidden = hidden_areas(hass, connection.user, True)
    out: dict[str, dict[str, Any]] = {}
    for entry in reversed((await async_get_leisure_log(hass)).entries):
        if entry.get("why") == OWN and entry.get("note") and entry.get("area_id") not in hidden:
            out.setdefault(entry["note"].casefold(), {"text": entry["note"], "thrown": entry.get("outcome") == "thrown"})
            if len(out) >= MAX_RECENT * 2:
                break
    connection.send_result(msg["id"], {"recent": list(out.values())})


@callback
def async_setup_reasons_websocket(hass: HomeAssistant) -> None:
    for command in (ws_take_why, ws_why_recent):
        websocket_api.async_register_command(hass, command)
