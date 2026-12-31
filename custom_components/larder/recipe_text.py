"""Recipe from pasted text (7.9, #399) – without AI, by simple rules.

A recipe from WhatsApp, a mail or a web page as plain text: the first line is the title; headings such as
*Zutaten* / *Ingredients* and *Zubereitung* / *Instructions* split ingredients and steps; without headings lines with
an amount or a bullet are ingredients and numbered or long lines are steps. *Für 4 Personen* / *Serves 4* gives the
servings, *30 Min.* the time. Section headings like *Für den Teig:* stay among the ingredients (#393). The result
opens in the editor to check. With an AI task the AI can tidy it up instead (`ai`).
"""

from __future__ import annotations

import re
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant

from .const import DOMAIN
from .errors import send_error
from .journal import journal_user
from .recipe_share import ShareError, decode, find_code

MAX_TEXT = 20000

_ING_HEAD = re.compile(
    r"^(?:die\s+)?(?:zutaten|zutatenliste|einkaufsliste|ingredients?|ingrédients?|ingredi[eë]nten|you(?:'|’)ll need|what you need)"
    r"(?:\s*(?:für|for|pour|voor)\b[^:]*)?\s*:?\s*$",
    re.IGNORECASE,
)
_STEP_HEAD = re.compile(
    r"^(?:zubereitung|anleitung|so geht'?s|so wird'?s gemacht|schritte|arbeitsschritte|instructions?|directions?|method|preparation|steps|"
    r"préparation|preparation|étapes|bereiding|bereidingswijze|werkwijze)\s*:?\s*$",
    re.IGNORECASE,
)
_SKIP_HEAD = re.compile(r"^(?:notizen?|notes?|tipps?|tips?|nährwerte|nutrition|guten appetit!?|bon appétit!?|eet smakelijk!?)\s*:?\s*$", re.IGNORECASE)
_SERVINGS = re.compile(
    r"(?:für|for|serves|pour|voor)?\s*(\d{1,2})\s*(?:portionen|personen|pers\.|servings|people|persons|portions|personnes|porties)\b"
    r"|(?:serves|für|pour|voor)\s+(\d{1,2})\b",
    re.IGNORECASE,
)
_MINUTES = re.compile(r"(\d{1,3})\s*(?:min(?:\.|uten|utes)?\b|minutes?)|(\d{1,2})\s*(?:std\.?|stunden?|h|hours?|heures?|uur)\b", re.IGNORECASE)
_BULLET = re.compile(r"^\s*(?:[-–—•*·▪●◦✓✔☐▢]|\d{1,2}[.)]\s|\d{1,2}\.\s*|[a-z]\)\s)\s*", re.IGNORECASE)
_NUMBERED = re.compile(r"^\s*(?:schritt\s*|step\s*|étape\s*|stap\s*)?\d{1,2}\s*[.):]\s*", re.IGNORECASE)
_AMOUNT = re.compile(
    r"^\s*(?:\d+(?:[.,/]\d+)?|[½¼¾⅓⅔]|\d+\s*[½¼¾⅓⅔]|ein(?:e|en)?|one|a|an|une?|een|etwas|some|n\.\s?b\.|nach bedarf|prise|1/2)\b",
    re.IGNORECASE,
)
_UNIT_WORD = re.compile(
    r"\b(?:g|kg|mg|ml|l|cl|dl|el|tl|esslöffel|teelöffel|tbsp|tsp|cups?|tassen?|becher|dosen?|pck\.?|päckchen|packung|prisen?|stück|stk|"
    r"zehen?|bund|scheiben?|cloves?|pinch|can|oz|lb|c\. à (?:s|c)\.|cs|cc|eetlepels?|theelepels?|snufje)\b",
    re.IGNORECASE,
)
_SECTION = re.compile(r"^[^\d:]{3,60}:\s*$")


def _clean(line: str) -> str:
    return " ".join(line.replace(" ", " ").split()).strip()


def _is_ingredient(line: str) -> bool:
    text = _BULLET.sub("", line)
    words = text.split()
    return bool(_AMOUNT.match(text) or (_UNIT_WORD.search(text) and len(words) <= 8)) and len(words) <= 12 and not text.endswith(".")


