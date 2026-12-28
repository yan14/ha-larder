"""7.44 (#268): print a label when something is put away.

Only with the feature "label_print" (off by default). While it is off nothing of this exists for the household: no
question, no event, no picture, no settings.

Larder knows no printer. It fires `larder_label_print` – one event per label, with a signed address of the finished
picture and all texts – and an automation (blueprint *print label*) hands it to the action of the printer or to a
webhook. The automation may answer with the event `larder_label_printed`; that way Larder can say when it did not work.

* What counts as put away comes from the journal (stock_events.py): a new entry, however it was added. A move, taking and
  *Undo* print nothing.
* **Ask** sends the question to the dashboards of the one who put it away. Whoever answers first prints; the same
  question answered on a second phone does nothing.
* **Right away** never prints a whole import: more than `MAX_AUTO` new entries at once are asked about instead.
* Nothing here can stop putting away: it runs after the booking.
"""

from __future__ import annotations

from datetime import datetime, timedelta
from functools import partial
from http import HTTPStatus
import logging
import secrets
from typing import Any
from urllib.parse import urlencode

from aiohttp import web
import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.components.http import KEY_HASS, HomeAssistantView
from homeassistant.components.http.auth import async_sign_path
from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers.event import async_call_later
from homeassistant.helpers.network import NoURLAvailableError, get_url
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DOMAIN, KIND_BAG, KIND_CONTAINER, KIND_HOUSEHOLD, KIND_MEDICINE, KIND_PACK, lang_code, scan_app_url
from .devices import cc_of_device, device_of, entry_of
from .entity import kind_of
from .entries import entity_id_of
from .estimate import feature_on
from .journal import journal_user
from .label_picture import DEFAULT_SIZE, SIZES, LabelText, render_label
from .labels import _format_date
from .places import place_name
from .request_ids import REQUEST_ID, idempotent
from .singleton import async_singleton
from .storage_guard import load_guarded

_LOGGER = logging.getLogger(__name__)

FEATURE = "label_print"
DATA = "label_print"
DATA_SETUP = "label_print_setup"
STORAGE_KEY = f"{DOMAIN}.label_print"
EVENT_PRINT = f"{DOMAIN}_label_print"
EVENT_PRINTED = f"{DOMAIN}_label_printed"  # the answer of the automation: print_id, ok (default true), error
URL = f"/api/{DOMAIN}/label_print"
TEST = "test"
MODES = ("ask", "auto")
KINDS = (KIND_CONTAINER, KIND_BAG, KIND_PACK, KIND_HOUSEHOLD, KIND_MEDICINE)
DEFAULTS: dict[str, Any] = {"mode": "ask", "kinds": [KIND_CONTAINER, KIND_BAG], "areas": [], "size": DEFAULT_SIZE}
COLLECT = 1.0  # seconds: what comes in together is one question
DATE_ROUNDS, DATE_WAIT = 4, 3.0  # the date of a new entry may still be estimated (AI): look again before printing without it
MAX_AUTO = 10
MAX_AT_ONCE = 50
OFFER_KEPT = timedelta(hours=1)
SIGNED_FOR = timedelta(hours=1)
ANSWER_WITHIN = 60  # seconds the automation has for its answer
MAX_KEPT = 200

_TEXT = {
    "de": {"best_before": "MHD {}", "use_by": "Verbrauchen bis {}", "medicine": "Verwendbar bis {}", "stored": "Eingelagert {}", "sample": "Testetikett", "place": "Gefrierschrank · Fach 2"},
    "en": {"best_before": "Best before {}", "use_by": "Use by {}", "medicine": "Expires {}", "stored": "Stored {}", "sample": "Test label", "place": "Freezer · Shelf 2"},
    "fr": {"best_before": "DDM {}", "use_by": "À consommer jusqu'au {}", "medicine": "Expire le {}", "stored": "Rangé le {}", "sample": "Étiquette d'essai", "place": "Congélateur · Tiroir 2"},
    "nl": {"best_before": "THT {}", "use_by": "Te gebruiken tot {}", "medicine": "Vervalt {}", "stored": "Opgeborgen {}", "sample": "Testetiket", "place": "Vriezer · Vak 2"},
}


