"""Shared test settings."""

import sys
from unittest.mock import patch

import pytest


@pytest.fixture(autouse=True)
def no_recall_polling():
    """No scheduled fetching of recalls in tests (no network); tests call async_refresh themselves."""
    with patch("custom_components.larder.recall.Recalls.async_start"):
        yield


@pytest.fixture(autouse=True)
def main_entry(request):
    """The main entry "Larder" (4.7) exists, as in every installation; tests marked `no_main` start without it."""
    if request.node.get_closest_marker("no_main") or "hass" not in request.fixturenames:
        yield None
        return
    from pytest_homeassistant_custom_component.common import MockConfigEntry  # noqa: PLC0415

    hass = request.getfixturevalue("hass")
    entry = MockConfigEntry(domain="larder", unique_id="larder_main", title="Larder", data={"source": "main"})
    entry.add_to_hass(hass)
    yield entry


@pytest.fixture
def expected_lingering_timers() -> bool:
    """7.38.1: bookings are collected for two seconds; newer versions of the test helpers fail on that timer."""
    return True


@pytest.fixture(autouse=True)
def deprecated_calls_of_the_tests():
    """7.38.1: the tests run with old and new versions of Home Assistant. Deprecated calls to the device registry are
    fine in a test, but never in Larder itself."""
    from homeassistant.helpers import device_registry as dr  # noqa: PLC0415

    if not (report := getattr(dr, "report_usage", None)):
        yield
        return

    def only_larder(what: str, *args, **kwargs) -> None:
        frame = sys._getframe(1)  # noqa: SLF001
        while frame is not None and "/homeassistant/" in frame.f_code.co_filename:
            frame = frame.f_back
        if frame is None or "/tests/" not in frame.f_code.co_filename:
            report(what, *args, **kwargs)

    with patch.object(dr, "report_usage", only_larder):
        yield
