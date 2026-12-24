"""6.19 (Block 65): back to the community – products to Open Food Facts, prices to Open Prices.

Nothing is sent on its own: every upload is one tap of an administrator after a preview, with the own account
of the household (settings section *Community*). **Test server** is on by default: everything goes to the
staging servers of Open Food Facts (``world.openfoodfacts.net``, ``prices.openfoodfacts.net``) until it is
switched off; the data there is thrown away regularly.

* **Products** (#275): barcode, name, brand, quantity, category and optionally a photo of the front to Open Food
  Facts – cosmetics to Open Beauty Facts, household goods to Open Products Facts (live; the test server is the
  one of Open Food Facts). Existing values on the server are only added to, never deleted (``add_`` fields).
* **Prices** (#276): the prices of a receipt with the photo of the receipt as proof. The photo is shown before
  it is sent – the user releases it (no automatic blacking out). The shop is matched once to its place in
  OpenStreetMap (search via Nominatim) and remembered per shop name. Online invoices (PDF) are never sent.
"""

from __future__ import annotations

import asyncio
from datetime import date
import logging
from typing import Any

import aiohttp
import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.components.http import KEY_HASS, HomeAssistantView
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.aiohttp_client import async_get_clientsession

from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)

CONF_OFF_USER = "off_user"
CONF_OFF_PASSWORD = "off_password"
CONF_OFF_TEST = "off_test_server"
USER_AGENT = "HomeAssistant-Larder/1 (https://github.com/yan14/ha-larder)"
TIMEOUT = 30
MAX_PHOTO = 10 * 1024 * 1024
STAGING_AUTH = aiohttp.BasicAuth("off", "off")  # the staging servers are behind this basic auth
PRODUCT_SITES = {
    "food": "https://world.openfoodfacts.org",
    "beauty": "https://world.openbeautyfacts.org",
    "product": "https://world.openproductsfacts.org",
}
PRODUCT_TEST_SITE = "https://world.openfoodfacts.net"
PRICES_SITE = {True: "https://prices.openfoodfacts.net", False: "https://prices.openfoodfacts.org"}
NOMINATIM = "https://nominatim.openstreetmap.org/search"
DATA_TOKEN = "open_prices_token"
DATA_VIEWS = "community_views"
PHOTO_TYPES = ("image/jpeg", "image/png", "image/webp")


class CommunityError(HomeAssistantError):
    """Sending failed; `key` names why (no_account, login, rejected, unreachable, …)."""

    def __init__(self, key: str, detail: str = "") -> None:
        super().__init__(f"{key}: {detail}" if detail else key)
        self.key = key
        self.detail = detail


def account(hass: HomeAssistant) -> dict[str, Any]:
    """User, password and test server from the settings (the first Larder entry that has them)."""
    for entry in hass.config_entries.async_entries(DOMAIN):
        options = entry.options or {}
        if options.get(CONF_OFF_USER):
            return {"user": str(options[CONF_OFF_USER]).strip(), "password": str(options.get(CONF_OFF_PASSWORD) or ""), "test": bool(options.get(CONF_OFF_TEST, True))}
    return {"user": "", "password": "", "test": True}


def product_site(product_type: str | None, test: bool) -> str:
    return PRODUCT_TEST_SITE if test else PRODUCT_SITES.get(product_type or "food", PRODUCT_SITES["food"])


def product_fields(data: dict[str, Any], language: str) -> dict[str, str]:
    """The form of `cgi/product_jqm2.pl`: only filled fields; categories are added, nothing is deleted."""
    lang = (language or "en").split("-")[0]
    fields = {"code": "".join(ch for ch in str(data.get("code") or "") if ch.isdigit()), "lc": lang, "cc": lang if lang != "en" else "world"}
    for key, target in (("name", f"product_name_{lang}"), ("brand", "add_brands"), ("quantity", "quantity"), ("category", "add_categories"), ("store", "add_stores")):
        value = " ".join(str(data.get(key) or "").split())
        if value:
            fields[target] = value[:200]
    return fields


