"""Link NFC tags (and other Home Assistant tags) with containers.

Home Assistant fires the event `tag_scanned` on every scan of a tag (data: tag_id,
name, device_id of the scanning device). This integration remembers which tag ID belongs to
which container. When a linked tag is scanned, two things happen:

* The event `larder_dose_scanned` is fired (for the dashboard and automations).
* The scanning phone gets a notification, if it is the Companion app; tapping it
  opens the container in the dashboard.

Unknown tags (5.3, #133): a tag without a name in Home Assistant that Larder does not know asks *What is this?*
(event `larder_unknown_tag`, the open dashboard shows the dialog, the scanning phone gets a notification that opens
it). Tags with a name in Settings → Tags belong to something else and stay untouched, as do tags marked
"ignore"; the question comes at most every few minutes per tag.

Quick access (6.20, #303): a tag can also be a shortcut – scanning it sends the scanning phone a push that opens
put away, the scan to take out, adding by hand or the Shopping page (event `larder_shortcut_scanned`).
"""

from __future__ import annotations

from collections.abc import Callable
import logging
from typing import Any

from homeassistant.core import CALLBACK_TYPE, Event, HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.event import async_call_later
from homeassistant.helpers.storage import Store
from homeassistant.util import slugify

from .const import CONF_CC, DATA_STOCK, DOMAIN, EVENT_DOSE_SCANNED, larder_ids, panel_path
from .devices import device_of, entry_of
from .entries import entity_id_of
from .estimate import async_get_estimator
from .singleton import async_singleton

_LOGGER = logging.getLogger(__name__)

STORAGE_VERSION = 1
STORAGE_KEY = f"{DOMAIN}.nfc"
UNKNOWN_STORAGE_KEY = f"{DOMAIN}.nfc_unknown"
DATA_NFC = "nfc"
EVENT_TAG_SCANNED = "tag_scanned"
EVENT_UNKNOWN_TAG = f"{DOMAIN}_unknown_tag"
EVENT_SHORTCUT_SCANNED = f"{DOMAIN}_shortcut_scanned"
# 6.20 (#303): what a shortcut tag opens
SHORTCUTS = {
    "putaway": "?scan=putaway",
    "take": "?scan=take",
    "add": "?scan=add",
    "shopping": "?view=shopping",
}
_SHORTCUT_TEXT = {
    "de": {"putaway": "📥 Einräumen", "take": "📷 Entnehmen", "add": "✍️ Hinzufügen", "shopping": "🛒 Einkaufen", "tap": "Antippen zum Öffnen."},
    "en": {"putaway": "📥 Put away", "take": "📷 Take out", "add": "✍️ Add", "shopping": "🛒 Shopping", "tap": "Tap to open."},
    "fr": {"putaway": "📥 Ranger", "take": "📷 Retirer", "add": "✍️ Ajouter", "shopping": "🛒 Courses", "tap": "Touchez pour ouvrir."},
    "nl": {"putaway": "📥 Opbergen", "take": "📷 Uitnemen", "add": "✍️ Toevoegen", "shopping": "🛒 Boodschappen", "tap": "Tik om te openen."},
}
ASK_AGAIN = 600  # seconds: the same unknown tag asks again at the earliest after this
ASSIGN_DELAY = 3  # seconds: a tag linked right in the dashboard (capture) is no longer unknown


class NfcError(HomeAssistantError):
    """Linking not possible; the text comes from the translations."""

    def __init__(self, key: str, **placeholders: str) -> None:
        super().__init__(
            translation_domain=DOMAIN,
            translation_key=key,
            translation_placeholders=placeholders or None,
        )


def notify_service_of(hass: HomeAssistant, device_id: str | None) -> str | None:
    """The notify action (without `notify.`) of the Home Assistant app on a device; None without the app."""
    device = dr.async_get(hass).async_get(device_id) if device_id else None
    for name in (device.name, device.name_by_user) if device else ():
        if name and hass.services.has_service("notify", f"mobile_app_{slugify(name)}"):
            return f"mobile_app_{slugify(name)}"
    return None


