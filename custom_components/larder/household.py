"""Household items (toilet paper, detergent, batteries …) and the areas they live in.

* **Kind `household`**: technically a pack without a best-before date. The count is in pieces (rolls); the
  optional pack size (pieces per pack) turns it into packs for the shopping list and the stock value.
* **Categories**: a small keyword list, enough for an icon and a group in the dashboard.
* **Area scopes via labels** (so Home Assistant itself can use them as well):
  `Larder: Household` / `Larder: Haushalt` → household only, `Larder: Food` / `Larder: Lebensmittel` → food only,
  any other Larder label (or both scope labels) → both. Scope labels are *additional*: storage kind labels such as
  `Larder: Freezer` keep their description template for the best-before estimate.
* **Genuss / Hobby** (7.8.1, #419): `Larder: Genuss` / `Larder: Leisure` for special products (tobacco, a wine
  cellar, spirits). Such an area takes every kind, is hidden by default and only administrators see it – unless
  *everyone* is set. It is left out of reminders, overviews, recipes and voice answers.
* **Automatic assignment** (upgrade to 4.0): unambiguous places get a scope label – freezer, fridge and 0 °C
  drawer food, bathroom / utility room / laundry household. Labels are only added, nothing is moved or deleted.
"""

from __future__ import annotations

from functools import lru_cache
import math
import re
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import area_registry as ar, device_registry as dr, label_registry as lr

from . import shelf_life
from .const import CONF_KIND, DOMAIN, KIND_BAG, KIND_PACK, PACK_KINDS, larder_id
from .devices import entry_of, larder_devices
from .entity import kind_of
from .errors import larder_error, send_error
from .journal import journal_user

SCOPE_FOOD = "food"
SCOPE_HOUSEHOLD = "household"
SCOPE_PHARMACY = "pharmacy"  # medicines (4.4)
SCOPE_LEISURE = "leisure"  # Genuss / Hobby (7.8.1, #419)
SCOPE_BOTH = "both"  # every use (the name stays from 4.0, when there were two)
SINGLE_SCOPES = (SCOPE_FOOD, SCOPE_HOUSEHOLD, SCOPE_PHARMACY, SCOPE_LEISURE)
SCOPES = (*SINGLE_SCOPES, SCOPE_BOTH)
# label names per scope (either language); new labels are created as _SCOPE_LABEL (German, English)
_SCOPE_NAMES = {
    SCOPE_FOOD: ("larder: lebensmittel", "larder: food"),
    SCOPE_HOUSEHOLD: ("larder: haushalt", "larder: household"),
    SCOPE_PHARMACY: ("larder: apotheke", "larder: pharmacy", "larder: hausapotheke", "larder: medicine"),
    SCOPE_LEISURE: ("larder: genuss", "larder: hobby", "larder: genuss / hobby", "larder: genuss/hobby", "larder: leisure", "larder: genuss & hobby"),
}
_SCOPE_LABEL = {
    SCOPE_FOOD: ("Larder: Lebensmittel", "Larder: Food"),
    SCOPE_HOUSEHOLD: ("Larder: Haushalt", "Larder: Household"),
    SCOPE_PHARMACY: ("Larder: Apotheke", "Larder: Pharmacy"),
    SCOPE_LEISURE: ("Larder: Genuss", "Larder: Leisure"),
}
_PHARMACY_AREA = re.compile(
    r"(arznei|apotheke|medikament|medizin|verbandskasten|erste[- ]hilfe|medicine|first[- ]aid|pharmacy)",
    re.IGNORECASE,
)
_LEISURE_AREA = re.compile(r"(weinkeller|weinklimaschrank|humidor|hausbar|wine cellar|wine fridge|cigar)", re.IGNORECASE)
_HOUSEHOLD_AREA = re.compile(
    r"\b(bad|badezimmer|gäste-?wc|wc|bath(room)?|hauswirtschaftsraum|hwr|utility( room)?|waschküche|waschkeller|waschraum|laundry( room)?|putzkammer|putzraum)\b",
    re.IGNORECASE,
)

