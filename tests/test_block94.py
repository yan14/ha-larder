"""7.9 (Block 94, #389, #399, #400, #401, #421): text import, print view, larder.get_stock."""

import pytest

from custom_components.larder.recipe_print import build_recipe
from custom_components.larder.recipe_text import parse_text
from custom_components.larder.stock_data import async_get_stock
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import Unauthorized
from homeassistant.helpers import area_registry as ar, label_registry as lr

from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401
from .test_stock import _packs

CAKE = """Omas Apfelkuchen
Für 8 Personen · 60 Min.

Zutaten:
Für den Teig:
- 250 g Mehl
- 125 g Butter
Belag:
- 1 kg Äpfel

Zubereitung:
1. Mehl und Butter verkneten.
2. Bei 180 °C 45 Minuten backen.

Guten Appetit!"""


def test_text_with_headings() -> None:
    recipe = parse_text(CAKE)
    assert recipe["title"] == "Omas Apfelkuchen" and recipe["servings"] == 8 and recipe["minutes"] == 60
    assert recipe["ingredients"] == ["Für den Teig:", "250 g Mehl", "125 g Butter", "Belag:", "1 kg Äpfel"]
    assert recipe["steps"] == ["Mehl und Butter verkneten.", "Bei 180 °C 45 Minuten backen."]
    assert recipe["source"] == "text"


def test_text_without_headings_and_english() -> None:
    recipe = parse_text("Carbonara\n400 g Spaghetti\n3 Eigelb\nPfeffer\nDie Spaghetti kochen.\nAlles vermengen und servieren.")
    assert recipe["ingredients"] == ["400 g Spaghetti", "3 Eigelb", "Pfeffer"]
    assert recipe["steps"] == ["Die Spaghetti kochen.", "Alles vermengen und servieren."]
    recipe = parse_text("Recipe: Pancakes\nServes 4\nIngredients\n1 cup flour\n2 eggs\nMethod\nWhisk.\nFry.")
    assert recipe["title"] == "Pancakes" and recipe["servings"] == 4 and recipe["ingredients"] == ["1 cup flour", "2 eggs"]
    assert parse_text("Hallo, wie geht's?") is None and parse_text("") is None


async def test_text_websocket(hass: HomeAssistant, hass_ws_client, hass_admin_user) -> None:
    await _setup(hass, "AAAA")
    res = await _ws(hass, hass_ws_client, type="larder/recipe_from_text", text=CAKE)
    assert res["result"]["recipe"]["title"] == "Omas Apfelkuchen"
    assert (await _ws(hass, hass_ws_client, type="larder/recipe_from_text", text="nur ein Satz."))["error"]["code"] == "no_recipe"
    saved = await _ws(hass, hass_ws_client, type="larder/recipe_save", title="Kuchen", ingredients=["Mehl"], source="text")
    assert saved["result"]["recipe"]["source"] == "text"
    hass_admin_user.groups = []
    assert (await _ws(hass, hass_ws_client, type="larder/recipe_from_text", text=CAKE))["error"]["code"] == "unauthorized"


def test_print_article() -> None:
    recipe = {"title": "Kuchen <b>", "minutes": 30, "steps": ["Backen"], "url": "https://x.de/k"}
    info = {"for": 4, "parts": [{"line": "Für den Teig", "section": True}, {"line": "400 g Mehl"}]}
    page = build_recipe(recipe, info, "https://x.de/k.jpg", "<svg></svg>", "de")
    assert "Kuchen &lt;b&gt;" in page and "für 4 Personen · 30 Min." in page
    assert '<li class="section">Für den Teig</li>' in page and "<li>400 g Mehl</li>" in page
    assert "Quelle: https://x.de/k" in page and "<svg></svg>" in page and 'src="https://x.de/k.jpg"' in page


