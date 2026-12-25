/**
 * Larder dashboard (7.32, #484): the shopping page without a connection.
 *
 * - The list last seen stays readable (also after leaving the page); Larder has to be open already – without a
 *   connection Home Assistant itself does not load.
 * - Ticks wait on this device, per user, until they are sent – also when the page is closed. Each keeps its request id,
 *   and Larder asks the list first ("late"): what somebody ticked off meanwhile is not booked again.
 * - What could not be booked is named and stays until it is dismissed.
 */

const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);
const { randomId } = await import(`./larder-requests.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    offline: "📴 Keine Verbindung – abhaken geht weiter.",
    from: (when) => `Liste vom ${when}.`,
    waiting: (n) => (n === 1 ? "⏳ 1 Häkchen wartet auf die Verbindung." : `⏳ ${n} Häkchen warten auf die Verbindung.`),
    row: "wartet",
    label: (name) => `${name} – wartet auf die Verbindung, antippen nimmt den Haken zurück`,
    send: "Jetzt senden",
    sent: (n) => (n === 1 ? "✓ 1 Häkchen nachgeholt." : `✓ ${n} Häkchen nachgeholt.`),
    already: "war schon abgehakt",
    reportTitle: "Beim Nachholen aufgefallen",
    gone: (name) => `${name}: stand nicht mehr auf der Liste – nicht in den Vorrat gelegt.`,
    failed: (name, why) => `${name}: nicht gesendet${why ? ` (${why})` : ""}.`,
    unsure: (name) => `${name}: war beim Zurücknehmen schon abgehakt – bitte Liste und Vorrat prüfen.`,
    unknown: (name) => `${name}: abgehakt, aber Larder kennt es noch nicht – nicht im Vorrat.`,
    add: "In den Vorrat",
    again: "Nochmal",
    ok: "Erledigt",
    full: "Es warten schon sehr viele Häkchen – dieses konnte nicht gemerkt werden.",
  },
  en: {
    offline: "📴 No connection – ticking goes on.",
    from: (when) => `List from ${when}.`,
    waiting: (n) => (n === 1 ? "⏳ 1 tick waits for the connection." : `⏳ ${n} ticks wait for the connection.`),
    row: "waiting",
    label: (name) => `${name} – waits for the connection, tap to untick`,
    send: "Send now",
    sent: (n) => (n === 1 ? "✓ 1 tick made up for." : `✓ ${n} ticks made up for.`),
    already: "was already ticked off",
    reportTitle: "Noticed while making up for it",
    gone: (name) => `${name}: was not on the list any more – not put into stock.`,
    failed: (name, why) => `${name}: not sent${why ? ` (${why})` : ""}.`,
    unsure: (name) => `${name}: was already ticked off when you took it back – please check list and stock.`,
    unknown: (name) => `${name}: ticked off, but Larder does not know it yet – not in stock.`,
    add: "Into stock",
    again: "Again",
    ok: "Done",
    full: "Very many ticks are waiting already – this one could not be kept.",
  },
  fr: {
    offline: "📴 Pas de connexion – tu peux continuer à cocher.",
    from: (when) => `Liste du ${when}.`,
    waiting: (n) => (n === 1 ? "⏳ 1 coche attend la connexion." : `⏳ ${n} coches attendent la connexion.`),
    row: "en attente",
    label: (name) => `${name} – attend la connexion, toucher pour décocher`,
    send: "Envoyer maintenant",
    sent: (n) => (n === 1 ? "✓ 1 coche envoyée." : `✓ ${n} coches envoyées.`),
    already: "était déjà coché",
    reportTitle: "Remarqué lors de l'envoi",
    gone: (name) => `${name} : n'était plus sur la liste – pas mis en stock.`,
    failed: (name, why) => `${name} : pas envoyé${why ? ` (${why})` : ""}.`,
    unsure: (name) => `${name} : était déjà coché quand tu l'as décoché – vérifie la liste et le stock.`,
    unknown: (name) => `${name} : coché, mais Larder ne le connaît pas encore – pas en stock.`,
    add: "Mettre en stock",
    again: "Réessayer",
    ok: "Compris",
    full: "Beaucoup de coches attendent déjà – celle-ci n'a pas pu être gardée.",
  },
  nl: {
    offline: "📴 Geen verbinding – afvinken gaat gewoon door.",
    from: (when) => `Lijst van ${when}.`,
    waiting: (n) => (n === 1 ? "⏳ 1 vinkje wacht op de verbinding." : `⏳ ${n} vinkjes wachten op de verbinding.`),
    row: "wacht",
    label: (name) => `${name} – wacht op de verbinding, tik om het vinkje weg te halen`,
    send: "Nu versturen",
    sent: (n) => (n === 1 ? "✓ 1 vinkje alsnog verstuurd." : `✓ ${n} vinkjes alsnog verstuurd.`),
    already: "was al afgevinkt",
    reportTitle: "Opgevallen bij het versturen",
    gone: (name) => `${name}: stond niet meer op de lijst – niet in de voorraad gelegd.`,
    failed: (name, why) => `${name}: niet verstuurd${why ? ` (${why})` : ""}.`,
    unsure: (name) => `${name}: was al afgevinkt toen je het terugnam – controleer lijst en voorraad.`,
    unknown: (name) => `${name}: afgevinkt, maar Larder kent het nog niet – niet in de voorraad.`,
    add: "In de voorraad",
    again: "Opnieuw",
    ok: "Klaar",
    full: "Er wachten al heel veel vinkjes – dit kon niet worden onthouden.",
  },
};