# category → keywords and brands (German and English); the first match wins. 6.13 (#283): words match only at the
# start of a word (no hits inside other words), more brands, dental care, tissues and tools & office supplies.
_CATEGORIES: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("hh_dental", ("zahnpasta", "zahncreme", "zahnbürste", "zahnbuerste", "zahnseide", "interdental", "mundspülung", "mundspuelung", "mundwasser", "listerine", "odol", "meridol", "elmex", "blend-a-med", "oral-b", "sensodyne", "toothpaste", "toothbrush", "floss", "mouthwash")),
    ("hh_tissues", ("taschent", "kosmetiktücher", "tempo", "kleenex", "tissue")),
    ("hh_paper", ("klopapier", "toilettenpapier", "feuchttücher", "feuchtes toilettenpapier", "hakle", "zewa", "küchenrolle", "küchenpapier", "serviette", "toilet paper", "kitchen roll", "paper towel", "napkin", "wet wipes")),
    ("hh_laundry", ("waschmittel", "weichspüler", "waschpulver", "fleckenentferner", "persil", "ariel", "lenor", "perwoll", "vanish", "detergent", "softener", "washing powder", "stain remover")),
    ("hh_cleaning", ("reiniger", "spülmittel", "spültab", "spülmaschine", "geschirrspül", "klarspüler", "schwamm", "müllbeutel", "putz", "entkalker", "fairy", "pril", "somat", "finish", "frosch", "domestos", "cillit", "wc-ente", "meister proper", "cleaner", "dish", "sponge", "bin bag", "descaler")),
    ("hh_care", ("seife", "shampoo", "duschgel", "deo", "creme", "lotion", "rasier", "windel", "watte", "nagellack", "lippenstift", "lipgloss", "mascara", "make-up", "rexona", "axe", "nivea", "dove", "balea", "old spice", "soap", "shower gel", "cream", "razor", "nappy", "diaper", "cotton")),
    ("hh_batteries", ("batterie", "akku", "knopfzelle", "glühbirne", "leuchtmittel", "battery", "batteries", "light bulb")),
    ("hh_tools", ("klebeband", "paketband", "tesa", "kabelbinder", "schraube", "dübel", "nagel", "nägel", "kleber", "sekundenkleber", "briefumschl", "kuvert", "stift", "kuli", "kugelschreiber", "druckerpapier", "druckerpatrone", "toner", "tinte", "tape", "cable tie", "screw", "glue", "envelope", "pen", "printer")),
)
_L = "a-z0-9äöüß"


def _pattern(word: str) -> re.Pattern[str]:
    """At the start of a word; words of 4+ letters also as the end of a compound (Paket|klebeband, Feuchtigkeits|creme)."""
    start = rf"(?<![{_L}]){re.escape(word)}"
    if len(word) < 4 or " " in word:
        return re.compile(start)
    return re.compile(rf"{start}|(?<=[{_L}]{{3}}){re.escape(word)}(?:e|en|n|s|er)?(?![{_L}])")


_CATEGORY_RES = tuple((cat, tuple(_pattern(w) for w in words)) for cat, words in _CATEGORIES)
HOUSEHOLD_OTHER = "hh_other"


def household_area_name(name: str) -> bool:
    """Is this area by its name one for household items (bathroom, utility room)?"""
    return bool(_HOUSEHOLD_AREA.search(name))


@lru_cache(maxsize=8192)  # 7.37.1: hundreds of patterns, and the answer for a name does not change
def household_category(content: str | None) -> str | None:
    text = " ".join((content or "").casefold().split())
    if not text:
        return None
    return next((cat for cat, patterns in _CATEGORY_RES if any(p.search(text) for p in patterns)), HOUSEHOLD_OTHER)


_ICE_CREAM = re.compile(r"(eiscreme|eiskrem|eiscrème|speiseeis|ice ?cream|crème glacée|roomijs)", re.IGNORECASE)


def looks_household(content: str | None) -> bool:
    """6.13 (#283): a name that is clearly a household item (deodorant, mouthwash) and no food of the shelf-life table."""
    if _ICE_CREAM.search(content or ""):
        return False  # 7.19.2: "…creme" is no body care here
    category = household_category(content)
    return category not in (None, HOUSEHOLD_OTHER) and shelf_life.find_entry(content or "") is None


