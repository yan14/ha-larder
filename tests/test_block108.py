"""Tests Block 108 (7.20): product groups on one page, translate a recipe."""

from custom_components.larder.product_groups import parse_groups
from custom_components.larder.product_units import group_suggestions
from custom_components.larder.recipe_book import async_get_recipe_book
from custom_components.larder.recipe_translate import build_instructions, numbers
from custom_components.larder.stock_data import async_get_stock
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar

from .test_ai_estimate import _fake_ai
from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401
from .test_stock import _packs


async def _stocked(hass, ws, *names):
    await _setup(hass, "AAAA")
    area = ar.async_get(hass).async_create("Vorratsschrank")
    await _packs(hass, ws, [{"content": n, "quantity": 2, "unit": "pieces"} for n in names], area.id)
    return await async_get_stock(hass)


async def _change(hass, ws, **msg):
    return await _ws(hass, ws, type="larder/groups_change", **msg)


async def test_rename_merge_dissolve_undo(hass: HomeAssistant, hass_ws_client) -> None:
    stock = await _stocked(hass, hass_ws_client, "Vollmilch", "Fettarme Milch", "Milch", "Penne")
    res = (await _change(hass, hass_ws_client, action="assign", group="Milch", members=["Vollmilch", "Fettarme Milch"]))["result"]
    group = res["groups"][0]
    assert group["count"] == 6 and [m["name"] for m in group["members"]] == ["Fettarme Milch", "Milch", "Vollmilch"]
    assert [m["fixed"] for m in group["members"]] == [False, True, False]
    stock.set_group_minimum("Milch", 4)
    stock.set_group("H-Milch", "Milch")  # not in stock now
    stock.tracked["milch"] = {"content": "Milch", "source": "group_minimum", "at": "2099"}
    page = (await _ws(hass, hass_ws_client, type="larder/groups_get"))["result"]
    assert page["groups"][0]["absent"] == ["h-milch"] and page["groups"][0]["min"] == 4 and page["ai"] is False
    # rename: everything moves along, also the product named like the group and the entry on the shopping list
    res = (await _change(hass, hass_ws_client, action="rename", group="milch", name=" Milch-Sorten "))["result"]
    assert [(g["name"], g["min"], len(g["members"])) for g in res["groups"]] == [("Milch-Sorten", 4, 3)]
    assert stock.tracked["milch"]["content"] == "Milch-Sorten"
    page = (await _ws(hass, hass_ws_client, type="larder/groups_undo", undo=res["undo"]))["result"]
    assert [(g["name"], g["min"], len(g["members"])) for g in page["groups"]] == [("Milch", 4, 3)]
    assert stock.tracked["milch"]["content"] == "Milch" and "milch" not in stock.groups
    # once is enough
    assert (await _ws(hass, hass_ws_client, type="larder/groups_undo", undo=res["undo"]))["success"] is False
    # dissolve: products stay, the minimum goes; undo brings back both
    res = (await _change(hass, hass_ws_client, action="dissolve", group="Milch"))["result"]
    assert res["groups"] == [] and len(res["products"]) == 4 and stock.group_minimums == {}
    await _ws(hass, hass_ws_client, type="larder/groups_undo", undo=res["undo"])
    assert stock.group_minimums["milch"]["min"] == 4 and stock.groups["h-milch"] == "Milch"
    # undo leaves alone what was changed since
    res = (await _change(hass, hass_ws_client, action="dissolve", group="Milch"))["result"]
    stock.set_group("Vollmilch", "Frisches")
    await _ws(hass, hass_ws_client, type="larder/groups_undo", undo=res["undo"])
    assert stock.groups["vollmilch"] == "Frisches" and stock.groups["fettarme milch"] == "Milch"
    # rename into an existing group: one group with its own spelling
    res = (await _change(hass, hass_ws_client, action="rename", group="Milch", name="FRISCHES"))["result"]
    assert [g["name"] for g in res["groups"]] == ["Frisches"] and stock.group_minimums["frisches"]["min"] == 4
    # out of the group; nothing to change is an error
    await _change(hass, hass_ws_client, action="assign", group=None, members=["Vollmilch"])
    assert stock.group_of("Vollmilch") is None
    for msg in ({"action": "dissolve", "group": "Gibtsnicht"}, {"action": "rename", "group": "Frisches", "name": " "}, {"action": "accept", "members": ["Penne"]}):
        assert (await _change(hass, hass_ws_client, **msg))["success"] is False


