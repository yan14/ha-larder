"""7.27: the local day of a stored time – history, journal and logs ask for the same thousands of times over and over."""

from __future__ import annotations

from datetime import date, tzinfo
from functools import lru_cache
from typing import Any

from homeassistant.util import dt as dt_util


def local_day(value: Any) -> date | None:
    """Day in the time zone of Home Assistant; None for anything that is not a date with a time."""
    return _local_day(str(value or ""), dt_util.DEFAULT_TIME_ZONE)


@lru_cache(maxsize=32768)
def _local_day(value: str, _zone: tzinfo) -> date | None:
    parsed = dt_util.parse_datetime(value)
    return dt_util.as_local(parsed).date() if parsed else None