# medicines (4.4): category → keywords; the first match wins
_MEDICINE_CATEGORIES: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("md_pain", ("ibuprofen", "paracetamol", "aspirin", "acetylsalicyl", "diclofenac", "schmerz", "fieber", "kopfschmerz", "pain", "fever")),
    ("md_cold", ("erkält", "husten", "schnupfen", "nasenspray", "halsschmerz", "hals", "grippe", "cold", "cough", "nasal", "throat", "flu")),
    ("md_digest", ("magen", "darm", "durchfall", "verstopfung", "übelkeit", "sodbrennen", "iberogast", "stomach", "diarrh", "nausea", "heartburn")),
    ("md_wound", ("pflaster", "verband", "wund", "desinfekt", "kompresse", "mullbinde", "plaster", "bandage", "wound", "disinfect")),
    ("md_allergy", ("allerg", "cetirizin", "loratadin", "antihistamin", "heuschnupfen", "hay fever")),
    ("md_vitamin", ("vitamin", "magnesium", "zink", "eisen", "mineral", "zinc", "iron", "supplement")),
)
MEDICINE_OTHER = "md_other"


def medicine_category(content: str | None) -> str | None:
    """Category of a medicine (for icons and groups in the dashboard)."""
    if not content:
        return None
    text = content.casefold()
    return next((cat for cat, words in _MEDICINE_CATEGORIES if any(w in text for w in words)), MEDICINE_OTHER)


def packs_needed(minimum: int, count: int, pack_size: int | None) -> int:
    """How many packs bring the stock (in pieces) back to the minimum; at least one."""
    return max(1, math.ceil(max(0, minimum - count) / max(1, int(pack_size or 1))))


# ---------- area scopes ----------


def _label_names(hass: HomeAssistant, area: ar.AreaEntry) -> list[str]:
    labels = lr.async_get(hass)
    return [label.name.strip().casefold() for lid in area.labels if (label := labels.async_get_label(lid))]


def _is_larder(name: str) -> bool:
    return name == "larder" or name.startswith("larder:")


def area_scope(hass: HomeAssistant, area: ar.AreaEntry) -> str | None:
    """food / household / pharmacy / both for an area with a Larder label; None without one.

    Exactly one scope label limits the area to that use; none (or several) means every use.
    """
    names = [n for n in _label_names(hass, area) if _is_larder(n)]
    if not names:
        return None
    found = [scope for scope, labels in _SCOPE_NAMES.items() if any(n in labels for n in names)]
    return found[0] if len(found) == 1 else SCOPE_BOTH


def _scope_label(hass: HomeAssistant, scope: str, create: bool) -> str | None:
    """Label id of the scope label (existing in either language, otherwise created in the system language)."""
    registry = lr.async_get(hass)
    for label in registry.async_list_labels():
        if label.name.strip().casefold() in _SCOPE_NAMES[scope]:
            return label.label_id
    if not create:
        return None
    de = (hass.config.language or "en").lower().startswith("de")
    return registry.async_create(_SCOPE_LABEL[scope][0 if de else 1]).label_id


def _plain_label(hass: HomeAssistant) -> str:
    registry = lr.async_get(hass)
    for label in registry.async_list_labels():
        if label.name.strip().casefold() == "larder":
            return label.label_id
    return registry.async_create("Larder").label_id


@callback
def async_set_area_scope(hass: HomeAssistant, area_id: str, scope: str) -> None:
    """Set what an area is used for by adding / removing the scope labels (other labels stay)."""
    areas = ar.async_get(hass)
    area = areas.async_get_area(area_id)
    if area is None or scope not in SCOPES:
        raise ValueError("unknown area or scope")
    labels = set(area.labels)
    for other in SINGLE_SCOPES:
        if (lid := _scope_label(hass, other, create=False)) is not None:
            labels.discard(lid)
    if scope in SINGLE_SCOPES:
        labels.add(_scope_label(hass, scope, create=True))
    else:
        registry = lr.async_get(hass)
        names = [label.name.strip().casefold() for lid in labels if (label := registry.async_get_label(lid))]
        if not any(_is_larder(n) for n in names):
            labels.add(_plain_label(hass))  # stays a Larder area, for both
    areas.async_update(area_id, labels=labels)


