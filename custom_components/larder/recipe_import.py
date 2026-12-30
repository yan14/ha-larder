"""Import recipe exports (7.10, #376): Paprika, Mealie, Tandoor and Cooklang – once, nothing online.

*More → Import recipes* sends the file to `POST /api/larder/recipe_import` (administrators). Larder reads it here and
answers with a preview (how many recipes, which are already in the recipe book); `larder/recipe_import` then takes the
chosen ones over (source `import`). Like the Grocy import nothing is merged with existing recipes and no picture
or link is fetched.

Formats:
- Paprika: `.paprikarecipes` (a zip of gzipped JSON) or one `.paprikarecipe`.
- Mealie: the recipe export (zip with one JSON per recipe) or one recipe JSON; schema.org JSON works too.
- Tandoor: the export zip (one zip per recipe with `recipe.json`) or one `recipe.json`.
- Cooklang: `.cook` files, alone or in a zip (the file name is the title).
- 7.52 (#506): Larder's own export (recipe_export.py) with photos, notes, stars, history and cookbooks, and other zips
  in the layout of the Nextcloud Cookbook app (`recipe.json` with `full.jpg` beside it).

The uploaded file waits in a temporary file until the import (`token` in the preview), so that photos do not travel to the
browser and back.
"""

from __future__ import annotations

from contextlib import suppress
import gzip
import io
import json
import os
from pathlib import Path
import re
import secrets
import tempfile
from typing import TYPE_CHECKING, Any
import zipfile
import zlib

from aiohttp import web
import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.components.http import KEY_HASS, HomeAssistantView
from homeassistant.const import EVENT_HOMEASSISTANT_STOP
from homeassistant.core import HomeAssistant, callback

from .const import DOMAIN
from .journal import journal_user
from .mealie import minutes_of, servings_from, to_larder
from .recipe_export import from_larder

if TYPE_CHECKING:
    from .recipe_book import RecipeBook

URL = f"/api/{DOMAIN}/recipe_import"
DATA_VIEW = "recipe_import_view"
MAX_UPLOAD = 100 * 1024 * 1024  # 7.52: with photos (before 25 MB)
DATA_UPLOAD = "recipe_import_upload"
MAX_ENTRY = 5 * 1024 * 1024  # one file inside a zip, unpacked
MAX_ENTRIES = 5000
MAX_PHOTO = 15 * 1024 * 1024
MAX_IMPORT = 500


def _text(value: Any) -> str:
    return " ".join(str(value or "").split())


def _lines(value: Any) -> list[str]:
    if isinstance(value, list):
        return [t for v in value if (t := _text(v))]
    return [t for line in str(value or "").splitlines() if (t := _text(line))]


def _quantity(value: Any) -> str:
    try:
        number = float(value)
    except (TypeError, ValueError):
        return _text(value)
    if number <= 0:
        return ""
    return str(round(number)) if abs(number - round(number)) < 1e-6 else f"{number:.2f}".rstrip("0").rstrip(".").replace(".", ",")


def _finish(recipe: dict[str, Any], fmt: str) -> dict[str, Any] | None:
    title = _text(recipe.get("title"))[:120]
    if not title or not (recipe.get("ingredients") or recipe.get("steps")):
        return None
    out = {
        "title": title,
        "ingredients": [str(i)[:300] for i in recipe.get("ingredients") or []][:100],
        "steps": [str(s)[:300] for s in recipe.get("steps") or []][:100],
        "format": fmt,
    }
    for key in ("minutes", "work_minutes", "servings", "rating"):
        if recipe.get(key):
            out[key] = recipe[key]
    if str(recipe.get("url") or "").startswith(("http://", "https://")):
        out["url"] = str(recipe["url"])[:500]
    if recipe.get("tags"):
        out["tags"] = list(dict.fromkeys(_text(t)[:30] for t in recipe["tags"] if _text(t)))[:20]
    return out


# ----- the formats -----


def from_paprika(data: dict[str, Any]) -> dict[str, Any] | None:
    try:
        rating = int(data.get("rating") or 0)
    except (TypeError, ValueError):
        rating = 0
    return _finish(
        {
            "title": data.get("name"),
            "ingredients": _lines(data.get("ingredients")),
            "steps": _lines(data.get("directions")),
            "minutes": minutes_of(data.get("total_time"), data.get("cook_time"), data.get("prep_time")),
            "work_minutes": minutes_of(data.get("prep_time")),
            "servings": servings_from(data.get("servings")),
            "url": data.get("source_url"),
            "tags": data.get("categories") or [],
            "rating": rating if 1 <= rating <= 5 else None,
        },
        "paprika",
    )


