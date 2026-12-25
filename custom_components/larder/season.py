"""Seasonal calendar for fruit and vegetables (7.4, #354).

A local list (Germany, Austria, Switzerland): the months of the main regional season – fresh from the field or from
regional storage – following the seasonal calendars of the consumer advice centres and the BZfE. The household can
change months, add its own entries or remove ones; nothing is fetched online.

Used by the shopping list (🌱 in season), the recipe book (which ingredients are in season) and the plan rules
(prefer seasonal recipes).
"""

from __future__ import annotations

from datetime import date
import secrets
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DOMAIN
from .journal import journal_user
from .singleton import async_singleton
from .storage_guard import load_guarded

STORAGE_KEY = f"{DOMAIN}.season"
STORAGE_VERSION = 1
DATA_SEASON = "season"
MAX_OWN = 100
MAX_MATCHES = 20000


def _m(first: int, last: int) -> tuple[int, ...]:
    """Months from first to last, across the turn of the year (10, 3 → Oct … Mar)."""
    out, month = [], first
    while True:
        out.append(month)
        if month == last:
            return tuple(out)
        month = month % 12 + 1


# id: (kind, months, names de / en / fr / nl – the first name is shown)
SEASON: dict[str, tuple[str, tuple[int, ...], dict[str, tuple[str, ...]]]] = {
    "asparagus": ("veg", _m(4, 6), {"de": ("Spargel",), "en": ("Asparagus",), "fr": ("Asperges", "Asperge"), "nl": ("Asperges", "Asperge")}),
    "rhubarb": ("veg", _m(4, 6), {"de": ("Rhabarber",), "en": ("Rhubarb",), "fr": ("Rhubarbe",), "nl": ("Rabarber",)}),
    "wild_garlic": ("veg", _m(3, 5), {"de": ("Bärlauch",), "en": ("Wild garlic",), "fr": ("Ail des ours",), "nl": ("Daslook",)}),
    "radish": ("veg", _m(4, 9), {"de": ("Radieschen",), "en": ("Radishes", "Radish"), "fr": ("Radis",), "nl": ("Radijs", "Radijsjes")}),
    "spinach": ("veg", (3, 4, 5, 9, 10, 11), {"de": ("Spinat",), "en": ("Spinach",), "fr": ("Épinards",), "nl": ("Spinazie",)}),
    "lettuce": ("veg", _m(5, 10), {"de": ("Kopfsalat",), "en": ("Lettuce",), "fr": ("Laitue",), "nl": ("Kropsla",)}),
    "lambs_lettuce": ("veg", _m(10, 3), {"de": ("Feldsalat",), "en": ("Lamb's lettuce",), "fr": ("Mâche",), "nl": ("Veldsla",)}),
    "kohlrabi": ("veg", _m(5, 10), {"de": ("Kohlrabi",), "en": ("Kohlrabi",), "fr": ("Chou-rave",), "nl": ("Koolrabi",)}),
    "peas": ("veg", _m(6, 7), {"de": ("Erbsen",), "en": ("Peas",), "fr": ("Petits pois",), "nl": ("Doperwten",)}),
    "green_beans": ("veg", _m(6, 9), {"de": ("Grüne Bohnen", "Buschbohnen"), "en": ("Green beans",), "fr": ("Haricots verts",), "nl": ("Sperziebonen",)}),
    "zucchini": ("veg", _m(6, 9), {"de": ("Zucchini",), "en": ("Courgette", "Zucchini"), "fr": ("Courgette",), "nl": ("Courgette",)}),
    "cucumber": ("veg", _m(6, 9), {"de": ("Gurken", "Gurke"), "en": ("Cucumber",), "fr": ("Concombre",), "nl": ("Komkommer",)}),
    "tomato": ("veg", _m(7, 9), {"de": ("Tomaten", "Tomate"), "en": ("Tomatoes", "Tomato"), "fr": ("Tomates", "Tomate"), "nl": ("Tomaten", "Tomaat")}),
    "pepper": ("veg", _m(7, 9), {"de": ("Paprika",), "en": ("Peppers", "Bell pepper"), "fr": ("Poivron",), "nl": ("Paprika",)}),
    "aubergine": ("veg", _m(7, 9), {"de": ("Aubergine", "Auberginen"), "en": ("Aubergine", "Eggplant"), "fr": ("Aubergine",), "nl": ("Aubergine",)}),
    "sweetcorn": ("veg", _m(8, 10), {"de": ("Mais", "Zuckermais"), "en": ("Sweetcorn", "Corn"), "fr": ("Maïs",), "nl": ("Maïs",)}),
    "broccoli": ("veg", _m(6, 10), {"de": ("Brokkoli",), "en": ("Broccoli",), "fr": ("Brocoli",), "nl": ("Broccoli",)}),
    "cauliflower": ("veg", _m(6, 10), {"de": ("Blumenkohl",), "en": ("Cauliflower",), "fr": ("Chou-fleur",), "nl": ("Bloemkool",)}),
    "fennel": ("veg", _m(6, 10), {"de": ("Fenchel",), "en": ("Fennel",), "fr": ("Fenouil",), "nl": ("Venkel",)}),
    "chard": ("veg", _m(6, 10), {"de": ("Mangold",), "en": ("Chard",), "fr": ("Blettes", "Bette"), "nl": ("Snijbiet",)}),
    "chanterelles": ("veg", _m(7, 10), {"de": ("Pfifferlinge",), "en": ("Chanterelles",), "fr": ("Girolles",), "nl": ("Cantharellen",)}),
    "pumpkin": ("veg", _m(8, 11), {"de": ("Kürbis",), "en": ("Pumpkin", "Squash"), "fr": ("Potiron", "Courge"), "nl": ("Pompoen",)}),
    "potatoes": ("veg", _m(7, 3), {"de": ("Kartoffeln", "Kartoffel"), "en": ("Potatoes", "Potato"), "fr": ("Pommes de terre",), "nl": ("Aardappelen", "Aardappel")}),
    "carrots": ("veg", _m(6, 3), {"de": ("Karotten", "Möhren", "Karotte"), "en": ("Carrots", "Carrot"), "fr": ("Carottes", "Carotte"), "nl": ("Wortels", "Wortel")}),
    "onions": ("veg", _m(7, 3), {"de": ("Zwiebeln", "Zwiebel"), "en": ("Onions", "Onion"), "fr": ("Oignons", "Oignon"), "nl": ("Uien", "Ui")}),
    "beetroot": ("veg", _m(8, 3), {"de": ("Rote Bete", "Rote Beete"), "en": ("Beetroot",), "fr": ("Betterave",), "nl": ("Rode biet", "Bieten")}),
    "celeriac": ("veg", _m(9, 3), {"de": ("Sellerie", "Knollensellerie"), "en": ("Celeriac", "Celery"), "fr": ("Céleri",), "nl": ("Selderij", "Knolselderij")}),
    "leek": ("veg", _m(8, 3), {"de": ("Lauch", "Porree"), "en": ("Leek", "Leeks"), "fr": ("Poireau", "Poireaux"), "nl": ("Prei",)}),
    "white_cabbage": ("veg", _m(8, 3), {"de": ("Weißkohl", "Weißkraut"), "en": ("White cabbage",), "fr": ("Chou blanc",), "nl": ("Witte kool",)}),
    "red_cabbage": ("veg", _m(8, 3), {"de": ("Rotkohl", "Blaukraut"), "en": ("Red cabbage",), "fr": ("Chou rouge",), "nl": ("Rode kool",)}),
    "savoy": ("veg", _m(8, 3), {"de": ("Wirsing",), "en": ("Savoy cabbage",), "fr": ("Chou de Milan",), "nl": ("Savooiekool",)}),
    "brussels_sprouts": ("veg", _m(10, 2), {"de": ("Rosenkohl",), "en": ("Brussels sprouts",), "fr": ("Choux de Bruxelles",), "nl": ("Spruitjes",)}),
    "kale": ("veg", _m(11, 2), {"de": ("Grünkohl",), "en": ("Kale",), "fr": ("Chou kale",), "nl": ("Boerenkool",)}),
    "parsnip": ("veg", _m(10, 3), {"de": ("Pastinaken", "Pastinake"), "en": ("Parsnips", "Parsnip"), "fr": ("Panais",), "nl": ("Pastinaak",)}),
    "salsify": ("veg", _m(10, 3), {"de": ("Schwarzwurzeln",), "en": ("Salsify",), "fr": ("Salsifis",), "nl": ("Schorseneren",)}),
    "strawberries": ("fruit", _m(5, 7), {"de": ("Erdbeeren", "Erdbeere"), "en": ("Strawberries", "Strawberry"), "fr": ("Fraises", "Fraise"), "nl": ("Aardbeien",)}),
    "cherries": ("fruit", _m(6, 8), {"de": ("Kirschen",), "en": ("Cherries",), "fr": ("Cerises",), "nl": ("Kersen",)}),
    "redcurrants": ("fruit", _m(6, 8), {"de": ("Johannisbeeren",), "en": ("Redcurrants", "Currants"), "fr": ("Groseilles",), "nl": ("Aalbessen",)}),
    "raspberries": ("fruit", _m(6, 9), {"de": ("Himbeeren",), "en": ("Raspberries",), "fr": ("Framboises",), "nl": ("Frambozen",)}),
    "blueberries": ("fruit", _m(7, 9), {"de": ("Heidelbeeren", "Blaubeeren"), "en": ("Blueberries",), "fr": ("Myrtilles",), "nl": ("Blauwe bessen",)}),
    "apricots": ("fruit", _m(7, 8), {"de": ("Aprikosen", "Marillen"), "en": ("Apricots",), "fr": ("Abricots",), "nl": ("Abrikozen",)}),
    "plums": ("fruit", _m(7, 10), {"de": ("Zwetschgen", "Pflaumen"), "en": ("Plums",), "fr": ("Prunes",), "nl": ("Pruimen",)}),
    "elderberries": ("fruit", _m(8, 9), {"de": ("Holunder",), "en": ("Elderberries",), "fr": ("Sureau",), "nl": ("Vlierbessen",)}),
    "pears": ("fruit", _m(8, 11), {"de": ("Birnen", "Birne"), "en": ("Pears", "Pear"), "fr": ("Poires", "Poire"), "nl": ("Peren", "Peer")}),
    "apples": ("fruit", _m(8, 3), {"de": ("Äpfel", "Apfel"), "en": ("Apples", "Apple"), "fr": ("Pommes", "Pomme"), "nl": ("Appels", "Appel")}),
    "grapes": ("fruit", _m(9, 10), {"de": ("Trauben", "Weintrauben"), "en": ("Grapes",), "fr": ("Raisin",), "nl": ("Druiven",)}),
}


