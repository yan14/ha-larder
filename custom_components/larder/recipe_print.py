"""7.9 (#401): a recipe on paper – a plain print page (A4, black and white, photo optional).

`GET /api/larder/recipe.html?id=…&servings=4&qr=1` or `?cookbook=…` (a signed link from the dashboard): title, photo,
servings and time, the ingredients scaled to `servings` (with section headings, #393), the steps; optionally a QR
code that opens the recipe in Larder, and (7.52, `share=1`) a large one that holds the whole recipe. A whole cookbook prints one recipe per page. *Print* or *Save as PDF* in
the browser.
"""

from __future__ import annotations

import html
from typing import Any

from aiohttp import web

from homeassistant.components.http import KEY_HASS, HomeAssistantView
from homeassistant.core import HomeAssistant, callback

from .const import DOMAIN, PANEL_URL_PATH, lang_code, pick

URL = f"/api/{DOMAIN}/recipe.html"
DATA_VIEW = "recipe_print_view"

_TEXT: dict[str, dict[str, Any]] = {
    "de": {"print": "🖨 Drucken", "servings": lambda n: f"für {n} Personen", "minutes": lambda n: f"{n} Min.", "work": lambda n: f"{n} Min. Arbeit",
           "ingredients": "Zutaten", "steps": "Zubereitung", "source": "Quelle", "qr": "In Larder öffnen", "scan": "Ganzes Rezept: mit der Kamera scannen", "none": "Kein Rezept gefunden."},
    "en": {"print": "🖨 Print", "servings": lambda n: f"serves {n}", "minutes": lambda n: f"{n} min", "work": lambda n: f"{n} min work",
           "ingredients": "Ingredients", "steps": "Method", "source": "Source", "qr": "Open in Larder", "scan": "The whole recipe: scan with the camera", "none": "No recipe found."},
    "fr": {"print": "🖨 Imprimer", "servings": lambda n: f"pour {n} personnes", "minutes": lambda n: f"{n} min", "work": lambda n: f"{n} min de travail",
           "ingredients": "Ingrédients", "steps": "Préparation", "source": "Source", "qr": "Ouvrir dans Larder", "scan": "Toute la recette : scanner avec l'appareil photo", "none": "Aucune recette trouvée."},
    "nl": {"print": "🖨 Afdrukken", "servings": lambda n: f"voor {n} personen", "minutes": lambda n: f"{n} min", "work": lambda n: f"{n} min werk",
           "ingredients": "Ingrediënten", "steps": "Bereiding", "source": "Bron", "qr": "Openen in Larder", "scan": "Het hele recept: scan met de camera", "none": "Geen recept gevonden."},
}

_STYLE = """
@page { size: A4; margin: 14mm; }
* { box-sizing: border-box; }
body { font-family: -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #000; margin: 16px; font-size: 13px; line-height: 1.4; }
.bar { margin-bottom: 12px; }
.bar button { font-size: 14px; padding: 6px 14px; }
article { page-break-after: always; break-after: page; }
article:last-child { page-break-after: auto; break-after: auto; }
header { display: flex; gap: 16px; align-items: flex-start; }
header .text { flex: 1; }
h1 { font-size: 22px; margin: 0 0 4px; }
.meta { color: #333; }
img.photo { width: 160px; height: 120px; object-fit: cover; border-radius: 8px; }
.cols { display: grid; grid-template-columns: 1fr 2fr; gap: 20px; margin-top: 14px; }
h2 { font-size: 15px; margin: 0 0 6px; border-bottom: 1px solid #000; }
ul { padding-left: 18px; margin: 0; }
li.section { list-style: none; margin: 8px 0 2px -18px; font-weight: 600; }
ol { padding-left: 20px; margin: 0; }
ol li { margin-bottom: 6px; }
footer { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 16px; font-size: 11px; color: #333; }
.qr svg { width: 84px; height: 84px; }
.share { margin-top: 16px; text-align: center; page-break-inside: avoid; break-inside: avoid; }
.share svg { width: 62mm; height: 62mm; display: block; margin: 0 auto; }
@media print { .bar { display: none; } body { margin: 0; } }
"""