def _text(language: str) -> dict[str, str]:
    return _TEXT.get(lang_code(language)) or _TEXT["en"]


def label_on(hass: HomeAssistant) -> bool:
    return feature_on(hass, FEATURE)


def label_details(hass: HomeAssistant, cc: str) -> dict[str, Any] | None:
    """What stands on the label of an entry, as it is now; None when it is empty or gone."""
    language = hass.config.language or "en"
    text = _text(language)
    if cc == TEST:
        today = dt_util.now().date()
        best = (today + timedelta(days=90)).isoformat()
        return {
            "product": text["sample"], "name": text["sample"], "kind": KIND_BAG, "best_before": best, "use_by": False,
            "best_before_text": text["best_before"].format(_format_date(best, language)),
            "stored": today.isoformat(), "stored_text": text["stored"].format(_format_date(today.isoformat(), language)),
            "place": text["place"], "qr": scan_app_url(TEST), "device_id": None,
        }
    if (entry := entry_of(hass, cc)) is None or (kind := kind_of(entry)) not in KINDS:
        return None

    def state(platform: str, key: str):
        entity_id = entity_id_of(hass, platform, cc, key)
        found = hass.states.get(entity_id) if entity_id else None
        return None if found is None or found.state in (STATE_UNKNOWN, STATE_UNAVAILABLE, "") else found

    if (content := state("text", "content")) is None:
        return None
    device = device_of(hass, cc, entry)
    best_state, filled, compartment = state("date", "best_before"), state("datetime", "filled_at"), state("text", "compartment")
    best = best_state.state if best_state else None
    use_by = bool(content.attributes.get("use_by") or (best_state is not None and best_state.attributes.get("use_by")))
    since = dt_util.parse_datetime(filled.state) if filled else None
    stored = dt_util.as_local(since or entry.created_at).date().isoformat()
    wording = "medicine" if kind == KIND_MEDICINE else "use_by" if use_by else "best_before"
    area_id = device.area_id if device else None
    where = compartment.state if compartment else ""
    return {
        "product": content.state,
        "name": (device.name_by_user or device.name) if device else entry.title,
        "kind": kind,
        "best_before": best,
        "use_by": use_by,
        "best_before_text": text[wording].format(_format_date(best, language)) if best else None,
        "stored": stored,
        "stored_text": text["stored"].format(_format_date(stored, language)),
        "place": (place_name(hass, area_id, where) if area_id or where else "") or None,
        "qr": scan_app_url(cc),
        "device_id": device.id if device else None,
    }


def signed_picture(hass: HomeAssistant, cc: str, size: str) -> str:
    """The address belongs to no login, so a printer or another service may fetch it (for `SIGNED_FOR`)."""
    return async_sign_path(hass, f"{URL}/{cc}.png?{urlencode({'size': size})}", SIGNED_FOR, use_content_user=True)


