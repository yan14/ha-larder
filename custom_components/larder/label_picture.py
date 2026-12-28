"""7.44 (#268): one label as a picture (PNG, black and white) – for printers that print pictures, see label_print.py.

The size in pixels is what the printer prints, so nothing is scaled. The font (DejaVu Sans Condensed) comes with Larder:
the built-in one of Pillow has no umlauts.
"""

from __future__ import annotations

from dataclasses import dataclass
import io
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
import segno

# name → (mm, mm, pixels, pixels)
SIZES: dict[str, tuple[int, int, int, int]] = {
    "62x29": (62, 29, 696, 271),  # Brother QL, 300 dpi (also from a 62 mm endless roll)
    "54x25": (54, 25, 638, 295),  # Dymo LabelWriter, 300 dpi
    "89x36": (89, 36, 1051, 425),
    "50x30": (50, 30, 400, 240),  # Niimbot B1/B21 and others, 203 dpi
    "40x30": (40, 30, 320, 240),
    "40x12": (40, 12, 320, 96),  # Niimbot D110
}
DEFAULT_SIZE = "62x29"
_FONTS = Path(__file__).parent / "fonts"
_BOLD, _BOOK = "DejaVuSansCondensed-Bold.ttf", "DejaVuSansCondensed.ttf"
_MIN_MODULE = 3  # pixels per module: smaller ones do not scan reliably


@dataclass
class LabelText:
    title: str
    lines: tuple[str, ...] = ()  # the first one (the date) is printed bold
    qr: str | None = None


def _printable(text: str) -> str:
    """Without what the font does not have (emoji, …) – that would be printed as boxes."""
    keep = (c if c < "\u0460" or c in "–—‘’“”„…€•←→ẞ" else " " for c in str(text or ""))
    return " ".join("".join(keep).split())


def _font(name: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(_FONTS / name), max(size, 8))


def _cut(font: ImageFont.FreeTypeFont, text: str, width: int) -> str:
    if font.getlength(text) <= width:
        return text
    while text and font.getlength(f"{text}…") > width:
        text = text[:-1]
    return f"{text.rstrip()}…"


def _wrap(font: ImageFont.FreeTypeFont, text: str, width: int) -> list[str]:
    lines: list[str] = []
    line = ""
    for word in text.split():
        if line and font.getlength(f"{line} {word}") > width:
            lines.append(line)
            line = word
        else:
            line = f"{line} {word}".strip()
    return [*lines, line] if line else lines


def _qr(content: str, side: int) -> Image.Image | None:
    """The code as large as it fits with whole pixels; None when it would be too small to scan."""
    code = segno.make_qr(content, error="m")
    width = code.symbol_size(border=2)[0]
    if (scale := side // width) < _MIN_MODULE:
        return None
    buffer = io.BytesIO()
    code.save(buffer, kind="png", scale=scale, border=2)
    return Image.open(buffer).convert("L")


Rows = list[tuple[ImageFont.FreeTypeFont, str]]


def _height(big: ImageFont.FreeTypeFont, rows: list[str], rest: Rows) -> float:
    return len(rows) * big.size * 1.12 + sum(font.size * 1.25 for font, _text in rest)


def _fit(title: str, lines: list[str], room: int, tall: int, flat: bool, height: int) -> tuple[ImageFont.FreeTypeFont, list[str], Rows]:
    """As large as everything fits: a long line is broken before it is cut, a date is never cut."""
    most = 1 if flat else 3
    while True:
        # first each line in one row, then broken into two
        for step, whole in [(n, True) for n in range(20, 12, -1)] + [(n, False) for n in range(20, 7, -1)]:
            size = round(height * (0.32 if flat else 0.145) * step / 20)
            rest: Rows = [(font, row) for i, line in enumerate(lines) for font in (_font(_BOLD if i == 0 else _BOOK, size),) for row in _wrap(font, line, room)]
            if any(font.getlength(row) > room for font, row in rest) or ((flat or whole) and len(rest) > len(lines)):
                continue
            for large in range(round(height * (0.42 if flat else 0.24)), max(size, 14) - 1, -1):
                big = _font(_BOLD, large)
                rows = _wrap(big, title, room)
                if len(rows) <= most and _height(big, rows, rest) <= tall and all(big.getlength(r) <= room for r in rows):
                    return big, rows, rest
        if len(lines) <= 1:
            break
        lines = lines[:-1]  # rather no place than an unreadable label
    big = _font(_BOLD, max(round(height * 0.1), 14))  # a very long name: cut
    rows = _wrap(big, title, room)
    if len(rows) > most:
        rows = [*rows[: most - 1], " ".join(rows[most - 1 :])]
    return big, rows, rest


def render_label(label: LabelText, size: str) -> bytes:
    """The PNG; blocking (fonts, drawing) – call it in the executor."""
    _mm_w, _mm_h, width, height = SIZES.get(size, SIZES[DEFAULT_SIZE])
    picture = Image.new("L", (width, height), 255)
    draw = ImageDraw.Draw(picture)
    margin = max(round(height * 0.06), 6)
    left = margin
    if label.qr and (code := _qr(label.qr, min(height, round(width * 0.42)))) is not None:
        picture.paste(code, (0, (height - code.height) // 2))
        left = code.width + margin // 2
    room, tall = width - left - margin, height - 2 * margin
    title = _printable(label.title)
    small = [t for line in label.lines if (t := _printable(line))]
    flat = height < 120  # 12 mm: name and date
    big, rows, rest = _fit(title, small[:1] if flat else small, room, tall, flat, height)
    y = margin + max((tall - _height(big, rows, rest)) / 2, 0)
    for row in rows:
        draw.text((left, y), _cut(big, row, room), font=big, fill=0)
        y += big.size * 1.12
    for font, text in rest:
        draw.text((left, y + font.size * 0.12), _cut(font, text, room), font=font, fill=0)
        y += font.size * 1.25
    out = io.BytesIO()
    # hard black and white: thermal printers know no grey
    picture.point(lambda p: 255 if p > 140 else 0).convert("1", dither=Image.Dither.NONE).save(out, "PNG")
    return out.getvalue()
