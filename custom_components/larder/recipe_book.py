"""Recipe book: saved recipes (entered by hand or taken from the AI suggestions).

The recipes are kept in Home Assistant's `.storage/larder.recipes`. All users may read, only
administrators may change (WebSocket commands `larder/recipes`, `larder/recipe_save`, `larder/recipe_delete`).

7.7 (Block 92): a photo per recipe (own, see recipe_pictures.py, or the picture of a recipe page), ⭐ rating and
♥ favourite (everyone may rate), cookbooks (hand-picked or a saved filter) and managing tags (rename, merge,
delete, give several recipes a tag).

7.8 (Block 93): when a recipe was cooked (`cooked`: date, who, servings, a photo of the plate; `cooked_count`) and
the household's kitchen equipment (`equipment`, see equipment.py).
"""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any
import uuid

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DIETS, DOMAIN
from .equipment import (
    FIRST,
    KNOWN,
    clean_cookware,
    clean_equipment,
    missing as equipment_missing,
    missing_cookware,
    needs as equipment_needs,
    needs_cookware,
    recognise,
    recognise_cookware,
    split_cookware,
)
from .journal import journal_user
from .preheat import clean_scripts
from .recipe_versions import async_get_versions, clean_substitutes, content_of
from .singleton import async_singleton
from .storage_guard import load_guarded
from .tins import recognise as recognise_tin

STORAGE_VERSION = 1
STORAGE_KEY = f"{DOMAIN}.recipes"
DATA_RECIPE_BOOK = "recipe_book"
DATA_RECIPE_WS = "recipe_ws_registered"
MAX_RECIPES = 500

_LINES = vol.All([vol.All(str, vol.Length(max=300))], vol.Length(max=100))


def fits_diets(tags: list[str] | None, required: list[str] | None) -> bool:
    """6.15.1 (#291): a recipe fits the household's diets (vegan also counts as vegetarian and lactose-free)."""
    have = set(tags or [])
    if "vegan" in have:
        have |= {"vegetarian", "lactose_free"}
    return all(diet in have for diet in required or [])


def servings_of(recipe: dict[str, Any]) -> int | None:
    """6.14 (#186): the servings of a recipe – its own field, else a line like "Portionen: 4" (recipe photos)."""
    from .product_units import servings_line  # noqa: PLC0415

    if recipe.get("servings"):
        return int(recipe["servings"])
    return next((n for line in recipe.get("ingredients") or [] if (n := servings_line(line))), None)


MAX_TAGS = 10


def clean_tags(tags: list[str] | None) -> list[str]:
    """7.4 (#353): tags of a recipe, each once (case ignored), short."""
    out: dict[str, str] = {}
    for tag in tags or []:
        text = " ".join(str(tag).split())[:30]
        if text and text.casefold() not in out:
            out[text.casefold()] = text
    return list(out.values())[:MAX_TAGS]


def clean_note(note: Any) -> str:
    """7.18 (#416): a note keeps its lines, without empty space around them."""
    return "\n".join(line.rstrip() for line in str(note or "").strip().splitlines())[:MAX_NOTE]


def notes_for_cooking(recipe: dict[str, Any]) -> dict[str, Any]:
    """What the cooking mode shows at the start: the note of the recipe and the newest one of a cooking."""
    last = next((e for e in recipe.get("cooked") or [] if e.get("note")), None)
    return {
        **({"note": recipe["note"]} if recipe.get("note") else {}),
        **({"last_note": {k: last[k] for k in ("at", "by", "note") if last.get(k)}} if last else {}),
    }


def clean_original(original: dict[str, Any] | None) -> dict[str, Any] | None:
    """7.20 (#441): title, ingredients and steps of a recipe before its translation."""
    if not original or not str(original.get("title") or "").strip():
        return None
    return {
        "title": str(original["title"]).strip(),
        "ingredients": _clean(original.get("ingredients") or []),
        "steps": _clean(original.get("steps") or []),
        **({"check_only": list(original["check_only"])} if original.get("check_only") else {}),
    }


MAX_NOTE = 1000
MAX_COOKBOOKS = 30
MAX_HISTORY = 30


