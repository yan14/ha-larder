"""Tests 6.16.1 (#293): recipes from links that were not read."""

from custom_components.larder.recipe_link import RecipeLinkError, looks_blocked, page_text, parse_recipe
from homeassistant.core import HomeAssistant, SupportsResponse

from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401

LINE_BREAKS = """<html><head><script type='application/ld+json'>
<!--
{"@context": "https://schema.org", "@graph": [{"@type": "Article", "mainEntity": {"@type": "https://schema.org/Recipe",
 "name": "Erbsen-Ricotta-Küchlein", "recipeIngredient": ["300 g Erbsen", "250 g Ricotta"],
 "recipeInstructions": "Erbsen kochen.
Mit Ricotta mischen."}}]}
-->
</script></head><body></body></html>"""

MICRODATA = """<html><body><div itemscope itemtype="https://schema.org/Recipe">
<h1 itemprop="name">Chicken Nuggets</h1><meta itemprop="totalTime" content="PT40M">
<ul><li itemprop="recipeIngredient">500 g Hähnchenbrust</li><li itemprop="recipeIngredient">100 g <b>Cornflakes</b></li></ul>
<div itemprop="recipeInstructions"><p>Fleisch würfeln.</p></div></div></body></html>"""

PLAIN = """<html><head><script>var x = 1;</script></head><body><nav>Menü Rezepte Shop</nav>
<h1>Smashed Potatoes</h1><p>Zutaten</p><ul><li>800 g Drillinge</li><li>Quark</li></ul><p>Kartoffeln kochen, flach drücken, backen.</p>
<footer>Impressum</footer></body></html>"""


def test_more_pages_are_read() -> None:
    recipe = parse_recipe(LINE_BREAKS)
    assert recipe["title"] == "Erbsen-Ricotta-Küchlein" and recipe["ingredients"] == ["300 g Erbsen", "250 g Ricotta"]
    assert recipe["steps"] == ["Erbsen kochen.", "Mit Ricotta mischen."]
    recipe = parse_recipe(MICRODATA)
    assert recipe == {"title": "Chicken Nuggets", "ingredients": ["500 g Hähnchenbrust", "100 g Cornflakes"], "steps": ["Fleisch würfeln."], "minutes": 40}
    try:
        parse_recipe(PLAIN)
        raise AssertionError("no recipe data")
    except RecipeLinkError as err:
        assert err.code == "no_recipe"
    text = page_text(PLAIN)
    assert "800 g Drillinge" in text and "Menü" not in text and "Impressum" not in text and "var x" not in text
    assert looks_blocked("<html><title>Just a moment...</title><div id='cf-challenge'></div></html>")
    assert not looks_blocked(PLAIN)


def _fake_ai(hass, data):
    calls: list[dict] = []

    async def handler(call):
        calls.append(dict(call.data))
        return {"conversation_id": "x", "data": data}

    hass.services.async_register("ai_task", "generate_data", handler, supports_response=SupportsResponse.ONLY)
    return calls


async def test_link_without_recipe_data_goes_to_the_ai(hass: HomeAssistant, hass_ws_client, aioclient_mock) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    aioclient_mock.get("https://koch.example/plain", text=PLAIN)
    aioclient_mock.get("https://koch.example/robot", text="<html><title>Just a moment...</title><div class='cf-challenge'></div></html>")
    aioclient_mock.get("https://koch.example/forbidden", status=403)
    res = await _ws(hass, hass_ws_client, type="larder/recipe_from_url", url="https://koch.example/plain")
    assert not res["success"] and res["error"]["code"] == "no_recipe"  # without an AI task nothing is guessed
    calls = _fake_ai(hass, {"found": True, "title": "Smashed Potatoes", "ingredients": ["800 g Drillinge", "Quark"], "steps": ["Kartoffeln kochen."]})
    res = await _ws(hass, hass_ws_client, type="larder/recipe_from_url", url="https://koch.example/plain")
    assert res["success"], res
    recipe = res["result"]["recipe"]
    assert recipe["ai"] is True and recipe["source"] == "link" and recipe["title"] == "Smashed Potatoes"
    assert "800 g Drillinge" in calls[0]["instructions"] and "attachments" not in calls[0]
    for url in ("https://koch.example/robot", "https://koch.example/forbidden"):
        res = await _ws(hass, hass_ws_client, type="larder/recipe_from_url", url=url)
        assert not res["success"] and res["error"]["code"] == "blocked"
    assert len(calls) == 1