async def async_send_product(hass: HomeAssistant, data: dict[str, Any], photo: tuple[str, bytes] | None = None) -> dict[str, Any]:
    """Add or complete a product (#275); optionally with a photo of the front."""
    acc = account(hass)
    if not acc["user"] or not acc["password"]:
        raise CommunityError("no_account")
    fields = product_fields(data, hass.config.language or "en")
    if not 8 <= len(fields["code"]) <= 14:
        raise CommunityError("no_code")
    site = product_site(data.get("product_type"), acc["test"])
    auth = STAGING_AUTH if acc["test"] else None
    session = async_get_clientsession(hass)
    form = aiohttp.FormData({**fields, "user_id": acc["user"], "password": acc["password"]})
    try:
        async with asyncio.timeout(TIMEOUT):
            resp = await session.post(f"{site}/cgi/product_jqm2.pl", data=form, auth=auth, headers={"User-Agent": USER_AGENT})
            answer = await resp.json(content_type=None) if resp.status == 200 else None
            if resp.status in (401, 403):
                raise CommunityError("login", f"HTTP {resp.status}")
            if not isinstance(answer, dict) or int(answer.get("status") or 0) != 1:
                raise CommunityError("rejected", str((answer or {}).get("status_verbose") or f"HTTP {resp.status}"))
            image = False
            if photo:
                lang = fields["lc"]
                upload = aiohttp.FormData({"code": fields["code"], "user_id": acc["user"], "password": acc["password"], "imagefield": f"front_{lang}"})
                upload.add_field(f"imgupload_front_{lang}", photo[1], filename="front.jpg", content_type=photo[0])
                img = await session.post(f"{site}/cgi/product_image_upload.pl", data=upload, auth=auth, headers={"User-Agent": USER_AGENT})
                result = await img.json(content_type=None) if img.status == 200 else None
                image = isinstance(result, dict) and result.get("status") in ("status ok", 1, "1")
    except (aiohttp.ClientError, TimeoutError, ValueError) as err:
        raise CommunityError("unreachable", str(err) or type(err).__name__) from err
    return {"code": fields["code"], "site": site, "test": acc["test"], "photo": image, "url": f"{site}/product/{fields['code']}"}


async def _async_prices_token(hass: HomeAssistant, acc: dict[str, Any], base: str) -> str:
    cache: dict[str, str] = hass.data.setdefault(DOMAIN, {}).setdefault(DATA_TOKEN, {})
    key = f"{base}|{acc['user']}"
    if key in cache:
        return cache[key]
    session = async_get_clientsession(hass)
    resp = await session.post(f"{base}/api/v1/auth", data={"username": acc["user"], "password": acc["password"]}, headers={"User-Agent": USER_AGENT})
    answer = await resp.json(content_type=None) if resp.status == 200 else None
    if not isinstance(answer, dict) or not answer.get("access_token"):
        raise CommunityError("login", f"HTTP {resp.status}")
    cache[key] = str(answer["access_token"])
    return cache[key]


async def async_send_prices(
    hass: HomeAssistant, photo: tuple[str, bytes], location: dict[str, Any], day: date, prices: list[dict[str, Any]]
) -> dict[str, Any]:
    """Prices of a receipt (#276): the photo as proof, then one price per product with a barcode."""
    acc = account(hass)
    if not acc["user"] or not acc["password"]:
        raise CommunityError("no_account")
    if photo[0] not in PHOTO_TYPES:
        raise CommunityError("not_a_photo", photo[0])
    rows = [p for p in prices if 8 <= len(str(p.get("product_code") or "")) <= 14 and float(p.get("price") or 0) > 0]
    if not rows:
        raise CommunityError("nothing")
    base = PRICES_SITE[acc["test"]]
    osm = {"location_osm_id": int(location["osm_id"]), "location_osm_type": str(location["osm_type"]).upper()}
    session = async_get_clientsession(hass)
    sent, failed = 0, []
    try:
        async with asyncio.timeout(TIMEOUT * 3):
            token = await _async_prices_token(hass, acc, base)
            headers = {"Authorization": f"Bearer {token}", "User-Agent": USER_AGENT}
            form = aiohttp.FormData({"type": "RECEIPT", "date": day.isoformat(), "currency": hass.config.currency or "EUR", **{k: str(v) for k, v in osm.items()}})
            form.add_field("file", photo[1], filename="receipt.jpg", content_type=photo[0])
            resp = await session.post(f"{base}/api/v1/proofs/upload", data=form, headers=headers)
            if resp.status == 401:
                hass.data[DOMAIN][DATA_TOKEN].clear()
                raise CommunityError("login", "HTTP 401")
            proof = await resp.json(content_type=None) if resp.status in (200, 201) else None
            if not isinstance(proof, dict) or not proof.get("id"):
                raise CommunityError("rejected", f"proof: HTTP {resp.status}")
            for row in rows:
                body = {
                    "type": "PRODUCT",
                    "product_code": str(row["product_code"]),
                    "price": round(float(row["price"]), 2),
                    "currency": hass.config.currency or "EUR",
                    "date": day.isoformat(),
                    "proof_id": proof["id"],
                    **osm,
                }
                answer = await session.post(f"{base}/api/v1/prices", json=body, headers=headers)
                if answer.status in (200, 201):
                    sent += 1
                else:
                    failed.append(str(row["product_code"]))
    except (aiohttp.ClientError, TimeoutError, ValueError) as err:
        raise CommunityError("unreachable", str(err) or type(err).__name__) from err
    return {"sent": sent, "failed": failed, "test": acc["test"], "proof_id": proof["id"], "url": f"{base}/app/proofs/{proof['id']}"}


