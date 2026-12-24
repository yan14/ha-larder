"""Tests block 66 (6.24): put away by photo, product pictures, rechargeables with date and state."""

import base64
from http import HTTPStatus
from pathlib import Path

from custom_components.larder.pictures import async_get_pictures
from custom_components.larder.shopping_photo import URL as PHOTO_URL, build_instructions, parse_items
from custom_components.larder.stock_data import async_get_stock
from custom_components.larder.stock_view import stock_overview
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar

from .test_block18 import _create
from .test_disposable import _ws
from .test_recipe_photo import _fake_ai, _form, ready  # noqa: F401
from .test_recipes import _options, _setup, auto_enable_custom_integrations  # noqa: F401

JPEG = b"\xff\xd8\xff\xe0" + b"0" * 200


async def test_photo_of_the_shopping(hass: HomeAssistant, hass_client, ready) -> None:  # noqa: F811
    calls = _fake_ai(
        hass,
        {"found": True, "items": [{"name": "Milch", "count": 2, "sure": True}, {"name": "Äpfel"}, {"name": "milch", "count": 1}, {"name": "Etwas", "sure": False}, {"name": "Spülmittel", "household": True}]},
    )
    client = await hass_client()
    resp = await client.post(PHOTO_URL, data=_form(("einkauf.jpg", "image/jpeg", JPEG)))
    assert resp.status == HTTPStatus.OK
    assert (await resp.json())["items"] == [
        {"name": "Milch", "count": 3},
        {"name": "Äpfel", "count": 1},
        {"name": "Etwas", "count": 1, "check": True},
        {"name": "Spülmittel", "count": 1, "household": True},
    ]
    assert calls[0]["attachments"][0]["media_content_type"] == "image/jpeg"
    text = build_instructions("de", ["Heinz Ketchup"])
    assert "fruit, vegetables and bakery" in text and "- Heinz Ketchup" in text and "Never map to a similar" in text
    # a PDF is no photo of the shopping
    resp = await client.post(PHOTO_URL, data=_form(("r.pdf", "application/pdf", b"%PDF-1.4")))
    assert resp.status != HTTPStatus.OK
    _fake_ai(hass, {"found": False})
    resp = await client.post(PHOTO_URL, data=_form(("leer.jpg", "image/jpeg", JPEG)))
    assert resp.status == HTTPStatus.UNPROCESSABLE_ENTITY and (await resp.json())["error"] == "shopping_photo_none"
    assert parse_items({"found": True, "items": [{"name": "A", "count": 500}]}) == [{"name": "A", "count": 99}]


async def test_product_pictures(hass: HomeAssistant, hass_ws_client, hass_client) -> None:
    entry = await _setup(hass, "AAAA")
    fridge = ar.async_get(hass).async_create("Kühlschrank")
    await _create(hass, hass_ws_client, "pack", [{"content": "Senf", "quantity": 1, "unit": "pieces", "product": {"image": "https://images.openfoodfacts.org/senf.jpg"}}], fridge.id)
    stock = await async_get_stock(hass)
    senf = next(p for p in stock_overview(hass, stock.minimums, stock) if p["name"] == "Senf")
    assert senf["image"] == "https://images.openfoodfacts.org/senf.jpg" and senf["own_image"] is False
    # own photo: stored small, served through a signed address, before the one from Open Food Facts
    data = "data:image/jpeg;base64," + base64.b64encode(JPEG).decode()
    res = (await _ws(hass, hass_ws_client, type="larder/product_picture", content="Senf", data=data))["result"]
    assert res["image"].startswith("/api/larder/picture/senf.jpg?authSig=")
    assert Path(hass.config.path("larder_pictures/senf.jpg")).read_bytes() == JPEG
    senf = next(p for p in stock_overview(hass, stock.minimums, stock) if p["name"] == "Senf")
    assert senf["own_image"] is True and senf["image"].startswith("/api/larder/picture/senf.jpg")
    client = await hass_client()
    resp = await client.get(senf["image"])
    assert resp.status == HTTPStatus.OK and await resp.read() == JPEG
    # not a JPEG: refused
    assert (await _ws(hass, hass_ws_client, type="larder/product_picture", content="Senf", data=base64.b64encode(b"GIF89a").decode()))["error"]["code"] == "invalid"
    # switched off: no pictures, own photos deleted
    await _options(hass, entry, feature_pictures=False)
    await hass.async_block_till_done()
    senf = next(p for p in stock_overview(hass, stock.minimums, stock) if p["name"] == "Senf")
    assert senf["image"] is None
    assert not Path(hass.config.path("larder_pictures/senf.jpg")).exists()
    assert (await async_get_pictures(hass)).keys == {}
    assert (await _ws(hass, hass_ws_client, type="larder/product_picture", content="Senf", data=data))["error"]["code"] == "off"


async def test_rechargeable_date_and_state(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    res = (await _ws(hass, hass_ws_client, type="larder/rechargeable_save", name="Kamera", interval=30, last="2026-11-01", state="empty"))["result"]
    row = res["rechargeables"][0]
    assert (row["last"], row["state"]) == ("2026-11-01", "empty")
    res = (await _ws(hass, hass_ws_client, type="larder/rechargeable_save", key=row["id"], name="Kamera", interval=30, state="charged"))["result"]
    assert res["rechargeables"][0]["state"] == "charged" and res["rechargeables"][0]["last"] == "2026-11-01"


async def test_photo_field_name_and_barcodes(hass: HomeAssistant, hass_client, ready) -> None:  # noqa: F811
    """7.6.1: the dashboard sent the photo as "photo" – the server read only "file", so every photo failed."""
    from aiohttp import FormData  # noqa: PLC0415

    from custom_components.larder.shopping_photo import valid_ean  # noqa: PLC0415

    _fake_ai(
        hass,
        {"found": True, "items": [
            {"name": "Milch", "count": 2, "barcode": "4006381333931"},
            {"name": "Senf", "barcode": "4006381333932"},  # wrong check digit: no barcode
            {"name": "Joghurt", "barcode": "40 0638 1333 931 "},
        ]},
    )
    client = await hass_client()
    form = FormData()
    form.add_field("photo", JPEG, filename="einkauf.jpg", content_type="image/jpeg")
    resp = await client.post(PHOTO_URL, data=form)
    assert resp.status == HTTPStatus.OK
    assert (await resp.json())["items"] == [
        {"name": "Milch", "count": 2, "barcode": "4006381333931"},
        {"name": "Senf", "count": 1},
        {"name": "Joghurt", "count": 1, "barcode": "4006381333931"},
    ]
    assert "digits printed under a product's barcode" in build_instructions("de")
    assert valid_ean("96385074") and valid_ean("036000291452") and not valid_ean("1234")
