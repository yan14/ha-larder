"""7.14 (Block 99): fast best-before entities (#427), one dialog helper and the wording guard (#347)."""

import logging
import time

from custom_components.larder import date as larder_date
from custom_components.larder.const import DOMAIN
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar, device_registry as dr

from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401
from .test_speed_guard import FOODS

PACKS = 120
# here about 7 ms for all 120; generous for slower CI machines
ATTRIBUTE_LIMIT = 0.15


async def _packs(hass: HomeAssistant, hass_ws_client) -> list:
    await _setup(hass, "AAAA")
    items = [{"content": f"{FOODS[i % len(FOODS)]} {i}", "quantity": 1} for i in range(PACKS)]
    for k in range(0, PACKS, 30):
        res = await _ws(hass, hass_ws_client, type="larder/create_items", kind="pack", items=items[k : k + 30])
        assert res["success"], res
    await hass.async_block_till_done()
    return [e for e in hass.data["entity_components"]["date"].entities if e.platform.platform_name == DOMAIN]


async def test_best_before_attributes_stay_fast(hass: HomeAssistant, hass_ws_client) -> None:
    """#427: the attributes of every best-before entity together well under the limit, with areas and labels."""
    entities = await _packs(hass, hass_ws_client)
    fridge = ar.async_get(hass).async_create("Kühlschrank")
    devices = dr.async_get(hass)
    for device in list(devices.devices.values()):
        devices.async_update_device(device.id, area_id=fridge.id)
    await hass.async_block_till_done()
    start = time.perf_counter()
    for entity in entities:
        assert "soon_days" in entity.extra_state_attributes
    took = time.perf_counter() - start
    assert took <= ATTRIBUTE_LIMIT, f"{len(entities)} best-before entities took {took * 1000:.0f} ms (#427)"
    freezer = ar.async_get(hass).async_create("Gefrierschrank")
    devices.async_update_device(entities[1].device_entry_id(), area_id=freezer.id)
    await hass.async_block_till_done()
    assert entities[1].extra_state_attributes.get("storage") == "freezer"
    assert "storage" not in entities[2].extra_state_attributes


async def test_area_change_only_updates_its_containers(hass: HomeAssistant, hass_ws_client) -> None:
    """#427: renaming one area writes the containers in it, not all of them."""
    entities = await _packs(hass, hass_ws_client)
    areas = ar.async_get(hass)
    pantry = areas.async_create("Vorrat")
    other = areas.async_create("Keller")
    devices = dr.async_get(hass)
    devices.async_update_device(entities[1].device_entry_id(), area_id=pantry.id)
    for entity in (entities[0], *entities[2:]):
        devices.async_update_device(entity.device_entry_id(), area_id=other.id)
    await hass.async_block_till_done()
    writes: list[str] = []
    for entity in entities:
        original = entity.async_write_ha_state

        def counted(entity=entity, original=original) -> None:
            writes.append(entity.entity_id)
            original()

        entity.async_write_ha_state = counted
    areas.async_update(pantry.id, name="Tiefkühltruhe")
    await hass.async_block_till_done()
    assert writes == [entities[1].entity_id]
    assert entities[1].extra_state_attributes.get("storage") == "freezer"


async def test_slow_attributes_are_logged_once(hass: HomeAssistant, hass_ws_client, monkeypatch, caplog) -> None:
    """#427: a slow update names the slow part – once per entity, so the log stays readable."""
    await _setup(hass, "AAAA")
    entity = next(e for e in hass.data["entity_components"]["date"].entities if e.platform.platform_name == DOMAIN)
    monkeypatch.setattr(larder_date, "SLOW_SECONDS", -1)
    with caplog.at_level(logging.WARNING):
        for _ in range(2):
            assert entity.extra_state_attributes
    lines = [r.getMessage() for r in caplog.records if "#427" in r.getMessage()]
    assert len(lines) == 1
    assert "storage" in lines[0] and "use_by" in lines[0]


ROOT = __import__("pathlib").Path(__file__).resolve().parent.parent
# 7.14 (#347): never right for an opened pack, in any file – angebrochen / opened / entamé / aangebroken (#338)
WRONG = {
    "de": r"offen seit|seit \S+ (?:Tag|Woche|Monat)\w* offen|Tage(?:n)? offen|ungeöffnet|\(geöffnet\)",
    "en": r"open since|days open|weeks open|open for \d",
    "fr": r"ouverte? depuis|aliment ouvert|non ouvert|\(ouverte?\)",
    "nl": r"open sinds|geopend sinds|\bgeopende\b|ongeopend|\(geopend\)",
}


def test_wording_for_opened_packs_in_files() -> None:
    """#347: translations, Python texts, blueprints and docs keep the one word for an opened pack."""
    import json  # noqa: PLC0415
    import re  # noqa: PLC0415

    found = []
    for lang, pattern in WRONG.items():
        rx = re.compile(pattern, re.IGNORECASE)
        path = ROOT / "custom_components/larder/translations" / f"{lang}.json"
        for line in json.dumps(json.loads(path.read_text()), ensure_ascii=False, indent=0).splitlines():
            if rx.search(line):
                found.append(f"{path.name}: {line[:120]}")
    every = re.compile("|".join(f"(?:{p})" for p in WRONG.values()), re.IGNORECASE)
    files = [
        *ROOT.glob("custom_components/larder/*.py"),
        *ROOT.glob("blueprints/automation/larder/*.yaml"),
        *ROOT.glob("docs/de/*.md"),
        *ROOT.glob("docs/en/*.md"),
        ROOT / "README.md",
        ROOT / "README.de.md",
    ]
    for path in files:
        for number, line in enumerate(path.read_text().splitlines(), 1):
            if every.search(line) and "_OPENED_WORDS" not in line and "re.compile" not in line:
                found.append(f"{path.name}:{number}: {line.strip()[:120]}")
    assert found == [], "use angebrochen / opened / entamé / aangebroken for an opened pack:\n" + "\n".join(found)