async def async_search_shop(hass: HomeAssistant, query: str) -> list[dict[str, Any]]:
    """Shops in OpenStreetMap for the place of a shop (Nominatim, at most a few results)."""
    session = async_get_clientsession(hass)
    params = {"q": query, "format": "jsonv2", "limit": "8", "addressdetails": "0"}
    if hass.config.country:
        params["countrycodes"] = hass.config.country.lower()
    try:
        async with asyncio.timeout(TIMEOUT):
            resp = await session.get(NOMINATIM, params=params, headers={"User-Agent": USER_AGENT, "Accept-Language": hass.config.language or "en"})
            data = await resp.json(content_type=None) if resp.status == 200 else []
    except (aiohttp.ClientError, TimeoutError, ValueError) as err:
        raise CommunityError("unreachable", str(err) or type(err).__name__) from err
    out = []
    for item in data if isinstance(data, list) else []:
        if item.get("osm_id") and item.get("osm_type") in ("node", "way", "relation"):
            out.append({"osm_id": int(item["osm_id"]), "osm_type": item["osm_type"].upper(), "name": item.get("name") or "", "address": item.get("display_name") or ""})
    return out


async def _read_upload(request) -> tuple[dict[str, str], tuple[str, bytes] | None]:
    """Fields and (at most) one photo of a multipart request."""
    from .content_photo import sniff_type  # noqa: PLC0415

    fields: dict[str, str] = {}
    photo = None
    if not request.content_type.startswith("multipart/"):
        # without a photo the browser may send a plain form
        for key, value in (await request.post()).items():
            if isinstance(value, str):
                fields[key] = value[:2000]
        return fields, None
    reader = await request.multipart()
    while (part := await reader.next()) is not None:
        if part.name in ("photo", "file") and part.filename:
            content = await part.read(decode=False)
            if len(content) > MAX_PHOTO:
                raise CommunityError("too_large")
            mime = (part.headers.get("Content-Type") or "").split(";")[0].strip().lower()
            mime = mime if mime in PHOTO_TYPES else (sniff_type(bytes(content)) or mime)
            photo = (mime, bytes(content))
        elif part.name:
            fields[part.name] = (await part.text())[:2000]
    return fields, photo


class CommunityView(HomeAssistantView):
    """POST /api/larder/community/product or …/prices (administrators; multipart with the photo)."""

    url = f"/api/{DOMAIN}/community/{{what}}"
    name = f"api:{DOMAIN}:community"

    async def post(self, request, what: str):
        import json  # noqa: PLC0415

        hass = request.app[KEY_HASS]
        user = request.get("hass_user")
        if user is None or not user.is_admin:
            return self.json_message("admin only", 403)
        try:
            fields, photo = await _read_upload(request)
            if what == "product":
                result = await async_send_product(hass, fields, photo)
            elif what == "prices":
                if photo is None:
                    raise CommunityError("no_photo")
                location = json.loads(fields.get("location") or "{}")
                prices = json.loads(fields.get("prices") or "[]")
                day = date.fromisoformat(fields.get("date") or date.today().isoformat())
                if not location.get("osm_id") or not location.get("osm_type"):
                    raise CommunityError("no_location")
                result = await async_send_prices(hass, photo, location, day, prices)
            else:
                return self.json_message("unknown", 404)
        except CommunityError as err:
            return self.json({"error": err.key, "message": err.detail}, 400)
        except ValueError as err:
            return self.json({"error": "bad_request", "message": str(err)}, 400)
        return self.json(result)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/community_status"})
@websocket_api.async_response
async def ws_community_status(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Whether an account is set up (and if it is the test server) – never the password."""
    acc = account(hass)
    from .stock_data import async_get_stock  # noqa: PLC0415

    stock = await async_get_stock(hass)
    connection.send_result(msg["id"], {"account": bool(acc["user"] and acc["password"]), "user": acc["user"], "test": acc["test"], "shops": dict(stock.shop_locations)})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/shop_search", vol.Required("query"): vol.All(str, vol.Length(min=2, max=120))})
@websocket_api.require_admin
@websocket_api.async_response
async def ws_shop_search(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    try:
        connection.send_result(msg["id"], {"places": await async_search_shop(hass, msg["query"])})
    except CommunityError as err:
        connection.send_error(msg["id"], err.key, err.detail)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/shop_location",
        vol.Required("store"): vol.All(str, vol.Length(min=1, max=60)),
        vol.Required("osm_id"): vol.All(vol.Coerce(int), vol.Range(min=1)),
        vol.Required("osm_type"): vol.In(("NODE", "WAY", "RELATION")),
        vol.Optional("name", default=""): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_shop_location(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """The place of a shop (by its name on the receipt), remembered for the next receipts."""
    from .stock_data import async_get_stock  # noqa: PLC0415

    stock = await async_get_stock(hass)
    stock.set_shop_location(msg["store"], {"osm_id": msg["osm_id"], "osm_type": msg["osm_type"], "name": msg["name"][:120]})
    connection.send_result(msg["id"], {"shops": dict(stock.shop_locations)})


def async_setup_community(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get(DATA_VIEWS):
        return
    domain_data[DATA_VIEWS] = True
    hass.http.register_view(CommunityView())
    websocket_api.async_register_command(hass, ws_community_status)
    websocket_api.async_register_command(hass, ws_shop_search)
    websocket_api.async_register_command(hass, ws_shop_location)