class LabelPrinter:
    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._store: Store[dict[str, Any]] = Store(hass, 1, STORAGE_KEY)
        self.settings: dict[str, Any] = dict(DEFAULTS)
        self.answers = False  # an automation has answered once: from then on a missing answer means something
        self._waiting: dict[str | None, list[str]] = {}  # user → new entries, for a moment
        self._rounds = 0
        self._offers: dict[str, dict[str, Any]] = {}
        self._sent: dict[str, dict[str, Any]] = {}
        self._subscribers: dict[int, tuple[websocket_api.ActiveConnection, int]] = {}
        self._next = 0

    async def async_load(self) -> None:
        load_guarded(await self._store.async_load(), self._load_data, "label print")
        self.hass.bus.async_listen(EVENT_PRINTED, self._answered)

    def _load_data(self, data: dict[str, Any]) -> None:
        self.settings = self._clean(data.get("settings") or {})
        self.answers = data.get("answers") is True

    @staticmethod
    def _clean(raw: dict[str, Any]) -> dict[str, Any]:
        out = dict(DEFAULTS)
        if raw.get("mode") in MODES:
            out["mode"] = raw["mode"]
        if raw.get("size") in SIZES:
            out["size"] = raw["size"]
        if isinstance(raw.get("kinds"), list):
            out["kinds"] = [k for k in KINDS if k in raw["kinds"]]
        if isinstance(raw.get("areas"), list):
            out["areas"] = [a for a in raw["areas"] if isinstance(a, str)][:200]
        return out

    async def _async_save(self) -> None:
        await self._store.async_save({"settings": self.settings, "answers": self.answers})

    async def async_set(self, values: dict[str, Any]) -> None:
        self.settings = self._clean({**self.settings, **values})
        await self._async_save()

    @property
    def listening(self) -> bool:
        """Is there an automation (or anything else) that waits for the event?"""
        return bool(self.hass.bus.async_listeners().get(EVENT_PRINT))

    # ----- put away -----

    @callback
    def collect(self, cc: str, user_id: str | None, kind: str | None, area_id: str | None) -> None:
        if kind not in self.settings["kinds"] or (self.settings["areas"] and area_id not in self.settings["areas"]):
            return
        first = not self._waiting
        waiting = self._waiting.setdefault(user_id, [])
        if cc not in waiting:
            waiting.append(cc)
        if first:
            async_call_later(self.hass, COLLECT, self._collected)

    def _date_missing(self) -> bool:
        found = (label_details(self.hass, cc) for ccs in self._waiting.values() for cc in ccs)
        return any(d and not d["best_before"] and d["kind"] != KIND_HOUSEHOLD for d in found)

    @callback
    def _collected(self, _now: datetime) -> None:
        if label_on(self.hass) and self.settings["mode"] == "auto" and self._rounds < DATE_ROUNDS and self._date_missing():
            self._rounds += 1
            async_call_later(self.hass, DATE_WAIT, self._collected)
            return
        waiting, self._waiting, self._rounds = self._waiting, {}, 0
        if not label_on(self.hass):
            return
        for user_id, ccs in waiting.items():
            items = [{"device_id": d["device_id"], "product": d["product"]} for cc in ccs if (d := label_details(self.hass, cc))]
            if not items:
                continue
            if self.settings["mode"] == "auto" and len(items) <= MAX_AUTO:
                sent = self.print([i["device_id"] for i in items], "put_away", user_id)
                self.tell(user_id, {"event": "auto", "count": len(sent), "listening": self.listening})
                continue
            offer_id = secrets.token_hex(6)
            now = dt_util.utcnow()
            self._offers = {k: o for k, o in self._offers.items() if now - o["ts"] < OFFER_KEPT}
            self._offers[offer_id] = {"ts": now, "user_id": user_id, "device_ids": [i["device_id"] for i in items], "done": False}
            self.tell(user_id, {"event": "offer", "offer_id": offer_id, "items": items[:5], "count": len(items)})

    @callback
    def answer_offer(self, offer_id: str, user_id: str | None) -> dict[str, Any]:
        offer = self._offers.get(offer_id)
        if offer is None or offer["done"]:
            return {"sent": [], "already": offer is not None, "listening": self.listening}
        offer["done"] = True
        self.tell(offer["user_id"], {"event": "offer_done", "offer_id": offer_id})
        return {"sent": self.print(offer["device_ids"], "put_away", user_id), "already": False, "listening": self.listening}

    # ----- printing -----

    @callback
    def print(self, device_ids: list[str], reason: str, user_id: str | None) -> list[dict[str, Any]]:
        """One event per label. What is empty by now (undone, taken) is left out."""
        ccs = [TEST] if reason == TEST else list(dict.fromkeys(cc for d in device_ids if (cc := cc_of_device(self.hass, d))))
        size = self.settings["size"]
        mm_w, mm_h, width, height = SIZES[size]
        try:
            base: str | None = get_url(self.hass)
        except NoURLAvailableError:
            base = None
        sent = []
        for cc in ccs:
            if (details := label_details(self.hass, cc)) is None:
                continue
            print_id = f"p{secrets.token_hex(6)}"  # never only digits: a template would make a number of it
            path = signed_picture(self.hass, cc, size)
            while len(self._sent) >= MAX_KEPT:
                self._sent.pop(next(iter(self._sent)))
            self._sent[print_id] = {"user_id": user_id, "product": details["product"], "answered": False}
            self.hass.bus.async_fire(
                EVENT_PRINT,
                {
                    "print_id": print_id, "reason": reason, "test": reason == TEST, **details,
                    "image_url": f"{base}{path}" if base else None, "image_path": path,
                    "size": size, "width": width, "height": height, "width_mm": mm_w, "height_mm": mm_h,
                },
            )
            async_call_later(self.hass, ANSWER_WITHIN, partial(self._unanswered, print_id))
            sent.append({"print_id": print_id, "product": details["product"]})
        return sent

    @callback
    def _unanswered(self, print_id: str, _now: datetime) -> None:
        record = self._sent.get(print_id)
        if record is None or record["answered"] or not self.answers or not label_on(self.hass):
            return
        record["answered"] = True
        self.tell(record["user_id"], {"event": "result", "print_id": print_id, "product": record["product"], "ok": False, "error": "timeout"})

    @callback
    def _answered(self, event: Event) -> None:
        print_id = str(event.data.get("print_id") or "")
        record = self._sent.get(print_id)
        if record is None or record["answered"] or not label_on(self.hass):
            return
        record["answered"] = True
        ok = event.data.get("ok") not in (False, "false", "False", 0)
        error = None if ok else str(event.data.get("error") or "")[:200]
        if not ok:
            _LOGGER.warning("Larder: the label for %s was not printed: %s", record["product"], error or "no reason given")
        if not self.answers:
            self.answers = True
            self.hass.async_create_task(self._async_save(), "larder label print")
        self.tell(record["user_id"], {"event": "result", "print_id": print_id, "product": record["product"], "ok": ok, "error": error})

    # ----- dashboards -----

    @callback
    def subscribe(self, connection: websocket_api.ActiveConnection, msg_id: int):
        self._next += 1
        key = self._next
        self._subscribers[key] = (connection, msg_id)

        @callback
        def leave() -> None:
            self._subscribers.pop(key, None)

        return leave

    @callback
    def tell(self, user_id: str | None, data: dict[str, Any]) -> None:
        """To the dashboards of this person; to all when nobody is known (voice, an automation)."""
        for connection, msg_id in list(self._subscribers.values()):
            if user_id is None or (connection.user is not None and connection.user.id == user_id):
                connection.send_message(websocket_api.event_message(msg_id, data))


