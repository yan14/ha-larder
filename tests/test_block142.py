"""Block 142 (7.57, #511): clearer words – old ones stay out of the texts, the voice knows both."""

from __future__ import annotations

import json
from pathlib import Path
import re

import pytest

from custom_components.larder.config_flow import _default_name
from custom_components.larder.const import KIND_CONTAINER
from custom_components.larder.voice import find_container

ROOT = Path(__file__).parent.parent / "custom_components" / "larder"
OLD = {
    "de": r"\bDosen?\b|\bBereich|Lagerart|\bBestand\b",
    "en": r"\b[Aa]reas?\b",
    "fr": r"\b[Bb]oîtes?\b|\b(?:une|la|les|sans|cette) pièces?\b",
    "nl": r"\b[Rr]uimtes?\b",
}


def _texts(value, path=""):
    if isinstance(value, dict):
        for key, inner in value.items():
            yield from _texts(inner, f"{path}.{key}")
    else:
        yield path, value


@pytest.mark.parametrize("language", list(OLD))
def test_translations_use_the_new_words(language: str) -> None:
    data = json.loads((ROOT / "translations" / f"{language}.json").read_text(encoding="utf-8"))
    found = [(p, t) for p, t in _texts(data) if not p.startswith(".entity") and re.search(OLD[language], re.sub(r"\{\w+\}|`[^`]*`|pièces jointes", "", t))]
    assert found == []


@pytest.mark.parametrize("said", ["Dose 3", "Behälter 3", "behälter drei", "Box 3", "3", "contenant 3", "container 3"])
def test_voice_knows_the_old_and_the_new_word(said: str) -> None:
    rows = [{"kind": KIND_CONTAINER, "title": "Dose 2"}, {"kind": KIND_CONTAINER, "title": "Dose 3"}]
    assert find_container(rows, said) is rows[1]


async def test_name_of_a_new_container_follows_the_language(hass) -> None:
    names = {}
    for language in ("de", "en", "fr", "nl", "it"):
        hass.config.language = language
        names[language] = _default_name(hass, "34OL")
    assert names == {"de": "Behälter 34OL", "en": "Container 34OL", "fr": "Contenant 34OL", "nl": "Doos 34OL", "it": "Container 34OL"}
