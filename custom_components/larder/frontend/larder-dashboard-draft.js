// Larder – what is typed or scanned but not saved yet survives a reload of the page (7.47.1).
//
// Home Assistant reloads the page after an update or when the app was in the background for long. The dialogs for putting
// away and adding keep what is in them on this device, per user; the start page offers to go on. One draft: the last one.

const { button } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const KEY = "larder.draft";
const KEEP_MS = 3 * 24 * 60 * 60 * 1000;

const TEXT = {
  de: {
    left: (n, at) => `📝 Noch nicht gespeichert: ${n} ${n === 1 ? "Eintrag" : "Einträge"} von ${at} Uhr`,
    go: "Weitermachen", drop: "Verwerfen",
  },
  en: {
    left: (n, at) => `📝 Not saved yet: ${n} ${n === 1 ? "entry" : "entries"} from ${at}`,
    go: "Go on", drop: "Discard",
  },
  fr: {
    left: (n, at) => `📝 Pas encore enregistré : ${n} ${n === 1 ? "élément" : "éléments"} de ${at}`,
    go: "Continuer", drop: "Abandonner",
  },
  nl: {
    left: (n, at) => `📝 Nog niet opgeslagen: ${n} ${n === 1 ? "item" : "items"} van ${at}`,
    go: "Verdergaan", drop: "Weggooien",
  },
};
export const draftTexts = (hass) => pickLang(TEXT, hass);

const userOf = (hass) => (hass && hass.user && (hass.user.id || hass.user.name)) || "";

export function installDraft(Dashboard, { el }) {
  const proto = Dashboard.prototype;
  const keyOf = (dash) => `${KEY}.${userOf(dash._hass)}`;

  /** {type, count, data, at} or null; too old ones are gone. */
  proto.readDraft = function readDraft() {
    try {
      const kept = JSON.parse(window.localStorage.getItem(keyOf(this)) || "null");
      return kept && kept.type && kept.data && kept.count > 0 && Date.now() - kept.at < KEEP_MS ? kept : null;
    } catch {
      return null;
    }
  };

  proto.clearDraft = function clearDraft() {
    this._draft = null;
    try {
      window.localStorage.removeItem(keyOf(this));
    } catch {
      /* no storage */
    }
  };

  /**
   * The open dialog has something worth keeping. `collect()` gives {count, data} or null (nothing in it); it is asked after
   * every input as long as `anchor` is on the page. `keepOnClose`: closing the dialog does not throw it away.
   */
  proto.keepDraft = function keepDraft(type, anchor, collect, { keepOnClose = false } = {}) {
    this._draft = { type, anchor, collect, keepOnClose };
    if (!this._draftListens) {
      this._draftListens = true;
      for (const name of ["input", "change", "click"]) this._form.addEventListener(name, () => setTimeout(() => this.saveDraft(), 0));
    }
  };

  proto.saveDraft = function saveDraft() {
    const draft = this._draft;
    if (!draft || !draft.anchor.isConnected || this._overlay.hidden) return;
    let now = null;
    try {
      now = draft.collect();
    } catch {
      return; // what was kept last stays
    }
    try {
      if (now && now.count) window.localStorage.setItem(keyOf(this), JSON.stringify({ type: draft.type, at: Date.now(), ...now }));
      else window.localStorage.removeItem(keyOf(this));
    } catch {
      /* full or not allowed: as before */
    }
  };

  /** Called when a dialog is closed: whoever closes it does not want it any more. */
  proto.draftClosed = function draftClosed() {
    const draft = this._draft;
    this._draft = null;
    if (draft && draft.anchor.isConnected && !draft.keepOnClose) this.clearDraft();
  };

  proto.openDraft = function openDraft() {
    const kept = this.readDraft();
    if (!kept) return null;
    const { type, data } = kept;
    if (type === "putaway") return this.openPutAway({ noScan: true, unknown: data.unknown });
    if (type === "placed") return this.openPlacedCreate(data.items, { ...data.options, auto: false, values: data.values });
    if (type === "putlist") return this.openPutAwayList(data.devices, { newIds: data.newIds || [], values: data.values });
    if (type === "vessel") return this.openVessel({ kind: data.kind, values: data }); // 7.48 (#502)
    if (type === "items") return this.openItemsDialog(data.kind, { ...(data.preset || {}), values: data });
    this.clearDraft();
    return null;
  };

  /** Start page: "Not saved yet: 3 entries from 21:40 – Go on · Discard". */
  proto.draftReminder = function draftReminder() {
    const kept = this.readDraft();
    if (!kept || !this._overlay || !this._overlay.hidden) return null;
    const t = draftTexts(this._hass);
    const at = new Date(kept.at).toLocaleTimeString(this._hass.language || "de", { hour: "2-digit", minute: "2-digit" });
    const box = el("div", "stat draftbox");
    box.dataset.role = "draft";
    box.setAttribute("role", "status");
    const go = button("primary", t.go, () => this.openDraft());
    go.dataset.role = "draft-open";
    const drop = button("", t.drop, () => {
      this.clearDraft();
      this._sig = "";
      this._update();
    });
    drop.dataset.role = "draft-drop";
    const buttons = el("div", "draftbuttons");
    buttons.append(go, drop);
    box.append(el("p", "", t.left(kept.count, at)), buttons);
    return box;
  };
}