async def test_suggestions_accept_left_out_declined(hass: HomeAssistant, hass_ws_client) -> None:
    stock = await _stocked(hass, hass_ws_client, "Vollmilch", "Fettarme Milch", "Kokosmilch", "Heinz Ketchup", "Curry Ketchup")
    page = (await _ws(hass, hass_ws_client, type="larder/groups_get"))["result"]
    assert [s["group"] for s in page["suggestions"]] == ["Milch", "Ketchup"]
    res = (await _change(hass, hass_ws_client, action="accept", key="milch", group="Milch", members=["Vollmilch", "Fettarme Milch"], left_out=["Kokosmilch"]))["result"]
    assert [s["group"] for s in res["suggestions"]] == ["Ketchup"] and stock.group_of("Kokosmilch") is None
    assert res["declined"] == [{"key": "milch|kokosmilch", "group": "milch", "product": "kokosmilch"}]
    res = (await _change(hass, hass_ws_client, action="decline", key="ketchup"))["result"]
    assert res["suggestions"] == []
    # data care agrees
    assert (await _ws(hass, hass_ws_client, type="larder/data_gaps"))["result"]["group_suggestions"] == []
    res = (await _ws(hass, hass_ws_client, type="larder/groups_declined", keys=["ketchup"]))["result"]
    assert [s["group"] for s in res["suggestions"]] == ["Ketchup"] and len(res["declined"]) == 1
    res = (await _ws(hass, hass_ws_client, type="larder/groups_declined"))["result"]
    assert res["declined"] == [] and {s["group"] for s in res["suggestions"]} == {"Ketchup", "Milch"}
    many = [f"{a}{b}" for b in ("Milch", "Käse", "Wurst", "Brot", "Saft", "Tee", "Salat", "Suppe", "Nudel", "Kuchen", "Torte", "Sahne") for a in ("Alpha ", "Beta ")]
    assert len(group_suggestions(many, lambda n: None, [], set())) == 10
    assert len(group_suggestions(many, lambda n: None, [], set(), 200)) == 11  # "Tee" is too short


async def test_ai_suggestions(hass: HomeAssistant, hass_ws_client) -> None:
    stock = await _stocked(hass, hass_ws_client, "Penne", "Fusilli", "Spaghetti", "Vollmilch", "Salz")
    assert (await _ws(hass, hass_ws_client, type="larder/groups_suggest_ai"))["error"]["code"] == "ai_unavailable"
    leisure = ar.async_get(hass).async_create("Hausbar")
    from custom_components.larder.household import async_set_area_scope

    async_set_area_scope(hass, leisure.id, "leisure")
    await _packs(hass, hass_ws_client, [{"content": "Geheimer Rum", "quantity": 1, "unit": "pieces"}], leisure.id)
    calls = _fake_ai(hass, {"groups": [
        {"name": "Nudeln", "products": ["penne", "Fusilli", "Spaghetti", "Erfunden"]},
        {"name": "Allein", "products": ["Salz"]},
        {"name": "Doppelt", "products": ["Penne", "Salz"]},
    ]})
    found = (await _ws(hass, hass_ws_client, type="larder/groups_suggest_ai"))["result"]["suggestions"]
    assert found == [{"key": "ai:nudeln", "group": "Nudeln", "members": ["Fusilli", "Penne", "Spaghetti"], "exists": False, "ai": True}]
    text = calls[0]["instructions"]
    assert "- Vollmilch" in text and "Rum" not in text and stock.groups == {}
    # declined: not again
    await _change(hass, hass_ws_client, action="decline", key="ai:nudeln")
    found = (await _ws(hass, hass_ws_client, type="larder/groups_suggest_ai"))["result"]["suggestions"]
    assert [s["key"] for s in found] == ["ai:doppelt"]


def test_parse_groups() -> None:
    kinds = {"Penne": "pack", "Fusilli": "pack", "Zewa": "household", "Oatly": "pack"}
    assert parse_groups({"groups": [{"name": "Mix", "products": ["Penne", "Fusilli", "Zewa"]}]}, kinds, [], set())[0]["members"] == ["Fusilli", "Penne"]
    # one product for an existing group, with its spelling
    assert parse_groups({"groups": [{"name": "milch", "products": "Oatly"}]}, kinds, ["Milch"], set())[0]["group"] == "Milch"
    assert parse_groups({"groups": [{"name": "Milch", "products": ["Oatly"]}]}, kinds, ["Milch"], {"milch|oatly"}) == []
    for broken in (None, [], {"groups": "x"}, {"groups": [1, {"name": ""}]}):
        assert parse_groups(broken, kinds, [], set()) == []


