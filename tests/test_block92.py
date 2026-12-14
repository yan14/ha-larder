"""7.7 (Block 92, #388/#390–#393): recipe photos, ⭐/♥, cookbooks, tag management, ingredient sections."""

import base64

import pytest

from custom_components.larder.cooking import expand_recipe
from custom_components.larder.product_units import ingredient_lines, section_line
from custom_components.larder.recipe_book import async_get_recipe_book, clean_filter, matches_filter
from custom_components.larder.recipe_link import parse_recipe, recipe_image
from homeassistant.core import HomeAssistant

from .test_disposable import _ws
from .test_recipes import _fill, _setup, auto_enable_custom_integrations  # noqa: F401

JPEG = "data:image/jpeg;base64," + base64.b64encode(b"\xff\xd8\xff\xe0" + b"0" * 200).decode()


async def _recipe(hass, client, title, ingredients, **extra):
    res = await _ws(hass, client, type="larder/recipe_save", title=title, ingredients=ingredients, **extra)
    assert res["success"], res
    return res["result"]["recipe"]


async def _list(hass, client):
    return (await _ws(hass, client, type="larder/recipes"))["result"]


def test_section_lines() -> None:
    assert section_line("Für den Teig:") == "Für den Teig"
    assert section_line("For the sauce:") == "For the sauce"
    assert section_line("200 g Mehl:") is None  # an amount – an ingredient with a stray colon
    assert section_line("Mehl") is None and section_line(":") is None
    assert section_line("Eine sehr lange Zeile die eigentlich ein Satz ist und gar keine Überschrift sein kann:") is None
    assert ingredient_lines(["Portionen: 4", "Für den Teig:", "200 g Mehl", "Belag:", "Käse"]) == ["200 g Mehl", "Käse"]


def test_sections_stay_out_of_the_ingredients_and_survive_scaling() -> None:
    recipe = {"id": "a", "ingredients": ["Für den Teig:", "200 g Mehl", "Für den Belag:", "100 g Käse"]}
    sections: dict[int, list[str]] = {}
    lines = expand_recipe(recipe, [recipe], 2.0, True, sections=sections)
    assert [line for line, _, _ in lines] == ["400 g Mehl", "200 g Käse"]
    assert sections == {0: ["Für den Teig"], 1: ["Für den Belag"]}


def test_link_picture() -> None:
    assert recipe_image("https://x.de/a.jpg") == "https://x.de/a.jpg"
    assert recipe_image(["http://x.de/a.jpg", {"@type": "ImageObject", "url": "https://x.de/b.jpg"}]) == "https://x.de/b.jpg"
    assert recipe_image("javascript:alert(1)") is None and recipe_image(None) is None
    page = (
        '<script type="application/ld+json">{"@type":"Recipe","name":"Kuchen","image":["https://x.de/k.jpg"],'
        '"recipeIngredient":["200 g Mehl"]}</script>'
    )
    assert parse_recipe(page)["image_url"] == "https://x.de/k.jpg"


def test_cookbook_filter() -> None:
    filt = clean_filter({"tags": ["Pasta", "pasta"], "ingredient": " Tomate ", "min_rating": 4, "favorites": True, "diets": ["vegan", "x"]})
    assert filt == {"tags": ["Pasta"], "diets": ["vegan"], "ingredient": "Tomate", "min_rating": 4, "favorites": True}
    recipe = {"tags": ["pasta"], "diets": ["vegan"], "ingredients": ["2 Tomaten"], "rating": 5, "favorite": True}
    assert matches_filter(recipe, filt)
    assert not matches_filter({**recipe, "rating": 3}, filt)
    assert not matches_filter({**recipe, "favorite": False}, filt)
    assert not matches_filter({**recipe, "ingredients": ["Nudeln"]}, filt)
    assert matches_filter({"ingredients": []}, {})