def from_tandoor(data: dict[str, Any]) -> dict[str, Any] | None:
    ingredients: list[str] = []
    steps: list[str] = []
    minutes = 0
    for step in data.get("steps") or []:
        if not isinstance(step, dict):
            continue
        if text := _text(step.get("instruction")):
            steps.append(text)
        try:
            minutes += int(step.get("time") or 0)
        except (TypeError, ValueError):
            pass
        for ing in step.get("ingredients") or []:
            if not isinstance(ing, dict):
                continue
            food = _text((ing.get("food") or {}).get("name") if isinstance(ing.get("food"), dict) else ing.get("food"))
            note = _text(ing.get("note"))
            if ing.get("is_header"):
                if head := food or note:
                    ingredients.append(f"{head.rstrip(':')}:")
                continue
            unit = _text((ing.get("unit") or {}).get("name") if isinstance(ing.get("unit"), dict) else ing.get("unit"))
            amount = "" if ing.get("no_amount") else _quantity(ing.get("amount"))
            line = " ".join(p for p in (amount, unit, food) if p)
            if note:
                line = f"{line}, {note}" if line else note
            if not line:
                line = _text(ing.get("original_text"))
            if line:
                ingredients.append(line)
    try:
        total = int(data.get("working_time") or 0) + int(data.get("waiting_time") or 0)
    except (TypeError, ValueError):
        total = 0
    return _finish(
        {
            "title": data.get("name"),
            "ingredients": ingredients,
            "steps": steps,
            "minutes": total or minutes or None,
            "work_minutes": minutes_of(data.get("working_time")),
            "servings": servings_from(data.get("servings")),
            "url": data.get("source_url"),
            "tags": [k.get("name") if isinstance(k, dict) else k for k in data.get("keywords") or []],
        },
        "tandoor",
    )


def from_mealie(data: dict[str, Any]) -> dict[str, Any] | None:
    recipe = to_larder(data)
    return _finish({**recipe, "url": recipe.get("url")}, "mealie")


def from_schema(data: Any) -> dict[str, Any] | None:
    from .recipe_link import _find_recipe, _shape  # noqa: PLC0415

    found = _find_recipe(data)
    shaped = _shape(found) if found else None
    return _finish({**shaped, "url": found.get("url")}, "schema") if shaped and found else None


_COOK_INGREDIENT = re.compile(r"@([^@#~{}\n]+?)\{([^}]*)\}|@([^\s@#~{}.,;:!?()]+)")
_COOK_WARE = re.compile(r"#([^@#~{}\n]+?)\{[^}]*\}|#([^\s@#~{}.,;:!?()]+)")
_COOK_TIMER = re.compile(r"~([^@#~{}\n]*?)\{([^}]*)\}")


def _cook_amount(raw: str) -> str:
    qty, _, unit = raw.partition("%")
    return " ".join(p for p in (_text(qty).replace("*", ""), _text(unit)) if p)