def _areas_in_use(hass: HomeAssistant) -> set[str]:
    return {device.area_id for device in larder_devices(hass) if device.area_id and larder_id(device)}


def plan_area_scopes(hass: HomeAssistant) -> list[dict[str, Any]]:
    """What the automatic assignment would do: [{area_id, name, scope}] for unambiguous areas without a scope label."""
    areas = ar.async_get(hass).async_list_areas()
    any_larder = any(area_scope(hass, area) is not None for area in areas)
    plan: list[dict[str, Any]] = []
    for area in areas:
        scope = area_scope(hass, area)
        if scope in SINGLE_SCOPES:
            continue
        words = " ".join([area.name, *[n.removeprefix("larder:").strip() for n in _label_names(hass, area) if _is_larder(n)]])
        storage = shelf_life.storage_from_words(words)
        if storage is not None and storage.key in (shelf_life.FREEZER, shelf_life.FRIDGE, shelf_life.ZERO):
            # without any Larder labels every area is offered; only label places that are used or already labelled
            if scope is not None or not any_larder or area.id in _areas_in_use(hass):
                plan.append({"area_id": area.id, "name": area.name, "scope": SCOPE_FOOD})
        elif _LEISURE_AREA.search(area.name):
            plan.append({"area_id": area.id, "name": area.name, "scope": SCOPE_LEISURE})
        elif _PHARMACY_AREA.search(area.name):
            plan.append({"area_id": area.id, "name": area.name, "scope": SCOPE_PHARMACY})
        elif _HOUSEHOLD_AREA.search(area.name):
            plan.append({"area_id": area.id, "name": area.name, "scope": SCOPE_HOUSEHOLD})
    return sorted(plan, key=lambda p: p["name"].casefold())


@callback
def async_assign_area_scopes(hass: HomeAssistant) -> list[dict[str, Any]]:
    """Apply the plan. If no area had a Larder label before, areas in use get the plain label so they stay offered."""
    areas = ar.async_get(hass)
    had_labels = any(area_scope(hass, area) is not None for area in areas.async_list_areas())
    plan = plan_area_scopes(hass)
    if plan and not had_labels:
        planned = {p["area_id"] for p in plan}
        plain = _plain_label(hass)
        for area_id in _areas_in_use(hass) - planned:
            if (area := areas.async_get_area(area_id)) is not None:
                areas.async_update(area_id, labels={*area.labels, plain})
    for item in plan:
        async_set_area_scope(hass, item["area_id"], item["scope"])
    return plan


def leisure_area_ids(hass: HomeAssistant) -> set[str]:
    """#419: the areas used for "Genuss / Hobby"."""
    return {area.id for area in ar.async_get(hass).async_list_areas() if area_scope(hass, area) == SCOPE_LEISURE}


def leisure_everyone(hass: HomeAssistant) -> bool:
    """#419: does everyone in the household see "Genuss / Hobby" (else administrators only)?"""
    estimator = hass.data.get(DOMAIN, {}).get("estimator")
    return bool(getattr(estimator, "leisure_everyone", False))


def leisure_allowed(hass: HomeAssistant, user: Any) -> bool:
    return bool(user is not None and getattr(user, "is_admin", False)) or leisure_everyone(hass)


def hidden_areas(hass: HomeAssistant, user: Any = None, shown: bool = False) -> set[str]:
    """Areas to leave out for this user: all "Genuss / Hobby" areas unless allowed and asked for."""
    if shown and leisure_allowed(hass, user):
        return set()
    return leisure_area_ids(hass)


def scopes_assigned(hass: HomeAssistant) -> bool:
    return any(area_scope(hass, area) in SINGLE_SCOPES for area in ar.async_get(hass).async_list_areas())


