"""7.52 (Block 137, #506): a recipe as a QR code and a link – the recipe itself is in the link.

    https://yan14.github.io/ha-larder/r/#1<base64url of a deflated JSON>

The part after `#` stays in the browser: it is never sent to a server. The page next to the online demo
(docs/share) unpacks and shows it, for people without Larder; Larder itself reads the link or the QR code into the usual
dialog, where it is checked before saving. Nothing is uploaded.

In the link: title, ingredients, steps, servings, times and the source page. Never in it: photos, notes, stars, history.
What comes in is untrusted: small limits (packed and unpacked), plain lines of text, only http(s) as the source.
"""

from __future__ import annotations

import base64
import binascii
import json
import re
from typing import Any
import unicodedata
import zlib

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant

from .const import DOMAIN

SHARE_URL = "https://yan14.github.io/ha-larder/r/"
FORMAT = "1"
MAX_CODE = 12_000  # characters after the "#"; messengers and browsers take much more
MAX_UNPACKED = 64_000
MAX_LINES = 100
MAX_LINE = 300
MAX_TITLE = 120
MAX_SOURCE = 500

# A share link anywhere in a text (somebody pastes the whole message)
_LINK = re.compile(r"https?://[a-z0-9.-]+/ha-larder/r/?(?:index\.html)?(?:\?[^#\s]*)?#([0-9][A-Za-z0-9_-]+)", re.IGNORECASE)
_CODE = re.compile(r"[0-9][A-Za-z0-9_-]+")

# QR codes (measured on blurred, tilted, noisy pictures): up to this version a phone reads the code with the
# symbol in the middle, and up to MAX_VERSION at all without fuss. Longer recipes are shared as a link only.
STRONG_VERSION = 22  # up to here with error correction Q, then M
LOGO_VERSION = 30
MAX_VERSION = 34
LOGO_SHARE = 0.2  # edge length of the symbol compared with the code


class ShareError(ValueError):
    """`code`: broken (cut off or changed), version (made by a newer Larder), too_big."""

    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


def _plain(value: Any, limit: int) -> str:
    """One line of text: no control characters, nothing that turns the direction of the text."""
    if not isinstance(value, str | int | float) or isinstance(value, bool):
        return ""
    text = "".join(" " if c in "\r\n\t" else c for c in str(value)[: limit * 4] if c in "\r\n\t\u200d" or unicodedata.category(c) not in ("Cc", "Cf", "Cs", "Co"))
    return " ".join(text.split())[:limit].strip()


def _lines(value: Any) -> list[str]:
    return [line for v in value[:MAX_LINES] if (line := _plain(v, MAX_LINE))] if isinstance(value, list) else []


def _number(value: Any, most: int) -> int | None:
    return value if isinstance(value, int) and not isinstance(value, bool) and 1 <= value <= most else None


def encode(recipe: dict[str, Any]) -> str:
    """The part after the "#"."""
    data: dict[str, Any] = {"t": _plain(recipe.get("title"), MAX_TITLE), "i": _lines(recipe.get("ingredients")), "s": _lines(recipe.get("steps"))}
    for key, name, most in (("p", "servings", 100), ("m", "minutes", 1440), ("w", "work_minutes", 1440)):
        if number := _number(recipe.get(name), most):
            data[key] = number
    if (url := str(recipe.get("url") or "")).startswith(("http://", "https://")) and len(url) <= MAX_SOURCE:
        data["u"] = url
    packer = zlib.compressobj(9, zlib.DEFLATED, -15)
    raw = packer.compress(json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode()) + packer.flush()
    return FORMAT + base64.urlsafe_b64encode(raw).decode().rstrip("=")


def decode(code: str) -> dict[str, Any]:
    """The recipe of a code – cleaned; ShareError when it is none."""
    if len(code) > MAX_CODE:
        raise ShareError("too_big")
    if not _CODE.fullmatch(code):
        raise ShareError("broken")
    if code[0] != FORMAT:
        raise ShareError("version")
    try:
        raw = base64.urlsafe_b64decode(code[1:] + "=" * (-len(code[1:]) % 4))
        unpacker = zlib.decompressobj(-15)
        text = unpacker.decompress(raw, MAX_UNPACKED)
        if not unpacker.eof:
            raise ShareError("too_big" if unpacker.unconsumed_tail else "broken")
        data = json.loads(text)
    except (binascii.Error, zlib.error, ValueError, RecursionError) as err:
        if isinstance(err, ShareError):
            raise
        raise ShareError("broken") from err
    if not isinstance(data, dict):
        raise ShareError("broken")
    title, ingredients, steps = _plain(data.get("t"), MAX_TITLE), _lines(data.get("i")), _lines(data.get("s"))
    if not title or not (ingredients or steps):
        raise ShareError("broken")
    recipe: dict[str, Any] = {"title": title, "ingredients": ingredients, "steps": steps}
    for key, name, most in (("p", "servings", 100), ("m", "minutes", 1440), ("w", "work_minutes", 1440)):
        if number := _number(data.get(key), most):
            recipe[name] = number
    url = data.get("u")
    if isinstance(url, str) and len(url) <= MAX_SOURCE and re.fullmatch(r"https?://[^\s\"'<>\\]+", url):
        recipe["url"] = url
    return recipe