class NfcTags:
    """Mapping tag ID → container and reaction to scanned tags."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._store: Store[dict[str, str]] = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self._tags: dict[str, str] = {}  # tag_id -> cc
        self._unsub: CALLBACK_TYPE | None = None
        # Running series scans in the dashboard: they get every scan, the phone gets no notification then
        self._sessions: list[Callable[[dict[str, Any]], None]] = []
        self._unknown_store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, UNKNOWN_STORAGE_KEY)
        self.ignored: set[str] = set()
        self.shortcuts: dict[str, str] = {}  # 6.20 (#303): tag_id -> action
        self._asked: dict[str, float] = {}
        self._held: dict[str, float] = {}

    async def async_load(self) -> None:
        tags = await self._store.async_load()
        # 6.34 (#334): broken entries are skipped instead of stopping the start
        self._tags = {str(k): v for k, v in tags.items() if isinstance(v, str)} if isinstance(tags, dict) else {}
        unknown = await self._unknown_store.async_load()
        unknown = unknown if isinstance(unknown, dict) else {}
        ignored = unknown.get("ignored")
        self.ignored = {str(t) for t in ignored if isinstance(t, str)} if isinstance(ignored, list) else set()
        shortcuts = unknown.get("shortcuts")
        self.shortcuts = {str(k): v for k, v in shortcuts.items() if isinstance(v, str) and v in SHORTCUTS} if isinstance(shortcuts, dict) else {}

    async def _save_unknown(self) -> None:
        await self._unknown_store.async_save({"ignored": sorted(self.ignored), "shortcuts": self.shortcuts})

    async def async_ignore(self, tag_id: str) -> None:
        """"Ignore" in the question: this tag belongs to something else, never ask again."""
        self.ignored.add(tag_id)
        await self._save_unknown()

    async def async_set_shortcut(self, tag_id: str, action: str | None) -> None:
        """6.20 (#303): make a tag a shortcut (None: no shortcut any more)."""
        if action:
            if action not in SHORTCUTS:
                raise ValueError(action)
            self.shortcuts[tag_id] = action
            self.ignored.discard(tag_id)
        else:
            self.shortcuts.pop(tag_id, None)
        await self._save_unknown()

    def is_known(self, tag_id: str) -> bool:
        places = self.hass.data.get(DOMAIN, {}).get("places")
        from .batteries import rechargeable_by_tag  # noqa: PLC0415 - avoids an import cycle

        if rechargeable_by_tag(self.hass, tag_id):
            return True  # 6.23 (#314)
        if (stock := self.hass.data.get(DOMAIN, {}).get(DATA_STOCK)) is not None:
            from .changes import change_by_code  # noqa: PLC0415

            if change_by_code(stock, tag_id=tag_id) is not None:
                return True  # 6.31 (#318)
        return tag_id in self._tags or tag_id in self.shortcuts or (places is not None and places.by_tag(tag_id) is not None)

    @callback
    def async_start(self) -> None:
        if self._unsub is None:
            self._unsub = self.hass.bus.async_listen(EVENT_TAG_SCANNED, self._tag_scanned)

    @callback
    def async_stop(self) -> None:
        if self._unsub:
            self._unsub()
            self._unsub = None

    @callback
    def add_session(self, forward: Callable[[dict[str, Any]], None]) -> CALLBACK_TYPE:
        """Register a series scan; returns the unsubscribe function."""
        self._sessions.append(forward)

        @callback
        def remove() -> None:
            if forward in self._sessions:
                self._sessions.remove(forward)

        return remove

    # ----- Links -----

    def tag_of(self, cc: str) -> str | None:
        return next((tag for tag, linked in self._tags.items() if linked == cc), None)

    def links(self) -> dict[str, str]:
        """cc -> tag_id"""
        return {cc: tag for tag, cc in self._tags.items()}

    def links_by_device(self) -> dict[str, str]:
        """device_id of the container -> tag_id (the dashboard only knows containers by their device ID)."""
        dr.async_get(self.hass)
        out: dict[str, str] = {}
        for tag, cc in self._tags.items():
            device = device_of(self.hass, cc)
            if device is not None:
                out[device.id] = tag
        return out

    def _entry(self, cc: str):
        return entry_of(self.hass, cc)

    def resolve_cc(
        self, cc: str | None = None, entry_id: str | None = None, device_id: str | None = None
    ) -> str:
        """Find the cc from cc, config entry ID or device ID (the dashboard only knows the latter)."""
        if device_id:
            device = dr.async_get(self.hass).async_get(device_id)
            for identifier in larder_ids(device):
                if self._entry(identifier):
                    return identifier
        elif entry_id:
            entry = self.hass.config_entries.async_get_entry(entry_id)
            if entry and entry.domain == DOMAIN and entry.data.get(CONF_CC):
                return entry.data[CONF_CC]
        elif cc and self._entry(cc):
            return cc
        raise NfcError("nfc_unknown_container")

    def hold(self, tag_id: str) -> None:
        """7.48 (#502): a dialog just read this tag and will link it – do not ask what it is for."""
        import time  # noqa: PLC0415

        self._held[tag_id] = time.monotonic()

    def check_free(self, tag_id: str, cc: str | None = None) -> None:
        """Raise if the tag belongs to a compartment or another container."""
        if not tag_id.strip():
            raise NfcError("nfc_no_tag")
        places = self.hass.data.get(DOMAIN, {}).get("places")
        if places is not None and (place := places.by_tag(tag_id)):
            from .places import place_name  # noqa: PLC0415

            raise NfcError("nfc_tag_in_use", name=place_name(self.hass, place.get("area_id"), place.get("compartment")))
        owner = self._tags.get(tag_id)
        if owner and owner != cc:
            entry = self._entry(owner)
            raise NfcError("nfc_tag_in_use", name=entry.title if entry else owner)

    async def async_link(self, tag_id: str, cc: str) -> None:
        """Link a tag with a container. A container has at most one tag."""
        tag_id = tag_id.strip()
        self.check_free(tag_id, cc)
        for old in [t for t, linked in self._tags.items() if linked == cc]:
            del self._tags[old]
        self._tags[tag_id] = cc
        from .disposable import async_get_retired  # noqa: PLC0415 - avoids an import cycle

        (await async_get_retired(self.hass)).forget_tag(tag_id)  # sticker of an old bag used again
        await self._store.async_save(self._tags)

    async def async_unlink(self, cc: str) -> None:
        before = len(self._tags)
        self._tags = {t: c for t, c in self._tags.items() if c != cc}
        if len(self._tags) != before:
            await self._store.async_save(self._tags)

    # ----- Scan -----

    def _notify_service(self, scanner_device_id: str | None) -> str | None:
        """Name of the Companion app's notify service on the scanning device."""
        return notify_service_of(self.hass, scanner_device_id)

    async def _tag_scanned(self, event: Event) -> None:
        tag_id = str(event.data.get("tag_id", ""))
        cc = self._tags.get(tag_id)
        if cc is None and tag_id in self.shortcuts:
            await self._shortcut_scanned(tag_id, self.shortcuts[tag_id], event.data.get("device_id"))
            return
        if cc is None:
            from .batteries import async_rechargeable_scanned, rechargeable_by_tag  # noqa: PLC0415

            if (key := rechargeable_by_tag(self.hass, tag_id)) is not None:
                # 6.23 (#314): a rechargeable – push "charged?" to the scanning phone
                scanner = event.data.get("device_id")
                await async_rechargeable_scanned(self.hass, key, scanner, self._notify_service(scanner))
                return
            from .changes import async_change_scanned, change_by_code  # noqa: PLC0415
            from .stock_data import async_get_stock  # noqa: PLC0415

            if (key := change_by_code(await async_get_stock(self.hass), tag_id=tag_id)) is not None:
                # 6.31 (#318): a change item – push "changed today?" to the scanning phone
                scanner = event.data.get("device_id")
                await async_change_scanned(self.hass, key, scanner, self._notify_service(scanner))
                return
        if cc is None:
            from .places import async_get_places  # noqa: PLC0415 - avoids an import cycle

            place = (await async_get_places(self.hass)).by_tag(tag_id)
            if place is not None:
                await self._place_scanned(place, event.data.get("device_id"))
                return
            if not await self._retired_scanned(tag_id, event.data.get("device_id")):
                await self._unknown_scanned(tag_id, event.data.get("name"), event.data.get("device_id"))
            return
        entry = self._entry(cc)
        device = device_of(self.hass, cc)
        if entry is None or device is None:
            return
        scanner = event.data.get("device_id")
        data = {"cc": cc, "device_id": device.id, "name": entry.title, "scanned_by": scanner}
        self.hass.bus.async_fire(EVENT_DOSE_SCANNED, data)
        if self._sessions:
            # a series scan is running in the dashboard: report there, no notification to the phone
            for forward in list(self._sessions):
                forward(data)
            return
        estimator = await async_get_estimator(self.hass)
        service = self._notify_service(scanner) if estimator.nfc_notify else None
        if service is None:
            return
        url = panel_path(open_device=device.id)
        try:
            await self.hass.services.async_call(
                "notify",
                service,
                {
                    "title": entry.title,
                    "message": self._message(cc),
                    "data": {"url": url, "clickAction": url, "tag": f"{DOMAIN}_{cc}"},
                },
                blocking=True,
            )
        except HomeAssistantError:
            _LOGGER.debug("Benachrichtigung an %s fehlgeschlagen", service, exc_info=True)

    async def _place_scanned(self, place: dict[str, str], scanner: str | None) -> None:
        """Tag of a compartment: event, report to an open dashboard or notify the phone."""
        from .places import EVENT_COMPARTMENT_SCANNED, async_get_places, place_path  # noqa: PLC0415

        places = await async_get_places(self.hass)
        data = places.scan_data(place, scanner)
        self.hass.bus.async_fire(EVENT_COMPARTMENT_SCANNED, data)
        if self._sessions:
            for forward in list(self._sessions):
                forward(data)
            return
        estimator = await async_get_estimator(self.hass)
        service = self._notify_service(scanner) if estimator.nfc_notify else None
        if service is None:
            return
        url = place_path(data["area_id"], data["compartment"])
        try:
            await self.hass.services.async_call(
                "notify",
                service,
                {
                    "title": data["name"],
                    "message": places.message(data),
                    "data": {"url": url, "clickAction": url, "tag": f"{DOMAIN}_place"},
                },
                blocking=True,
            )
        except HomeAssistantError:
            _LOGGER.debug("Benachrichtigung an %s fehlgeschlagen", service, exc_info=True)

    async def _shortcut_scanned(self, tag_id: str, action: str, scanner: str | None) -> None:
        """6.20 (#303): a shortcut tag – push to the scanning phone that opens the chosen page right away."""
        from .const import pick  # noqa: PLC0415

        url = f"{panel_path()}{SHORTCUTS[action]}"
        self.hass.bus.async_fire(EVENT_SHORTCUT_SCANNED, {"tag_id": tag_id, "action": action, "url": url, "scanned_by": scanner})
        service = self._notify_service(scanner)
        if service is None:
            return
        text = pick(_SHORTCUT_TEXT, self.hass.config.language or "en")
        try:
            await self.hass.services.async_call(
                "notify",
                service,
                {
                    "title": f"Larder · {text[action]}",
                    "message": text["tap"],
                    "data": {"url": url, "clickAction": url, "tag": f"{DOMAIN}_shortcut"},
                },
                blocking=True,
            )
        except HomeAssistantError:
            _LOGGER.debug("Benachrichtigung an %s fehlgeschlagen", service, exc_info=True)

    async def _unknown_scanned(self, tag_id: str, name: str | None, scanner: str | None) -> None:
        """A tag nobody assigned yet: ask what it is (container, compartment or ignore)."""
        import time  # noqa: PLC0415

        if not tag_id or name or tag_id in self.ignored:
            return  # named in Settings → Tags (used elsewhere) or ignored: none of our business
        now = time.monotonic()
        if now - self._asked.get(tag_id, -ASK_AGAIN) < ASK_AGAIN:
            return
        self._asked[tag_id] = now

        @callback
        def later(_now: Any) -> None:
            self.hass.async_create_task(self._ask_unknown(tag_id, scanner), f"{DOMAIN}_unknown_tag")

        async_call_later(self.hass, ASSIGN_DELAY, later)

    async def _ask_unknown(self, tag_id: str, scanner: str | None) -> None:
        if self.is_known(tag_id) or tag_id in self.ignored:
            return  # linked in the dashboard in the meantime
        import time  # noqa: PLC0415

        if (held := self._held.pop(tag_id, None)) is not None and time.monotonic() - held < ASK_AGAIN:
            self._asked.pop(tag_id, None)  # the dialog may be closed without it: the next scan asks
            return
        self.hass.bus.async_fire(EVENT_UNKNOWN_TAG, {"tag_id": tag_id, "scanned_by": scanner})
        estimator = await async_get_estimator(self.hass)
        service = self._notify_service(scanner) if estimator.nfc_notify else None
        if service is None:
            return
        de = (self.hass.config.language or "en").lower().startswith("de")
        url = f"{panel_path()}?assign_tag={tag_id}"
        try:
            await self.hass.services.async_call(
                "notify",
                service,
                {
                    "title": "Larder",
                    "message": "Neuer NFC-Tag – antippen, um einen Behälter oder einen Beutel damit anzulegen."
                    if de
                    else "New NFC tag – tap to create a container or a bag with it.",
                    "data": {"url": url, "clickAction": url, "tag": f"larder-tag-{tag_id}"},
                },
                blocking=True,
            )
        except HomeAssistantError:
            _LOGGER.debug("Benachrichtigung an %s fehlgeschlagen", service, exc_info=True)

    async def _retired_scanned(self, tag_id: str, scanner: str | None) -> bool:
        """Sticker of a bag that was already emptied: say so instead of doing nothing (True if it was one)."""
        from .disposable import async_get_retired, retired_text  # noqa: PLC0415

        info = (await async_get_retired(self.hass)).by_tag(tag_id)
        if info is None:
            return False
        text = retired_text(info, self.hass.config.language or "en")
        data = {"retired": True, "name": info.get("name"), "message": text, "scanned_by": scanner}
        self.hass.bus.async_fire(EVENT_DOSE_SCANNED, data)
        if self._sessions:
            for forward in list(self._sessions):
                forward(data)
            return True
        service = self._notify_service(scanner)
        if service is None:
            return True
        try:
            await self.hass.services.async_call(
                "notify", service, {"title": "Larder", "message": text}, blocking=True
            )
        except HomeAssistantError:
            _LOGGER.debug("Benachrichtigung an %s fehlgeschlagen", service, exc_info=True)
        return True

    def _message(self, cc: str) -> str:
        from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN

        from .lending import lent_container  # noqa: PLC0415 - avoids an import cycle

        parts: list[str] = []
        if lent := lent_container(self.hass, cc):  # 7.60 (#514)
            parts.append(f"🤝 {lent['to']}")
        for domain, key in (("text", "content"), ("date", "best_before")):
            entity_id = entity_id_of(self.hass, domain, cc, key)
            state = self.hass.states.get(entity_id) if entity_id else None
            if state and state.state not in (STATE_UNKNOWN, STATE_UNAVAILABLE, ""):
                label = ""
                if key == "best_before":
                    label = "MHD " if self.hass.config.language.lower().startswith("de") else "Best before "
                parts.append(f"{label}{state.state}")
        return " · ".join(parts) or (
            "Behälter öffnen" if self.hass.config.language.lower().startswith("de") else "Open container"
        )


async def async_get_nfc(hass: HomeAssistant) -> NfcTags:
    async def create() -> NfcTags:
        nfc = NfcTags(hass)
        await nfc.async_load()
        return nfc

    return await async_singleton(hass, DATA_NFC, create)