def clean_filter(filt: dict[str, Any]) -> dict[str, Any]:
    """A cookbook's filter: tags (all of them), diets, an ingredient word, ⭐ at least, favourites only."""
    out: dict[str, Any] = {}
    if tags := clean_tags(filt.get("tags")):
        out["tags"] = tags
    if diets := [d for d in DIETS if d in (filt.get("diets") or [])]:
        out["diets"] = diets
    if ingredient := " ".join(str(filt.get("ingredient") or "").split())[:40]:
        out["ingredient"] = ingredient
    if (rating := int(filt.get("min_rating") or 0)) and 1 <= rating <= 5:
        out["min_rating"] = rating
    if filt.get("favorites"):
        out["favorites"] = True
    return out


def matches_filter(recipe: dict[str, Any], filt: dict[str, Any]) -> bool:
    have = {t.casefold() for t in recipe.get("tags") or []}
    if any(t.casefold() not in have for t in filt.get("tags") or []):
        return False
    if not fits_diets(recipe.get("diets"), filt.get("diets")):
        return False
    if filt.get("ingredient"):
        word = filt["ingredient"].casefold()
        if not any(word in line.casefold() for line in recipe.get("ingredients") or []):
            return False
    if filt.get("min_rating") and int(recipe.get("rating") or 0) < filt["min_rating"]:
        return False
    return not (filt.get("favorites") and not recipe.get("favorite"))


def _clean(lines: list[str]) -> list[str]:
    return [line.strip() for line in lines if line.strip()]


