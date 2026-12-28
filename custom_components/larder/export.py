"""Export and import: stock as CSV, remembered estimates as a JSON file (backup and sharing).

The files are loaded through signed URLs (like the label sheet), so the download also
works in the browser of the Home Assistant app. The import runs over the WebSocket.
"""

from __future__ import annotations

import csv
from datetime import date, datetime
from http import HTTPStatus
import io
import json
from typing import Any

from aiohttp import web
import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.components.http import KEY_HASS, HomeAssistantView
from homeassistant.const import STATE_ON
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util

from .const import DOMAIN, UNITS, lang_code
from .entity import kind_of
from .entries import entity_id_of, value_of
from .errors import send_error
from .estimate import MAX_DAYS, MIN_DAYS, async_get_estimator, cache_key, storage_context
from .expiry import days_left, soon_days, status_for
from .history import async_get_history
from .journal import journal_user

EXPORT_URL = f"/api/{DOMAIN}/export/{{kind}}"
DATA_EXPORT = "export_registered"
EXPORT_FORMAT = 1

_COLUMNS = {
    "de": ["Name", "ID", "Bereich", "Fach", "Inhalt", "Menge", "Einheit", "Eingelagert am", "MHD", "Tage übrig", "Status", "Vakuum",
           "Marke", "Packung", "EAN", "kcal/100 g", "kcal/Portion", "Nutri-Score", "Allergene", "Nährwerte", "Art"],
    "en": ["Name", "ID", "Area", "Compartment", "Contents", "Quantity", "Unit", "Filled on", "Best before", "Days left", "Status", "Vacuum",
           "Brand", "Package", "EAN", "kcal/100 g", "kcal/portion", "Nutri-Score", "Allergens", "Nutrients", "Kind"],
    # 6.33 (#331)
    "fr": ["Nom", "ID", "Zone", "Compartiment", "Contenu", "Quantité", "Unité", "Rangé le", "À consommer de préférence avant", "Jours restants",
           "Statut", "Sous vide", "Marque", "Emballage", "EAN", "kcal/100 g", "kcal/portion", "Nutri-Score", "Allergènes", "Nutriments", "Type"],
    "nl": ["Naam", "ID", "Ruimte", "Vak", "Inhoud", "Hoeveelheid", "Eenheid", "Opgeslagen op", "Ten minste houdbaar tot", "Dagen over",
           "Status", "Vacuüm", "Merk", "Verpakking", "EAN", "kcal/100 g", "kcal/portie", "Nutri-Score", "Allergenen", "Voedingsstoffen", "Soort"],
}
_STATUS = {
    "de": {"none": "", "ok": "gut", "soon": "läuft bald ab", "expired": "abgelaufen"},
    "en": {"none": "", "ok": "good", "soon": "expiring soon", "expired": "expired"},
    "fr": {"none": "", "ok": "bon", "soon": "expire bientôt", "expired": "expiré"},
    "nl": {"none": "", "ok": "goed", "soon": "verloopt binnenkort", "expired": "verlopen"},
}
_UNITS = {
    "de": {"portions": "Portionen", "pieces": "Stück", "slices": "Scheiben", "grams": "g", "milliliters": "ml"},
    "en": {"portions": "portions", "pieces": "pieces", "slices": "slices", "grams": "g", "milliliters": "ml"},
    "fr": {"portions": "portions", "pieces": "pièces", "slices": "tranches", "grams": "g", "milliliters": "ml"},
    "nl": {"portions": "porties", "pieces": "stuks", "slices": "plakken", "grams": "g", "milliliters": "ml"},
}
_YES = {"de": ("ja", "nein"), "en": ("yes", "no"), "fr": ("oui", "non"), "nl": ("ja", "nee")}
_KINDS = {
    "de": {"container": "Dose", "bag": "Beutel", "pack": "Packung", "household": "Haushalt"},
    "en": {"container": "Container", "bag": "Bag", "pack": "Pack", "household": "Household"},
    "fr": {"container": "Boîte", "bag": "Sachet", "pack": "Paquet", "household": "Ménage"},
    "nl": {"container": "Doos", "bag": "Zakje", "pack": "Verpakking", "household": "Huishouden"},
}
_HISTORY_COLUMNS = {
    "de": ["Name", "ID", "Bereich", "Inhalt", "Menge", "Einheit", "Eingelagert am", "MHD", "Geleert am", "Tage gelagert", "Abgelaufen", "Ergebnis", "Art"],
    "en": ["Name", "ID", "Area", "Contents", "Quantity", "Unit", "Filled on", "Best before", "Emptied on", "Days stored", "Expired", "Outcome", "Kind"],
    "fr": ["Nom", "ID", "Zone", "Contenu", "Quantité", "Unité", "Rangé le", "À consommer de préférence avant", "Vidé le", "Jours stockés", "Expiré", "Résultat", "Type"],
    "nl": ["Naam", "ID", "Ruimte", "Inhoud", "Hoeveelheid", "Eenheid", "Opgeslagen op", "Ten minste houdbaar tot", "Geleegd op", "Dagen bewaard", "Verlopen", "Resultaat", "Soort"],
}
_OUTCOME = {
    "de": {"eaten": "gegessen", "thrown": "weggeworfen"},
    "en": {"eaten": "eaten", "thrown": "thrown away"},
    "fr": {"eaten": "consommé", "thrown": "jeté"},
    "nl": {"eaten": "opgegeten", "thrown": "weggegooid"},
}
_COMMA = ("de", "fr", "nl")  # decimal comma and ";" as the CSV separator (Excel in these languages)