def _unfold(lines: list[str]) -> list[str]:
    """7.58 (#512): "Pancakes: 250 g flour, 3 eggs, 500 ml milk. Stir and bake." in one line, as in a chat message."""
    if len(lines) != 1 or not (match := re.match(r"^([^:.\d][^:.]{1,79}):\s+(.+)$", lines[0])):
        return lines
    first, *rest = re.split(r"(?<=[^\W\d_]{2})[.;]\s+(?=\S)", match.group(2))
    items = [part.strip(" .") for part in re.split(r",\s+", first) if part.strip(" .")]
    if len(items) < 2 or sum(_is_ingredient(part) for part in items) * 2 < len(items):
        return lines
    return [match.group(1).strip(), "Ingredients:", *items, *(["Steps:", *rest] if rest else [])]


def parse_text(text: str) -> dict[str, Any] | None:
    """Title, servings, minutes, ingredients and steps – None when there is no recipe in it."""
    lines = [_clean(line) for line in str(text or "")[:MAX_TEXT].splitlines()]
    lines = _unfold([line for line in lines if line])
    if not lines:
        return None
    title = ""
    servings: int | None = None
    minutes: int | None = None
    ingredients: list[str] = []
    steps: list[str] = []
    mode: str | None = None  # None (not decided yet), "ing", "steps", "skip"
    headed = any(_ING_HEAD.match(line) for line in lines) or any(_STEP_HEAD.match(line) for line in lines)
    for line in lines:
        bare = line.strip("*_#= ").strip()
        if _ING_HEAD.match(bare):
            mode = "ing"
            if servings is None and (m := _SERVINGS.search(bare)):
                servings = int(m.group(1) or m.group(2))
            continue
        if _STEP_HEAD.match(bare):
            mode = "steps"
            continue
        if _SKIP_HEAD.match(bare):
            mode = "skip"
            continue
        if not title:
            title = re.sub(r"^(?:rezept|recipe|recette|recept)\s*[:\-–]\s*", "", bare, flags=re.IGNORECASE)[:120]
            continue
        meta = False  # "Für 4 Personen · 30 Min." – servings and time, no ingredient
        if len(bare) <= 60 and mode != "steps" and not _is_ingredient(bare):
            if servings is None and (m := _SERVINGS.search(bare)):
                servings, meta = int(m.group(1) or m.group(2)), True
            if minutes is None and (m := _MINUTES.search(bare)):
                minutes, meta = (int(m.group(1)) if m.group(1) else int(m.group(2)) * 60), True
        if meta:
            continue
        if mode == "skip":
            continue
        short = len(bare.split()) <= 3 and not bare.endswith((".", "!", "?"))  # "Pfeffer", "Salz und Pfeffer"
        if mode == "ing" or (not headed and mode != "steps" and (_is_ingredient(line) or short or (_SECTION.match(bare) and not steps))):
            if mode == "ing" and _NUMBERED.match(line) and not _is_ingredient(line) and len(line.split()) > 6:
                mode = "steps"  # numbered sentences after the ingredients: the steps begin
            else:
                ingredients.append(_BULLET.sub("", bare) if not _SECTION.match(bare) else bare)
                continue
        if mode is None and not headed and ingredients:
            mode = "steps"
        if mode == "steps" or (not headed and ingredients):
            step = _NUMBERED.sub("", _BULLET.sub("", line)).strip()
            if step:
                steps.append(step)
    if not title or not ingredients:
        return None
    return {
        "title": title,
        "ingredients": ingredients[:100],
        "steps": steps[:60],
        **({"minutes": minutes} if minutes else {}),
        **({"servings": servings} if servings else {}),
        "source": "text",
    }


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/recipe_from_text",
        vol.Required("text"): vol.All(str, vol.Length(min=1, max=MAX_TEXT)),
        vol.Optional("ai", default=False): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_recipe_from_text(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """#399: by rules; with `ai` the AI task reads it (only what is there)."""
    if code := find_code(msg["text"]):  # 7.52 (#506): a message with a shared recipe
        try:
            recipe = {**decode(code), "source": "link", "shared": True}
        except ShareError as err:
            connection.send_error(msg["id"], f"share_{err.code}", "the shared recipe cannot be read")
            return
        connection.send_result(msg["id"], {"recipe": recipe})
        return
    if msg["ai"]:
        from .recipe_link import RecipeLinkError, async_recipe_by_ai  # noqa: PLC0415

        try:
            recipe = await async_recipe_by_ai(hass, msg["text"])
        except RecipeLinkError as err:
            send_error(connection, msg["id"], err.code, err)
            return
        connection.send_result(msg["id"], {"recipe": {**recipe, "source": "text"}})
        return
    recipe = parse_text(msg["text"])
    if recipe is None:
        connection.send_error(msg["id"], "no_recipe", "no recipe found")
        return
    connection.send_result(msg["id"], {"recipe": recipe})