class RecipeBook:
    """List of the saved recipes."""

    def __init__(self, hass: HomeAssistant) -> None:
        self._hass = hass
        self._store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self._recipes: dict[str, dict[str, Any]] = {}
        self.cookbooks: list[dict[str, Any]] = []  # 7.7 (#391)
        self.equipment: list[str] | None = None  # 7.8 (#395): None = not ticked yet
        self.equipment_scripts: dict[str, str] = {}  # 7.17 (#415): equipment → script to preheat it
        self.cookware: list[str] = []  # 7.49 (#503): only for hints
        self.substitutes: list[dict[str, Any]] = []  # 7.51 (#505): own substitutes of the household
        self.equipment_asked: list[str] = list(FIRST)  # 7.49: the known devices the household was asked about

    async def async_load(self) -> None:
        load_guarded(await self._store.async_load(), self._load_data, "recipes")  # 6.34 (#334)

    def _load_data(self, data: dict[str, Any]) -> None:
        """Read the stored data (also old or broken data, see storage_guard)."""
        self._recipes = {r["id"]: r for r in data.get("recipes", []) if isinstance(r, dict) and r.get("id")}
        self.cookbooks = [c for c in data.get("cookbooks") or [] if isinstance(c, dict) and c.get("id") and c.get("name")]
        equipment = data.get("equipment")
        self.equipment = clean_equipment(equipment) if isinstance(equipment, list) else None
        # 7.49 (#503): an own "Wok" among the devices is cookware now
        self.cookware = clean_cookware([*(data.get("cookware") or []), *split_cookware(equipment if isinstance(equipment, list) else None)])
        self.substitutes = clean_substitutes(data.get("substitutes"))
        asked = data.get("equipment_asked")
        self.equipment_asked = [k for k in KNOWN if k in asked] if isinstance(asked, list) else list(FIRST)
        scripts = data.get("equipment_scripts")
        self.equipment_scripts = clean_scripts(scripts if isinstance(scripts, dict) else None, self.equipment)

    async def async_write(self) -> None:
        await self._async_write()

    async def _async_write(self) -> None:
        await self._store.async_save(
            {
                "recipes": list(self._recipes.values()),
                "cookbooks": self.cookbooks,
                **({"equipment": self.equipment} if self.equipment is not None else {}),
                **({"equipment_scripts": self.equipment_scripts} if self.equipment_scripts else {}),
                **({"cookware": self.cookware} if self.cookware else {}),
                **({"substitutes": self.substitutes} if self.substitutes else {}),
                **({"equipment_asked": self.equipment_asked} if self.equipment_asked != list(FIRST) else {}),
            }
        )

    def get(self, recipe_id: str | None) -> dict[str, Any] | None:
        return self._recipes.get(recipe_id) if recipe_id else None

    def as_list(self) -> list[dict[str, Any]]:
        return sorted(self._recipes.values(), key=lambda r: r.get("created", ""), reverse=True)

    async def async_save(
        self,
        *,
        title: str,
        ingredients: list[str],
        steps: list[str],
        minutes: int | None = None,
        source: str = "manual",
        recipe_id: str | None = None,
        url: str | None = None,
        servings: int | None = None,
        diets: list[str] | None = None,
        tags: list[str] | None = None,
        image_url: str | None = None,
        equipment: list[str] | None = None,
        cookware: list[str] | None = None,
        work_minutes: int | None | bool = False,  # 7.50 (#504): False = not said, None = clear it
        mealie_id: str | None = None,
        note: str | None = None,
        original: dict[str, Any] | None = None,
        write: bool = True,
    ) -> dict[str, Any]:
        """Create a recipe or (with `recipe_id`) replace it. `write=False`: many at once, the caller writes at the end."""
        existing = self._recipes.get(recipe_id) if recipe_id else None
        if recipe_id and existing is None:
            raise KeyError(recipe_id)
        if existing is None and len(self._recipes) >= MAX_RECIPES:
            raise OverflowError
        recipe = {
            "id": recipe_id or uuid.uuid4().hex[:12],
            "title": title.strip(),
            "ingredients": _clean(ingredients),
            "steps": _clean(steps),
            "minutes": minutes,
            **({"work_minutes": int(work)} if (work := (existing or {}).get("work_minutes") if work_minutes is False else work_minutes) else {}),  # 7.50 (#504)
            **({"servings": int(servings)} if servings else {}),  # 6.14 (#186): for scaling portions
            **({"diets": [d for d in DIETS if d in diets]} if diets else {}),  # 6.15.1 (#291)
            # 7.4 (#353): own tags for the plan rules ("Fisch", "schnell", "Pasta"); without tags the old ones stay
            **({"tags": clean_tags(tags)} if tags else ({"tags": existing["tags"]} if tags is None and existing and existing.get("tags") else {})),
            "source": existing["source"] if existing else source,
            **({"url": url or existing.get("url")} if (url or (existing and existing.get("url"))) else {}),
            "created": existing["created"] if existing else datetime.now(UTC).isoformat(),
            **({"check_only": existing["check_only"]} if existing and existing.get("check_only") else {}),  # 6.15 (#258)
            # 7.7 (#388, #390): the picture of the recipe page, rating and favourite stay when it is edited
            **({"image_url": image_url or existing.get("image_url")} if (image_url or (existing and existing.get("image_url"))) else {}),
            **{k: existing[k] for k in ("rating", "favorite") if existing and existing.get(k)},
            # 7.8 (#394): the history stays when it is edited
            **{k: existing[k] for k in ("cooked", "cooked_count") if existing and existing.get(k)},
            # 7.18 (#416): the note stays when it is edited
            **({"note": text} if (text := clean_note(note) if note is not None else (existing or {}).get("note")) else {}),
            # 7.20 (#441): what it said before it was translated
            **({"original": kept} if (kept := (existing or {}).get("original") or clean_original(original)) else {}),
            # 7.10 (#374): the recipe in Mealie it came from
            **({"mealie_id": mealie_id or existing.get("mealie_id")} if (mealie_id or (existing and existing.get("mealie_id"))) else {}),
        }
        # 7.8 (#395): chosen by hand – kept only when it differs from what is recognised
        if equipment is not None:
            chosen = clean_equipment(equipment)
            if [c.casefold() for c in chosen] != [c.casefold() for c in recognise(recipe, self.equipment)]:
                recipe["equipment"] = chosen
        elif existing and isinstance(existing.get("equipment"), list):
            recipe["equipment"] = existing["equipment"]
        if cookware is not None:  # 7.49 (#503): the same for cookware
            picked = clean_cookware(cookware)
            if [c.casefold() for c in picked] != [c.casefold() for c in recognise_cookware(recipe, self.cookware)]:
                recipe["cookware"] = picked
        elif existing and isinstance(existing.get("cookware"), list):
            recipe["cookware"] = existing["cookware"]
        self._recipes[recipe["id"]] = recipe
        if write:
            await self._async_write()
        if existing:  # 7.51 (#505): the version before stays for a while
            await (await async_get_versions(self._hass)).async_keep(content_of(existing), recipe)
        return recipe

    async def async_rate(self, recipe_id: str, rating: int | None, favorite: bool | None) -> dict[str, Any]:
        """7.7 (#390): ⭐ 1–5 (0 takes it back) and ♥."""
        recipe = self._recipes[recipe_id]
        if rating is not None:
            if rating:
                recipe["rating"] = max(1, min(5, int(rating)))
            else:
                recipe.pop("rating", None)
        if favorite is not None:
            if favorite:
                recipe["favorite"] = True
            else:
                recipe.pop("favorite", None)
        await self._async_write()
        return recipe

    # 7.8 (#394): history

    async def async_note_cooked(self, recipe_id: str | None, by: str | None, servings: int | None, cost: dict[str, Any] | None = None) -> dict[str, Any] | None:
        """One more "cooked" (newest first, the last MAX_HISTORY kept; the count goes on)."""
        recipe = self._recipes.get(recipe_id) if recipe_id else None
        if recipe is None:
            return None
        entry = {"at": dt_util.now().isoformat(timespec="seconds"), **({"by": by} if by else {}), **({"servings": int(servings)} if servings else {}), **(cost or {})}
        history = [entry, *(recipe.get("cooked") or [])]
        dropped = history[MAX_HISTORY:]
        recipe["cooked"] = history[:MAX_HISTORY]
        recipe["cooked_count"] = int(recipe.get("cooked_count") or len(history) - 1) + 1
        await self._async_write()
        if plates := [e["plate"] for e in dropped if e.get("plate")]:
            from .recipe_pictures import async_get_recipe_pictures  # noqa: PLC0415

            pictures = await async_get_recipe_pictures(self._hass)
            for name in plates:
                await pictures.async_save(name, None)
        return entry

    async def async_set_plate(self, recipe_id: str, at: str | None, key: str | None) -> dict[str, Any] | None:
        """The photo of the plate to a cooked entry (the newest without `at`); returns the entry."""
        recipe = self._recipes[recipe_id]
        history = recipe.get("cooked") or []
        entry = next((e for e in history if e["at"] == at), None) if at else (history[0] if history else None)
        if entry is None:
            return None
        if key:
            entry["plate"] = key
        else:
            entry.pop("plate", None)
        await self._async_write()
        return entry

    async def async_set_note(self, recipe_id: str, note: str, cooked: bool = False, at: str | None = None) -> dict[str, Any] | None:
        """7.18 (#416): a note on the recipe, or on one cooking of the history (the newest without `at`)."""
        target: dict[str, Any] | None = self._recipes[recipe_id]
        if cooked:
            history = target.get("cooked") or []
            target = next((e for e in history if e["at"] == at), None) if at else (history[0] if history else None)
        if target is None:
            return None
        if text := clean_note(note):
            target["note"] = text
        else:
            target.pop("note", None)
        await self._async_write()
        return target

    def missing_equipment(self, recipe: dict[str, Any]) -> list[str]:
        """What the household lacks for a recipe – devices it was not asked about yet are not missing (7.49)."""
        return equipment_missing(recipe, self.equipment, self.equipment_asked)

    @property
    def equipment_new(self) -> list[str]:
        """Devices Larder learned since the household ticked its equipment ([] while it ticked nothing)."""
        have = self.equipment or []
        return [k for k in KNOWN if k not in self.equipment_asked and k not in have] if have else []

    async def async_set_equipment(
        self, equipment: list[str], scripts: dict[str, str] | None = None, cookware: list[str] | None = None, asked: bool = False
    ) -> list[str]:
        self.cookware = clean_cookware([*(self.cookware if cookware is None else cookware), *split_cookware(equipment)])
        if asked:
            self.equipment_asked = list(KNOWN)
        self.equipment = clean_equipment(equipment)
        self.equipment_scripts = clean_scripts(self.equipment_scripts if scripts is None else scripts, self.equipment)
        await self._async_write()
        return self.equipment

    async def async_set_image_url(self, recipe_id: str, url: str | None) -> None:
        recipe = self._recipes[recipe_id]
        if url:
            recipe["image_url"] = url
        else:
            recipe.pop("image_url", None)
        await self._async_write()

    # 7.7 (#392): tags of the whole book

    async def async_tags(self, action: str, tag: str, new: str | None = None, recipe_ids: list[str] | None = None) -> int:
        """rename (or merge into an existing one), delete, or add to several recipes; returns how many changed."""
        key = tag.casefold().strip()
        changed = 0
        for recipe in self._recipes.values():
            tags = list(recipe.get("tags") or [])
            has = any(t.casefold() == key for t in tags)
            if action == "add":
                if recipe["id"] not in (recipe_ids or []) or has:
                    continue
                tags.append(tag.strip())
            elif not has:
                continue
            elif action == "delete":
                tags = [t for t in tags if t.casefold() != key]
            else:  # rename / merge
                tags = [new.strip() if t.casefold() == key else t for t in tags]
            cleaned = clean_tags(tags)
            if cleaned:
                recipe["tags"] = cleaned
            else:
                recipe.pop("tags", None)
            changed += 1
        if action in ("rename", "delete"):
            for book in self.cookbooks:
                filt = book.get("filter") or {}
                if filt.get("tags"):
                    filt["tags"] = clean_tags([new if (action == "rename" and t.casefold() == key) else t for t in filt["tags"] if action == "rename" or t.casefold() != key])
        await self._async_write()
        return changed

    # 7.7 (#391): cookbooks

    async def async_save_cookbook(self, cookbook: dict[str, Any]) -> dict[str, Any]:
        clean = {
            "id": cookbook.get("id") or uuid.uuid4().hex[:8],
            "name": " ".join(str(cookbook["name"]).split())[:40],
            **({"recipe_ids": [r for r in cookbook.get("recipe_ids") or [] if r in self._recipes]} if cookbook.get("recipe_ids") is not None else {}),
            **({"filter": clean_filter(cookbook["filter"])} if cookbook.get("filter") else {}),
        }
        others = [c for c in self.cookbooks if c["id"] != clean["id"]]
        if len(others) >= MAX_COOKBOOKS:
            raise OverflowError
        position = next((i for i, c in enumerate(self.cookbooks) if c["id"] == clean["id"]), len(self.cookbooks))
        self.cookbooks = [*others[:position], clean, *others[position:]]
        await self._async_write()
        return clean

    async def async_delete_cookbook(self, cookbook_id: str) -> None:
        self.cookbooks = [c for c in self.cookbooks if c["id"] != cookbook_id]
        await self._async_write()

    def cookbook_recipes(self, cookbook: dict[str, Any]) -> list[str]:
        """The recipes of a cookbook: the hand-picked ones, else those its filter matches (newest first)."""
        if "recipe_ids" in cookbook:
            return [r for r in cookbook["recipe_ids"] if r in self._recipes]
        filt = cookbook.get("filter") or {}
        return [r["id"] for r in self.as_list() if matches_filter(r, filt)]

    async def async_delete(self, recipe_id: str) -> bool:
        if self._recipes.pop(recipe_id, None) is None:
            return False
        for book in self.cookbooks:
            if recipe_id in (book.get("recipe_ids") or []):  # 7.52: a cookbook with a filter has none
                book["recipe_ids"] = [r for r in book["recipe_ids"] if r != recipe_id]
        self.substitutes = [s for s in self.substitutes if s.get("recipe_id") != recipe_id]
        await self._async_write()
        await (await async_get_versions(self._hass)).async_forget(recipe_id)
        return True