def find_code(text: str) -> str | None:
    """The code of a share link in a text, None without one."""
    found = _LINK.search(text or "")
    return found.group(1) if found else None


def share_link(recipe: dict[str, Any]) -> str:
    return f"{SHARE_URL}#{encode(recipe)}"


def _symbol(size: float) -> str:
    """The Larder symbol as on the container labels: black on a white field, in the middle of the code."""
    s = size * LOGO_SHARE
    c = size / 2

    def box(x: float, y: float, w: float, h: float, r: float, fill: str = "#000") -> str:
        return f'<rect x="{c + x * s:.2f}" y="{c + y * s:.2f}" width="{w * s:.2f}" height="{h * s:.2f}" rx="{r * s:.2f}" fill="{fill}"/>'

    return "".join(
        (
            box(-0.5, -0.5, 1, 1, 0.18, "#fff"),
            box(-0.35, -0.29, 0.7, 0.17, 0.068),
            box(-0.398, -0.183, 0.08, 0.14, 0.028),
            box(0.318, -0.183, 0.08, 0.14, 0.028),
            box(-0.31, -0.04, 0.62, 0.34, 0.1),
        )
    )


def share_qr(link: str) -> tuple[str, bool] | None:
    """The link as an SVG and whether the symbol is in it; None when the code would be too dense to scan."""
    import segno  # noqa: PLC0415

    code = logo = None
    for error, most in (("q", STRONG_VERSION), ("m", LOGO_VERSION)):  # with the symbol
        try:
            attempt = segno.make_qr(link, error=error, boost_error=False)
        except segno.DataOverflowError:
            continue
        if attempt.version <= most:
            code, logo = attempt, True
            break
    if code is None:
        for error in ("m", "l"):
            try:
                attempt = segno.make_qr(link, error=error, boost_error=False)
            except segno.DataOverflowError:
                continue
            if attempt.version <= MAX_VERSION:
                code, logo = attempt, False
                break
    if code is None:
        return None
    border = 4
    size = code.symbol_size(border=0)[0]
    path = []
    for y, row in enumerate(code.matrix):
        x = 0
        while x < size:
            if row[x]:
                start = x
                while x < size and row[x]:
                    x += 1
                path.append(f"M{start} {y}h{x - start}v1h-{x - start}z")
            else:
                x += 1
    full = size + 2 * border
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-{border} -{border} {full} {full}" width="{full * 4}" height="{full * 4}">'
        f'<rect x="-{border}" y="-{border}" width="{full}" height="{full}" fill="#fff"/>'
        f'<path shape-rendering="crispEdges" fill="#000" d="{"".join(path)}"/>{_symbol(size) if logo else ""}</svg>'
    )
    return svg, bool(logo)


async def async_shared(hass: HomeAssistant, recipe: dict[str, Any], servings: int | None = None, scale: float | None = None) -> dict[str, Any]:
    """The recipe as it is shared: converted to other servings or another tin when that is chosen."""
    if not servings and not scale:
        return recipe
    from .cooking import async_recipe_info  # noqa: PLC0415 - avoids an import cycle

    info = await async_recipe_info(hass, recipe, servings, scale, keep_choices=True)
    return {**recipe, "ingredients": info.get("lines") or recipe.get("ingredients"), "servings": info.get("for") or recipe.get("servings")}


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/recipe_share",
        vol.Required("recipe_id"): str,
        vol.Optional("servings"): vol.All(vol.Coerce(int), vol.Range(min=1, max=100)),
        vol.Optional("scale"): vol.All(vol.Coerce(float), vol.Range(min=0.1, max=10)),
    }
)
@websocket_api.async_response
async def ws_recipe_share(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Everyone, like sharing as text: the link and – unless the recipe is too long – its QR code."""
    from .recipe_book import async_get_recipe_book  # noqa: PLC0415

    recipe = (await async_get_recipe_book(hass)).get(msg["recipe_id"])
    if recipe is None:
        connection.send_error(msg["id"], "not_found", "recipe not found")
        return
    link = share_link(await async_shared(hass, recipe, msg.get("servings"), msg.get("scale")))
    qr = await hass.async_add_executor_job(share_qr, link)
    connection.send_result(msg["id"], {"link": link, "qr": qr[0] if qr else None, "logo": bool(qr and qr[1])})