def _lang(hass: HomeAssistant) -> str:
    return lang_code(hass.config.language)  # 6.33: French and Dutch too


_PRODUCT_COLUMNS = ("brand", "package", "ean", "kcal_100g", "kcal_portion", "nutri_score", "allergens", "nutrients")


def _product(hass: HomeAssistant, registry: er.EntityRegistry, cc: str) -> dict[str, Any]:
    """Product data and nutrition (attributes of the "Content" entity)."""
    entity_id = entity_id_of(hass, "text", cc, "content")
    state = hass.states.get(entity_id) if entity_id else None
    if state is None:
        return {}
    value = {k: state.attributes.get(k) for k in _PRODUCT_COLUMNS if state.attributes.get(k) not in (None, "")}
    if "kcal_100g" in value and _lang(hass) in _COMMA:
        value["kcal_100g"] = str(value["kcal_100g"]).replace(".", ",")
    if "kcal_portion" in value and _lang(hass) in _COMMA:
        value["kcal_portion"] = str(value["kcal_portion"]).replace(".", ",")
    return value


def inventory_rows(hass: HomeAssistant) -> list[dict[str, Any]]:
    """All containers with the most important values (Home Assistant's language), sorted by name."""
    registry = er.async_get(hass)
    lang = _lang(hass)
    soon = soon_days(hass)
    rows: list[dict[str, Any]] = []
    for entry in hass.config_entries.async_entries(DOMAIN):
        cc = entry.data.get("cc")
        if not cc:
            continue
        best = value_of(hass, "date", cc, "best_before")
        left = None
        if best:
            try:
                left = days_left(date.fromisoformat(best))
            except ValueError:
                best = None
        filled = value_of(hass, "datetime", cc, "filled_at")
        if filled:
            parsed = dt_util.parse_datetime(filled)
            filled = dt_util.as_local(parsed).strftime("%Y-%m-%d %H:%M") if parsed else ""
        try:
            quantity = int(float(value_of(hass, "number", cc, "portions") or 0))
        except ValueError:
            quantity = 0
        unit = value_of(hass, "select", cc, "unit")
        vacuum = value_of(hass, "switch", cc, "vacuum")
        rows.append(
            {
                "name": entry.title or cc,
                "cc": cc,
                "area": storage_context(hass, cc).area_name or "",
                "compartment": value_of(hass, "text", cc, "compartment") or "",
                "content": value_of(hass, "text", cc, "content") or "",
                "quantity": quantity or "",
                "unit": _UNITS[lang].get(unit, "") if quantity and unit in UNITS else "",
                "filled_at": filled or "",
                "best_before": best or "",
                "days_left": "" if left is None else left,
                "status": _STATUS[lang][status_for(left, soon)],
                "vacuum": _YES[lang][0] if vacuum == STATE_ON else _YES[lang][1],
                **{key: _product(hass, registry, cc).get(key, "") for key in _PRODUCT_COLUMNS},
                "kind": _KINDS[lang][kind_of(entry)],
            }
        )
    rows.sort(key=lambda r: str(r["name"]).casefold())
    return rows