async def test_rating_favourite_and_link_picture(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    cake = await _recipe(hass, hass_ws_client, "Kuchen", ["200 g Mehl"], source="link", url="https://x.de/k", image_url="https://x.de/k.jpg")
    res = await _ws(hass, hass_ws_client, type="larder/recipe_rate", recipe_id=cake["id"], rating=4, favorite=True)
    assert res["result"] == {"rating": 4, "favorite": True}
    # editing keeps rating, favourite and the picture of the page
    edited = await _recipe(hass, hass_ws_client, "Kuchen", ["250 g Mehl"], recipe_id=cake["id"])
    assert edited["rating"] == 4 and edited["favorite"] and edited["image_url"] == "https://x.de/k.jpg"
    listed = (await _list(hass, hass_ws_client))["recipes"][0]
    assert listed["image"] == "https://x.de/k.jpg" and listed["own_image"] is False
    res = await _ws(hass, hass_ws_client, type="larder/recipe_rate", recipe_id=cake["id"], rating=0, favorite=False)
    assert res["result"] == {"rating": None, "favorite": False}
    res = await _ws(hass, hass_ws_client, type="larder/recipe_rate", recipe_id="nope", rating=3)
    assert res["error"]["code"] == "not_found"
    res = await _ws(hass, hass_ws_client, type="larder/recipe_save", title="X", ingredients=["a"], image_url="http://x.de/insecure.jpg")
    assert not res["success"]


async def test_rating_is_open_to_the_household(hass: HomeAssistant, hass_ws_client, hass_admin_user) -> None:
    await _setup(hass, "AAAA")
    cake = await _recipe(hass, hass_ws_client, "Kuchen", ["200 g Mehl"])
    hass_admin_user.groups = []
    assert (await _ws(hass, hass_ws_client, type="larder/recipe_rate", recipe_id=cake["id"], rating=5))["success"]
    res = await _ws(hass, hass_ws_client, type="larder/recipe_picture", recipe_id=cake["id"], data=JPEG)
    assert res["error"]["code"] == "unauthorized"


async def test_own_recipe_photo(hass: HomeAssistant, hass_ws_client, tmp_path) -> None:
    hass.config.config_dir = str(tmp_path)
    await _setup(hass, "AAAA")
    cake = await _recipe(hass, hass_ws_client, "Kuchen", ["200 g Mehl"], source="link", image_url="https://x.de/k.jpg")
    res = await _ws(hass, hass_ws_client, type="larder/recipe_picture", recipe_id=cake["id"], data=JPEG)
    assert res["result"]["own_image"] and "/api/larder/recipe_picture/" in res["result"]["image"]
    assert (tmp_path / "larder_recipe_photos" / f"{cake['id']}.jpg").exists()
    listed = (await _list(hass, hass_ws_client))["recipes"][0]
    assert listed["own_image"] and "recipe_picture" in listed["image"]  # the own photo before the page picture
    bad = await _ws(hass, hass_ws_client, type="larder/recipe_picture", recipe_id=cake["id"], data="data:image/png;base64,iVBORw0KGgo=")
    assert bad["error"]["code"] == "invalid"
    # removing: the own photo and (asked for) the page picture go
    res = await _ws(hass, hass_ws_client, type="larder/recipe_picture", recipe_id=cake["id"], data=None, drop_link_image=True)
    assert res["result"] == {"image": None, "own_image": False}
    assert "image" not in (await _list(hass, hass_ws_client))["recipes"][0]
    # deleting the recipe deletes its photo
    await _ws(hass, hass_ws_client, type="larder/recipe_picture", recipe_id=cake["id"], data=JPEG)
    await _ws(hass, hass_ws_client, type="larder/recipe_delete", recipe_id=cake["id"])
    assert not (tmp_path / "larder_recipe_photos" / f"{cake['id']}.jpg").exists()


async def test_cookbooks(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    pasta = await _recipe(hass, hass_ws_client, "Pasta", ["Nudeln", "Tomaten"], tags=["Pasta"])
    soup = await _recipe(hass, hass_ws_client, "Suppe", ["Kürbis"])
    await _ws(hass, hass_ws_client, type="larder/recipe_rate", recipe_id=soup["id"], rating=5)
    picked = (await _ws(hass, hass_ws_client, type="larder/cookbook_save", name="Weihnachten", recipe_ids=[soup["id"], "gone"]))["result"]["cookbook"]
    assert picked["recipe_ids"] == [soup["id"]]
    filt = (await _ws(hass, hass_ws_client, type="larder/cookbook_save", name="Gut", filter={"min_rating": 4}))["result"]["cookbook"]
    assert filt["recipe_ids"] == [soup["id"]]
    both = await _ws(hass, hass_ws_client, type="larder/cookbook_save", name="X", recipe_ids=[], filter={})
    assert both["error"]["code"] == "invalid_format"
    await _ws(hass, hass_ws_client, type="larder/recipe_rate", recipe_id=pasta["id"], rating=4)
    books = {b["name"]: b for b in (await _list(hass, hass_ws_client))["cookbooks"]}
    assert set(books["Gut"]["recipe_ids"]) == {soup["id"], pasta["id"]} and books["Gut"]["kind"] == "filter"
    assert books["Weihnachten"]["kind"] == "picked"
    # renaming keeps the place; deleting a recipe takes it out of hand-picked books
    await _ws(hass, hass_ws_client, type="larder/cookbook_save", cookbook_id=picked["id"], name="Advent", recipe_ids=[soup["id"], pasta["id"]])
    await _ws(hass, hass_ws_client, type="larder/recipe_delete", recipe_id=soup["id"])
    books = (await _list(hass, hass_ws_client))["cookbooks"]
    assert [b["name"] for b in books] == ["Advent", "Gut"] and books[0]["recipe_ids"] == [pasta["id"]]
    await _ws(hass, hass_ws_client, type="larder/cookbook_delete", cookbook_id=filt["id"])
    assert [b["name"] for b in (await _list(hass, hass_ws_client))["cookbooks"]] == ["Advent"]
    # kept over a restart
    book = await async_get_recipe_book(hass)
    await book.async_load()
    assert [b["name"] for b in book.cookbooks] == ["Advent"]


async def test_tag_management(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    a = await _recipe(hass, hass_ws_client, "A", ["x"], tags=["Kinder", "Pasta"])
    b = await _recipe(hass, hass_ws_client, "B", ["x"], tags=["Nudeln"])
    c = await _recipe(hass, hass_ws_client, "C", ["x"])
    await _ws(hass, hass_ws_client, type="larder/cookbook_save", name="Nudelbuch", filter={"tags": ["Nudeln"]})
    # merge: Nudeln → Pasta
    res = await _ws(hass, hass_ws_client, type="larder/recipe_tags", action="rename", tag="nudeln", new="Pasta")
    assert res["result"]["changed"] == 1
    recipes = {r["id"]: r for r in (await _list(hass, hass_ws_client))["recipes"]}
    assert recipes[b["id"]]["tags"] == ["Pasta"]
    book = (await _list(hass, hass_ws_client))["cookbooks"][0]
    assert book["filter"]["tags"] == ["Pasta"] and set(book["recipe_ids"]) == {a["id"], b["id"]}
    # several recipes at once
    res = await _ws(hass, hass_ws_client, type="larder/recipe_tags", action="add", tag="Schnell", recipe_ids=[a["id"], c["id"]])
    assert res["result"]["changed"] == 2
    # delete
    res = await _ws(hass, hass_ws_client, type="larder/recipe_tags", action="delete", tag="kinder")
    recipes = {r["id"]: r for r in (await _list(hass, hass_ws_client))["recipes"]}
    assert recipes[a["id"]]["tags"] == ["Pasta", "Schnell"] and recipes[c["id"]]["tags"] == ["Schnell"]
    res = await _ws(hass, hass_ws_client, type="larder/recipe_tags", action="rename", tag="Pasta")
    assert res["error"]["code"] == "invalid_format"


async def test_sections_in_the_recipe_info(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    await _fill(hass, "AAAA", "Käse", 3)
    pizza = await _recipe(hass, hass_ws_client, "Pizza", ["Portionen: 2", "Für den Teig:", "200 g Mehl", "Belag:", "100 g Käse"])
    info = (await _ws(hass, hass_ws_client, type="larder/recipe_info", recipe_id=pizza["id"], servings=4))["result"]
    assert info["lines"] == ["400 g Mehl", "200 g Käse"]
    assert [p["line"] for p in info["parts"]] == ["Für den Teig", "400 g Mehl", "Belag", "200 g Käse"]
    assert info["parts"][0]["section"] and info["parts"][2]["section"]
    check = (await _ws(hass, hass_ws_client, type="larder/cook_check", recipe_id=pizza["id"], servings=4))["result"]
    assert [r["line"] for r in check["ingredients"]] == ["400 g Mehl", "200 g Käse"]
    assert check["ingredients"][1]["matches"]


@pytest.mark.parametrize("line", ["Für den Teig:", "Sauce:"])
def test_section_is_no_shopping_line(line) -> None:
    assert ingredient_lines([line]) == []


def test_og_image() -> None:
    from custom_components.larder.recipe_link import og_image

    assert og_image('<head><meta property="og:image" content="https://x.de/s.jpg"></head>') == "https://x.de/s.jpg"
    assert og_image('<meta name="og:image" content="http://x.de/s.jpg">') is None
    assert og_image("<p>nothing</p>") is None
