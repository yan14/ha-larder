"""6.26 (Block 50): order in the stock.

* #182 Stocktake in rhythm: Larder remembers when each compartment was last checked (finishing a stocktake in the
  dashboard). Once a week (Saturday morning) the compartment checked longest ago is due: event
  `larder_stocktake_due` (blueprint *stocktake due* → push), whose link opens the stocktake of that compartment.
  The start page shows the due compartment as well; `larder.get_stocktake_due` returns it for own automations.
* #183 Printable contents list: `GET /api/larder/contents.html?area=…&compartment=…` (signed link) – one A4 page per
  area or compartment with contents, amount and best-before date, plus empty lines to add things by hand.
* #184 Long untouched items: packs put away long ago and never taken from since – listed in data care
  (`untouched_items`), one tap plans them into the week or takes them out.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta
import html
import logging
from typing import Any

from aiohttp import web
import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.components.http import KEY_HASS, HomeAssistantView
from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import HomeAssistant, ServiceCall, SupportsResponse, callback
from homeassistant.helpers import area_registry as ar, entity_registry as er
from homeassistant.helpers.event import async_track_time_change
from homeassistant.util import dt as dt_util

from .const import DOMAIN, lang_code, pick
from .devices import device_of
from .entity import kind_of
from .journal import journal_user
from .places import norm_compartment, place_key, place_path
from .request_ids import REQUEST_ID, idempotent

_LOGGER = logging.getLogger(__name__)

EVENT_STOCKTAKE_DUE = f"{DOMAIN}_stocktake_due"
SERVICE_GET_STOCKTAKE_DUE = "get_stocktake_due"
DUE_AFTER_DAYS = 28  # a compartment checked within the last four weeks is never due
DUE_WEEKDAY = 5  # Saturday
DUE_HOUR = 10
UNTOUCHED_DAYS = 180  # put away at least half a year ago …
MAX_UNTOUCHED = 30
EMPTY_LINES = 6  # per compartment on the printed list
URL = f"/api/{DOMAIN}/contents.html"
DATA_TIDY = "tidy_setup"

_TEXT: dict[str, dict[str, Any]] = {
    "de": {
        "due_title": "📋 Inventur der Woche",
        "due_message": lambda place, days: f"Diese Woche: {place}"
        + (f" (zuletzt vor {days} Tagen geprüft)" if days is not None else " (noch nie geprüft)"),
        "due_button": "Inventur starten",
        "title": "Inhalt",
        "all": "Alle Bereiche",
        "print": "🖨 Drucken",
        "printed": lambda d: f"Stand {d.day}.{d.month}.{d.year}",
        "content": "Inhalt",
        "amount": "Menge",
        "best": "MHD",
        "no_place": "Ohne Bereich",
        "no_compartment": "ohne Fach",
        "empty": "Nichts eingelagert.",
        "date": lambda d: f"{d.day:02d}.{d.month:02d}.{d.year % 100:02d}",
    },
    "en": {
        "due_title": "📋 Stocktake of the week",
        "due_message": lambda place, days: f"This week: {place}"
        + (f" (last checked {days} days ago)" if days is not None else " (never checked)"),
        "due_button": "Start stocktake",
        "title": "Contents",
        "all": "All areas",
        "print": "🖨 Print",
        "printed": lambda d: f"As of {d.day} {d.strftime('%b')} {d.year}",
        "content": "Contents",
        "amount": "Amount",
        "best": "Best before",
        "no_place": "Without area",
        "no_compartment": "no compartment",
        "empty": "Nothing stored.",
        "date": lambda d: d.isoformat(),
    },
    "fr": {
        "due_title": "📋 Inventaire de la semaine",
        "due_message": lambda place, days: f"Cette semaine : {place}"
        + (f" (vérifié il y a {days} jours)" if days is not None else " (jamais vérifié)"),
        "due_button": "Commencer l'inventaire",
        "title": "Contenu",
        "all": "Toutes les pièces",
        "print": "🖨 Imprimer",
        "printed": lambda d: f"État au {d.day}/{d.month}/{d.year}",
        "content": "Contenu",
        "amount": "Quantité",
        "best": "DLUO",
        "no_place": "Sans pièce",
        "no_compartment": "sans compartiment",
        "empty": "Rien de stocké.",
        "date": lambda d: f"{d.day:02d}/{d.month:02d}/{d.year % 100:02d}",
    },
    "nl": {
        "due_title": "📋 Inventarisatie van de week",
        "due_message": lambda place, days: f"Deze week: {place}"
        + (f" (laatst {days} dagen geleden gecontroleerd)" if days is not None else " (nog nooit gecontroleerd)"),
        "due_button": "Inventarisatie starten",
        "title": "Inhoud",
        "all": "Alle ruimtes",
        "print": "🖨 Afdrukken",
        "printed": lambda d: f"Stand {d.day}-{d.month}-{d.year}",
        "content": "Inhoud",
        "amount": "Aantal",
        "best": "THT",
        "no_place": "Zonder ruimte",
        "no_compartment": "zonder vak",
        "empty": "Niets opgeslagen.",
        "date": lambda d: f"{d.day:02d}-{d.month:02d}-{d.year % 100:02d}",
    },
}


def _value(hass: HomeAssistant, registry: er.EntityRegistry, platform: str, cc: str, key: str) -> str | None:
    entity_id = registry.async_get_entity_id(platform, DOMAIN, f"{cc}_{key}")
    state = hass.states.get(entity_id) if entity_id else None
    if state is None or state.state in (STATE_UNAVAILABLE, STATE_UNKNOWN):
        return None
    return state.state


def stored_items(hass: HomeAssistant) -> list[dict[str, Any]]:
    """Every container and pack with content: area, compartment, content, amount and best-before date."""
    registry = er.async_get(hass)
    areas = ar.async_get(hass)
    out: list[dict[str, Any]] = []
    for entry in hass.config_entries.async_entries(DOMAIN):
        cc = entry.data.get("cc")
        if not cc:
            continue
        content = (_value(hass, registry, "text", cc, "content") or "").strip()
        if not content:
            continue
        device = device_of(hass, cc, entry)
        area_id = device.area_id if device else None
        area = areas.async_get_area(area_id) if area_id else None
        try:
            amount = int(float(_value(hass, registry, "number", cc, "portions") or 0))
        except ValueError:
            amount = 0
        out.append(
            {
                "cc": cc,
                "kind": kind_of(entry),
                "content": content,
                "amount": amount,
                "unit": _value(hass, registry, "select", cc, "unit") or "",
                "best_before": _value(hass, registry, "date", cc, "best_before"),
                "area_id": area_id or "",
                "area": area.name if area else "",
                "compartment": norm_compartment(_value(hass, registry, "text", cc, "compartment")),
            }
        )
    return out


def place_name(area: str, compartment: str, lang: str) -> str:
    text = pick(_TEXT, lang)
    return " · ".join(p for p in (area or text["no_place"], compartment) if p)


def stocktake_due(hass: HomeAssistant, stock, today: date) -> dict[str, Any] | None:
    """The compartment with content checked longest ago (never checked first) – None if all were checked recently."""
    places: dict[str, dict[str, Any]] = {}
    from .household import leisure_area_ids  # noqa: PLC0415 - avoids an import cycle

    leisure = leisure_area_ids(hass)  # 7.26: everybody gets this hint, so nothing hidden is named
    for item in stored_items(hass):
        if item["area_id"] in leisure:
            continue
        key = place_key(item["area_id"], item["compartment"])
        place = places.setdefault(key, {"area_id": item["area_id"], "area": item["area"], "compartment": item["compartment"], "count": 0})
        place["count"] += 1
    lang = hass.config.language or "en"
    candidates: list[tuple[str, str, str, int | None]] = []  # (last check, name, key, days)
    for key, place in places.items():
        last = stock.checked.get(key) or ""
        days = None
        if last:
            try:
                days = (today - date.fromisoformat(last)).days
            except ValueError:
                last = ""
            if days is not None and days < DUE_AFTER_DAYS:
                continue
        candidates.append((last, place_name(place["area"], place["compartment"], lang).casefold(), key, days))
    if not candidates:
        return None
    last, _name, key, days = min(candidates, key=lambda c: (c[0], c[1]))
    place = places[key]
    return {
        "area_id": place["area_id"],
        "compartment": place["compartment"],
        "place": place_name(place["area"], place["compartment"], lang),
        "count": place["count"],
        "last_checked": last or None,
        "days": days,
        "url": place_path(place["area_id"], place["compartment"]) + "&stocktake=1",
    }


def remember_packs(hass: HomeAssistant, stock, today: date) -> dict[str, date]:
    """Since when each pack holds its product: the fill date, else the first day Larder saw it with it.

    Packs have no fill date entity – Larder notes the day itself (packs that existed before 6.26 age from the update).
    """
    from .stock import pack_entries, product_key  # noqa: PLC0415 - stock imports a lot

    since: dict[str, date] = {}
    changed = False
    present: set[str] = set()
    for item in pack_entries(hass):
        cc = item["cc"]
        present.add(cc)
        raw = item.get("filled_at")
        parsed = dt_util.parse_datetime(raw) if raw else None
        if parsed is not None:
            since[cc] = dt_util.as_local(parsed).date()
            continue
        key = product_key(item["content"])
        seen = stock.pack_seen.get(cc)
        if not seen or seen[0] != key:
            stock.pack_seen[cc] = seen = [key, today.isoformat()]
            changed = True
        try:
            since[cc] = date.fromisoformat(seen[1])
        except ValueError:
            since[cc] = today
    for cc in [c for c in stock.pack_seen if c not in present]:
        stock.pack_seen.pop(cc)
        changed = True
    if changed:
        stock._save()  # noqa: SLF001
    return since


def untouched_items(hass: HomeAssistant, stock, today: date) -> list[dict[str, Any]]:
    """Packs stored at least UNTOUCHED_DAYS ago whose product was never taken from since – oldest first."""
    from .stock import pack_entries, product_key  # noqa: PLC0415 - stock imports a lot

    cutoff = today - timedelta(days=UNTOUCHED_DAYS)
    since_of = remember_packs(hass, stock, today)
    last_take: dict[str, str] = {}
    for take in stock.takes:
        key = take.get("key")
        if key and take.get("day", "") > last_take.get(key, ""):
            last_take[key] = take["day"]
    out: list[dict[str, Any]] = []
    for item in pack_entries(hass):
        since = since_of.get(item["cc"])
        if since is None or since > cutoff:
            continue
        key = product_key(item["content"])
        if last_take.get(key, "") >= since.isoformat():
            continue  # taken from since it was put away
        out.append(
            {
                "device_id": item["device_id"],
                "content": item["content"],
                "kind": item["kind"],
                "count": item["count"],
                "place": " · ".join(p for p in (item["area"], item["compartment"]) if p),
                "since": since.isoformat(),
                "months": max(1, (today - since).days // 30),
            }
        )
    out.sort(key=lambda r: (r["since"], r["content"].casefold()))
    return out


def _amount(item: dict[str, Any]) -> str:
    if not item["amount"]:
        return ""
    unit = {"g": " g", "ml": " ml", "kg": " kg", "l": " l"}.get(item["unit"], "")
    return f"{item['amount']}{unit}"


_STYLE = """
@page { size: A4 portrait; margin: 12mm; }
* { box-sizing: border-box; }
body { font-family: -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #000; margin: 12px; font-size: 12px; }
h1 { font-size: 18px; margin: 0 0 2px; }
h2 { font-size: 14px; margin: 14px 0 4px; break-after: avoid; }
.when { font-size: 11px; color: #333; margin-bottom: 8px; }
.bar { margin-bottom: 10px; }
.bar button { font-size: 14px; padding: 6px 14px; }
table { width: 100%; border-collapse: collapse; table-layout: fixed; margin-bottom: 6px; }
th, td { border: 1px solid #000; padding: 3px 6px; height: 22px; }
th { background: #eee; text-align: left; }
th.amount, th.best { width: 80px; }
th.check { width: 28px; }
tr { break-inside: avoid; }
@media print { .bar { display: none; } body { margin: 0; } th { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
"""


def build_contents_page(items: list[dict[str, Any]], area_id: str | None, compartment: str | None, today: date, language: str) -> str:
    """One table per compartment (area, then compartment, by name) with empty lines for handwritten additions."""
    text = pick(_TEXT, language)
    esc = html.escape
    wanted = [i for i in items if (area_id is None or i["area_id"] == area_id) and (compartment is None or place_key("", i["compartment"]) == place_key("", compartment))]
    groups: dict[tuple[str, str], list[dict[str, Any]]] = {}
    for item in wanted:
        groups.setdefault((item["area"] or text["no_place"], item["compartment"]), []).append(item)
    if area_id is None:
        title = text["all"]
    elif wanted:
        title = place_name(wanted[0]["area"], compartment or "", language)
    else:
        title = text["title"]
    sections = []
    for (area, comp) in sorted(groups, key=lambda g: (g[0].casefold(), g[1].casefold())):
        rows = sorted(groups[(area, comp)], key=lambda i: (i["best_before"] or "9999", i["content"].casefold()))
        body = []
        for item in rows:
            best = ""
            if item["best_before"]:
                try:
                    best = text["date"](date.fromisoformat(item["best_before"]))
                except ValueError:
                    best = ""
            body.append(f"<tr><td>{esc(item['content'])}</td><td>{esc(_amount(item))}</td><td>{esc(best)}</td><td></td></tr>")
        body.extend("<tr><td></td><td></td><td></td><td></td></tr>" for _ in range(EMPTY_LINES))
        heading = f"{area} · {comp or text['no_compartment']}"
        sections.append(
            f"<h2>{esc(heading)}</h2><table><thead><tr><th>{esc(text['content'])}</th><th class=\"amount\">{esc(text['amount'])}</th>"
            f"<th class=\"best\">{esc(text['best'])}</th><th class=\"check\">✓</th></tr></thead><tbody>{''.join(body)}</tbody></table>"
        )
    if not sections:
        sections.append(f"<p>{esc(text['empty'])}</p>")
    return (
        f'<!DOCTYPE html><html lang="{lang_code(language)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
        f"<title>{esc(text['title'])} – {esc(title)}</title><style>{_STYLE}</style></head><body>"
        f'<div class="bar"><button type="button" onclick="window.print()">{esc(text["print"])}</button></div>'
        f"<h1>{esc(text['title'])} – {esc(title)}</h1><div class=\"when\">{esc(text['printed'](today))}</div>"
        f"{''.join(sections)}</body></html>"
    )


class ContentsPrintView(HomeAssistantView):
    """GET /api/larder/contents.html?area=<id>&compartment=<name> (signed link); without `area` everything."""

    url = URL
    name = f"api:{DOMAIN}:contents"

    async def get(self, request: web.Request) -> web.Response:
        hass = request.app[KEY_HASS]
        area = request.query.get("area")
        compartment = request.query.get("compartment")
        page = build_contents_page(
            stored_items(hass),
            None if area is None else ("" if area == "-" else area),
            compartment if area is not None and compartment is not None else None,
            dt_util.now().date(),
            hass.config.language or "en",
        )
        return web.Response(text=page, content_type="text/html", headers={"Cache-Control": "no-store"})


async def async_mark_checked(hass: HomeAssistant, area_id: str | None, compartment: str | None, day: date | None = None) -> str:
    from .stock import async_get_stock  # noqa: PLC0415

    stock = await async_get_stock(hass)
    key = place_key(area_id, compartment)
    stock.checked[key] = (day or dt_util.now().date()).isoformat()
    stock._save()  # noqa: SLF001
    return key


async def async_check_due(hass: HomeAssistant, now: datetime | None = None, force: bool = False) -> dict[str, Any] | None:
    """Saturday morning: fire `larder_stocktake_due` for the due compartment – once per ISO week."""
    from .stock import async_get_stock  # noqa: PLC0415

    now = dt_util.as_local(now or dt_util.now())
    if not force and now.weekday() != DUE_WEEKDAY:
        return None
    stock = await async_get_stock(hass)
    year, week, _ = now.isocalendar()
    week_key = f"{year}-W{week:02d}"
    if stock.stocktake_week == week_key and not force:
        return None
    due = stocktake_due(hass, stock, now.date())
    if due is None:
        return None
    stock.stocktake_week = week_key
    stock._save()  # noqa: SLF001
    text = pick(_TEXT, hass.config.language or "en")
    hass.bus.async_fire(
        EVENT_STOCKTAKE_DUE,
        {**due, "title": text["due_title"], "message": text["due_message"](due["place"], due["days"]), "button": text["due_button"]},
    )
    return due


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/stocktake_done", vol.Optional("request_id"): REQUEST_ID,
        vol.Optional("area_id"): vol.Any(None, str),
        vol.Optional("compartment", default=""): vol.All(str, vol.Length(max=80)),
    }
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_stocktake_done(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    from .stock import async_get_stock  # noqa: PLC0415

    await async_mark_checked(hass, msg.get("area_id"), msg.get("compartment"))
    due = stocktake_due(hass, await async_get_stock(hass), dt_util.now().date())
    connection.send_result(msg["id"], {"due": due})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/tidy"})
@websocket_api.async_response
@journal_user
async def ws_tidy(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """For the start page: the due compartment and how many packs are long untouched."""
    from .stock import async_get_stock  # noqa: PLC0415

    stock = await async_get_stock(hass)
    today = dt_util.now().date()
    untouched = untouched_items(hass, stock, today)
    from .household import leisure_allowed, leisure_area_ids  # noqa: PLC0415
    from .stocktakes import async_get_stocktakes  # noqa: PLC0415 - avoids an import cycle

    hidden = set() if leisure_allowed(hass, connection.user) else leisure_area_ids(hass)
    takes = await async_get_stocktakes(hass)
    opened = [takes.brief(t) for t in takes.open.values() if t["area_id"] not in hidden]  # 7.26 (#462)
    connection.send_result(msg["id"], {"due": stocktake_due(hass, stock, today), "open": opened, "untouched": untouched[:MAX_UNTOUCHED], "untouched_count": len(untouched)})


@callback
def async_setup_tidy(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get(DATA_TIDY):
        return
    domain_data[DATA_TIDY] = True
    hass.http.register_view(ContentsPrintView())
    for command in (ws_stocktake_done, ws_tidy):
        websocket_api.async_register_command(hass, command)

    async def handle(call: ServiceCall) -> dict[str, Any]:
        from .stock import async_get_stock  # noqa: PLC0415

        due = stocktake_due(hass, await async_get_stock(hass), dt_util.now().date())
        return {"due": due is not None, **(due or {})}

    hass.services.async_register(DOMAIN, SERVICE_GET_STOCKTAKE_DUE, handle, schema=vol.Schema({}), supports_response=SupportsResponse.ONLY)


@callback
def async_start_tidy(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get("tidy_unsub"):
        return

    async def tick(now: datetime) -> None:
        try:
            from .stock import async_get_stock  # noqa: PLC0415

            remember_packs(hass, await async_get_stock(hass), dt_util.as_local(now).date())  # #184: new packs start aging
            await async_check_due(hass, now)
        except Exception:  # noqa: BLE001 - must not stop the next week
            _LOGGER.debug("Inventur-Prüfung fehlgeschlagen", exc_info=True)

    domain_data["tidy_unsub"] = async_track_time_change(hass, tick, hour=DUE_HOUR, minute=0, second=0)


@callback
def async_stop_tidy(hass: HomeAssistant) -> None:
    if unsub := hass.data.get(DOMAIN, {}).pop("tidy_unsub", None):
        unsub()