def from_cooklang(text: str, name: str) -> dict[str, Any] | None:
    """A `.cook` file: >> metadata (or front matter), steps as paragraphs, @ingredients{qty%unit}, #cookware, ~timers."""
    meta: dict[str, str] = {}
    text = re.sub(r"\[-.*?-\]", "", text, flags=re.DOTALL)
    if front := re.match(r"^\s*---\s*\n(.*?)\n---\s*\n", text, re.DOTALL):
        for line in front.group(1).splitlines():
            key, sep, value = line.partition(":")
            if sep:
                meta[key.strip().casefold()] = value.strip().strip("\"'")
        text = text[front.end():]
    ingredients: list[str] = []
    steps: list[str] = []
    for block in re.split(r"\n\s*\n", text):
        lines = []
        for raw in block.splitlines():
            line = re.sub(r"--.*$", "", raw).strip()
            if not line:
                continue
            if line.startswith(">>"):
                key, _, value = line[2:].partition(":")
                meta[key.strip().casefold()] = value.strip()
                continue
            if section := re.match(r"^=+\s*(.*?)\s*=*$", line):
                if section.group(1):
                    ingredients.append(f"{section.group(1).rstrip(':')}:")
                continue
            lines.append(line)
        if not lines:
            continue
        step = " ".join(lines)
        for match in _COOK_INGREDIENT.finditer(step):
            food = _text(match.group(1) or match.group(3))
            amount = _cook_amount(match.group(2) or "")
            if food:
                ingredients.append(" ".join(p for p in (amount, food) if p))
        step = _COOK_INGREDIENT.sub(lambda m: _text(m.group(1) or m.group(3)), step)
        step = _COOK_WARE.sub(lambda m: _text(m.group(1) or m.group(2)), step)
        step = _COOK_TIMER.sub(lambda m: _cook_amount(m.group(2)) or _text(m.group(1)), step)
        if step := _text(step):
            steps.append(step)
    title = meta.get("title") or re.sub(r"\.cook$", "", name.rsplit("/", 1)[-1], flags=re.IGNORECASE).replace("_", " ")
    return _finish(
        {
            "title": title,
            "ingredients": ingredients,
            "steps": steps,
            "minutes": minutes_of(meta.get("time"), meta.get("duration"), meta.get("time required"), meta.get("cook time")),
            "work_minutes": minutes_of(meta.get("prep time")),
            "servings": servings_from(meta.get("servings"), meta.get("serves")),
            "url": meta.get("source") or meta.get("source.url"),
            "tags": [t.strip() for t in re.split(r"[,;]", meta.get("tags", "").strip("[]")) if t.strip()],
        },
        "cooklang",
    )


def _from_json(data: Any) -> list[dict[str, Any]]:
    if isinstance(data, dict) and isinstance(data.get("larder"), dict) and (own := from_larder(data)):  # 7.52 (#506)
        return [{**own[0], "format": "larder", "_extra": own[1]}]
    if isinstance(data, list):
        return [r for item in data for r in _from_json(item)]
    if not isinstance(data, dict):
        return []
    if isinstance(data.get("recipes"), list):  # a list of recipes in one file
        return _from_json(data["recipes"])
    if "directions" in data and "ingredients" in data and isinstance(data.get("ingredients"), str):
        return [r] if (r := from_paprika(data)) else []
    if isinstance(data.get("steps"), list) and any(isinstance(s, dict) and "instruction" in s for s in data["steps"]):
        return [r] if (r := from_tandoor(data)) else []
    if "@type" in data or "@graph" in data or "@context" in data:
        return [r] if (r := from_schema(data)) else []
    if any(k in data for k in ("recipe_ingredient", "recipeIngredient", "recipe_instructions", "recipeInstructions", "slug")):
        return [r] if (r := from_mealie(data)) else []
    return []


def _read(name: str, raw: bytes, depth: int = 0) -> list[dict[str, Any]]:
    lower = name.casefold()
    if raw[:2] == b"PK" and depth < 3:
        return _read_zip(raw, depth)
    if raw[:2] == b"\x1f\x8b":
        try:
            with gzip.GzipFile(fileobj=io.BytesIO(raw)) as packed:
                raw = packed.read(MAX_ENTRY + 1)
        except (OSError, EOFError):
            return []
        if len(raw) > MAX_ENTRY:
            return []
    text = raw.decode("utf-8-sig", errors="replace")
    if lower.endswith(".cook"):
        return [r] if (r := from_cooklang(text, name)) else []
    if text.lstrip()[:1] in "[{":
        try:
            return _from_json(json.loads(text))
        except ValueError:
            return []
    return []