async def inventory_csv(hass: HomeAssistant) -> bytes:
    """CSV with BOM (Excel recognises UTF-8 this way); in German with semicolons, as Excel expects there."""
    from .own_fields import async_get_fields  # noqa: PLC0415

    own = await async_get_fields(hass)  # 7.38 (#267): own fields as further columns at the end
    lang = _lang(hass)
    out = io.StringIO()
    writer = csv.writer(out, delimiter=";" if lang in _COMMA else ",", lineterminator="\r\n")
    writer.writerow([*_COLUMNS[lang], *(f["name"] for f in own.fields)])
    for row in inventory_rows(hass):
        values = own.of(row["content"])
        shown = (values.get(f["id"], "") for f in own.fields)
        writer.writerow([*row.values(), *(v if isinstance(v, str) else _YES[lang][0 if v else 1] for v in shown)])
    return ("﻿" + out.getvalue()).encode("utf-8")


def _local(value: str | None) -> str:
    parsed = dt_util.parse_datetime(value) if value else None
    return dt_util.as_local(parsed).strftime("%Y-%m-%d %H:%M") if parsed else ""


async def history_csv(hass: HomeAssistant) -> bytes:
    """History of all containers (newest first) as CSV."""
    lang = _lang(hass)
    history = await async_get_history(hass)
    out = io.StringIO()
    writer = csv.writer(out, delimiter=";" if lang in _COMMA else ",", lineterminator="\r\n")
    writer.writerow(_HISTORY_COLUMNS[lang])
    for r in history.list():
        writer.writerow(
            [
                r.get("name") or "",
                r.get("cc") or "",
                r.get("area") or "",
                r.get("content") or "",
                r.get("quantity") or "",
                _UNITS[lang].get(r.get("unit") or "", "") if r.get("quantity") else "",
                _local(r.get("filled_at")),
                r.get("best_before") or "",
                _local(r.get("emptied")),
                "" if r.get("days_stored") is None else r["days_stored"],
                _YES[lang][0] if r.get("expired") else _YES[lang][1],
                _OUTCOME[lang].get(r.get("outcome") or "", ""),
                _KINDS[lang].get(r.get("kind") or "container", ""),
            ]
        )
    return ("\ufeff" + out.getvalue()).encode("utf-8")


async def estimates_json(hass: HomeAssistant) -> bytes:
    estimator = await async_get_estimator(hass)
    entries = [
        {k: v for k, v in entry.items() if k != "key" and v is not None}
        for entry in estimator.list_entries()
    ]
    data = {
        "domain": DOMAIN,
        "kind": "estimates",
        "format": EXPORT_FORMAT,
        "exported": dt_util.now().isoformat(timespec="seconds"),
        "entries": entries,
    }
    return json.dumps(data, ensure_ascii=False, indent=2).encode("utf-8")