async def test_print_view(hass: HomeAssistant, hass_ws_client, hass_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    pizza = (await _ws(hass, hass_ws_client, type="larder/recipe_save", title="Pizza", ingredients=["Portionen: 2", "200 g Mehl"], steps=["Backen"]))["result"]["recipe"]
    soup = (await _ws(hass, hass_ws_client, type="larder/recipe_save", title="Suppe", ingredients=["Kürbis"], tags=["Herbst"]))["result"]["recipe"]
    client = await hass_client()
    text = await (await client.get(f"/api/larder/recipe.html?id={pizza['id']}&servings=4")).text()
    assert "Pizza" in text and "400 g Mehl" in text and "für 4 Personen" in text and "Portionen:" not in text
    book = (await _ws(hass, hass_ws_client, type="larder/cookbook_save", name="Alles", filter={}))["result"]["cookbook"]
    text = await (await client.get(f"/api/larder/recipe.html?cookbook={book['id']}")).text()
    assert text.count("<article>") == 2 and "Suppe" in text and soup["id"]
    text = await (await client.get("/api/larder/recipe.html?id=nope")).text()
    assert "Kein Rezept gefunden" in text


async def _leisure(hass, client):
    await _setup(hass, "AAAA")
    areas, labels = ar.async_get(hass), lr.async_get(hass)
    plain = labels.async_create("Larder")
    humidor = areas.async_create("Humidor", labels={plain.label_id})
    bar = areas.async_create("Bar", labels={plain.label_id})
    pantry = areas.async_create("Vorratskammer", labels={plain.label_id})
    for area in (humidor, bar):
        await _ws(hass, client, type="larder/area_scope_set", area_id=area.id, scope="leisure")
    await _packs(hass, client, [{"content": "Al Fakher Mint", "quantity": 2, "unit": "pieces", "product": {"brand": "Al Fakher", "package": "200 g"}}], humidor.id, "Oben")
    await _packs(hass, client, [{"content": "Al Fakher Mint", "quantity": 1, "unit": "pieces", "product": {"brand": "Al Fakher", "package": "200 g"}}], bar.id)
    await _packs(hass, client, [{"content": "Whisky", "quantity": 1, "unit": "pieces"}], bar.id)
    await _packs(hass, client, [{"content": "Minztee", "quantity": 1, "unit": "pieces"}], pantry.id)
    return humidor, bar


async def test_get_stock(hass: HomeAssistant, hass_ws_client) -> None:
    humidor, bar = await _leisure(hass, hass_ws_client)
    res = await hass.services.async_call("larder", "get_stock", {}, blocking=True, return_response=True)
    lines = {p["product"]: p for p in res["products"]}
    assert set(lines) == {"Al Fakher Mint", "Whisky"} and res["count"] == 2  # never the pantry
    mint = lines["Al Fakher Mint"]
    assert mint["brand"] == "Al Fakher" and mint["packs"] == 3 and mint["grams"] == 600
    assert [(a["name"], a["packs"], a["grams"]) for a in mint["areas"]] == [("Bar", 1, 200), ("Humidor", 2, 400)]
    assert mint["areas"][1]["compartments"] == ["Oben"] and len(mint["areas"][1]["device_ids"]) == 1
    assert lines["Whisky"]["grams"] is None and lines["Whisky"]["packs"] == 1
    # an own size per piece wins
    (await async_get_stock(hass)).set_size("Whisky", 700, "ml")
    res = await hass.services.async_call("larder", "get_stock", {"product": "whiskey"}, blocking=True, return_response=True)
    assert [(p["product"], p["ml"]) for p in res["products"]] == [("Whisky", 700)]
    res = await hass.services.async_call("larder", "get_stock", {"area_id": humidor.id}, blocking=True, return_response=True)
    assert [(p["product"], p["packs"]) for p in res["products"]] == [("Al Fakher Mint", 2)] and bar.id


async def test_get_stock_only_for_administrators(hass: HomeAssistant, hass_ws_client, hass_admin_user, hass_read_only_user) -> None:
    from homeassistant.core import Context

    await _leisure(hass, hass_ws_client)
    res = await hass.services.async_call(
        "larder", "get_stock", {}, blocking=True, return_response=True, context=Context(user_id=hass_admin_user.id)
    )
    assert res["count"] == 2
    with pytest.raises(Unauthorized):
        await hass.services.async_call(
            "larder", "get_stock", {}, blocking=True, return_response=True, context=Context(user_id=hass_read_only_user.id)
        )


async def test_packs_with_grams_per_pack(hass: HomeAssistant, hass_ws_client) -> None:
    """7.9.1: "2 × 200 g" when putting away – two packs, 200 g each (size per piece)."""
    humidor, _ = await _leisure(hass, hass_ws_client)
    res = await _ws(
        hass, hass_ws_client, type="larder/create_items", kind="pack", area_id=humidor.id,
        items=[{"content": "Adalya Love 66", "quantity": 2, "unit": "pieces", "piece_size": {"amount": 200, "unit": "g"}}],
    )
    assert res["success"]
    assert (await async_get_stock(hass)).size_of("Adalya Love 66") == {"amount": 200.0, "unit": "g", "source": "own"}
    out = await hass.services.async_call("larder", "get_stock", {"product": "Love 66"}, blocking=True, return_response=True)
    assert [(p["packs"], p["grams"]) for p in out["products"]] == [(2, 400)]
    bad = await _ws(hass, hass_ws_client, type="larder/create_items", kind="pack", items=[{"content": "X", "piece_size": {"amount": 1, "unit": "kg"}}])
    assert not bad["success"]


async def test_pack_with_its_own_grams(hass: HomeAssistant, hass_ws_client) -> None:
    humidor, _ = await _leisure(hass, hass_ws_client)
    await _ws(hass, hass_ws_client, type="larder/create_items", kind="pack", area_id=humidor.id, items=[{"content": "Musthave Pinkman", "quantity": 125, "unit": "grams"}])
    out = await hass.services.async_call("larder", "get_stock", {"product": "Pinkman"}, blocking=True, return_response=True)
    assert [(p["packs"], p["grams"]) for p in out["products"]] == [(1, 125)]
    stock = (await _ws(hass, hass_ws_client, type="larder/stock", leisure=True))["result"]["products"]
    pinkman = next(p for p in stock if p["name"] == "Musthave Pinkman")
    assert pinkman["amount"] == 125 and pinkman["size"]["unit"] == "g"