# ---------- WebSocket ----------


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/area_scopes"})
@callback
def ws_area_scopes(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    areas = ar.async_get(hass).async_list_areas()
    connection.send_result(
        msg["id"],
        {"scopes": {area.id: area_scope(hass, area) for area in areas}, "plan": plan_area_scopes(hass)},
    )


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/leisure"})
@callback
def ws_leisure(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """#419: the "Genuss / Hobby" areas, whether this user may see them and whether everyone may."""
    allowed = leisure_allowed(hass, connection.user)
    connection.send_result(
        msg["id"],
        {"areas": sorted(leisure_area_ids(hass)), "allowed": allowed, "everyone": leisure_everyone(hass)},
    )


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/leisure_set", vol.Required("everyone"): bool})
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_leisure_set(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    from .const import CONF_LEISURE_EVERYONE  # noqa: PLC0415
    from .estimate import async_get_estimator  # noqa: PLC0415

    await (await async_get_estimator(hass)).async_update_settings({CONF_LEISURE_EVERYONE: msg["everyone"]})
    connection.send_result(msg["id"], {"everyone": msg["everyone"]})


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/area_scope_set", vol.Required("area_id"): str, vol.Required("scope"): vol.In(SCOPES)}
)
@websocket_api.require_admin
@callback
def ws_area_scope_set(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    try:
        async_set_area_scope(hass, msg["area_id"], msg["scope"])
    except ValueError as err:
        send_error(connection, msg["id"], "invalid", err)
        return
    ws_area_scopes(hass, connection, msg)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/area_scopes_auto"})
@websocket_api.require_admin
@callback
def ws_area_scopes_auto(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    done = async_assign_area_scopes(hass)
    areas = ar.async_get(hass).async_list_areas()
    connection.send_result(msg["id"], {"assigned": done, "scopes": {area.id: area_scope(hass, area) for area in areas}, "plan": []})


async def async_convert_kind(hass: HomeAssistant, device_id: str, kind: str) -> None:
    """Turn a pack into a household item or a medicine (or back, or a food pack into a bag); reloads the entry."""
    device = dr.async_get(hass).async_get(device_id)
    cc = larder_id(device)
    entry = entry_of(hass, cc)
    if entry is None or kind_of(entry) not in PACK_KINDS or (kind == KIND_BAG and kind_of(entry) != KIND_PACK):
        raise larder_error("entry_unfit")
    if kind_of(entry) != kind:
        update: dict[str, Any] = {"data": {**entry.data, CONF_KIND: kind}}
        if kind == KIND_BAG:
            from .disposable import next_names  # noqa: PLC0415 - avoids an import cycle

            name = next_names(hass, KIND_BAG, 1)[0]
            update["title"] = name
            if device is not None and not device.name_by_user:
                dr.async_get(hass).async_update_device(device.id, name=name)
        hass.config_entries.async_update_entry(entry, **update)
        await hass.config_entries.async_reload(entry.entry_id)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/convert_kind",
        vol.Required("device_id"): str,
        vol.Required("kind"): vol.In((*PACK_KINDS, KIND_BAG)),
    }
)
@websocket_api.async_response
@journal_user
async def ws_convert_kind(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Turn a pack into a household item or a medicine (or back); the entry is reloaded with the other kind.

    6.9.1 (#239): a food pack can also become a bag (e.g. vacuum-packed meat from the butcher) – then it can get
    an NFC tag. It is renamed to the next free bag name.
    """
    try:
        await async_convert_kind(hass, msg["device_id"], msg["kind"])
    except HomeAssistantError as err:
        send_error(connection, msg["id"], "not_found", err)
        return
    connection.send_result(msg["id"], {"kind": msg["kind"]})


@callback
def async_setup_household_websocket(hass: HomeAssistant) -> None:
    if hass.data.setdefault(DOMAIN, {}).get("household_ws"):
        return
    hass.data[DOMAIN]["household_ws"] = True
    for command in (ws_area_scopes, ws_area_scope_set, ws_area_scopes_auto, ws_convert_kind, ws_leisure, ws_leisure_set):
        websocket_api.async_register_command(hass, command)