def _read_zip(raw: bytes | Path, depth: int) -> list[dict[str, Any]]:
    try:
        archive = zipfile.ZipFile(raw if isinstance(raw, Path) else io.BytesIO(raw))
    except (zipfile.BadZipFile, OSError):
        return []
    out: list[dict[str, Any]] = []
    with archive:
        names = {i.filename for i in archive.infolist()[: MAX_ENTRIES * 2]}
        for info in archive.infolist()[:MAX_ENTRIES]:
            lower = info.filename.casefold()
            if info.is_dir() or info.file_size > MAX_ENTRY or "__macosx" in lower:
                continue
            if not lower.endswith((".json", ".paprikarecipe", ".cook", ".zip")):
                continue
            if lower.endswith(".json") and lower.rsplit("/", 1)[-1] in ("database.json",):
                continue  # a whole Mealie backup: its tables are not recipes
            try:
                with archive.open(info) as entry:
                    found = _read(info.filename, entry.read(MAX_ENTRY + 1), depth + 1)
            except (zipfile.BadZipFile, RuntimeError, NotImplementedError, OSError, EOFError, zlib.error):
                continue  # damaged or with a password
            if isinstance(raw, Path) and lower.rsplit("/", 1)[-1] == "recipe.json" and len(found) == 1:  # 7.52: its photos
                folder = info.filename[: -len("recipe.json")]
                photos = {"": f"{folder}full.jpg", **{e["plate"]: folder + e["plate"] for e in (found[0].get("_extra") or {}).get("cooked") or [] if e.get("plate")}}
                if photos := {k: v for k, v in photos.items() if v in names}:
                    found[0]["_photos"] = photos
            out.extend(found)
            if len(out) >= MAX_IMPORT:
                break
    return out[:MAX_IMPORT]


def parse_file(name: str, raw: bytes) -> list[dict[str, Any]]:
    """The recipes of an export file (empty: none found)."""
    return _read(name or "", raw)


def read_upload(name: str, path: Path) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """The recipes of an uploaded file and the cookbooks (only in Larder's own export)."""
    with path.open("rb") as file:
        zipped = file.read(2) == b"PK"
    if not zipped:
        return parse_file(name, path.read_bytes()), []
    recipes = _read_zip(path, 0)
    cookbooks: list[dict[str, Any]] = []
    with suppress(KeyError, ValueError, OSError, zipfile.BadZipFile), zipfile.ZipFile(path) as archive, archive.open("larder.json") as entry:
        data = json.loads(entry.read(MAX_ENTRY))
        if isinstance(data, dict) and isinstance(data.get("cookbooks"), list):
            cookbooks = [c for c in data["cookbooks"][:50] if isinstance(c, dict) and isinstance(c.get("name"), str) and c["name"].strip()]
    return recipes, cookbooks


def read_photo(path: Path, name: str) -> bytes | None:
    """A photo of the uploaded file, as small as Larder keeps them."""
    from .recipe_pictures import MAX_BYTES  # noqa: PLC0415

    try:
        with zipfile.ZipFile(path) as archive, archive.open(name) as entry:
            data = entry.read(MAX_PHOTO + 1)
    except (KeyError, OSError, RuntimeError, NotImplementedError, EOFError, zipfile.BadZipFile, zlib.error):
        return None
    if not data.startswith(b"\xff\xd8") or len(data) > MAX_PHOTO:
        return None
    if len(data) <= MAX_BYTES:
        return data
    return _smaller(data)


def _smaller(data: bytes) -> bytes | None:
    from PIL import Image, ImageOps  # noqa: PLC0415 - part of Home Assistant

    try:
        with Image.open(io.BytesIO(data)) as picture:
            if picture.width * picture.height > 60_000_000:
                return None
            picture.draft("RGB", (1280, 1280))
            small = ImageOps.exif_transpose(picture).convert("RGB")
            small.thumbnail((640, 640))
            out = io.BytesIO()
            small.save(out, "JPEG", quality=80)
            return out.getvalue()
    except (OSError, ValueError, Image.DecompressionBombError):
        return None


def preview(recipes: list[dict[str, Any]], book: list[dict[str, Any]]) -> dict[str, Any]:
    """How many recipes, which are already there (by title) – also twice in the file."""
    seen = {_text(r.get("title")).casefold() for r in book}
    rows = []
    for recipe in recipes:
        key = recipe["title"].casefold()
        shown = {k: v for k, v in recipe.items() if not k.startswith("_")}
        rows.append({**shown, **({"photo": True} if recipe.get("_photos") else {}), **({"duplicate": True} if key in seen else {})})
        seen.add(key)
    formats = sorted({r["format"] for r in recipes})
    return {"count": len(rows), "duplicates": sum(1 for r in rows if r.get("duplicate")), "formats": formats, "recipes": rows}


