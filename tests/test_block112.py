"""Block 112 (7.27): code review – the shared helpers answer the same as the copies they replace."""

from __future__ import annotations

from datetime import date

import pytest

from custom_components.larder import sections, shelf_life
from custom_components.larder.ai import ai_available, async_generate
from custom_components.larder.consumption import _exposure, _weight
from custom_components.larder.days import local_day
from custom_components.larder.devices import cc_of_device
from homeassistant.core import SupportsResponse


async def test_local_day(hass) -> None:
    await hass.config.async_set_time_zone("Europe/Berlin")
    assert local_day("2026-12-23T23:30:00+00:00") == date(2026, 12, 24)
    assert local_day("2026-12-23T23:30:00+01:00") == date(2026, 12, 23)
    assert local_day(None) is None and local_day("") is None and local_day("nonsense") is None
    await hass.config.async_set_time_zone("America/New_York")  # not remembered for another time zone
    assert local_day("2026-12-23T23:30:00+00:00") == date(2026, 12, 23)


def test_sections_are_remembered_per_language() -> None:
    before = shelf_life.DEFAULT_LANGUAGE
    try:
        for name in ("Mineralwasser", "Pommes", "Salami", "Nudeln", "Gouda", "Wein", "Unbekanntes", "", "pommes"):
            for language in ("de", "fr", "nl", "en", None):
                shelf_life.set_default_language(language)
                assert sections.suggest_section(name) == sections._suggest.__wrapped__(name, None, language)
        assert sections.suggest_section("Wein", "household") == "drugstore"
        assert sections.suggest_section(None, "medicine") == "pharmacy"
    finally:
        shelf_life.set_default_language(before)


def test_exposure_is_the_sum_of_the_weights() -> None:
    assert _exposure(30) == sum(_weight(age) for age in range(30))


async def test_the_ai_is_asked_in_one_place(hass) -> None:
    assert not ai_available(hass)
    calls = []

    async def answer(call):
        calls.append(dict(call.data))
        return {"data": {"ok": True}}

    hass.services.async_register("ai_task", "generate_data", answer, supports_response=SupportsResponse.ONLY)
    assert ai_available(hass)
    assert await async_generate(hass, None, "Larder: x", "do", {"a": 1}, 5) == {"ok": True}
    assert await async_generate(hass, "ai_task.mine", "Larder: x", "do", {}, 5, [{"media_content_id": "m"}]) == {"ok": True}
    assert calls[0] == {"task_name": "Larder: x", "instructions": "do", "structure": {"a": 1}}  # the default of Home Assistant
    assert calls[1]["entity_id"] == "ai_task.mine" and calls[1]["attachments"] == [{"media_content_id": "m"}]


async def test_the_ai_takes_too_long(hass) -> None:
    import asyncio

    async def never(call):
        await asyncio.sleep(5)

    hass.services.async_register("ai_task", "generate_data", never, supports_response=SupportsResponse.ONLY)
    with pytest.raises(TimeoutError):
        await async_generate(hass, None, "Larder: x", "do", {}, 0.01)


async def test_id_of_a_device_that_is_gone(hass) -> None:
    assert cc_of_device(hass, "gone") is None