def _lang(language: str | None) -> str:
    code = str(language or "en")[:2].lower()
    return code if code in ("de", "en", "fr", "nl") else "en"


def _words(text: str) -> list[str]:
    from .week_plan import _words as words  # noqa: PLC0415

    return words(text)


class _Index:
    """The words of the calendar, prepared so that a word of a text is looked up instead of compared with each of them (7.33.1).

    A word names a calendar word when both are the same up to a plural ending ("Tomate"/"Tomaten": at least 4 letters, up to
    2 more), or when it ends with one of at least 5 letters: "Speisekartoffeln", "Salatgurke" (not "Apfelsaft", "Tomatenmark").
    """

    def __init__(self, entries: list[dict[str, Any]]) -> None:
        from .week_plan import word_tuple  # noqa: PLC0415 - avoids an import cycle

        self.entries = [(e, [w for name in e["names"] if (w := word_tuple(name))]) for e in entries]
        self.where: dict[str, set[int]] = {}  # word → entries with it
        for n, (_, names) in enumerate(self.entries):
            for name in names:
                for word in name:
                    self.where.setdefault(word, set()).add(n)
        self._short: dict[str, set[str]] = {}  # the word without its last 0-2 letters → words
        for word in self.where:
            for cut in (0, 1, 2):
                if len(stem := word[: len(word) - cut]) >= 4:
                    self._short.setdefault(stem, set()).add(word)
        self._hits: dict[str, frozenset[str]] = {}

    def hits(self, word: str) -> frozenset[str]:
        """The calendar words that a word of a text names."""
        if (known := self._hits.get(word)) is not None:
            return known
        found = {word} if word in self.where else set()
        found |= self._short.get(word, set())  # the calendar word is up to 2 letters longer
        for cut in (0, 1, 2):
            stem = word[: len(word) - cut]
            if cut and len(stem) >= 4 and stem in self.where:  # … or shorter
                found.add(stem)
            for start in range(1, len(stem) - 4):  # the end of a compound
                found |= {w for w in self._short.get(stem[start:], ()) if len(w) >= 5}
        if len(self._hits) >= MAX_MATCHES:
            self._hits.clear()
        self._hits[word] = frozenset(found)
        return self._hits[word]


