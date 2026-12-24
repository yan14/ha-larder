"""Tests block 65 (6.19): back to the community – products to Open Food Facts, prices to Open Prices (test servers)."""

from http import HTTPStatus
import json

import aiohttp

from custom_components.larder.community import (
    CONF_OFF_PASSWORD,
    CONF_OFF_TEST,
    CONF_OFF_USER,
    NOMINATIM,
    PRICES_SITE,
    PRODUCT_SITES,
    PRODUCT_TEST_SITE,
    account,
    product_fields,
)
from custom_components.larder.stock_data import async_get_stock
from homeassistant.core import HomeAssistant

from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401

URL = "/api/larder/community"
TEST_PRICES = PRICES_SITE[True]


def _form(fields: dict, photo: tuple[str, str, bytes] | None = None) -> aiohttp.FormData:
    form = aiohttp.FormData()
    for key, value in fields.items():
        form.add_field(key, value if isinstance(value, str) else json.dumps(value))
    if photo:
        form.add_field("photo", photo[2], filename=photo[0], content_type=photo[1])
    return form


async def _account(hass: HomeAssistant, entry, test: bool = True) -> None:
    hass.config_entries.async_update_entry(entry, options={**entry.options, CONF_OFF_USER: "yan", CONF_OFF_PASSWORD: "geheim", CONF_OFF_TEST: test})
    await hass.async_block_till_done()


def test_product_fields_only_add() -> None:
    fields = product_fields({"code": "4006 3000-00017", "name": "Senf  mittelscharf", "brand": "Develey", "quantity": "", "category": "Senf"}, "de-DE")
    assert fields == {"code": "4006300000017", "lc": "de", "cc": "de", "product_name_de": "Senf mittelscharf", "add_brands": "Develey", "add_categories": "Senf"}
    assert product_fields({"code": "1"}, "en")["cc"] == "world"


async def test_product_to_the_test_server(hass: HomeAssistant, hass_client, hass_ws_client, aioclient_mock) -> None:
    hass.config.language = "de"
    entry = await _setup(hass, "AAAA")
    client = await hass_client()
    # no account: nothing is sent
    assert account(hass) == {"user": "", "password": "", "test": True}
    resp = await client.post(f"{URL}/product", data=_form({"code": "4006300000017"}))
    assert resp.status == HTTPStatus.BAD_REQUEST and (await resp.json())["error"] == "no_account"
    status = (await _ws(hass, hass_ws_client, type="larder/community_status"))["result"]
    assert status["account"] is False and "password" not in status

    await _account(hass, entry)
    aioclient_mock.post(f"{PRODUCT_TEST_SITE}/cgi/product_jqm2.pl", json={"status": 1, "status_verbose": "fields saved"})
    aioclient_mock.post(f"{PRODUCT_TEST_SITE}/cgi/product_image_upload.pl", json={"status": "status ok"})
    resp = await client.post(f"{URL}/product", data=_form({"code": "4006300000017", "name": "Senf", "product_type": "food"}, ("f.jpg", "image/jpeg", b"\xff\xd8x")))
    assert resp.status == HTTPStatus.OK
    res = await resp.json()
    assert res == {"code": "4006300000017", "site": PRODUCT_TEST_SITE, "test": True, "photo": True, "url": f"{PRODUCT_TEST_SITE}/product/4006300000017"}
    # staging basic auth, own user, only filled fields
    method, url, data, _headers = aioclient_mock.mock_calls[0][:4]
    assert url.host == "world.openfoodfacts.net"
    status = (await _ws(hass, hass_ws_client, type="larder/community_status"))["result"]
    assert status == {"account": True, "user": "yan", "test": True, "shops": {}}

    # the live server only when the test switch is off; beauty goes to Open Beauty Facts
    await _account(hass, entry, test=False)
    aioclient_mock.clear_requests()
    aioclient_mock.post(f"{PRODUCT_SITES['beauty']}/cgi/product_jqm2.pl", json={"status": 0, "status_verbose": "no code"})
    resp = await client.post(f"{URL}/product", data=_form({"code": "4006300000017", "product_type": "beauty"}))
    assert resp.status == HTTPStatus.BAD_REQUEST and (await resp.json()) == {"error": "rejected", "message": "no code"}
    resp = await client.post(f"{URL}/product", data=_form({"code": "123"}))
    assert (await resp.json())["error"] == "no_code"


