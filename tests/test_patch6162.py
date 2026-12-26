"""Tests 6.16.2: every structure Larder gives the AI is valid for Home Assistant's AI task."""

import importlib

import pytest
import voluptuous as vol

from homeassistant.helpers import selector

# as in homeassistant/components/ai_task (importing it needs the conversation agent)
STRUCTURE_FIELD_SCHEMA = vol.Schema(
    {vol.Optional("description"): str, vol.Optional("required"): bool, vol.Required("selector"): selector.validate_selector}
)

MODULES = [
    ("recipes", "STRUCTURE"),
    ("recipe_photo", "STRUCTURE"),
    ("receipt_photo", "STRUCTURE"),
    ("voucher_photo", "STRUCTURE"),
    ("appliance_read", "STRUCTURE"),
    ("content_photo", "STRUCTURE"),
    ("date_photo", "STRUCTURE"),
    ("date_photo", "OPENED_STRUCTURE"),
    ("estimate", "STRUCTURE"),
]


@pytest.mark.parametrize(("module", "name"), MODULES)
def test_structures_are_valid(module: str, name: str) -> None:
    structure = getattr(importlib.import_module(f"custom_components.larder.{module}"), name)
    for field in structure.values():
        STRUCTURE_FIELD_SCHEMA(field)
        selector.selector(field["selector"])  # objects: their fields are checked too (6.16.2: no "description")
