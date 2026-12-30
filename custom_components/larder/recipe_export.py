"""7.52 (Block 137, #506): export recipes as one file – all, a cookbook or chosen ones – and read them again completely.

A zip in the layout of the Nextcloud Cookbook app, which Mealie, Tandoor and others import:

    Recipes/<title>/recipe.json   schema.org Recipe
    Recipes/<title>/full.jpg      the own photo
    larder.json                   the cookbooks (all recipes and cookbooks only)

What schema.org has no field for is in `recipe.json` under `larder`; Larder reads it again (`from_larder`). With
`personal` that includes notes, stars and the history with its photos (`plate-1.jpg` …) – a backup; without it the
file is meant for others. Import: recipe_import.py.
"""

from __future__ import annotations

from collections.abc import Callable
from contextlib import suppress
from copy import deepcopy
from datetime import datetime, timedelta
import json
import os
from pathlib import Path
import re
import secrets
import tempfile
from typing import Any
import unicodedata
import zipfile

from aiohttp import web
import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.components.http import KEY_HASS, HomeAssistantView
from homeassistant.components.http.auth import async_sign_path
from homeassistant.core import HomeAssistant, callback
from homeassistant.util import dt as dt_util

from .const import DIETS, DOMAIN

URL = f"/api/{DOMAIN}/recipe_export"
DATA_JOBS = "recipe_export_jobs"
EXPORT_FORMAT = 1
VALID = timedelta(minutes=15)
MAX_JOBS = 5
_SHARED = ("title", "ingredients", "steps", "minutes", "work_minutes", "servings", "diets", "tags", "equipment", "cookware", "check_only", "url", "image_url")
_PERSONAL = ("rating", "favorite", "note", "cooked", "cooked_count", "original", "created")


def _iso(minutes: Any) -> str | None:
    return f"PT{int(minutes)}M" if minutes else None


def folder_name(title: str, taken: set[str]) -> str:
    """Letters, digits, spaces and hyphens only (what every importer accepts), each once."""
    text = title.replace("ß", "ss")
    for umlaut, plain in (("ä", "ae"), ("ö", "oe"), ("ü", "ue"), ("Ä", "Ae"), ("Ö", "Oe"), ("Ü", "Ue")):
        text = text.replace(umlaut, plain)
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    name = " ".join(re.sub(r"[^A-Za-z0-9 -]+", " ", text).split())[:60].strip(" -") or "Recipe"
    unique, n = name, 2
    while unique.casefold() in taken:
        unique, n = f"{name} {n}", n + 1
    taken.add(unique.casefold())
    return unique


def recipe_json(recipe: dict[str, Any], personal: bool, photo: bool, substitutes: list[dict[str, Any]] | None = None) -> dict[str, Any]:
    """schema.org Recipe plus everything Larder knows under `larder`."""
    own = {k: deepcopy(recipe[k]) for k in (*_SHARED, *(_PERSONAL if personal else ())) if recipe.get(k) not in (None, "", [])}
    if substitutes:
        own["substitutes"] = [{k: r[k] for k in ("for", "use", "note") if r.get(k)} for r in substitutes]
    # the headings of the ingredients stay lines, like everywhere in Larder ("Teig:")
    data = {
        "@context": "https://schema.org",
        "@type": "Recipe",
        "name": recipe.get("title"),
        "description": (recipe.get("note") or "") if personal else "",
        "recipeIngredient": list(recipe.get("ingredients") or []),
        "recipeInstructions": list(recipe.get("steps") or []),
        "recipeYield": recipe.get("servings"),
        "prepTime": _iso(recipe.get("work_minutes")),
        "totalTime": _iso(recipe.get("minutes")),
        "keywords": ",".join(recipe.get("tags") or []),
        "url": recipe.get("url"),
        "image": "full.jpg" if photo else None,
        "larder": {"format": EXPORT_FORMAT, "id": recipe.get("id"), **own},
    }
    return {k: v for k, v in data.items() if v is not None}


