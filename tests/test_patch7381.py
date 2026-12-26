"""Tests 7.38.1: what listens to Home Assistant runs in the event loop.

Home Assistant runs a plain function (also a lambda) that is neither a coroutine nor a `@callback` in a worker thread.
With Python 3.14 a task cannot be started from there: "Task was destroyed but it is pending!".
"""

import ast
from pathlib import Path
import threading
from unittest.mock import patch

from custom_components.larder.journal import Journal
from homeassistant.const import EVENT_HOMEASSISTANT_STARTED
from homeassistant.core import CoreState, HomeAssistant

from .test_recipes import auto_enable_custom_integrations  # noqa: F401

LARDER = Path(__file__).parent.parent / "custom_components" / "larder"
# function of Home Assistant → position of what it calls
LISTENERS = {
    "async_listen": 1, "async_listen_once": 1, "async_at_started": 1, "async_at_start": 1, "async_call_later": 2, "async_dispatcher_connect": 2,
    "async_track_time_interval": 1, "async_track_time_change": 1, "async_track_state_change_event": 2, "async_track_point_in_time": 1,
}


def test_nothing_that_listens_runs_in_a_thread() -> None:
    wrong, checked = [], 0
    for path in sorted(LARDER.glob("*.py")):
        tree = ast.parse(path.read_text(encoding="utf-8"))
        defs: dict[str, list[ast.AST]] = {}
        for node in ast.walk(tree):
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                defs.setdefault(node.name, []).append(node)
        for node in ast.walk(tree):
            name = getattr(node.func, "attr", getattr(node.func, "id", None)) if isinstance(node, ast.Call) else None
            if name not in LISTENERS or len(node.args) <= LISTENERS[name]:
                continue
            checked += 1
            target = node.args[LISTENERS[name]]
            if isinstance(target, ast.Call) and getattr(target.func, "id", None) == "partial":
                target = target.args[0]
            where = f"{path.name}:{node.lineno}"
            if isinstance(target, ast.Lambda):
                wrong.append(where)
                continue
            for found in defs.get(getattr(target, "attr", getattr(target, "id", "")), []):
                if isinstance(found, ast.FunctionDef) and not any("callback" in ast.unparse(d) for d in found.decorator_list):
                    wrong.append(f"{where} {found.name}")
    assert checked > 30
    assert wrong == []


async def test_the_first_look_after_the_start_is_in_the_event_loop(hass: HomeAssistant) -> None:
    hass.set_state(CoreState.starting)
    journal, seen = Journal(hass), []
    with patch.object(Journal, "_snapshot_all", lambda self: seen.append(threading.get_ident())):
        journal.async_start()
        hass.set_state(CoreState.running)
        hass.bus.async_fire(EVENT_HOMEASSISTANT_STARTED)
        await hass.async_block_till_done()
    assert seen == [threading.get_ident()]