async def async_import_estimates(hass: HomeAssistant, data: Any, replace: bool = False) -> dict[str, int]:
    """Apply estimates from an exported file.

    Without `replace`, own corrections (source "learned") are kept if the file only has a table
    or AI value for the same combination. Invalid entries are skipped.
    """
    if not isinstance(data, dict) or data.get("domain") != DOMAIN or not isinstance(data.get("entries"), list):
        raise vol.Invalid("not a Larder estimates file")
    estimator = await async_get_estimator(hass)
    imported: dict[str, dict[str, Any]] = {}
    skipped = 0
    for raw in data["entries"]:
        try:
            content = str(raw["content"]).strip()
            area = str(raw["area"]).strip()
            days = int(raw["days"])
            vacuum = bool(raw.get("vacuum", False))
        except (KeyError, TypeError, ValueError):
            skipped += 1
            continue
        if not content or not area or not MIN_DAYS <= days <= MAX_DAYS:
            skipped += 1
            continue
        source = raw.get("source") if raw.get("source") in ("learned", "table", "ai") else "learned"
        entry: dict[str, Any] = {
            "days": days,
            "tip": str(raw.get("tip") or ""),
            "source": source,
            "content": content,
            "area": area,
        }
        if raw.get("origin") in ("table", "ai"):
            entry["origin"] = raw["origin"]
        if source == "ai":
            entry["created"] = str(raw.get("created") or dt_util.now().date().isoformat())
        imported[cache_key(content, area, vacuum)] = entry
    return {**estimator.import_entries(imported, replace), "skipped": skipped}


class ExportView(HomeAssistantView):
    """GET /api/larder/export/containers.csv | estimates.json"""

    url = EXPORT_URL
    name = f"api:{DOMAIN}:export"

    async def get(self, request: web.Request, kind: str) -> web.Response:
        hass = request.app[KEY_HASS]
        stamp = datetime.now().strftime("%Y-%m-%d")
        if kind == "containers.csv":
            body, ctype, name = await inventory_csv(hass), "text/csv", f"larder-containers-{stamp}.csv"
        elif kind == "history.csv":
            body, ctype, name = await history_csv(hass), "text/csv", f"larder-history-{stamp}.csv"
        elif kind == "appliances.csv":
            from .appliances import appliances_csv  # noqa: PLC0415

            body, ctype, name = await appliances_csv(hass), "text/csv", f"larder-appliances-{stamp}.csv"
        elif kind == "barcodes.csv":
            from .barcodes import write_csv  # noqa: PLC0415
            from .stock_data import async_get_stock  # noqa: PLC0415

            user = request.get("hass_user")
            if user is None or not user.is_admin:
                return self.json_message("admin required", HTTPStatus.UNAUTHORIZED)
            text = write_csv((await async_get_stock(hass)).barcodes.rows())
            body, ctype, name = text.encode(), "text/csv", f"larder-barcodes-{stamp}.csv"
        elif kind == "estimates.json":
            user = request.get("hass_user")
            if user is None or not user.is_admin:
                return self.json_message("admin required", HTTPStatus.UNAUTHORIZED)
            body, ctype, name = await estimates_json(hass), "application/json", f"larder-estimates-{stamp}.json"
        elif kind == "fields.json":
            from .own_fields import fields_json  # noqa: PLC0415

            user = request.get("hass_user")
            if user is None or not user.is_admin:
                return self.json_message("admin required", HTTPStatus.UNAUTHORIZED)
            body, ctype, name = await fields_json(hass), "application/json", f"larder-fields-{stamp}.json"
        else:
            return self.json_message("unknown export", HTTPStatus.NOT_FOUND)
        return web.Response(
            body=body,
            content_type=ctype,
            charset="utf-8",
            headers={"Content-Disposition": f'attachment; filename="{name}"'},
        )


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/estimates_import",
        vol.Required("data"): dict,
        vol.Optional("replace", default=False): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_import(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    try:
        result = await async_import_estimates(hass, msg["data"], msg["replace"])
    except vol.Invalid as err:
        send_error(connection, msg["id"], "invalid_file", err)
        return
    estimator = await async_get_estimator(hass)
    connection.send_result(msg["id"], {**result, "entries": estimator.list_entries()})


def async_setup_export(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get(DATA_EXPORT):
        return
    hass.http.register_view(ExportView())
    websocket_api.async_register_command(hass, ws_import)
    domain_data[DATA_EXPORT] = True