def write_zip(path: str, recipes: list[dict[str, Any]], personal: bool, picture: Callable[[str], bytes | None], substitutes: list[dict[str, Any]], cookbooks: list[dict[str, Any]] | None) -> None:
    """Runs in the executor; one recipe after the other, so photos never pile up in memory."""
    taken: set[str] = set()
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as archive:
        for recipe in recipes:
            folder = f"Recipes/{folder_name(str(recipe.get('title') or ''), taken)}"
            photo = picture(recipe["id"])
            data = recipe_json(recipe, personal, bool(photo), [s for s in substitutes if s.get("recipe_id") == recipe["id"]])
            for i, entry in enumerate(data["larder"].get("cooked") or [], 1):
                plate = picture(entry["plate"]) if entry.get("plate") else None
                entry.pop("plate", None)
                if plate:
                    entry["plate"] = f"plate-{i}.jpg"
                    archive.writestr(f"{folder}/plate-{i}.jpg", plate, zipfile.ZIP_STORED)
            archive.writestr(f"{folder}/recipe.json", json.dumps(data, ensure_ascii=False, indent=2))
            if photo:
                archive.writestr(f"{folder}/full.jpg", photo, zipfile.ZIP_STORED)
        if cookbooks is not None:
            archive.writestr("larder.json", json.dumps({"larder_recipes": EXPORT_FORMAT, "cookbooks": cookbooks}, ensure_ascii=False, indent=2))


# ----- reading it again -----


def _strings(value: Any, longest: int, most: int) -> list[str]:
    return [t for v in value[:most] if isinstance(v, str) and (t := v.strip()[:longest])] if isinstance(value, list) else []


def _count(value: Any, most: int) -> int | None:
    return value if isinstance(value, int) and not isinstance(value, bool) and 1 <= value <= most else None


def _when(value: Any) -> str | None:
    try:
        return value if isinstance(value, str) and len(value) <= 40 and datetime.fromisoformat(value) else None
    except ValueError:
        return None


def from_larder(data: dict[str, Any]) -> tuple[dict[str, Any], dict[str, Any]] | None:
    """(what the preview shows, the rest) of a recipe Larder wrote – checked like any other file."""
    from .recipe_book import MAX_HISTORY, MAX_NOTE, clean_original  # noqa: PLC0415 - avoids an import cycle
    from .recipe_versions import clean_substitutes  # noqa: PLC0415

    own = data.get("larder")
    if not isinstance(own, dict) or not isinstance(own.get("title"), str):
        return None
    recipe: dict[str, Any] = {"title": " ".join(own["title"].split())[:120], "ingredients": _strings(own.get("ingredients"), 300, 100), "steps": _strings(own.get("steps"), 300, 100)}
    if not recipe["title"] or not (recipe["ingredients"] or recipe["steps"]):
        return None
    for key, most in (("minutes", 1440), ("work_minutes", 1440), ("servings", 100), ("rating", 5)):
        if number := _count(own.get(key), most):
            recipe[key] = number
    if isinstance(own.get("url"), str) and re.match(r"https?://", own["url"]):
        recipe["url"] = own["url"][:500]
    if tags := _strings(own.get("tags"), 30, 20):
        recipe["tags"] = tags
    extra: dict[str, Any] = {}
    if diets := [d for d in DIETS if d in _strings(own.get("diets"), 30, 20)]:
        extra["diets"] = diets
    for key in ("equipment", "cookware"):
        if isinstance(own.get(key), list):
            extra[key] = _strings(own[key], 30, 60)
    if checks := _strings(own.get("check_only"), 200, 100):
        extra["check_only"] = checks
    if isinstance(own.get("image_url"), str) and own["image_url"].startswith("https://"):
        extra["image_url"] = own["image_url"][:1000]
    if isinstance(own.get("note"), str):
        extra["note"] = own["note"][:MAX_NOTE]
    if own.get("favorite") is True:
        extra["favorite"] = True
    if created := _when(own.get("created")):
        extra["created"] = created
    if isinstance(original := own.get("original"), dict) and (
        kept := clean_original({"title": str(original.get("title") or "")[:120], "ingredients": _strings(original.get("ingredients"), 300, 100), "steps": _strings(original.get("steps"), 300, 100), "check_only": _strings(original.get("check_only"), 200, 100)})
    ):
        extra["original"] = kept
    cooked = []
    for entry in own["cooked"][:MAX_HISTORY] if isinstance(own.get("cooked"), list) else []:
        if not isinstance(entry, dict) or not (at := _when(entry.get("at"))):
            continue
        kept = {"at": at}
        if servings := _count(entry.get("servings"), 100):
            kept["servings"] = servings
        for key, longest in (("by", 80), ("note", MAX_NOTE)):
            if isinstance(entry.get(key), str) and entry[key].strip():
                kept[key] = entry[key].strip()[:longest]
        for key in ("cost", "unpriced"):
            if isinstance(entry.get(key), int | float) and not isinstance(entry[key], bool) and 0 <= entry[key] < 1e6:
                kept[key] = entry[key]
        if isinstance(entry.get("plate"), str) and re.fullmatch(r"plate-\d{1,3}\.jpg", entry["plate"]):
            kept["plate"] = entry["plate"]
        cooked.append(kept)
    if cooked:
        extra["cooked"] = cooked
        extra["cooked_count"] = max(len(cooked), _count(own.get("cooked_count"), 100_000) or 0)
    if rules := clean_substitutes(own.get("substitutes") if isinstance(own.get("substitutes"), list) else []):
        extra["substitutes"] = rules
    if isinstance(own.get("id"), str):
        extra["old_id"] = own["id"][:40]
    return recipe, extra


