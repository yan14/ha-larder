"""7.28: how products and stores compare – a module of its own without any import, so everyone can use it."""

from __future__ import annotations


def store_key(name: str | None) -> str:
    """Stores compare by name without case and extra spaces ("REWE" = "Rewe")."""
    return " ".join(str(name or "").split()).casefold()


def product_key(content: str | None) -> str:
    return " ".join((content or "").split()).casefold()
