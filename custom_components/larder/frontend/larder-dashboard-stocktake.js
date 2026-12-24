/**
 * Larder dashboard (7.26, Block 111): a stocktake that Home Assistant keeps (stocktakes.py).
 *
 * #461 what stayed open is decided at once at the end; #462 pause, go on elsewhere, count together (live);
 * #463 summary with every difference, its value and undo for all of it; #464 all compartments, due ones first.
 * An older Larder in Home Assistant does not know the commands: then the stocktake lives in the open page, as before.
 */

const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);
const { newShelfState } = await import(`./larder-dashboard-shelf.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    with: (names) => `👥 Mit ${names}`, by: (s, n) => `${s} · ${n}`,
    pause: "⏸ Pause", paused: "Pausiert. Unter Inventur geht es weiter, auch auf einem anderen Gerät.", closedByOther: "Die Inventur wurde auf einem anderen Gerät beendet.",
    openTitle: "Offene Inventuren", openLine: (p, c, n, who) => `📋 Inventur offen: ${p} · ${c} von ${n} geprüft${who ? ` (${who})` : ""} – weitermachen`,
    progress: (c, n) => `${c} von ${n} geprüft`, resume: "Weiter", discard: "Verwerfen", discardAsk: "Wirklich verwerfen?", discarded: "Verworfen. Was schon gebucht wurde, bleibt.",
    placesTitle: "Alle Fächer", due: "fällig", never: "noch nie geprüft", days: (n) => (n === 0 ? "heute geprüft" : n === 1 ? "gestern geprüft" : `vor ${n} Tagen geprüft`), entries: (n) => (n === 1 ? "1 Eintrag" : `${n} Einträge`),
    doneTitle: "Letzte Inventuren", doneOn: (d) => `beendet ${d}`, undoneMark: "rückgängig gemacht",
    decideTitle: (n) => (n === 1 ? "1 Eintrag wurde nicht geprüft" : `${n} Einträge wurden nicht geprüft`), decideHint: "Was ist damit? Was offen bleibt, wird nicht geändert.", decideAll: "Für alle", counted: (n, v) => `${n} von ${v} da`,
    decide: { open: "offen lassen", here: "ist doch da", eaten: "verbraucht", thrown: "weggeworfen", never: "war nie da", elsewhere: "liegt woanders" },
    go: "Fertig", back: "Zurück",
    summaryTitle: "📋 Inventur fertig", none: "Keine Abweichungen – alles stimmt.", kinds: { eaten: "verbraucht", taken: "entnommen", cooked: "verkocht", thrown: "weggeworfen", removed: "war nie da", added: "mehr da", opened: "angebrochen", transfer: "umgefüllt" },
    moved: (n, p) => `${n}× umgelagert: ${p}`, missing: (v) => `Fehlt: ${v}`, found: (v) => `Mehr da: ${v}`, unpriced: (n) => `${n} ohne Preis`,
    undoAll: "↩ Ganze Inventur rückgängig", undoAsk: "Wirklich alles rückgängig machen?", undone: (n) => (n === 1 ? "1 Buchung rückgängig gemacht." : `${n} Buchungen rückgängig gemacht.`), kept: (names) => `Inzwischen geändert und deshalb geblieben: ${names}.`, dateHint: "Geänderte MHDs bleiben.",
    failed: "Das hat nicht geklappt.", ok: "OK",
  },
  en: {
    with: (names) => `👥 With ${names}`, by: (s, n) => `${s} · ${n}`,
    pause: "⏸ Pause", paused: "Paused. Go on under Stocktake, on another device too.", closedByOther: "The stocktake was finished on another device.",
    openTitle: "Open stocktakes", openLine: (p, c, n, who) => `📋 Stocktake open: ${p} · ${c} of ${n} checked${who ? ` (${who})` : ""} – go on`,
    progress: (c, n) => `${c} of ${n} checked`, resume: "Go on", discard: "Discard", discardAsk: "Really discard?", discarded: "Discarded. What was booked stays.",
    placesTitle: "All compartments", due: "due", never: "never checked", days: (n) => (n === 0 ? "checked today" : n === 1 ? "checked yesterday" : `checked ${n} days ago`), entries: (n) => (n === 1 ? "1 entry" : `${n} entries`),
    doneTitle: "Last stocktakes", doneOn: (d) => `finished ${d}`, undoneMark: "undone",
    decideTitle: (n) => (n === 1 ? "1 entry was not checked" : `${n} entries were not checked`), decideHint: "What about them? What stays open is not changed.", decideAll: "For all", counted: (n, v) => `${n} of ${v} here`,
    decide: { open: "leave open", here: "is there after all", eaten: "used", thrown: "thrown away", never: "never there", elsewhere: "is elsewhere" },
    go: "Done", back: "Back",
    summaryTitle: "📋 Stocktake done", none: "No differences – everything is right.", kinds: { eaten: "used", taken: "taken", cooked: "cooked", thrown: "thrown away", removed: "never there", added: "more there", opened: "opened", transfer: "refilled" },
    moved: (n, p) => `${n}× moved: ${p}`, missing: (v) => `Missing: ${v}`, found: (v) => `More there: ${v}`, unpriced: (n) => `${n} without a price`,
    undoAll: "↩ Undo the whole stocktake", undoAsk: "Really undo everything?", undone: (n) => (n === 1 ? "1 booking undone." : `${n} bookings undone.`), kept: (names) => `Changed since, so left as it is: ${names}.`, dateHint: "Changed dates stay.",
    failed: "That did not work.", ok: "OK",
  },
  fr: {
    with: (names) => `👥 Avec ${names}`, by: (s, n) => `${s} · ${n}`,
    pause: "⏸ Pause", paused: "En pause. Continue sous Inventaire, aussi sur un autre appareil.", closedByOther: "L'inventaire a été terminé sur un autre appareil.",
    openTitle: "Inventaires ouverts", openLine: (p, c, n, who) => `📋 Inventaire ouvert : ${p} · ${c} sur ${n} vérifiés${who ? ` (${who})` : ""} – continuer`,
    progress: (c, n) => `${c} sur ${n} vérifiés`, resume: "Continuer", discard: "Abandonner", discardAsk: "Vraiment abandonner ?", discarded: "Abandonné. Ce qui a été enregistré reste.",
    placesTitle: "Tous les rangements", due: "à faire", never: "jamais vérifié", days: (n) => (n === 0 ? "vérifié aujourd'hui" : n === 1 ? "vérifié hier" : `vérifié il y a ${n} jours`), entries: (n) => (n === 1 ? "1 entrée" : `${n} entrées`),
    doneTitle: "Derniers inventaires", doneOn: (d) => `terminé ${d}`, undoneMark: "annulé",
    decideTitle: (n) => (n === 1 ? "1 entrée n'a pas été vérifiée" : `${n} entrées n'ont pas été vérifiées`), decideHint: "Que s'est-il passé ? Ce qui reste ouvert n'est pas modifié.", decideAll: "Pour toutes", counted: (n, v) => `${n} sur ${v} ici`,
    decide: { open: "laisser ouvert", here: "est bien là", eaten: "consommé", thrown: "jeté", never: "jamais là", elsewhere: "est ailleurs" },
    go: "Terminé", back: "Retour",
    summaryTitle: "📋 Inventaire terminé", none: "Aucun écart – tout est juste.", kinds: { eaten: "consommé", taken: "pris", cooked: "cuisiné", thrown: "jeté", removed: "jamais là", added: "en plus", opened: "entamé", transfer: "transvasé" },
    moved: (n, p) => `${n}× déplacé : ${p}`, missing: (v) => `Manque : ${v}`, found: (v) => `En plus : ${v}`, unpriced: (n) => `${n} sans prix`,
    undoAll: "↩ Annuler tout l'inventaire", undoAsk: "Vraiment tout annuler ?", undone: (n) => (n === 1 ? "1 écriture annulée." : `${n} écritures annulées.`), kept: (names) => `Modifié entre-temps, donc laissé tel quel : ${names}.`, dateHint: "Les dates modifiées restent.",
    failed: "Cela n'a pas marché.", ok: "OK",
  },
  nl: {
    with: (names) => `👥 Met ${names}`, by: (s, n) => `${s} · ${n}`,
    pause: "⏸ Pauze", paused: "Gepauzeerd. Ga verder onder Inventaris, ook op een ander apparaat.", closedByOther: "De inventaris is op een ander apparaat afgerond.",
    openTitle: "Open inventarissen", openLine: (p, c, n, who) => `📋 Inventaris open: ${p} · ${c} van ${n} gecontroleerd${who ? ` (${who})` : ""} – verdergaan`,
    progress: (c, n) => `${c} van ${n} gecontroleerd`, resume: "Verder", discard: "Weggooien", discardAsk: "Echt weggooien?", discarded: "Weggegooid. Wat al geboekt is, blijft.",
    placesTitle: "Alle vakken", due: "aan de beurt", never: "nog nooit gecontroleerd", days: (n) => (n === 0 ? "vandaag gecontroleerd" : n === 1 ? "gisteren gecontroleerd" : `${n} dagen geleden gecontroleerd`), entries: (n) => (n === 1 ? "1 item" : `${n} items`),
    doneTitle: "Laatste inventarissen", doneOn: (d) => `klaar ${d}`, undoneMark: "ongedaan gemaakt",
    decideTitle: (n) => (n === 1 ? "1 item is niet gecontroleerd" : `${n} items zijn niet gecontroleerd`), decideHint: "Wat is ermee? Wat open blijft, wordt niet gewijzigd.", decideAll: "Voor alle", counted: (n, v) => `${n} van ${v} hier`,
    decide: { open: "open laten", here: "is er toch", eaten: "opgemaakt", thrown: "weggegooid", never: "was er nooit", elsewhere: "ligt ergens anders" },
    go: "Klaar", back: "Terug",
    summaryTitle: "📋 Inventaris klaar", none: "Geen verschillen – alles klopt.", kinds: { eaten: "opgemaakt", taken: "gepakt", cooked: "gekookt", thrown: "weggegooid", removed: "was er nooit", added: "meer", opened: "aangebroken", transfer: "overgegoten" },
    moved: (n, p) => `${n}× verplaatst: ${p}`, missing: (v) => `Ontbreekt: ${v}`, found: (v) => `Meer: ${v}`, unpriced: (n) => `${n} zonder prijs`,
    undoAll: "↩ Hele inventaris ongedaan maken", undoAsk: "Echt alles ongedaan maken?", undone: (n) => (n === 1 ? "1 boeking ongedaan gemaakt." : `${n} boekingen ongedaan gemaakt.`), kept: (names) => `Intussen gewijzigd en daarom gebleven: ${names}.`, dateHint: "Gewijzigde datums blijven.",
    failed: "Dat lukte niet.", ok: "OK",
  },
};