async def test_prices_with_the_receipt_as_proof(hass: HomeAssistant, hass_client, hass_ws_client, aioclient_mock) -> None:
    hass.config.currency = "EUR"
    entry = await _setup(hass, "AAAA")
    await _account(hass, entry)
    client = await hass_client()
    aioclient_mock.post(f"{TEST_PRICES}/api/v1/auth", json={"access_token": "tok"})
    aioclient_mock.post(f"{TEST_PRICES}/api/v1/proofs/upload", json={"id": 77}, status=201)
    aioclient_mock.post(f"{TEST_PRICES}/api/v1/prices", json={"id": 1}, status=201)
    location = {"osm_id": 123, "osm_type": "NODE"}
    prices = [{"product_code": "4000000000001", "price": 1.19}, {"product_code": "12", "price": 1}, {"product_code": "4000000000002", "price": 0}]
    resp = await client.post(f"{URL}/prices", data=_form({"location": location, "prices": prices, "date": "2026-12-03"}, ("bon.jpg", "image/jpeg", b"\xff\xd8x")))
    assert resp.status == HTTPStatus.OK
    res = await resp.json()
    assert res["sent"] == 1 and res["proof_id"] == 77 and res["test"] is True
    calls = [(str(c[1]), c[2]) for c in aioclient_mock.mock_calls]
    assert [u.rsplit("/", 1)[-1] for u, _ in calls] == ["auth", "upload", "prices"]
    body = calls[2][1]
    assert body == {"type": "PRODUCT", "product_code": "4000000000001", "price": 1.19, "currency": "EUR", "date": "2026-12-03", "proof_id": 77, "location_osm_id": 123, "location_osm_type": "NODE"}

    # a PDF invoice is never a proof; no shop, no photo: refused
    resp = await client.post(f"{URL}/prices", data=_form({"location": location, "prices": prices}, ("r.pdf", "application/pdf", b"%PDF-1.7")))
    assert (await resp.json())["error"] == "not_a_photo"
    resp = await client.post(f"{URL}/prices", data=_form({"location": {}, "prices": prices}, ("bon.jpg", "image/jpeg", b"\xff\xd8x")))
    assert (await resp.json())["error"] == "no_location"
    resp = await client.post(f"{URL}/prices", data=_form({"location": location, "prices": prices}))
    assert (await resp.json())["error"] == "no_photo"


async def test_only_administrators(hass: HomeAssistant, hass_client, hass_admin_user) -> None:
    entry = await _setup(hass, "AAAA")
    await _account(hass, entry)
    hass_admin_user.groups = []
    client = await hass_client()
    resp = await client.post(f"{URL}/product", data=_form({"code": "4006300000017"}))
    assert resp.status == HTTPStatus.FORBIDDEN


async def test_shop_search_and_remembered_place(hass: HomeAssistant, hass_ws_client, aioclient_mock) -> None:
    await _setup(hass, "AAAA")
    aioclient_mock.get(NOMINATIM, json=[
        {"osm_id": 123, "osm_type": "node", "name": "REWE", "display_name": "REWE, Haunstetter Str., Augsburg"},
        {"osm_id": 5, "osm_type": "bogus"},
    ])
    res = (await _ws(hass, hass_ws_client, type="larder/shop_search", query="Rewe Augsburg"))["result"]
    assert res["places"] == [{"osm_id": 123, "osm_type": "NODE", "name": "REWE", "address": "REWE, Haunstetter Str., Augsburg"}]
    res = (await _ws(hass, hass_ws_client, type="larder/shop_location", store="REWE", osm_id=123, osm_type="NODE", name="REWE Haunstetter Str."))["result"]
    assert res["shops"]["rewe"]["osm_id"] == 123
    stock = await async_get_stock(hass)
    assert stock.shop_locations["rewe"]["name"] == "REWE Haunstetter Str."
    status = (await _ws(hass, hass_ws_client, type="larder/community_status"))["result"]
    assert status["shops"]["rewe"]["osm_type"] == "NODE"