def build_recipe(recipe: dict[str, Any], info: dict[str, Any] | None, image: str | None, qr: str | None, language: str, share: str | None = None) -> str:
    """One recipe as an <article>."""
    text = pick(_TEXT, language)
    esc = html.escape
    meta = []
    servings = (info or {}).get("for") or (info or {}).get("servings")
    if servings:
        meta.append(text["servings"](int(servings)))
    if recipe.get("minutes"):
        meta.append(text["minutes"](int(recipe["minutes"])))
    if recipe.get("work_minutes") and recipe["work_minutes"] != recipe.get("minutes"):  # 7.50 (#504)
        meta.append(text["work"](int(recipe["work_minutes"])))
    parts = (info or {}).get("parts") or [{"line": line} for line in recipe.get("ingredients") or []]
    items = []
    for part in parts:
        line = str(part.get("line") or "")
        if part.get("section") or (line.endswith(":") and len(line) <= 60 and not any(c.isdigit() for c in line)):
            items.append(f'<li class="section">{esc(line.rstrip(":"))}</li>')
        elif not line.casefold().startswith(("portionen:", "servings:", "portions:", "porties:")):
            items.append(f"<li>{esc(line)}</li>")
    steps = "".join(f"<li>{esc(str(s))}</li>" for s in recipe.get("steps") or [])
    photo = f'<img class="photo" src="{esc(image)}" alt="">' if image else ""
    source = recipe.get("url")
    foot_left = f'{esc(text["source"])}: {esc(source)}' if source else ""
    foot_right = f'<div class="qr" title="{esc(text["qr"])}">{qr}</div>' if qr else ""
    large = f'<div class="share">{share}<strong>{esc(recipe.get("title") or "")}</strong><br>{esc(text["scan"])}</div>' if share else ""
    return (
        f'<article><header><div class="text"><h1>{esc(recipe.get("title") or "")}</h1>'
        f'<div class="meta">{esc(" · ".join(meta))}</div></div>{photo}</header>'
        f'<div class="cols"><section><h2>{esc(text["ingredients"])}</h2><ul>{"".join(items)}</ul></section>'
        f'<section><h2>{esc(text["steps"])}</h2><ol>{steps}</ol></section></div>{large}'
        f"<footer><span>{foot_left}</span>{foot_right}</footer></article>"
    )


def build_page(articles: list[str], title: str, language: str) -> str:
    text = pick(_TEXT, language)
    esc = html.escape
    body = "".join(articles) or f"<p>{esc(text['none'])}</p>"
    return (
        f'<!DOCTYPE html><html lang="{lang_code(language)}"><head><meta charset="utf-8">'
        f'<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer">'
        f"<title>{esc(title)}</title><style>{_STYLE}</style></head><body>"
        f'<div class="bar"><button type="button" onclick="window.print()">{esc(text["print"])}</button></div>{body}</body></html>'
    )


def _base_url(hass: HomeAssistant) -> str | None:
    from homeassistant.helpers.network import NoURLAvailableError, get_url  # noqa: PLC0415

    try:
        return get_url(hass, prefer_external=True)
    except NoURLAvailableError:
        return None


async def async_recipe_page(hass: HomeAssistant, recipe_ids: list[str], servings: int | None, with_qr: bool, title: str | None = None, scale: float | None = None, with_share: bool = False) -> str:
    from .checkout import qr_svg  # noqa: PLC0415
    from .cooking import async_recipe_info  # noqa: PLC0415
    from .recipe_book import async_get_recipe_book  # noqa: PLC0415
    from .recipe_pictures import async_get_recipe_pictures  # noqa: PLC0415
    from .recipe_share import async_shared, share_link, share_qr  # noqa: PLC0415

    book = await async_get_recipe_book(hass)
    pictures = await async_get_recipe_pictures(hass)
    language = hass.config.language or "en"
    base = _base_url(hass) if with_qr else None
    articles = []
    first = None
    for recipe_id in recipe_ids:
        recipe = book.get(recipe_id)
        if recipe is None:
            continue
        first = first or recipe.get("title")
        info = await async_recipe_info(hass, recipe, servings, scale, keep_choices=True)
        image = pictures.url(recipe_id) or recipe.get("image_url")
        qr = qr_svg(f"{base}/{PANEL_URL_PATH}?view=recipes&recipe={recipe_id}") if base else None
        code = await hass.async_add_executor_job(share_qr, share_link(await async_shared(hass, recipe, servings, scale))) if with_share else None
        articles.append(build_recipe(recipe, info, image, qr, language, code[0] if code else None))
    return build_page(articles, title or first or "Larder", language)


class RecipePrintView(HomeAssistantView):
    """GET /api/larder/recipe.html?id=…&servings=4&qr=1 or ?cookbook=… (signed link)."""

    url = URL
    name = f"api:{DOMAIN}:recipe_print"

    async def get(self, request: web.Request) -> web.Response:
        from .recipe_book import async_get_recipe_book  # noqa: PLC0415

        hass = request.app[KEY_HASS]
        try:
            servings = max(1, min(100, int(request.query["servings"]))) if request.query.get("servings") else None
        except ValueError:
            servings = None
        try:  # 7.51 (#505): for another baking tin
            scale = max(0.1, min(10.0, float(request.query["scale"]))) if request.query.get("scale") else None
        except ValueError:
            scale = None
        title = None
        if cookbook_id := request.query.get("cookbook"):
            book = await async_get_recipe_book(hass)
            cookbook = next((c for c in book.cookbooks if c["id"] == cookbook_id), None)
            ids = book.cookbook_recipes(cookbook) if cookbook else []
            title = cookbook["name"] if cookbook else None
            servings = scale = None  # every recipe for its own servings
        else:
            ids = [request.query.get("id", "")]
        page = await async_recipe_page(hass, ids, servings, request.query.get("qr") == "1", title, scale, request.query.get("share") == "1")
        return web.Response(text=page, content_type="text/html", headers={"Cache-Control": "no-store"})


@callback
def async_setup_recipe_print(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get(DATA_VIEW) or getattr(hass, "http", None) is None:
        return
    hass.http.register_view(RecipePrintView())
    domain_data[DATA_VIEW] = True