export function stocktakeTexts(hass) {
  return pickLang(TEXT, hass);
}

export function installStocktake(Dashboard, { el, isAdmin, isLeisureArea, DOMAIN, iconOf }) {
  const proto = Dashboard.prototype;
  const button = (cls, text, onClick, role = null) => {
    const b = el("button", cls, text);
    b.type = "button";
    if (onClick) b.addEventListener("click", onClick);
    if (role) b.dataset.role = role;
    return b;
  };
  const lang = (hass) => String((hass && hass.language) || "en");
  const plain = (n, hass) => Number(n).toLocaleString(lang(hass), { maximumFractionDigits: 1, useGrouping: false });
  const money = (n, hass) => {
    try {
      return Number(n).toLocaleString(lang(hass), { style: "currency", currency: (hass.config && hass.config.currency) || "EUR" });
    } catch {
      return Number(n).toFixed(2);
    }
  };
  const day = (iso, hass) => new Date(iso).toLocaleDateString(lang(hass), { day: "2-digit", month: "2-digit" });
  /** A button that asks once more before it does something big. */
  const sure = (cls, text, ask, run, role) => {
    const b = button(cls, text, () => {
      if (b.dataset.sure) {
        run(b);
        return;
      }
      b.dataset.sure = "1";
      b.textContent = ask;
    }, role);
    return b;
  };

  // ---------- Start, join, pause ----------

  proto.startStocktake = function startStocktake(areaId, compartment, shelf = null) {
    // the tab decides which rows there are: "Genuss / Hobby" has its own
    if (isLeisureArea(areaId) !== (this._opts.scope === "leisure")) this._opts.scope = isLeisureArea(areaId) ? "leisure" : "food";
    this._leaveTake();
    this._take = { areaId: areaId || "", compartment: compartment || "", started: true, status: new Map(), who: new Map(), shelf: shelf || newShelfState() };
    this._take.items = this._takeRows(); // what should be there at the start (what was removed stays visible)
    this.setView("stocktake");
    this._joinTake(this._take);
  };

  proto._joinTake = async function _joinTake(take) {
    const hass = this._hass;
    if (!hass || !hass.callWS) return;
    let view = null;
    try {
      view = ((await hass.callWS({ type: `${DOMAIN}/stocktake_start`, area_id: take.areaId || null, compartment: take.compartment })) || {}).stocktake;
    } catch {
      view = null; // an older Larder: only in this page
    }
    if (!view || this._take !== take) return;
    take.id = view.id;
    const early = [...take.status.keys()];
    this._mergeTake(take, view, early);
    if (early.length) this._sendMarks(early);
    await this._watchTake(take);
  };

  /** Live updates; also again when the page is back. */
  proto._watchTake = async function _watchTake(take = this._take) {
    const hass = this._hass;
    if (!take || !take.id || take.unsub || !hass.connection || typeof hass.connection.subscribeMessage !== "function") return;
    take.unsub = "pending";
    try {
      const unsub = await hass.connection.subscribeMessage((ev) => this._takeEvent(take, ev), { type: `${DOMAIN}/stocktake_subscribe`, stocktake: take.id });
      if (this._take === take) take.unsub = unsub;
      else if (typeof unsub === "function") unsub();
    } catch (err) {
      take.unsub = null;
      if (err && err.code === "not_found") this._takeEvent(take, { closed: "finished" });
    }
  };

  /** What the others (or this person before the pause) checked. `mine`: marks not sent yet win. */
  proto._mergeTake = function _mergeTake(take, view, mine = []) {
    const known = new Set((take.items || []).map((r) => r.id));
    for (const item of view.items || []) {
      if (known.has(item.device_id)) continue;
      take.items.push({ id: item.device_id, content: item.content, name: "", kind: item.kind, areaId: item.area_id, compartment: item.compartment, days: null, dev: { entities: {} } });
    }
    const marks = view.marks || {};
    for (const id of [...take.status.keys()]) if (!marks[id] && !mine.includes(id)) take.status.delete(id);
    take.who = new Map();
    for (const [id, mark] of Object.entries(marks)) {
      if (mark.user && mark.user_id !== (((this._hass || {}).user || {}).id || null)) take.who.set(id, mark.user);
      if (mine.includes(id)) continue;
      if (mark.status) take.status.set(id, mark.status);
      else take.status.delete(id);
      if (mark.counted != null) take.shelf.counted.set(id, mark.counted);
      else take.shelf.counted.delete(id);
    }
    // not while somebody types a number: the next drawing shows it
    const focus = this.shadowRoot && this.shadowRoot.activeElement;
    if (this._view !== "stocktake" || (focus && focus.tagName === "INPUT" && focus.type !== "checkbox")) return;
    this._sig = "";
    this._update();
  };

  proto._takeEvent = function _takeEvent(take, ev) {
    if (this._take !== take || !ev) return;
    if (ev.closed) {
      if (take.closing) return;
      this._leaveTake();
      this.showNotice(stocktakeTexts(this._hass).closedByOther);
      this.loadTakePlaces();
      return;
    }
    if (ev.stocktake) this._mergeTake(take, ev.stocktake);
  };

  proto._sendMarks = function _sendMarks(ids) {
    const take = this._take;
    if (!take || !take.id) return;
    const marks = {};
    for (const id of ids) {
      if (!id) continue;
      const counted = take.shelf.counted.get(id);
      marks[id] = { status: take.status.get(id) || null, counted: counted === undefined ? null : counted };
    }
    this._hass.callWS({ type: `${DOMAIN}/stocktake_mark`, stocktake: take.id, marks }).catch(() => {});
  };

  /** The page forgets the stocktake; Home Assistant keeps it. */
  proto._leaveTake = function _leaveTake() {
    const take = this._take;
    if (take && typeof take.unsub === "function") take.unsub();
    this._take = null;
    this._sig = "";
    this._update();
  };

  /** Above the list: who else counts. */
  proto.takeCompany = function takeCompany(take) {
    const names = [...new Set([...(take.who || new Map()).values()])].sort();
    if (!names.length) return null;
    const line = el("p", "count", stocktakeTexts(this._hass).with(names.join(", ")));
    line.dataset.role = "take-company";
    return line;
  };

  proto.pauseButton = function pauseButton(take) {
    if (!take.id) return null;
    const t = stocktakeTexts(this._hass);
    return button("", t.pause, () => {
      this._leaveTake();
      this.setView("start");
      this.showNotice(t.paused);
      if (this.loadTidy) this.loadTidy();
    }, "take-pause");
  };

  // ---------- Open ones and all compartments (#462, #464) ----------

  proto.loadTakePlaces = async function loadTakePlaces() {
    const hass = this._hass;
    if (!hass || !hass.callWS) return;
    try {
      this._takePlaces = await hass.callWS({ type: `${DOMAIN}/stocktake_places` });
    } catch {
      this._takePlaces = null;
    }
    this._sig = "";
    this._update();
  };

  /** Start page: a stocktake is open. */
  proto.openTakeLine = function openTakeLine() {
    const open = ((this._tidy && this._tidy.open) || [])[0];
    if (!open) return null;
    const line = el("div", "putreminder stocktakedue");
    line.append(button("link", stocktakeTexts(this._hass).openLine(open.place, open.checked, open.total, (open.users || []).join(", ")), () => this.startStocktake(open.area_id, open.compartment), "stocktake-open"));
    return line;
  };

  proto.takePlaces = function takePlaces() {
    const hass = this._hass;
    const t = stocktakeTexts(hass);
    const data = this._takePlaces;
    const frag = document.createDocumentFragment();
    if (!data) return frag;
    const row = (name, sub, acts, cls = "") => {
      const line = el("div", `takerow ${cls}`);
      const text = el("span", "text");
      text.append(el("span", "name", name), el("span", "sub", sub));
      const box = el("span", "acts");
      box.append(...acts);
      line.append(text, box);
      return line;
    };
    const section = (title, rows, role) => {
      if (!rows.length) return;
      const box = el("div", "takelist");
      box.dataset.role = role;
      box.append(...rows);
      frag.append(el("h3", "takehead", title), box);
    };
    section(t.openTitle, (data.open || []).map((o) =>
      row(o.place, [t.progress(o.checked, o.total), (o.users || []).join(", ")].filter(Boolean).join(" · "), [
        sure("", t.discard, t.discardAsk, async () => {
          try {
            await hass.callWS({ type: `${DOMAIN}/stocktake_discard`, stocktake: o.id });
            this.showNotice(t.discarded);
          } catch {
            this.showNotice(t.failed);
          }
          this.loadTakePlaces();
          if (this.loadTidy) this.loadTidy();
        }, "take-discard"),
        button("primary", t.resume, () => this.startStocktake(o.area_id, o.compartment), "take-resume"),
      ])), "take-open");
    section(t.placesTitle, (data.places || []).map((p) => {
      const line = button(`takeplacerow${p.due ? " due" : ""}`, "", () => this.startStocktake(p.area_id, p.compartment), "take-placerow");
      const text = el("span", "text");
      text.append(el("span", "name", p.place), el("span", "sub", [t.entries(p.count), p.days === null || p.days === undefined ? t.never : t.days(p.days)].join(" · ")));
      line.append(text);
      if (p.due) line.append(el("span", "duebadge", t.due));
      return line;
    }), "take-places");
    section(t.doneTitle, (data.done || []).map((d) => {
      const line = button("takeplacerow", "", async () => {
        try {
          this._takeSummary(await hass.callWS({ type: `${DOMAIN}/stocktake_summary`, stocktake: d.id }));
        } catch {
          this.showNotice(t.failed);
        }
      }, "take-donerow");
      const text = el("span", "text");
      text.append(el("span", "name", d.place), el("span", "sub", [t.doneOn(day(d.finished, hass)), d.undone ? t.undoneMark : null].filter(Boolean).join(" · ")));
      line.append(text);
      return line;
    }), "take-done");
    return frag;
  };

  // ---------- The end (#461, #463) ----------

  const dialog = (self, parts, buttons) => {
    const foot = el("div", "buttons");
    foot.append(...buttons);
    self._form.replaceChildren(...parts, foot);
    self._submit = null;
    self._overlay.hidden = false;
  };

  /** What stayed open: decide for all or one by one. */
  proto.decideOpen = function decideOpen(rows, done) {
    const hass = this._hass;
    const t = stocktakeTexts(hass);
    const take = this._take;
    const ctx = this._takeCtx();
    const choice = (label, elsewhere = true) => {
      const s = el("select");
      s.setAttribute("aria-label", label);
      for (const key of ["open", "here", "eaten", "thrown", "never", "elsewhere"]) {
        if (key === "elsewhere" && !elsewhere) continue;
        const o = el("option", "", t.decide[key]);
        o.value = key;
        s.append(o);
      }
      return s;
    };
    const list = el("div", "codelist placelist");
    const picks = rows.map((row) => {
      const amount = this.shelfAmount(row);
      const typed = take.shelf.pending.get(row.id);
      const counted = typed !== undefined ? typed : take.shelf.counted.get(row.id);
      const select = choice(row.content, row.kind !== "voucher" && (row.kind !== "container" || isAdmin(hass)));
      select.dataset.role = "decide-row";
      const line = el("div", "coderow");
      const text = el("span", "text");
      text.append(el("span", "name", row.content), el("span", "sub", counted && amount ? t.counted(plain(counted, hass), `${plain(amount.value, hass)}${amount.unit ? ` ${amount.unit}` : ""}`) : row.name || ""));
      line.append(el("span", "ico", iconOf(row)), text, select);
      list.append(line);
      return { row, select, amount, value: counted && amount && counted < amount.value ? counted : 0 };
    });
    const all = choice(t.decideAll);
    all.dataset.role = "decide-all";
    all.addEventListener("change", () => {
      for (const p of picks) if ([...p.select.options].some((o) => o.value === all.value)) p.select.value = all.value;
    });
    const allLine = el("label", "presetline", t.decideAll);
    allLine.append(all);
    const go = button("submit", t.go, async () => {
      go.disabled = true;
      const away = [];
      for (const { row, select, amount, value } of picks) {
        const what = select.value;
        if (what === "here") ctx.mark(row, "ok");
        else if (what === "elsewhere") away.push(row);
        else if (what !== "open") {
          const res = await this._shelfBook("shelf_set", { device_id: row.id, amount: value, outcome: what, ...(amount && amount.left ? { left: true } : {}) }, "");
          if (!res) {
            go.disabled = false;
            return; // the message says why; what was booked is ticked off
          }
          take.shelf.pending.delete(row.id);
          take.shelf.counted.delete(row.id);
          ctx.mark(row, value ? "changed" : "gone");
          select.disabled = true;
          select.value = "open";
        }
      }
      if (away.length) this.openShelfMove(away, { ...ctx, reopen: () => this._finishStocktake(this._takeList()), later: () => setTimeout(done, 300) });
      else done();
    }, "decide-go");
    dialog(this, [el("h2", "", t.decideTitle(rows.length)), el("p", "hint", t.decideHint), allLine, list], [button("cancel", t.back, () => this._closeDialog()), go]);
  };

  /** Closes it in Home Assistant and shows the summary; false: only in this page (older Larder). */
  proto.closeTake = async function closeTake(take, counts) {
    if (!take.id) return false;
    const t = stocktakeTexts(this._hass);
    take.closing = true;
    let res;
    try {
      res = await this._hass.callWS({ type: `${DOMAIN}/stocktake_finish`, stocktake: take.id });
    } catch {
      take.closing = false;
      this.showNotice(t.failed);
      return true;
    }
    this._tidy = { ...(this._tidy || {}), due: res.due, open: ((this._tidy && this._tidy.open) || []).filter((o) => o.id !== take.id) };
    this._leaveTake();
    this._takeSummary(res, counts, take.back ? () => this.openPlace(take.areaId, take.compartment) : null);
    this.loadTakePlaces();
    return true;
  };

  proto._takeSummary = function _takeSummary(res, counts = "", after = null) {
    const hass = this._hass;
    const t = stocktakeTexts(hass);
    const list = el("div", "codelist placelist");
    list.dataset.role = "take-lines";
    for (const line of res.lines || []) {
      const row = el("div", "coderow");
      const text = el("span", "text");
      const unit = line.unit ? ` ${line.unit}` : "";
      const what = line.kind === "moved" ? t.moved(line.n || 1, line.to) : `${plain(line.before, hass)}${unit} → ${plain(line.after, hass)}${unit} · ${t.kinds[line.kind] || line.kind}`;
      text.append(el("span", "name", line.content), el("span", "sub", [what, line.user].filter(Boolean).join(" · ")));
      row.append(text);
      if (line.value !== undefined && line.value !== null) row.append(el("span", `takevalue${line.value < 0 ? " less" : ""}`, `${line.value > 0 ? "+" : ""}${money(line.value, hass)}`));
      list.append(row);
    }
    const total = [res.missing ? t.missing(money(res.missing, hass)) : null, res.found ? t.found(money(res.found, hass)) : null, res.unpriced ? t.unpriced(res.unpriced) : null].filter(Boolean).join(" · ");
    const close = () => (after ? after() : this._closeDialog());
    const undo = (res.lines || []).length && !res.undone
      ? sure("cancel", t.undoAll, t.undoAsk, async (b) => {
          b.disabled = true;
          let back;
          try {
            back = await hass.callWS({ type: `${DOMAIN}/stocktake_undo`, stocktake: res.id });
          } catch (err) {
            this.showNotice((err && err.message) || t.failed);
            b.disabled = false;
            return;
          }
          this.showNotice([t.undone(back.undone), back.kept.length ? t.kept(back.kept.join(", ")) : null].filter(Boolean).join(" "));
          this.loadTakePlaces();
          close();
        }, "take-undo-all")
      : null;
    const parts = [el("h2", "", t.summaryTitle), el("p", "nfcitem", res.place || "")];
    if (counts) parts.push(el("p", "", counts));
    if ((res.lines || []).length) parts.push(list, ...(total ? [Object.assign(el("p", "lead", total), {})] : []), ...(undo ? [el("p", "hint", t.dateHint)] : []));
    else parts.push(el("p", "hint", t.none));
    if (res.undone) parts.push(el("p", "hint", t.undoneMark));
    dialog(this, parts, [...(undo ? [undo] : []), button("submit", t.ok, close, "take-summary-ok")]);
  };
}
