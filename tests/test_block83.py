"""6.38 (Block 83, #343/#344): AI for everyone in the household – the same rule for every AI endpoint."""

import ast
from http import HTTPStatus
from pathlib import Path
import re

import pytest

from custom_components.larder.const import DOMAIN
from custom_components.larder.estimate import async_get_estimator
from custom_components.larder.week_plan import async_suggest_week
from homeassistant.core import Context, HomeAssistant
from homeassistant.exceptions import Unauthorized

from .test_recipe_photo import _fake_ai, _form, ready  # noqa: F401
from .test_recipes import auto_enable_custom_integrations  # noqa: F401

READERS = ["content_photo", "date_photo", "receipt_photo", "shopping_photo", "voucher_photo", "recipe_photo", "appliance_read"]
ROOT = Path(__file__).parent.parent


async def _everyone(hass: HomeAssistant, on: bool) -> None:
    await (await async_get_estimator(hass)).async_update_settings({"ai_everyone": on})


@pytest.mark.parametrize("reader", READERS)
async def test_every_ai_reader_follows_the_setting(hass: HomeAssistant, hass_client, hass_admin_user, ready, reader) -> None:  # noqa: F811
    calls = _fake_ai(hass, {"found": False})
    client = await hass_client()
    url = f"/api/{DOMAIN}/{reader}"
    photo = lambda: _form(("a.jpg", "image/jpeg", b"\xff\xd8x"))  # noqa: E731
    # administrators: always (the fake AI finds nothing – but it was asked)
    resp = await client.post(url, data=photo())
    assert resp.status != HTTPStatus.FORBIDDEN and len(calls) == 1
    # household members: not by default …
    hass_admin_user.groups = []
    resp = await client.post(url, data=photo())
    assert resp.status == HTTPStatus.FORBIDDEN
    assert (await resp.json()) == {"error": "ai_admin_only"} and len(calls) == 1
    # … but with "AI for everyone in the household"
    await _everyone(hass, True)
    resp = await client.post(url, data=photo())
    assert resp.status != HTTPStatus.FORBIDDEN and len(calls) == 2


async def test_recipe_ideas_service_follows_the_setting(hass: HomeAssistant, hass_admin_user, hass_read_only_user, ready) -> None:  # noqa: F811
    _fake_ai(hass, {"recipes": []})
    call = lambda user: hass.services.async_call(  # noqa: E731
        DOMAIN, "suggest_recipes", {"all_containers": True}, blocking=True, return_response=True, context=Context(user_id=user)
    )
    await call(hass_admin_user.id)  # administrator
    await call(None)  # automation or script
    with pytest.raises(Unauthorized):
        await call(hass_read_only_user.id)
    await _everyone(hass, True)
    await call(hass_read_only_user.id)


async def test_week_plan_without_ai_uses_the_recipe_book(hass: HomeAssistant, ready) -> None:  # noqa: F811
    out = await async_suggest_week(hass, 3, "ai", ai_allowed=False)
    assert out["source"] == "book"
    assert (await async_suggest_week(hass, 3, "ai"))["source"] == "ai"


async def test_settings_tell_the_dashboard(hass: HomeAssistant, hass_ws_client, ready) -> None:  # noqa: F811
    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": f"{DOMAIN}/settings"})
    assert (await client.receive_json())["result"]["ai_everyone"] is False
    await _everyone(hass, True)
    await client.send_json({"id": 2, "type": f"{DOMAIN}/settings"})
    assert (await client.receive_json())["result"]["ai_everyone"] is True


def _admin_only_commands() -> set[str]:
    found = set()
    for path in (ROOT / "custom_components" / "larder").glob("*.py"):
        for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                decorators = [ast.unparse(d) for d in node.decorator_list]
                if any("require_admin" in d for d in decorators):
                    for d in decorators:
                        if m := re.search(r"\{DOMAIN\}/([a-z_]+)", d):
                            found.add(m.group(1))
    return found


def test_non_admin_audit_knows_every_admin_only_command() -> None:
    """#344: tests/js/non-admin.test.mjs taps through the dashboard as a household member – its list must be complete."""
    js = (ROOT / "tests" / "js" / "non-admin.test.mjs").read_text(encoding="utf-8")
    listed = set(re.search(r'new Set\(\s*"([a-z_ ]+)"', js).group(1).split())
    assert listed == _admin_only_commands()
