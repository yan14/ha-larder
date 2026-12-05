"""Storing safely (6.25, Block 52).

- #250 use-by date: raw meat, poultry and fish get *use by …* instead of a best-before date (shelf-life table,
  changeable per product with `larder/product_use_by`); after it: do not eat any more – no "+2 days".
- #189 thawed: the best-before entity remembers the day it was thawed (attribute `thawed`); the start page lists
  everything thawed with until when to eat it.
- #190 refreezing: the dashboard warns before thawed raw food goes back into the freezer (Freeze, Move).
- #191 leftovers: from *Cooked* they get "leftover from …" in the contents and a short shelf life.
"""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant

from .const import DOMAIN
from .journal import journal_user


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/product_use_by",
        vol.Required("content"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Required("use_by"): vol.Any(None, bool),
    }
)
@websocket_api.async_response
@journal_user
async def ws_product_use_by(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """#250: use-by (True) or best-before date (False) for all entries of a product; None: by the table again."""
    from .stock import product_key  # noqa: PLC0415 - avoids an import cycle

    key = product_key(msg["content"])
    changed = 0
    for entry in hass.config_entries.async_entries(DOMAIN):
        runtime = getattr(entry, "runtime_data", None)
        entities = getattr(runtime, "resettable", None) or {}
        content = entities.get("content")
        if content is None or product_key(content.native_value or "") != key:
            continue
        await content.async_set_product({"use_by": msg["use_by"]}, replace=False)
        if (best := entities.get("best_before")) is not None and best.hass is not None:
            best.async_write_ha_state()
        changed += 1
    connection.send_result(msg["id"], {"changed": changed, "use_by": msg["use_by"]})


def async_setup_safety(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get("safety_setup"):
        return
    domain_data["safety_setup"] = True
    websocket_api.async_register_command(hass, ws_product_use_by)
