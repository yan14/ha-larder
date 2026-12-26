"""6.34 (#335): speed guard – keeps the gains of 6.30 (#312).

120 packs (as a household with a big stock), then: reloading all entries, `larder/stock` and `larder/data_gaps`.
The limits are generous (CI machines are slower and vary); they still catch a return of the slow paths of 6.29
(here: reload about 0.4 s, stock 4 ms, data gaps 14 ms; without the remembered shelf-life lookup 0.7 s / 65 ms / 122 ms).
"""

import time

from custom_components.larder.const import DOMAIN
from homeassistant.core import HomeAssistant

from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401

PACKS = 120
LIMITS = {"reload": 1.5, "stock": 0.03, "data_gaps": 0.06}
FOODS = ["Milch", "Joghurt", "Butter", "Käse", "Schinken", "Nudeln", "Reis", "Mehl", "Tomaten", "Ketchup", "Senf", "Kaffee",
         "Hefe frisch", "Kokosmilch", "Erdnussbutter", "Marmelade", "Lachs", "Spinat", "Pizza", "Pommes"]


def _check(name: str, seconds: float) -> None:
    assert seconds <= LIMITS[name], (
        f"Larder got slower: {name} took {seconds * 1000:.0f} ms (limit {LIMITS[name] * 1000:.0f} ms with {PACKS} packs). "
        "Look for loops over all entries per entry or lookups that are no longer remembered (see #312)."
    )


async def test_speed_with_a_big_stock(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    items = [{"content": f"{FOODS[i % len(FOODS)]} {i}", "quantity": 1} for i in range(PACKS)]
    for k in range(0, PACKS, 30):
        res = await _ws(hass, hass_ws_client, type="larder/create_items", kind="pack", items=items[k : k + 30])
        assert res["success"], res
    await hass.async_block_till_done()
    hass.loop.set_debug(False)  # Python 3.14 notes the whole stack of every task in debug mode – that is not Larder
    start = time.perf_counter()
    for entry in hass.config_entries.async_entries(DOMAIN):
        await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    reload = time.perf_counter() - start
    timings = {"reload": reload}
    for name in ("stock", "data_gaps"):
        await _ws(hass, hass_ws_client, type=f"larder/{name}")  # warm
        start = time.perf_counter()
        for _ in range(5):
            res = await _ws(hass, hass_ws_client, type=f"larder/{name}")
            assert res["success"]
        timings[name] = (time.perf_counter() - start) / 5
    print("SPEED", {k: round(v * 1000, 1) for k, v in timings.items()})  # noqa: T201
    for name, seconds in timings.items():
        _check(name, seconds)