class Season:
    """The built-in list with the household's changes."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self.own: dict[str, dict[str, Any]] = {}  # id → {"name", "months"} (own entries and changed months)
        self.removed: set[str] = set()
        self._entries: dict[str, _Index] = {}  # 7.33 (#490): per language …
        self._matches: dict[tuple[str, int, str], dict[str, Any] | None] = {}  # … and what a line named

    async def async_load(self) -> None:
        load_guarded(await self._store.async_load(), self._load_data, "season")

    def _load_data(self, data: dict[str, Any]) -> None:
        self.own = {
            str(k): {"name": str(v.get("name") or "")[:40], "months": sorted({int(m) for m in v.get("months") or [] if 1 <= int(m) <= 12})}
            for k, v in (data.get("own") or {}).items()
            if isinstance(v, dict)
        }
        self.removed = {str(r) for r in data.get("removed") or []}
        self._changed()

    def _changed(self) -> None:
        self._entries, self._matches = {}, {}

    def _save(self) -> None:
        self._changed()
        self._store.async_delay_save(lambda: {"own": self.own, "removed": sorted(self.removed)}, 1)

    def entries(self, language: str | None = None) -> list[dict[str, Any]]:
        """Every entry: id, name, all names, kind, months, built-in or own, changed."""
        lang = _lang(language or self.hass.config.language)
        out = []
        for sid, (kind, months, names) in SEASON.items():
            if sid in self.removed:
                continue
            own = self.own.get(sid) or {}
            all_names = [n for code in ("de", "en", "fr", "nl") for n in names.get(code, ())]
            out.append({
                "id": sid, "name": own.get("name") or names[lang][0], "names": list(dict.fromkeys(n for n in [own.get("name"), *names[lang], *all_names] if n)),
                "kind": kind, "months": own.get("months") or list(months), "builtin": True, "changed": bool(own),
            })
        for sid, own in self.own.items():
            if sid in SEASON or not own.get("name"):
                continue
            out.append({"id": sid, "name": own["name"], "names": [own["name"]], "kind": "own", "months": own["months"], "builtin": False, "changed": False})
        return sorted(out, key=lambda e: e["name"].casefold())

    def match(self, text: str, month: int, language: str | None = None) -> dict[str, Any] | None:
        """The entry a product or ingredient line names, if it is in season in this month.

        7.33 (#490): remembered – the recipe book asks for every ingredient of every recipe each time it is opened.
        """
        lang = _lang(language or self.hass.config.language)
        key = (text, month, lang)
        if key in self._matches:
            return self._matches[key]
        from .week_plan import word_tuple  # noqa: PLC0415 - avoids an import cycle

        if (index := self._entries.get(lang)) is None:
            index = self._entries[lang] = _Index(self.entries(lang))
        if len(self._matches) >= MAX_MATCHES:
            self._matches.clear()
        named: set[str] = set()
        for word in word_tuple(text):
            named |= index.hits(word)
        # an entry is named when every word of one of its names is there; the first one of the calendar counts
        found = None
        for n in sorted({n for word in named for n in index.where[word]}):
            entry, names = index.entries[n]
            if month in entry["months"] and any(named.issuperset(name) for name in names):
                found = entry
                break
        self._matches[key] = found
        return found

    def now(self, month: int, language: str | None = None) -> list[str]:
        return [e["name"] for e in self.entries(language) if month in e["months"]]

    def save(self, sid: str | None, name: str, months: list[int]) -> str:
        sid = sid or f"own_{secrets.token_hex(3)}"
        if sid not in SEASON and sid not in self.own and len(self.own) >= MAX_OWN:
            raise ValueError("too_many")
        self.own[sid] = {"name": " ".join(name.split())[:40], "months": sorted({int(m) for m in months if 1 <= int(m) <= 12})}
        self.removed.discard(sid)
        self._save()
        return sid

    def delete(self, sid: str) -> None:
        if sid in SEASON:
            self.removed.add(sid)
        self.own.pop(sid, None)
        self._save()

    def reset(self) -> None:
        self.own, self.removed = {}, set()
        self._save()


async def async_get_season(hass: HomeAssistant) -> Season:
    async def create() -> Season:
        season = Season(hass)
        await season.async_load()
        return season

    return await async_singleton(hass, DATA_SEASON, create)


def this_month(today: date | None = None) -> int:
    return (today or dt_util.now().date()).month


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/season"})
@websocket_api.async_response
@journal_user
async def ws_season(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    season = await async_get_season(hass)
    month = this_month()
    connection.send_result(msg["id"], {"month": month, "entries": season.entries(), "now": season.now(month)})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/season_save",
        vol.Optional("season_id"): vol.All(str, vol.Length(max=40)),
        vol.Required("name"): vol.All(str, vol.Length(min=1, max=40)),
        vol.Required("months"): vol.All([vol.All(vol.Coerce(int), vol.Range(min=1, max=12))], vol.Length(min=1, max=12)),
    }
)
@websocket_api.async_response
@journal_user
async def ws_season_save(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    season = await async_get_season(hass)
    try:
        season.save(msg.get("season_id"), msg["name"], msg["months"])
    except ValueError:
        connection.send_error(msg["id"], "too_many", f"at most {MAX_OWN} own entries")
        return
    connection.send_result(msg["id"], {"entries": season.entries(), "now": season.now(this_month())})


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/season_delete", vol.Optional("season_id"): str, vol.Optional("reset", default=False): bool}
)
@websocket_api.async_response
@journal_user
async def ws_season_delete(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Remove an entry (a built-in one is hidden), or `reset` everything to the built-in list."""
    season = await async_get_season(hass)
    if msg["reset"]:
        season.reset()
    elif msg.get("season_id"):
        season.delete(msg["season_id"])
    connection.send_result(msg["id"], {"entries": season.entries(), "now": season.now(this_month())})


def async_setup_season_websocket(hass: HomeAssistant) -> None:
    for command in (ws_season, ws_season_save, ws_season_delete):
        websocket_api.async_register_command(hass, command)