export function offlineTexts(hass) {
  return pickLang(TEXT, hass);
}

export const LOAD_MS = 10000;
const RETRY_MS = 30000;
const MAX_WAITING = 300;

export function installOffline(Dashboard, { el, DOMAIN }) {
  const proto = Dashboard.prototype;
  const LIST_KEY = `${DOMAIN}.shop_list`;
  const WAIT_KEY = `${DOMAIN}.shop_waiting`;
  const button = (label, run, role) => {
    const b = el("button", "link", label);
    b.type = "button";
    b.dataset.role = role;
    b.addEventListener("click", run);
    return b;
  };
  const userOf = (hass) => (hass && hass.user && (hass.user.id || hass.user.name)) || "";
  const keyOf = (e) => `${e.list}|${e.uid}`;

  proto.shopOffline = function shopOffline() {
    return (globalThis.navigator && globalThis.navigator.onLine === false) || (this._hass && this._hass.connected === false) || false;
  };

  proto._shopIsLost = function _shopIsLost(err) {
    const message = String((err && err.message) || "");
    return !!err && (["offline", "connection"].includes(err.kind) || [1, 3, "offline", "timeout"].includes(err.code) || /connection lost|not connected|socket/i.test(message) || this.shopOffline());
  };

  proto._shopWithin = function _shopWithin(promise) {
    let timer;
    const late = new Promise((_ok, no) => (timer = setTimeout(() => no({ code: "timeout" }), this._shopLoadMs || LOAD_MS)));
    return Promise.race([promise, late]).finally(() => clearTimeout(timer));
  };

  // ----- on this device: the list last seen and what waits, per user -----

  const read = (key, hass) => {
    try {
      const all = JSON.parse(window.localStorage.getItem(key) || "null");
      return all && all.user === userOf(hass) ? all : null;
    } catch {
      return null;
    }
  };

  /** {waiting: [{id, list, uid, summary, packs, store, at, sent?, cancel?, undo?}], report: [{key, kind, name, why?, entry?}]} */
  proto._shopWaiting = function _shopWaiting() {
    if (!this._shopQueue || this._shopQueueUser !== userOf(this._hass)) {
      const kept = read(`${WAIT_KEY}.${userOf(this._hass)}`, this._hass) || {};
      this._shopQueue = { waiting: Array.isArray(kept.waiting) ? kept.waiting : [], report: Array.isArray(kept.report) ? kept.report : [] };
      this._shopQueueUser = userOf(this._hass);
    }
    return this._shopQueue;
  };

  proto._shopSaveWaiting = function _shopSaveWaiting() {
    const { waiting, report } = this._shopWaiting();
    const key = `${WAIT_KEY}.${userOf(this._hass)}`;
    try {
      if (!waiting.length && !report.length) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, JSON.stringify({ user: userOf(this._hass), waiting, report }));
    } catch {
      /* no storage: they wait as long as the page is open */
    }
    this._shopWaitRev = (this._shopWaitRev || 0) + 1;
    this._sig = "";
    this._update();
  };

  proto._shopKeepCopy = function _shopKeepCopy(data) {
    if (!data || data.error || !Array.isArray(data.items)) return;
    this._shopCopyAt = null;
    this._shopStale = false;
    this._shopTried = false;
    try {
      window.localStorage.setItem(LIST_KEY, JSON.stringify({ user: userOf(this._hass), at: Date.now(), data }));
    } catch {
      /* full or not allowed */
    }
  };

  const usable = (data) => !!(data && Array.isArray(data.items) && !data.error);

  proto._shopHasCopy = function _shopHasCopy(before) {
    return usable(before) || usable((read(LIST_KEY, this._hass) || {}).data);
  };

  /** Show the list at hand; false when there is none. */
  proto._shopFromDevice = function _shopFromDevice(before) {
    if (!usable(before)) {
      const copy = read(LIST_KEY, this._hass);
      if (!copy || !usable(copy.data)) return false;
      this._shopping = copy.data;
      this._shopCopyAt = copy.at;
      this._shopDone = {};
      this._shopUnknown = this._shopUnknown || [];
      this._shopExtra = this._shopExtra || [];
    } else this._shopping = before;
    this._shopStale = true;
    this._shopMarkWaiting();
    this._shopRetryLater();
    this._sig = "";
    this._update();
    return true;
  };

  /** The rows of waiting ticks. */
  proto._shopMarkWaiting = function _shopMarkWaiting() {
    const t = offlineTexts(this._hass);
    if (!this._shopDone) this._shopDone = {};
    for (const e of this._shopWaiting().waiting) if (!e.cancel) this._shopDone[e.uid] = { waiting: true, text: t.row };
  };

  // ----- tick and untick -----

  proto._shopWait = function _shopWait(tick) {
    const { waiting } = this._shopWaiting();
    const have = waiting.find((e) => keyOf(e) === keyOf(tick));
    if (have) {
      // a new id: Larder may have kept the answer of asking whether the taken back tick arrived
      if (have.cancel) have.id = randomId();
      delete have.cancel;
    } else if (waiting.length >= MAX_WAITING) {
      delete this._shopDone[tick.uid];
      this.showNotice(offlineTexts(this._hass).full);
      this._sig = "";
      this._update();
      return;
    } else waiting.push({ ...tick, id: tick.id || randomId(), at: Date.now() });
    this._shopMarkWaiting();
    this._shopSaveWaiting();
    this._shopRetryLater();
  };

  /** Take a waiting tick back. One that was sent may have arrived: it is asked for and undone later. */
  proto._shopUnwait = function _shopUnwait(item) {
    const queue = this._shopWaiting();
    const entry = queue.waiting.find((e) => keyOf(e) === keyOf(item));
    if (entry && entry.sent) entry.cancel = true;
    else queue.waiting = queue.waiting.filter((e) => e !== entry);
    delete this._shopDone[item.uid];
    this._shopSaveWaiting();
  };

  // ----- make up for it -----

  proto._shopRetryLater = function _shopRetryLater() {
    if (this._shopRetry) return;
    this._shopRetry = setTimeout(() => {
      this._shopRetry = null;
      if (this.isConnected) this.shopWaitingTick(true);
    }, RETRY_MS);
    if (this._shopRetry && this._shopRetry.unref) this._shopRetry.unref();
  };

  /** With every update of Home Assistant: cheap while nothing waits. */
  proto.shopWaitingTick = function shopWaitingTick(again = false) {
    if (!this._hass || this._shopSending) return;
    const queue = this._shopWaiting();
    if (!queue.waiting.length && !this._shopStale) return;
    if (this.shopOffline()) {
      this._shopWasOffline = true;
      this._shopRetryLater();
      return;
    }
    // after a failed try not with every state that changes, but when the connection is back or after a while
    if (!again && !this._shopWasOffline && this._shopTried) return;
    this._shopWasOffline = false;
    this._shopTried = true;
    this.sendWaiting();
  };

  proto.sendWaiting = async function sendWaiting() {
    if (this._shopSending) return;
    this._shopSending = true;
    const t = offlineTexts(this._hass);
    const queue = this._shopWaiting();
    let sent = 0;
    let lost = false;
    const note = (kind, e, more = {}) => queue.report.push({ key: `${e.id}-${kind}`, kind, name: more.name || e.summary, ...more });
    try {
      for (const e of [...queue.waiting]) {
        if (!queue.waiting.includes(e)) continue; // unticked meanwhile
        const cancelled = !!e.cancel;
        e.sent = true;
        try {
          if (cancelled) await this._shopTakeBack(e, note);
          else {
            const res = await this._hass.callWS({
              type: `${DOMAIN}/shopping_check`, list: e.list, uid: e.uid, summary: e.summary,
              ...(e.packs > 1 ? { packs: e.packs } : {}), ...(e.store ? { store: e.store } : {}), late: true, request_id: e.id,
            });
            if (e.cancel) continue; // unticked while it was sent: taken back with the next round
            sent += 1;
            if (this._shopDone) delete this._shopDone[e.uid];
            if (res.status === "gone") note("gone", e);
            else if (res.status === "unknown") note("unknown", e, { name: res.name });
            else if (this._shopDone) {
              this._shopDone[e.uid] = res.status === "already" ? { text: t.already } : { text: this.shopAddedText(res), device_id: res.device_id, added: res.added || 1, suggest: res.suggest };
            }
          }
        } catch (err) {
          if (this._shopIsLost(err)) {
            lost = true;
            break;
          }
          if (this._shopDone) delete this._shopDone[e.uid];
          note("failed", e, { why: String((err && err.message) || ""), entry: { ...e } });
        }
        queue.waiting = queue.waiting.filter((x) => x !== e);
        this._shopSaveWaiting();
      }
    } finally {
      this._shopSending = false;
    }
    this._shopSaveWaiting();
    if (queue.waiting.length) this._shopRetryLater();
    if (sent) this.showNotice(t.sent(sent));
    if (!lost) this._shopTried = false;
    if (!lost && this._shopping) {
      this._shopTried = true; // until the list has arrived
      await this.loadShopping({ keep: true });
    }
  };

  /** A tick that was sent without an answer and then taken back: undone if it arrived. */
  proto._shopTakeBack = async function _shopTakeBack(e, note) {
    if (!e.undo) {
      const res = await this._hass.callWS({ type: `${DOMAIN}/shopping_check`, list: e.list, uid: e.uid, summary: e.summary, probe: true, request_id: e.id });
      if (res.status === "open" || res.status === "gone") return;
      if (res.status === "already") {
        note("unsure", e); // too long ago to know whose tick it was
        return;
      }
      e.undo = res.device_id ? { device_id: res.device_id, added: res.added || 1 } : {};
      this._shopSaveWaiting();
    }
    await this._hass.callWS({ type: `${DOMAIN}/shopping_undo`, list: e.list, uid: e.uid, ...e.undo, request_id: `${e.id}-u`.slice(-64) });
  };

  // ----- on the page -----

  proto.shopWaitingSig = function shopWaitingSig() {
    return [this.shopOffline(), this._shopWaitRev || 0, this._shopCopyAt || 0, !!this._shopStale];
  };

  proto.shopWaitingLabel = function shopWaitingLabel(name) {
    return offlineTexts(this._hass).label(name);
  };

  proto.shopWaitingBox = function shopWaitingBox() {
    const t = offlineTexts(this._hass);
    const queue = this._shopWaiting();
    const n = queue.waiting.filter((e) => !e.cancel).length;
    const offline = this.shopOffline() || this._shopStale;
    if (!offline && !queue.waiting.length && !queue.report.length) return null;
    const box = el("div", "shopwaiting");
    if (offline || queue.waiting.length) {
      const line = el("p", "note warn");
      line.dataset.role = "shop-waiting";
      line.setAttribute("role", "status");
      const parts = [];
      if (offline) parts.push(t.offline);
      if (this._shopCopyAt) {
        const when = new Date(this._shopCopyAt).toLocaleString((this._hass && this._hass.language) || "de", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
        parts.push(t.from(when));
      }
      if (n) parts.push(t.waiting(n));
      line.textContent = parts.join(" ");
      if (!this.shopOffline()) line.append(" ", button(t.send, () => this.sendWaiting(), "shop-send"));
      if (line.textContent) box.append(line);
    }
    if (queue.report.length) {
      const report = el("div", "note");
      report.dataset.role = "shop-report";
      report.append(el("strong", "", t.reportTitle));
      const drop = (r) => {
        queue.report = queue.report.filter((x) => x !== r);
        this._shopSaveWaiting();
      };
      for (const r of queue.report) {
        const row = el("p", "", r.kind === "failed" ? t.failed(r.name, r.why) : t[r.kind](r.name));
        if (r.kind === "unknown" || r.kind === "gone") {
          row.append(" ", button(t.add, () => {
            drop(r);
            this.openPlacedCreate([{ name: r.name }]);
          }, "shop-report-add"));
        }
        if (r.kind === "failed" && r.entry) {
          row.append(" ", button(t.again, () => {
            queue.waiting.push({ ...r.entry, id: randomId() });
            drop(r);
            this.sendWaiting();
          }, "shop-report-again"));
        }
        row.append(" ", button(t.ok, () => drop(r), "shop-report-ok"));
        report.append(row);
      }
      box.append(report);
    }
    return box.childNodes.length ? box : null;
  };
}