async def async_note_cooked(
    hass: HomeAssistant, recipe_id: str | None, servings: int | None = None, user_id: str | None = None,
    title: str | None = None, result: dict[str, Any] | None = None,
) -> None:
    """7.8 (#394): a recipe was cooked (by the person of the current booking unless named) – into its history.

    7.17 (#414): and the event `larder_cooked`, also for a dish that is not in the recipe book (`title`)."""
    from .journal import scope_user_id  # noqa: PLC0415
    from .stock_events import async_fire_cooked  # noqa: PLC0415

    user_id = user_id or scope_user_id()
    user = await hass.auth.async_get_user(user_id) if user_id else None
    book = await async_get_recipe_book(hass)
    recipe = book.get(recipe_id)
    who = user.name if user else None
    if recipe is not None:
        from .spending import cost_entry  # noqa: PLC0415 - avoids an import cycle

        cost = cost_entry(hass, recipe, (result or {}).get("cost"))  # 7.19 (#433)
        if cost and (people := servings or servings_of(recipe)):
            cost["cost_per_serving"] = round(cost["cost"] / people, 2)
        await book.async_note_cooked(recipe_id, who, servings, cost)
    async_fire_cooked(hass, (recipe or {}).get("title") or title, recipe_id if recipe else None, servings, who, user_id, result)