# ----- the file -----


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/recipe_export",
        vol.Optional("recipe_ids"): vol.All([vol.All(str, vol.Length(max=40))], vol.Length(min=1, max=500)),
        vol.Optional("cookbook"): vol.All(str, vol.Length(max=40)),
        vol.Optional("personal", default=False): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_recipe_export(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """What to export (nothing chosen: all) → a signed address for the download and how many recipes it holds."""
    from .recipe_book import async_get_recipe_book  # noqa: PLC0415

    book = await async_get_recipe_book(hass)
    whole = False
    if cookbook_id := msg.get("cookbook"):
        cookbook = next((c for c in book.cookbooks if c["id"] == cookbook_id), None)
        ids = book.cookbook_recipes(cookbook) if cookbook else []
    elif "recipe_ids" in msg:
        ids = [i for i in dict.fromkeys(msg["recipe_ids"]) if book.get(i)]
    else:
        ids, whole = [r["id"] for r in book.as_list()], True
    if not ids:
        connection.send_error(msg["id"], "not_found", "no recipes")
        return
    now = dt_util.utcnow()
    jobs = hass.data.setdefault(DOMAIN, {}).setdefault(DATA_JOBS, {})
    for key in [k for k, job in jobs.items() if job["until"] < now] + list(jobs)[: max(0, len(jobs) - MAX_JOBS + 1)]:
        jobs.pop(key, None)
    token = secrets.token_urlsafe(16)
    jobs[token] = {"ids": ids, "personal": msg["personal"], "cookbooks": whole, "until": now + VALID}
    connection.send_result(msg["id"], {"path": async_sign_path(hass, f"{URL}/{token}", VALID), "count": len(ids)})


class RecipeExportView(HomeAssistantView):
    """GET /api/larder/recipe_export/<token> – the zip (address from larder/recipe_export)."""

    url = URL + "/{token}"
    name = f"api:{DOMAIN}:recipe_export"

    async def get(self, request: web.Request, token: str) -> web.StreamResponse:
        from .recipe_book import async_get_recipe_book  # noqa: PLC0415
        from .recipe_pictures import async_get_recipe_pictures  # noqa: PLC0415

        hass = request.app[KEY_HASS]
        job = hass.data.get(DOMAIN, {}).get(DATA_JOBS, {}).get(token)
        if job is None or job["until"] < dt_util.utcnow():
            return self.json_message("expired", 404)
        book = await async_get_recipe_book(hass)
        pictures = await async_get_recipe_pictures(hass)
        recipes = [deepcopy(r) for i in job["ids"] if (r := book.get(i))]
        cookbooks = deepcopy(book.cookbooks) if job["cookbooks"] else None
        handle, path = await hass.async_add_executor_job(tempfile.mkstemp, ".zip", "larder-export-")
        os.close(handle)
        try:
            await hass.async_add_executor_job(write_zip, path, recipes, job["personal"], pictures.read, deepcopy(book.substitutes), cookbooks)
            size = await hass.async_add_executor_job(os.path.getsize, path)
            name = f"larder-recipes-{dt_util.now().strftime('%Y-%m-%d')}.zip"
            response = web.StreamResponse(
                headers={"Content-Type": "application/zip", "Content-Length": str(size), "Content-Disposition": f'attachment; filename="{name}"', "Cache-Control": "no-store"}
            )
            await response.prepare(request)
            file = await hass.async_add_executor_job(Path(path).open, "rb")
            try:
                while chunk := await hass.async_add_executor_job(file.read, 262_144):
                    await response.write(chunk)
            finally:
                await hass.async_add_executor_job(file.close)
            await response.write_eof()
            return response
        finally:
            await hass.async_add_executor_job(_remove, path)


def _remove(path: str) -> None:
    with suppress(OSError):
        Path(path).unlink()


@callback
def async_setup_recipe_export(hass: HomeAssistant) -> None:
    from .recipe_share import ws_recipe_share  # noqa: PLC0415

    domain_data = hass.data.setdefault(DOMAIN, {})
    if DATA_JOBS in domain_data:
        return
    domain_data[DATA_JOBS] = {}
    websocket_api.async_register_command(hass, ws_recipe_share)
    websocket_api.async_register_command(hass, ws_recipe_export)
    if getattr(hass, "http", None) is not None:
        hass.http.register_view(RecipeExportView())