class RecipeImportView(HomeAssistantView):
    """POST /api/larder/recipe_import?name=file.paprikarecipes – the file as the body; answers the preview."""

    url = URL
    name = f"api:{DOMAIN}:recipe_import"

    async def post(self, request: web.Request) -> web.Response:
        from .recipe_book import async_get_recipe_book  # noqa: PLC0415

        hass = request.app[KEY_HASS]
        user = request.get("hass_user")
        if user is None or not user.is_admin:
            return self.json_message("administrators only", 401)
        if (request.content_length or 0) > MAX_UPLOAD:
            return self.json_message("too_big", 413)
        await _async_forget_upload(hass)
        path = await _async_receive(hass, request)
        if path is None:
            return self.json_message("too_big", 413)
        recipes, cookbooks = await hass.async_add_executor_job(read_upload, request.query.get("name", ""), path)
        if not recipes:
            await hass.async_add_executor_job(_remove, path)
            return self.json_message("no_recipes", 400)
        for i, recipe in enumerate(recipes):
            recipe["key"] = i
        token = secrets.token_urlsafe(8)
        hass.data.setdefault(DOMAIN, {})[DATA_UPLOAD] = {"token": token, "path": path, "recipes": recipes, "cookbooks": cookbooks}
        book = await async_get_recipe_book(hass)
        shown = preview(recipes, book.as_list())
        return self.json({**shown, "token": token, **({"photos": n} if (n := sum(1 for r in recipes if r.get("_photos"))) else {}), **({"cookbooks": len(cookbooks)} if cookbooks else {})})


async def _async_receive(hass: HomeAssistant, request: web.Request) -> Path | None:
    """The body into a temporary file, piece by piece; None when it is too big."""
    handle, name = await hass.async_add_executor_job(tempfile.mkstemp, "", "larder-import-")
    size = 0
    try:
        async for chunk in request.content.iter_chunked(262_144):
            size += len(chunk)
            if size > MAX_UPLOAD:
                break
            await hass.async_add_executor_job(os.write, handle, chunk)
    except BaseException:
        size = MAX_UPLOAD + 1
        raise
    finally:
        await hass.async_add_executor_job(os.close, handle)
        if size > MAX_UPLOAD:
            await hass.async_add_executor_job(_remove, Path(name))
    return None if size > MAX_UPLOAD else Path(name)


def _remove(path: Path) -> None:
    with suppress(OSError):
        path.unlink()


async def _async_forget_upload(hass: HomeAssistant) -> None:
    if upload := hass.data.get(DOMAIN, {}).pop(DATA_UPLOAD, None):
        await hass.async_add_executor_job(_remove, upload["path"])