async def async_get_printer(hass: HomeAssistant) -> LabelPrinter:
    async def create() -> LabelPrinter:
        printer = LabelPrinter(hass)
        await printer.async_load()
        return printer

    return await async_singleton(hass, DATA, create)


@callback
def async_label_new(hass: HomeAssistant, cc: str, user_id: str | None, kind: str | None, area_id: str | None) -> None:
    """From stock_events.py: a new entry was put away."""
    if not label_on(hass):
        return

    async def collect() -> None:
        (await async_get_printer(hass)).collect(cc, user_id, kind, area_id)

    hass.async_create_task(collect(), "larder label")


class LabelPictureView(HomeAssistantView):
    """GET /api/larder/label_print/<ID>.png?size=62x29 (signed, or logged in)."""

    url = f"{URL}/{{name}}"
    name = f"api:{DOMAIN}:label_print"

    async def get(self, request: web.Request, name: str) -> web.Response:
        hass = request.app[KEY_HASS]
        cc = name.removesuffix(".png")
        size = request.query.get("size", DEFAULT_SIZE)
        if not label_on(hass) or size not in SIZES or (details := label_details(hass, cc)) is None:
            return self.json_message("no label", HTTPStatus.NOT_FOUND)
        lines = tuple(t for t in (details["best_before_text"], details["stored_text"], details["place"]) if t)
        png = await hass.async_add_executor_job(render_label, LabelText(details["product"], lines, details["qr"]), size)
        return web.Response(body=png, content_type="image/png", headers={"Cache-Control": "no-store"})


