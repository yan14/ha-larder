"""Ingredients to choose (7.59, #513): one line of a recipe with several possibilities.

Written as text, so that every export, share link and backup carries it, and an older Larder just shows the line:

    100 g ham | cheese | salami          the amount of the first one counts for those without their own
    1 can tuna | 150 g mushrooms         each with its own amount
    100 g one of: ham, cheese, salami    the same in words (de, en, fr, nl)

What is chosen belongs to the planned dish or the cooking, never to the recipe. Without a choice Larder takes what is
in stock, else the first one.
"""

from __future__ import annotations

from collections.abc import Callable
from functools import lru_cache
import re
from typing import Any

import voluptuous as vol

from homeassistant.core import HomeAssistant

from .keys import product_key
from .product_units import base_name

MAX_OPTIONS = 10
_NUMBER = r"(?:\d+\s+\d+/\d+|\d+\s*[½¼¾⅓⅔]|\d+[.,]\d+|\d+/\d+|\d+|[½¼¾⅓⅔])"
_UNIT = r"(?:kg|g|mg|ml|cl|dl|l|el|tl|stk\.?|stück|prisen?|bund|dosen?|glas|becher|pck\.?|päckchen|packung|scheiben?|tbsp|tsp|cups?|cans?|slices?|oz|lb|x|×)\.?"
_LEAD = re.compile(rf"^\s*({_NUMBER}\s*(?:{_UNIT}(?=\s))?)\s*", re.IGNORECASE)
_ONLY_AMOUNT = re.compile(rf"^\s*{_NUMBER}?\s*{_UNIT}?\s*$", re.IGNORECASE)
_ONE_OF = re.compile(
    r"^(?P<lead>.*?)(?P<word>\bzur wahl|\beine[rs]? (?:von|aus)|\beins von|\bone of|\bchoice of|\bau choix|\bune? de|\b[ée]{2}n van|\bnaar keuze)\s*:\s*(?P<rest>\S.*)$",
    re.IGNORECASE,
)
_OR = re.compile(r"\s*(?:[,;/](?!\d)|\s(?:oder|or|ou)\s)\s*", re.IGNORECASE)
_OR_NL = re.compile(r"\s*(?:[,;/](?!\d)|\sof\s)\s*", re.IGNORECASE)

# {key of the line: name of what is chosen}
CHOICES = vol.All({vol.All(str, vol.Length(max=300)): vol.All(str, vol.Length(max=120))}, vol.Length(max=20))
Choose = Callable[[dict[str, Any]], int]


@lru_cache(maxsize=4096)
def parse_choice(line: str) -> dict[str, Any] | None:
    """{"key", "options": [{"name", "line", "text"}]} – None for an ordinary line. `text`: as written, `line`: with its amount."""
    text = " ".join(str(line or "").split())
    lead = ""
    if "|" in text:
        parts = [p.strip() for p in text.split("|")]
    elif match := _ONE_OF.match(text):
        lead = match.group("lead").strip()
        if lead and not _ONLY_AMOUNT.match(lead):
            return None
        parts = [p.strip() for p in (_OR_NL if match.group("word").casefold() in ("een van", "één van", "naar keuze") else _OR).split(match.group("rest"))]
        parts[0] = f"{lead} {parts[0]}".strip()
    else:
        return None
    parts = [p for p in parts if p]
    if not 2 <= len(parts) <= MAX_OPTIONS or any(_ONLY_AMOUNT.match(p) for p in parts):
        return None  # "200 g | flour" of a pasted table is no choice
    first = _LEAD.match(parts[0])
    amount = first.group(1).strip() if first else ""
    options, seen = [], set()
    for part in parts:
        full = part if not amount or _LEAD.match(part) else f"{amount} {part}"
        name = base_name(full)
        if not name or product_key(name) in seen:
            continue
        seen.add(product_key(name))
        options.append({"name": name, "line": full, "text": part})
    if len(options) < 2:
        return None
    return {"key": "|".join(product_key(o["name"]) for o in options), "options": options}


def chosen_index(choice: dict[str, Any], choices: dict[str, str] | None) -> int | None:
    """Which option was chosen by hand."""
    want = product_key((choices or {}).get(choice["key"]))
    return next((n for n, o in enumerate(choice["options"]) if want and product_key(o["name"]) == want), None)


def in_stock(option: dict[str, Any], items: list[dict[str, Any]]) -> bool:
    from .week_plan import same_state, uses_content  # noqa: PLC0415 - avoids an import cycle

    return any(uses_content(option["line"], str(text)) for i in items if same_state(option["line"], i.get("content")) for text in (i.get("content"), i.get("group")) if text)


def chooser(hass: HomeAssistant, choices: dict[str, str] | None = None, items: list[dict[str, Any]] | None = None) -> Choose:
    """The choice made, else the first option in stock, else the first one. The stock is read only when a line asks."""

    def choose(choice: dict[str, Any]) -> int:
        nonlocal items
        if (index := chosen_index(choice, choices)) is not None:
            return index
        if items is None:
            from .cooking import stock_items  # noqa: PLC0415 - avoids an import cycle

            items = stock_items(hass)
        return next((n for n, o in enumerate(choice["options"]) if in_stock(o, items or [])), 0)

    return choose


def choices_public(picked: dict[str, dict[str, Any]], choices: dict[str, str] | None, items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """For the dashboard: per choice its options, which are in stock and which one counts (`auto`: nobody chose)."""
    return [
        {
            "key": choice["key"],
            "chosen": choice["chosen"],
            "auto": chosen_index(choice, choices) is None,
            "options": [{"name": o["name"], "there": in_stock(o, items)} for o in choice["options"]],
        }
        for choice in {c["key"]: c for c in picked.values()}.values()
    ]


def resolve(line: str, choose: Choose) -> str:
    choice = parse_choice(line)
    return choice["options"][choose(choice)]["line"] if choice else line


def clean_choices(ingredients: list[str] | None, choices: dict[str, str] | None) -> dict[str, str]:
    """Only what belongs to a line of the dish."""
    out = {}
    for line in ingredients or []:
        if (choice := parse_choice(line)) and (index := chosen_index(choice, choices)) is not None:
            out[choice["key"]] = choice["options"][index]["name"]
    return out