_RECIPE = vol.Schema(
    {
        vol.Required("title"): vol.All(str, vol.Length(min=1, max=120)),
        vol.Optional("ingredients", default=list): vol.All([vol.All(str, vol.Length(max=300))], vol.Length(max=100)),
        vol.Optional("steps", default=list): vol.All([vol.All(str, vol.Length(max=300))], vol.Length(max=100)),
        vol.Optional("minutes"): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=1, max=1440))),
        vol.Optional("work_minutes"): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=1, max=1440))),
        vol.Optional("servings"): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=1, max=100))),
        vol.Optional("rating"): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=1, max=5))),
        vol.Optional("url"): vol.Any(None, vol.All(str, vol.Length(max=500), vol.Match(r"^https?://"))),
        vol.Optional("tags"): vol.All([vol.All(str, vol.Length(max=30))], vol.Length(max=20)),
        vol.Optional("key"): int,  # 7.52: which one of the uploaded file
    },
    extra=vol.REMOVE_EXTRA,
)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/recipe_import",
        vol.Required("recipes"): vol.All([_RECIPE], vol.Length(min=1, max=MAX_IMPORT)),
        vol.Optional("skip_duplicates", default=True): bool,
        vol.Optional("token"): vol.All(str, vol.Length(max=40)),  # 7.52 (#506): from the preview – photos and the rest of the file
    }
)
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_recipe_import(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    from .recipe_book import async_get_recipe_book  # noqa: PLC0415

    book = await async_get_recipe_book(hass)
    seen = {_text(r.get("title")).casefold() for r in book.as_list()}
    added = skipped = 0
    full = False
    upload = hass.data.get(DOMAIN, {}).get(DATA_UPLOAD) if msg.get("token") else None
    if upload and upload["token"] != msg["token"]:
        upload = None
    waiting = {r["key"]: r for r in upload["recipes"]} if upload else {}
    new_ids: dict[str, str] = {}  # recipe of the file → the one here, for the cookbooks
    for recipe in msg["recipes"]:
        rest = waiting.get(recipe.get("key")) or {}
        extra = rest.get("_extra") or {}
        key = _text(recipe["title"]).casefold()
        if msg["skip_duplicates"] and key in seen:
            skipped += 1
            if extra.get("old_id") and (same := next((r["id"] for r in book.as_list() if _text(r.get("title")).casefold() == key), None)):
                new_ids[extra["old_id"]] = same
            continue
        try:
            saved = await book.async_save(
                title=recipe["title"], ingredients=recipe["ingredients"], steps=recipe["steps"], minutes=recipe.get("minutes"),
                source="import", url=recipe.get("url"), servings=recipe.get("servings"), tags=recipe.get("tags"),
                work_minutes=recipe.get("work_minutes"), write=False,
                **{k: extra[k] for k in ("diets", "equipment", "cookware", "image_url", "note", "original") if k in extra},
            )
        except OverflowError:
            full = True
            break
        if recipe.get("rating"):
            saved["rating"] = recipe["rating"]
        if upload:
            await _async_restore(hass, book, saved, extra, rest.get("_photos") or {}, upload["path"])
        if extra.get("old_id"):
            new_ids[extra["old_id"]] = saved["id"]
        seen.add(key)
        added += 1
    if added:
        await book.async_write()
    result: dict[str, Any] = {"added": added, "skipped": skipped, "full": full}
    if upload:
        if cookbooks := await _async_cookbooks(book, upload["cookbooks"], new_ids):
            result["cookbooks"] = cookbooks
        await _async_forget_upload(hass)
    connection.send_result(msg["id"], result)


async def _async_restore(hass: HomeAssistant, book: RecipeBook, recipe: dict[str, Any], extra: dict[str, Any], photos: dict[str, str], path: Path) -> None:
    """What only Larder's own export knows, and the photos (the caller writes the book)."""
    from .recipe_pictures import async_get_recipe_pictures  # noqa: PLC0415
    from .recipe_versions import clean_substitutes  # noqa: PLC0415

    pictures = await async_get_recipe_pictures(hass)
    recipe.update({k: extra[k] for k in ("favorite", "check_only", "cooked", "cooked_count", "created") if k in extra})
    if photos.get("") and (data := await hass.async_add_executor_job(read_photo, path, photos[""])):
        await pictures.async_save(recipe["id"], data)
    for i, entry in enumerate(recipe.get("cooked") or []):
        plate = entry.pop("plate", None)
        if plate and photos.get(plate) and (data := await hass.async_add_executor_job(read_photo, path, photos[plate])):
            entry["plate"] = f"{recipe['id']}-plate-{i}"
            await pictures.async_save(entry["plate"], data)
    if extra.get("substitutes"):
        book.substitutes = clean_substitutes([*book.substitutes, *({**rule, "recipe_id": recipe["id"]} for rule in extra["substitutes"])])


async def _async_cookbooks(book: RecipeBook, cookbooks: list[dict[str, Any]], new_ids: dict[str, str]) -> int:
    """The cookbooks of the file that are not there yet (by name), with the recipes under their new ids."""
    from .recipe_book import clean_filter  # noqa: PLC0415

    names = {_text(c.get("name")).casefold() for c in book.cookbooks}
    count = 0
    for cookbook in cookbooks:
        name = _text(cookbook["name"])[:40]
        if name.casefold() in names:
            continue
        clean: dict[str, Any] = {"name": name}
        if isinstance(cookbook.get("recipe_ids"), list):
            clean["recipe_ids"] = [new_ids[i] for i in cookbook["recipe_ids"] if isinstance(i, str) and i in new_ids]
        try:
            if isinstance(cookbook.get("filter"), dict):
                clean["filter"] = clean_filter(cookbook["filter"])
            await book.async_save_cookbook(clean)
        except OverflowError:
            break
        except (TypeError, ValueError):
            continue
        names.add(name.casefold())
        count += 1
    return count


@callback
def async_setup_recipe_import(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get(DATA_VIEW):
        return
    domain_data[DATA_VIEW] = True

    async def forget(_event: Any) -> None:
        await _async_forget_upload(hass)

    hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STOP, forget)
    websocket_api.async_register_command(hass, ws_recipe_import)
    if getattr(hass, "http", None) is not None:
        hass.http.register_view(RecipeImportView())