def _off(connection: websocket_api.ActiveConnection, msg_id: int) -> None:
    connection.send_error(msg_id, "feature_off", "Label printing is switched off")


async def _info(hass: HomeAssistant, printer: LabelPrinter) -> dict[str, Any]:
    areas = sorted(ar.async_get(hass).async_list_areas(), key=lambda a: a.name.casefold())
    return {
        "settings": printer.settings,
        "kinds": list(KINDS),
        "sizes": [{"key": k, "width_mm": v[0], "height_mm": v[1], "preview": signed_picture(hass, TEST, k)} for k, v in SIZES.items()],
        "areas": [{"id": a.id, "name": a.name} for a in areas],
        "listening": printer.listening,
        "answers": printer.answers,
    }


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/label_print_info"})
@websocket_api.require_admin
@websocket_api.async_response
async def ws_info(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if not label_on(hass):
        _off(connection, msg["id"])
        return
    connection.send_result(msg["id"], await _info(hass, await async_get_printer(hass)))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/label_print_set",
        vol.Optional("mode"): vol.In(MODES),
        vol.Optional("kinds"): [vol.In(KINDS)],
        vol.Optional("areas"): vol.All([vol.All(str, vol.Length(min=1, max=255))], vol.Length(max=200)),
        vol.Optional("size"): vol.In(list(SIZES)),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_set(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if not label_on(hass):
        _off(connection, msg["id"])
        return
    printer = await async_get_printer(hass)
    await printer.async_set({k: msg[k] for k in ("mode", "kinds", "areas", "size") if k in msg})
    connection.send_result(msg["id"], {"settings": printer.settings})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/label_print_now",
        vol.Exclusive("offer_id", "what"): vol.All(str, vol.Length(min=1, max=64)),
        vol.Exclusive("device_ids", "what"): vol.All([str], vol.Length(min=1, max=MAX_AT_ONCE)),
        vol.Exclusive("test", "what"): True,
        vol.Optional("request_id"): REQUEST_ID,
    }
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_now(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Print: the answer to a question, one entry again, or the test label."""
    if not label_on(hass):
        _off(connection, msg["id"])
        return
    printer = await async_get_printer(hass)
    if "offer_id" in msg:
        connection.send_result(msg["id"], printer.answer_offer(msg["offer_id"], connection.user.id))
        return
    test = "test" in msg
    sent = printer.print(msg.get("device_ids") or [], TEST if test else "again", connection.user.id)
    connection.send_result(msg["id"], {"sent": sent, "already": False, "listening": printer.listening})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/label_print_subscribe"})
@websocket_api.async_response
async def ws_subscribe(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Questions and results for this dashboard."""
    if not label_on(hass):
        _off(connection, msg["id"])
        return
    connection.subscriptions[msg["id"]] = (await async_get_printer(hass)).subscribe(connection, msg["id"])
    connection.send_result(msg["id"])


@callback
def async_setup_label_print(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get(DATA_SETUP):
        return
    domain_data[DATA_SETUP] = True
    hass.http.register_view(LabelPictureView())
    for command in (ws_info, ws_set, ws_now, ws_subscribe):
        websocket_api.async_register_command(hass, command)
