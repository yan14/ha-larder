"""7.27: one instance, all who wait go on together, a failure is not kept."""

import asyncio

import pytest

from custom_components.larder.singleton import async_singleton
from homeassistant.core import HomeAssistant


async def test_all_go_on_in_the_same_turn(hass: HomeAssistant) -> None:
    ready, made, turns, turn = asyncio.Event(), [], [], 0

    async def create():
        made.append(1)
        await ready.wait()
        return "x"

    async def one():
        assert await async_singleton(hass, "t", create) == "x"
        turns.append(turn)

    tasks = [asyncio.create_task(one()) for _ in range(200)]
    await asyncio.sleep(0)
    ready.set()
    while not all(t.done() for t in tasks):
        turn += 1
        await asyncio.sleep(0)
    assert len(made) == 1 and turn < 10


async def test_failure_and_cancel(hass: HomeAssistant) -> None:
    results = [ValueError("no"), "ok"]

    async def create():
        await asyncio.sleep(0)
        if isinstance(result := results.pop(0), Exception):
            raise result
        return result

    done = await asyncio.gather(*(async_singleton(hass, "t", create) for _ in range(3)), return_exceptions=True)
    assert isinstance(done[0], ValueError) and done[1:] == ["ok", "ok"]

    async def forever():
        await asyncio.Event().wait()

    first = asyncio.create_task(async_singleton(hass, "u", forever))
    await asyncio.sleep(0)

    async def quick():
        return 1

    second = asyncio.create_task(async_singleton(hass, "u", quick))
    await asyncio.sleep(0)
    first.cancel()
    assert await second == 1
    with pytest.raises(asyncio.CancelledError):
        await first