async def async_get_recipe_book(hass: HomeAssistant) -> RecipeBook:
    async def create() -> RecipeBook:
        book = RecipeBook(hass)
        await book.async_load()
        return book

    return await async_singleton(hass, DATA_RECIPE_BOOK, create)


@callback
def async_setup_recipe_book_websocket(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get(DATA_RECIPE_WS):
        return
    websocket_api.async_register_command(hass, ws_recipes)
    websocket_api.async_register_command(hass, ws_recipe_save)
    websocket_api.async_register_command(hass, ws_recipe_delete)
    websocket_api.async_register_command(hass, ws_recipe_check_only)
    for command in (ws_recipe_rate, ws_recipe_note, ws_recipe_tags, ws_cookbook_save, ws_cookbook_delete, ws_equipment_save):  # 7.7/7.8
        websocket_api.async_register_command(hass, command)
    from .recipe_text import ws_recipe_from_text  # noqa: PLC0415
    from .recipe_translate import ws_recipe_original, ws_recipe_translate  # noqa: PLC0415
    from .recipe_versions import COMMANDS  # noqa: PLC0415

    for command in (ws_recipe_from_text, ws_recipe_translate, ws_recipe_original, *COMMANDS):  # 7.9 (#399), 7.20 (#441)
        websocket_api.async_register_command(hass, command)
    from .recipe_pictures import async_setup_recipe_pictures  # noqa: PLC0415

    async_setup_recipe_pictures(hass)
    domain_data[DATA_RECIPE_WS] = True


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/recipes"})
@websocket_api.async_response
@journal_user
async def ws_recipes(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    from homeassistant.util import dt as dt_util  # noqa: PLC0415

    # 7.4 (#354): which ingredients are in season now
    from .product_units import ingredient_lines  # noqa: PLC0415
    from .recipe_pictures import async_get_recipe_pictures  # noqa: PLC0415
    from .season import async_get_season  # noqa: PLC0415
    from .start_time import total_minutes  # noqa: PLC0415

    season = await async_get_season(hass)
    pictures = await async_get_recipe_pictures(hass)
    month = dt_util.now().month
    book = await async_get_recipe_book(hass)
    versions = (await async_get_versions(hass)).versions  # 7.51 (#505)
    recipes = []
    for recipe in book.as_list():
        names = list(dict.fromkeys(e["name"] for line in ingredient_lines(recipe.get("ingredients")) if (e := season.match(line, month))))
        # 7.7 (#388): the own photo before the picture of the recipe page
        image = pictures.url(recipe["id"]) or recipe.get("image_url")
        extra: dict[str, Any] = {}
        if needs := equipment_needs(recipe, book.equipment):  # 7.8 (#395)
            extra["needs"] = needs
        if lacking := book.missing_equipment(recipe):
            extra["missing_equipment"] = lacking
        if ware := needs_cookware(recipe, book.cookware):  # 7.49 (#503): only a hint
            extra["needs_cookware"] = ware
        if lacking := missing_cookware(recipe, book.cookware):
            extra["missing_cookware"] = lacking
        if tin := recognise_tin(recipe):  # 7.51 (#505)
            extra["tin"] = tin
        if (total := total_minutes(recipe.get("minutes"), recipe.get("steps"))) and total != recipe.get("minutes"):  # 7.55 (#509)
            extra["total_minutes"] = total
        if kept := versions.get(recipe["id"]):
            extra["versions"] = len(kept)
        if recipe.get("cooked"):  # 7.8 (#394): the photos of the plates
            extra["cooked"] = [{**e, **({"plate_url": url} if e.get("plate") and (url := pictures.url(e["plate"])) else {})} for e in recipe["cooked"]]
        recipes.append(
            {
                **recipe,
                **extra,
                **({"seasonal": names} if names else {}),
                **({"image": image, "own_image": bool(pictures.url(recipe["id"]))} if image else {}),
            }
        )
    cookbooks = [{**c, "recipe_ids": book.cookbook_recipes(c), "kind": "picked" if "recipe_ids" in c else "filter"} for c in book.cookbooks]
    connection.send_result(msg["id"], {"recipes": recipes, "cookbooks": cookbooks, **_household(book), "substitutes": book.substitutes})


def _household(book: RecipeBook) -> dict[str, Any]:
    return {
        "equipment": book.equipment,
        "equipment_scripts": book.equipment_scripts,
        "cookware": book.cookware,
        "equipment_new": book.equipment_new,
    }


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/recipe_save",
        vol.Optional("recipe_id"): str,
        vol.Required("title"): vol.All(str, vol.Length(min=1, max=120)),
        vol.Optional("ingredients", default=list): _LINES,
        vol.Optional("steps", default=list): _LINES,
        vol.Optional("minutes"): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=1, max=1440))),
        vol.Optional("work_minutes"): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=1, max=1440))),
        vol.Optional("servings"): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=1, max=100))),
        vol.Optional("diets"): [vol.In(DIETS)],
        vol.Optional("tags"): vol.All([vol.All(str, vol.Length(max=30))], vol.Length(max=20)),
        vol.Optional("source", default="manual"): vol.In(["manual", "ai", "photo", "link", "text", "mealie", "import"]),
        vol.Optional("url"): vol.Any(None, vol.All(str, vol.Length(max=500), vol.Match(r"^https?://"))),
        vol.Optional("image_url"): vol.Any(None, vol.All(str, vol.Length(max=1000), vol.Match(r"^https://"))),
        vol.Optional("equipment"): vol.All([vol.All(str, vol.Length(max=30))], vol.Length(max=60)),
        vol.Optional("cookware"): vol.All([vol.All(str, vol.Length(max=30))], vol.Length(max=60)),
        vol.Optional("note"): vol.All(str, vol.Length(max=MAX_NOTE)),  # 7.18 (#416)
        # 7.20 (#441): what a recipe translated before saving said
        vol.Optional("original"): {
            vol.Required("title"): vol.All(str, vol.Length(max=120)),
            vol.Optional("ingredients", default=list): _LINES,
            vol.Optional("steps", default=list): _LINES,
        },
    }
)
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_recipe_save(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if not msg["title"].strip():
        connection.send_error(msg["id"], "invalid_format", "title is empty")
        return
    book = await async_get_recipe_book(hass)
    try:
        recipe = await book.async_save(
            title=msg["title"],
            ingredients=msg["ingredients"],
            steps=msg["steps"],
            minutes=msg.get("minutes"),
            source=msg["source"],
            recipe_id=msg.get("recipe_id"),
            url=msg.get("url"),
            servings=msg.get("servings"),
            diets=msg.get("diets"),
            tags=msg.get("tags"),
            image_url=msg.get("image_url"),
            equipment=msg.get("equipment"),
            cookware=msg.get("cookware"),
            work_minutes=msg.get("work_minutes", False),
            note=msg.get("note"),
            original=msg.get("original"),
        )
    except KeyError:
        connection.send_error(msg["id"], "not_found", "recipe not found")
    except OverflowError:
        connection.send_error(msg["id"], "too_many", "too many recipes")
    else:
        connection.send_result(msg["id"], {"recipe": recipe})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/recipe_check_only",
        vol.Required("recipe_id"): str,
        vol.Required("line"): vol.All(str, vol.Length(min=1, max=200)),
        vol.Required("check_only"): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_recipe_check_only(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """6.15 (#258): an ingredient only to check (salt, oil, spices): counts for the stock check, Cooked takes nothing."""
    from .cooking import line_key  # noqa: PLC0415 - avoids an import cycle

    book = await async_get_recipe_book(hass)
    recipe = book._recipes.get(msg["recipe_id"])  # noqa: SLF001
    if recipe is None:
        connection.send_error(msg["id"], "not_found", "recipe not found")
        return
    key = line_key(msg["line"])
    checks = [k for k in recipe.get("check_only") or [] if k != key]
    if msg["check_only"] and key:
        checks.append(key)
    if checks:
        recipe["check_only"] = checks
    else:
        recipe.pop("check_only", None)
    await book._async_write()  # noqa: SLF001 - everything: cookbooks and equipment are in the same file
    connection.send_result(msg["id"], {"check_only": checks})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/recipe_delete", vol.Required("recipe_id"): str})
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_recipe_delete(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    book = await async_get_recipe_book(hass)
    plates = [e["plate"] for e in (book.get(msg["recipe_id"]) or {}).get("cooked") or [] if e.get("plate")]
    if await book.async_delete(msg["recipe_id"]):
        from .recipe_pictures import async_get_recipe_pictures  # noqa: PLC0415

        await (await async_get_recipe_pictures(hass)).async_save(msg["recipe_id"], None)  # 7.7: its photo too
        for plate in plates:  # 7.8 (#394): and the photos of its plates
            await (await async_get_recipe_pictures(hass)).async_save(plate, None)
        connection.send_result(msg["id"], {"deleted": True})
    else:
        connection.send_error(msg["id"], "not_found", "recipe not found")


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/recipe_rate",
        vol.Required("recipe_id"): str,
        vol.Optional("rating"): vol.All(vol.Coerce(int), vol.Range(min=0, max=5)),
        vol.Optional("favorite"): bool,
    }
)
@websocket_api.async_response
@journal_user
async def ws_recipe_rate(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """7.7 (#390): ⭐ and ♥ – the whole household may rate, not only administrators."""
    book = await async_get_recipe_book(hass)
    if book.get(msg["recipe_id"]) is None:
        connection.send_error(msg["id"], "not_found", "recipe not found")
        return
    recipe = await book.async_rate(msg["recipe_id"], msg.get("rating"), msg.get("favorite"))
    connection.send_result(msg["id"], {"rating": recipe.get("rating"), "favorite": bool(recipe.get("favorite"))})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/recipe_note",
        vol.Required("recipe_id"): str,
        vol.Required("note"): vol.All(str, vol.Length(max=MAX_NOTE)),
        vol.Optional("cooked", default=False): bool,  # to a cooking of the history (`at`, else the newest)
        vol.Optional("at"): vol.All(str, vol.Length(max=40)),
    }
)
@websocket_api.async_response
@journal_user
async def ws_recipe_note(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """7.18 (#416): the whole household may write notes, like the stars."""
    book = await async_get_recipe_book(hass)
    target = await book.async_set_note(msg["recipe_id"], msg["note"], msg["cooked"], msg.get("at")) if book.get(msg["recipe_id"]) else None
    if target is None:
        connection.send_error(msg["id"], "not_found", "recipe or cooking not found")
        return
    connection.send_result(msg["id"], {"note": target.get("note", ""), **({"at": target["at"]} if msg["cooked"] else {})})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/recipe_tags",
        vol.Required("action"): vol.In(("rename", "delete", "add")),
        vol.Required("tag"): vol.All(str, vol.Length(min=1, max=30)),
        vol.Optional("new"): vol.All(str, vol.Length(min=1, max=30)),
        vol.Optional("recipe_ids"): vol.All([str], vol.Length(max=MAX_RECIPES)),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_recipe_tags(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """7.7 (#392): rename (an existing name merges), delete, or give several recipes a tag."""
    if msg["action"] == "rename" and not str(msg.get("new") or "").strip():
        connection.send_error(msg["id"], "invalid_format", "new name missing")
        return
    changed = await (await async_get_recipe_book(hass)).async_tags(msg["action"], msg["tag"], msg.get("new"), msg.get("recipe_ids"))
    connection.send_result(msg["id"], {"changed": changed})


_FILTER = vol.Schema(
    {
        vol.Optional("tags"): [vol.All(str, vol.Length(max=30))],
        vol.Optional("diets"): [vol.In(DIETS)],
        vol.Optional("ingredient"): vol.All(str, vol.Length(max=40)),
        vol.Optional("min_rating"): vol.All(vol.Coerce(int), vol.Range(min=0, max=5)),
        vol.Optional("favorites"): bool,
    }
)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/cookbook_save",
        vol.Optional("cookbook_id"): vol.All(str, vol.Length(max=20)),
        vol.Required("name"): vol.All(str, vol.Length(min=1, max=40)),
        vol.Optional("recipe_ids"): vol.All([str], vol.Length(max=MAX_RECIPES)),
        vol.Optional("filter"): _FILTER,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_cookbook_save(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """7.7 (#391): a cookbook – hand-picked recipes or a saved filter."""
    if ("recipe_ids" in msg) == ("filter" in msg):
        connection.send_error(msg["id"], "invalid_format", "either recipe_ids or filter")
        return
    book = await async_get_recipe_book(hass)
    try:
        cookbook = await book.async_save_cookbook(
            {"id": msg.get("cookbook_id"), "name": msg["name"], **({"recipe_ids": msg["recipe_ids"]} if "recipe_ids" in msg else {"filter": msg["filter"]})}
        )
    except OverflowError:
        connection.send_error(msg["id"], "too_many", f"at most {MAX_COOKBOOKS} cookbooks")
        return
    connection.send_result(msg["id"], {"cookbook": {**cookbook, "recipe_ids": book.cookbook_recipes(cookbook)}})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/cookbook_delete", vol.Required("cookbook_id"): str})
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_cookbook_delete(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    await (await async_get_recipe_book(hass)).async_delete_cookbook(msg["cookbook_id"])
    connection.send_result(msg["id"], {"deleted": True})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/equipment_save",
        vol.Required("equipment"): vol.All([vol.All(str, vol.Length(max=30))], vol.Length(max=60)),
        vol.Optional("cookware"): vol.All([vol.All(str, vol.Length(max=30))], vol.Length(max=60)),
        vol.Optional("asked", default=False): bool,
        vol.Optional("scripts"): {str: vol.All(str, vol.Match(r"^script\.[a-z0-9_]+$"))},  # 7.17 (#415)
    }
)
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_equipment_save(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """7.8 (#395): what the household has in the kitchen."""
    book = await async_get_recipe_book(hass)
    await book.async_set_equipment(msg["equipment"], msg.get("scripts"), msg.get("cookware"), msg["asked"])
    connection.send_result(msg["id"], _household(book))