async def test_translate_saved_recipe_and_back(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    hass.config.language = "de"
    english = {"title": "Pancakes", "ingredients": ["Batter:", "200 g flour", "1 ½ cups milk", "1 pinch of salt"], "steps": ["Mix.", "Bake at 350°F for 10 minutes."]}
    book = await async_get_recipe_book(hass)
    recipe = (await _ws(hass, hass_ws_client, type="larder/recipe_save", **english, tags=["süß"], note="lecker"))["result"]["recipe"]
    rid = recipe["id"]
    await _ws(hass, hass_ws_client, type="larder/recipe_rate", recipe_id=rid, rating=5)
    await _ws(hass, hass_ws_client, type="larder/recipe_check_only", recipe_id=rid, line="1 pinch of salt", check_only=True)
    checks = list(book.get(rid)["check_only"])
    calls = _fake_ai(hass, {"title": "Pfannkuchen", "ingredients": ["Teig", "200 g Mehl", "350 ml Milch", "4. 1 Prise Salz"], "steps": ["Mischen.", "Bei 350°F 10 Minuten backen."]})
    res = (await _ws(hass, hass_ws_client, type="larder/recipe_translate", recipe_id=rid))["result"]
    got = res["recipe"]
    # the heading keeps its colon, a converted amount is not taken over, the numbering is dropped
    assert got["ingredients"] == ["Teig:", "200 g Mehl", "1 ½ cups milk", "1 Prise Salz"] and res["kept"] == 1
    assert (got["title"], got["rating"], got["tags"], got["note"]) == ("Pfannkuchen", 5, ["süß"], "lecker")
    assert {k: got["original"][k] for k in english} == english and got["check_only"] != checks and len(got["check_only"]) == 1
    assert "'de'" in calls[0]["instructions"]
    # editing keeps the original; a second translation does not replace it
    await _ws(hass, hass_ws_client, type="larder/recipe_save", recipe_id=rid, title="Pfannkuchen!", ingredients=got["ingredients"], steps=got["steps"])
    await _ws(hass, hass_ws_client, type="larder/recipe_translate", recipe_id=rid)
    assert book.get(rid)["original"]["title"] == "Pancakes"
    back = (await _ws(hass, hass_ws_client, type="larder/recipe_original", recipe_id=rid))["result"]["recipe"]
    assert {k: back[k] for k in english} == english and "original" not in back and back["check_only"] == checks and back["rating"] == 5
    assert (await _ws(hass, hass_ws_client, type="larder/recipe_original", recipe_id=rid))["success"] is False


async def test_translate_draft_and_errors(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    draft = {"title": "Soup", "ingredients": ["1 onion"], "steps": ["Cook."]}
    assert (await _ws(hass, hass_ws_client, type="larder/recipe_translate", **draft))["error"]["code"] == "ai_unavailable"
    assert (await _ws(hass, hass_ws_client, type="larder/recipe_translate", recipe_id="nope"))["error"]["code"] == "not_found"
    _fake_ai(hass, {"title": "Suppe", "ingredients": ["1 Zwiebel"], "steps": ["Kochen."]})
    res = (await _ws(hass, hass_ws_client, type="larder/recipe_translate", **draft))["result"]
    assert res == {"recipe": {"title": "Suppe", "ingredients": ["1 Zwiebel"], "steps": ["Kochen."]}, "kept": 0}
    saved = (await _ws(hass, hass_ws_client, type="larder/recipe_save", **res["recipe"], original=draft))["result"]["recipe"]
    assert saved["original"] == draft
    # a line too many or too few: nothing is taken over
    _fake_ai(hass, {"title": "Suppe", "ingredients": ["1 Zwiebel", "Salz"], "steps": ["Kochen."]})
    assert (await _ws(hass, hass_ws_client, type="larder/recipe_translate", recipe_id=saved["id"]))["error"]["code"] == "ai_failed"
    assert (await async_get_recipe_book(hass)).get(saved["id"])["title"] == "Suppe"


async def test_check_only_keeps_cookbooks_in_the_file(hass: HomeAssistant, hass_ws_client, hass_storage) -> None:
    await _setup(hass, "AAAA")
    recipe = (await _ws(hass, hass_ws_client, type="larder/recipe_save", title="Brot", ingredients=["Salz"]))["result"]["recipe"]
    await _ws(hass, hass_ws_client, type="larder/cookbook_save", name="Backen", recipe_ids=[recipe["id"]])
    await _ws(hass, hass_ws_client, type="larder/recipe_check_only", recipe_id=recipe["id"], line="Salz", check_only=True)
    assert [c["name"] for c in hass_storage["larder.recipes"]["data"]["cookbooks"]] == ["Backen"]


def test_numbers() -> None:
    assert numbers("1½ cups") == numbers("1 1/2 Tassen") and numbers("1.5 kg") == numbers("1,5 kg")
    assert numbers("350°F") != numbers("180°C")
    assert "exactly 1 entries and steps exactly 0" in build_instructions("fr", "x", ["1 egg"], [])
