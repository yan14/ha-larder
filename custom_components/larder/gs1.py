"""6.18 (#301): GS1 2D codes – the product code and the best-before date in one scan.

Some makers already print a GS1 DataMatrix or a QR code (GS1 Digital Link) on the pack. Besides the GTIN
(application identifier 01) it can carry the best-before date (15), the use-by date (17) and the batch (10).
Plain EAN barcodes carry no date; for them nothing changes.

Understood forms:
* element string with FNC1 / group separators: ``]d2010950600013435217261231 10ABC`` (``\\x1d`` between fields)
* element string in brackets: ``(01)09506000134352(17)261231(10)ABC``
* GS1 Digital Link: ``https://id.gs1.org/01/09506000134352/10/ABC?17=261231``
"""

from __future__ import annotations

from datetime import date
import re
from typing import Any
from urllib.parse import parse_qs, urlparse

GS = "\x1d"
# fixed lengths of the AIs that can come before others without a separator
_FIXED = {"00": 18, "01": 14, "02": 14, "11": 6, "12": 6, "13": 6, "15": 6, "16": 6, "17": 6, "20": 2}
_DATE_AIS = ("17", "15")  # use-by first: it is the stricter one


def _date(value: str) -> date | None:
    """YYMMDD; day 00 means the last day of the month."""
    if not re.fullmatch(r"\d{6}", value or ""):
        return None
    year, month, day = 2000 + int(value[:2]), int(value[2:4]), int(value[4:])
    if not 1 <= month <= 12:
        return None
    if day == 0:
        nxt = date(year + (month == 12), month % 12 + 1, 1)
        return date.fromordinal(nxt.toordinal() - 1)
    try:
        return date(year, month, day)
    except ValueError:
        return None


def _fields_from_elements(text: str) -> dict[str, str]:
    text = text.removeprefix("]d2").removeprefix("]Q3").removeprefix("]C1").lstrip(GS)
    if text.startswith("("):
        return {ai: value for ai, value in re.findall(r"\((\d{2,4})\)([^(]*)", text)}
    fields: dict[str, str] = {}
    i = 0
    while i < len(text):
        ai = text[i : i + 2]
        if not ai.isdigit():
            return {}
        i += 2
        if ai in _FIXED:
            fields[ai] = text[i : i + _FIXED[ai]]
            i += _FIXED[ai]
        else:
            end = text.find(GS, i)
            end = len(text) if end < 0 else end
            fields[ai] = text[i:end]
            i = end
        if i < len(text) and text[i] == GS:
            i += 1
    return fields


def _fields_from_link(text: str) -> dict[str, str]:
    url = urlparse(text)
    parts = [p for p in url.path.split("/") if p]
    fields: dict[str, str] = {}
    for i, part in enumerate(parts[:-1]):
        if part in ("01", "10", "15", "17", "21") and (part != "01" or re.fullmatch(r"\d{8,14}", parts[i + 1])):
            fields[part] = parts[i + 1]
    for key, values in parse_qs(url.query).items():
        if key in ("15", "17", "10") and values:
            fields[key] = values[0]
    return fields if "01" in fields else {}


def parse_gs1(raw: str) -> dict[str, Any] | None:
    """{"gtin", "best_before"?, "batch"?} for a GS1 2D code; None for anything else (plain EAN, QR of a box …)."""
    text = (raw or "").strip()
    if not text:
        return None
    if re.match(r"https?://", text, re.IGNORECASE):
        fields = _fields_from_link(text)
    elif text.startswith(("]d2", "]Q3", "]C1", "(01)", GS + "01")) or (GS in text and text.startswith("01")) or re.fullmatch(r"01\d{14}(1[1-7]\d{6}|10\S+|21\S+)+", text.replace(GS, "")):
        fields = _fields_from_elements(text)
    else:
        return None
    gtin = fields.get("01", "")
    if not re.fullmatch(r"\d{14}", gtin) and not re.fullmatch(r"\d{8,13}", gtin):
        return None
    # the EAN-13 of a GTIN-14 with a leading 0 (that is what the product databases know)
    gtin = gtin[1:] if len(gtin) == 14 and gtin.startswith("0") else gtin
    result: dict[str, Any] = {"gtin": gtin}
    for ai in _DATE_AIS:
        if (day := _date(fields.get(ai, ""))) is not None:
            result["best_before"] = day.isoformat()
            result["use_by"] = ai == "17"
            break
    if batch := fields.get("10"):
        result["batch"] = batch[:20]
    return result
