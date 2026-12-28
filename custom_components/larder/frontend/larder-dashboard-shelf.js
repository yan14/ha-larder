/**
 * Larder dashboard (7.25, Block 110): one row for the stocktake and the compartment view – − number ＋, best-before
 * date, take an amount, move, gone – plus counting by scanning, adding what is missing and moving several at once.
 *
 * Both views hand over a `ctx`: { mode: "place" | "take", areaId, compartment, state, preset, status(id), mark(row,
 * status), refresh(), reopen() }. `state` lives as long as the view: what is typed, unfolded, picked and counted.
 */

const { dateField } = await import(`./larder-tools.js${new URL(import.meta.url).search}`); // 7.45.1
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    less: "Weniger", more: "Mehr", count: "Anzahl", amount: "Menge",
    change: (a, b) => `${a} → ${b}`,
    outcome: { eaten: "Verbraucht", thrown: "🗑 Weggeworfen", never: "✗ War nie da" },
    outcomeTitle: { never: "Falsch gezählt oder nie da gewesen – zählt nicht als Verbrauch" },
    presetLabel: "Was fehlt, ist …",
    preset: { ask: "jedes Mal fragen", eaten: "verbraucht", thrown: "weggeworfen", never: "nie da gewesen" },
    found: "✓ Gefunden", foundMore: "📅 Anderes MHD / Preis", foundNew: "✓ Als eigene Packung", price: "Preis (€)",
    cancel: "Abbrechen", undo: "↩ Rückgängig", undone: "Rückgängig gemacht.", undoFailed: "Geht nicht mehr – inzwischen hat sich etwas geändert.",
    failed: "Das hat nicht geklappt.",
    booked: { eaten: (n, d) => `${n}: ${d} verbraucht.`, thrown: (n, d) => `${n}: ${d} weggeworfen.`, never: (n, d) => `${n}: um ${d} berichtigt.` },
    foundDone: (n, d) => `${n}: ${d} mehr eingetragen.`,
    noDate: "ohne MHD", date: (d) => `MHD ${d}`, expired: (d) => `⚠ MHD ${d}`, dateLabel: "Mindestens haltbar bis", dateChange: "MHD ändern", save: "Speichern", dateDone: (n, d) => `${n}: MHD ${d}.`,
    menu: "Weitere Aktionen", take: "➖ Menge entnehmen", move: "↔ Woanders", gone: "🗑 Weg", open: "Öffnen", weigh: "⚖ Gewicht",
    counted: (n, v) => `${n} von ${v} gezählt`, only: (n) => `Nur ${n} da`, again: "Nochmal prüfen",
    scan: "📷 Scannen", scanTitle: "Fach zählen", scanHint: "Jede Packung einmal scannen – mehrere gleiche einfach mehrmals.", scanDone: "Fertig",
    pick: "☑ Auswählen", pickRow: (n) => `${n} auswählen`, picked: (n) => `↔ ${n} umlagern`, missing: "＋ Fehlt hier",
    moveTitle: (n) => (n === 1 ? "Umlagern" : `${n} Einträge umlagern`), area: "Bereich", noArea: "Kein Bereich", compartment: "Fach", compartmentHint: "z. B. Regal oben", moveGo: "Umlagern", moved: (n, p) => `${n} ${n === 1 ? "Eintrag" : "Einträge"} umgelagert: ${p}.`,
    elsewhereTitle: (n) => `${n} liegt laut Larder woanders`, here: "↔ Hierher umbuchen", also: "＋ Zusätzlich hier eintragen", skip: "Überspringen",
    addTitle: (p) => `Fehlt in ${p}`, addSearch: "Produkt suchen", addNone: "Kein bekanntes Produkt.", addNew: "＋ Neues Produkt anlegen", addPacks: "Packungen", addGo: "Eintragen", addDone: (n) => `${n} eingetragen.`, addPick: "Anderes Produkt",
    takeTitle: "➖ Menge entnehmen", takeNow: (g, f) => `Noch ${g}${f === undefined ? "" : ` (${f} %)`}`, takeAmount: (u) => `Wie viel? (${u})`, takeAfter: (g) => `Danach: ${g}`, takeAll: "Danach leer", takeTooMuch: "Mehr als vorhanden", takeGo: "Entnehmen", takeUnknown: "Die Menge ist nicht bekannt. Trage unter ⚖ Gewicht ein, wie viel in einer vollen Packung ist.",
    startTake: "📋 Inventur starten",
  },
  en: {
    less: "Less", more: "More", count: "Number", amount: "Amount",
    change: (a, b) => `${a} → ${b}`,
    outcome: { eaten: "Used", thrown: "🗑 Thrown away", never: "✗ Never there" },
    outcomeTitle: { never: "Counted wrong or never there – does not count as used" },
    presetLabel: "What is missing was …",
    preset: { ask: "ask each time", eaten: "used", thrown: "thrown away", never: "never there" },
    found: "✓ Found", foundMore: "📅 Other date / price", foundNew: "✓ As a pack of its own", price: "Price",
    cancel: "Cancel", undo: "↩ Undo", undone: "Undone.", undoFailed: "Not possible any more – something has changed since.",
    failed: "That did not work.",
    booked: { eaten: (n, d) => `${n}: ${d} used.`, thrown: (n, d) => `${n}: ${d} thrown away.`, never: (n, d) => `${n}: corrected by ${d}.` },
    foundDone: (n, d) => `${n}: ${d} more entered.`,
    noDate: "no date", date: (d) => `best before ${d}`, expired: (d) => `⚠ best before ${d}`, dateLabel: "Best before", dateChange: "Change the date", save: "Save", dateDone: (n, d) => `${n}: best before ${d}.`,
    menu: "More actions", take: "➖ Take an amount", move: "↔ Elsewhere", gone: "🗑 Gone", open: "Open", weigh: "⚖ Weight",
    counted: (n, v) => `${n} of ${v} counted`, only: (n) => `Only ${n} here`, again: "Check again",
    scan: "📷 Scan", scanTitle: "Count the compartment", scanHint: "Scan every pack once – several of the same several times.", scanDone: "Done",
    pick: "☑ Select", pickRow: (n) => `Select ${n}`, picked: (n) => `↔ Move ${n}`, missing: "＋ Missing here",
    moveTitle: (n) => (n === 1 ? "Move" : `Move ${n} entries`), area: "Area", noArea: "No area", compartment: "Compartment", compartmentHint: "e.g. top shelf", moveGo: "Move", moved: (n, p) => `${n} ${n === 1 ? "entry" : "entries"} moved: ${p}.`,
    elsewhereTitle: (n) => `${n} is somewhere else according to Larder`, here: "↔ Move it here", also: "＋ Add here as well", skip: "Skip",
    addTitle: (p) => `Missing in ${p}`, addSearch: "Search a product", addNone: "No known product.", addNew: "＋ Add a new product", addPacks: "Packs", addGo: "Add", addDone: (n) => `${n} added.`, addPick: "Another product",
    takeTitle: "➖ Take an amount", takeNow: (g, f) => `${g} left${f === undefined ? "" : ` (${f}%)`}`, takeAmount: (u) => `How much? (${u})`, takeAfter: (g) => `Then: ${g}`, takeAll: "Then empty", takeTooMuch: "More than there is", takeGo: "Take", takeUnknown: "The amount is not known. Enter under ⚖ Weight how much a full pack holds.",
    startTake: "📋 Start stocktake",
  },
  fr: {
    less: "Moins", more: "Plus", count: "Nombre", amount: "Quantité",
    change: (a, b) => `${a} → ${b}`,
    outcome: { eaten: "Consommé", thrown: "🗑 Jeté", never: "✗ Jamais là" },
    outcomeTitle: { never: "Mal compté ou jamais là – ne compte pas comme consommé" },
    presetLabel: "Ce qui manque a été …",
    preset: { ask: "demander à chaque fois", eaten: "consommé", thrown: "jeté", never: "jamais là" },
    found: "✓ Trouvé", foundMore: "📅 Autre date / prix", foundNew: "✓ Comme paquet à part", price: "Prix (€)",
    cancel: "Annuler", undo: "↩ Annuler", undone: "Annulé.", undoFailed: "Plus possible – quelque chose a changé entre-temps.",
    failed: "Cela n'a pas marché.",
    booked: { eaten: (n, d) => `${n} : ${d} consommé.`, thrown: (n, d) => `${n} : ${d} jeté.`, never: (n, d) => `${n} : corrigé de ${d}.` },
    foundDone: (n, d) => `${n} : ${d} de plus.`,
    noDate: "sans date", date: (d) => `à consommer avant le ${d}`, expired: (d) => `⚠ périmé le ${d}`, dateLabel: "À consommer avant le", dateChange: "Changer la date", save: "Enregistrer", dateDone: (n, d) => `${n} : jusqu'au ${d}.`,
    menu: "Autres actions", take: "➖ Prendre une quantité", move: "↔ Ailleurs", gone: "🗑 Parti", open: "Ouvrir", weigh: "⚖ Poids",
    counted: (n, v) => `${n} sur ${v} comptés`, only: (n) => `Seulement ${n}`, again: "Vérifier à nouveau",
    scan: "📷 Scanner", scanTitle: "Compter le rangement", scanHint: "Scanne chaque paquet une fois – plusieurs fois s'il y en a plusieurs.", scanDone: "Terminé",
    pick: "☑ Sélectionner", pickRow: (n) => `Sélectionner ${n}`, picked: (n) => `↔ Déplacer ${n}`, missing: "＋ Manque ici",
    moveTitle: (n) => (n === 1 ? "Déplacer" : `Déplacer ${n} entrées`), area: "Pièce", noArea: "Aucune pièce", compartment: "Rangement", compartmentHint: "p. ex. étagère du haut", moveGo: "Déplacer", moved: (n, p) => `${n} ${n === 1 ? "entrée déplacée" : "entrées déplacées"} : ${p}.`,
    elsewhereTitle: (n) => `Selon Larder, ${n} est ailleurs`, here: "↔ Déplacer ici", also: "＋ Ajouter aussi ici", skip: "Passer",
    addTitle: (p) => `Manque dans ${p}`, addSearch: "Chercher un produit", addNone: "Aucun produit connu.", addNew: "＋ Nouveau produit", addPacks: "Paquets", addGo: "Ajouter", addDone: (n) => `${n} ajouté.`, addPick: "Autre produit",
    takeTitle: "➖ Prendre une quantité", takeNow: (g, f) => `Reste ${g}${f === undefined ? "" : ` (${f} %)`}`, takeAmount: (u) => `Combien ? (${u})`, takeAfter: (g) => `Ensuite : ${g}`, takeAll: "Ensuite vide", takeTooMuch: "Plus que disponible", takeGo: "Prendre", takeUnknown: "La quantité n'est pas connue. Indique sous ⚖ Poids ce que contient un paquet plein.",
    startTake: "📋 Démarrer l'inventaire",
  },
  nl: {
    less: "Minder", more: "Meer", count: "Aantal", amount: "Hoeveelheid",
    change: (a, b) => `${a} → ${b}`,
    outcome: { eaten: "Opgemaakt", thrown: "🗑 Weggegooid", never: "✗ Was er nooit" },
    outcomeTitle: { never: "Verkeerd geteld of nooit geweest – telt niet als verbruik" },
    presetLabel: "Wat ontbreekt, is …",
    preset: { ask: "elke keer vragen", eaten: "opgemaakt", thrown: "weggegooid", never: "er nooit geweest" },
    found: "✓ Gevonden", foundMore: "📅 Andere datum / prijs", foundNew: "✓ Als eigen pak", price: "Prijs (€)",
    cancel: "Annuleren", undo: "↩ Ongedaan maken", undone: "Ongedaan gemaakt.", undoFailed: "Kan niet meer – er is intussen iets veranderd.",
    failed: "Dat lukte niet.",
    booked: { eaten: (n, d) => `${n}: ${d} opgemaakt.`, thrown: (n, d) => `${n}: ${d} weggegooid.`, never: (n, d) => `${n}: met ${d} gecorrigeerd.` },
    foundDone: (n, d) => `${n}: ${d} meer ingevoerd.`,
    noDate: "geen datum", date: (d) => `houdbaar tot ${d}`, expired: (d) => `⚠ houdbaar tot ${d}`, dateLabel: "Houdbaar tot", dateChange: "Datum wijzigen", save: "Opslaan", dateDone: (n, d) => `${n}: houdbaar tot ${d}.`,
    menu: "Meer acties", take: "➖ Hoeveelheid nemen", move: "↔ Ergens anders", gone: "🗑 Weg", open: "Openen", weigh: "⚖ Gewicht",
    counted: (n, v) => `${n} van ${v} geteld`, only: (n) => `Maar ${n} hier`, again: "Opnieuw controleren",
    scan: "📷 Scannen", scanTitle: "Vak tellen", scanHint: "Scan elk pak één keer – meerdere gelijke gewoon meerdere keren.", scanDone: "Klaar",
    pick: "☑ Kiezen", pickRow: (n) => `${n} kiezen`, picked: (n) => `↔ ${n} verplaatsen`, missing: "＋ Ontbreekt hier",
    moveTitle: (n) => (n === 1 ? "Verplaatsen" : `${n} items verplaatsen`), area: "Ruimte", noArea: "Geen ruimte", compartment: "Vak", compartmentHint: "bijv. bovenste plank", moveGo: "Verplaatsen", moved: (n, p) => `${n} ${n === 1 ? "item" : "items"} verplaatst: ${p}.`,
    elsewhereTitle: (n) => `${n} ligt volgens Larder ergens anders`, here: "↔ Hierheen verplaatsen", also: "＋ Hier extra invoeren", skip: "Overslaan",
    addTitle: (p) => `Ontbreekt in ${p}`, addSearch: "Product zoeken", addNone: "Geen bekend product.", addNew: "＋ Nieuw product", addPacks: "Pakken", addGo: "Invoeren", addDone: (n) => `${n} ingevoerd.`, addPick: "Ander product",
    takeTitle: "➖ Hoeveelheid nemen", takeNow: (g, f) => `Nog ${g}${f === undefined ? "" : ` (${f}%)`}`, takeAmount: (u) => `Hoeveel? (${u})`, takeAfter: (g) => `Daarna: ${g}`, takeAll: "Daarna leeg", takeTooMuch: "Meer dan er is", takeGo: "Nemen", takeUnknown: "De hoeveelheid is niet bekend. Vul onder ⚖ Gewicht in hoeveel er in een vol pak zit.",
    startTake: "📋 Inventaris starten",
  },
};

export function shelfTexts(hass) {
  return pickLang(TEXT, hass);
}

const PACKS = ["pack", "household", "medicine"];
export const newShelfState = () => ({ pending: new Map(), more: null, date: null, extra: null, picked: null, counted: new Map(), questions: [], preset: "ask" });

export function installShelf(Dashboard, { el, isAdmin, listAreas, scopeOfKind, isLeisureArea, DOMAIN, attachCompartmentChips, knownCompartments, rememberCompartment, iconOf, rowsAtPlace }) {
  const proto = Dashboard.prototype;
  const button = (cls, text, onClick, role = null, label = null) => {
    const b = el("button", cls, text);
    b.type = "button";
    if (onClick) b.addEventListener("click", onClick);
    if (role) b.dataset.role = role;
    if (label) {
      b.title = label;
      b.setAttribute("aria-label", label);
    }
    return b;
  };
  const field = (label, control) => {
    const wrap = el("label", "", label);
    wrap.append(control);
    return wrap;
  };
  const input = (type, role, label, value = "") => {
    const i = el("input");
    i.type = type;
    i.dataset.role = role;
    i.setAttribute("aria-label", label);
    i.value = value;
    return i;
  };
  const number = (text) => {
    const n = parseFloat(String(text).replace(",", "."));
    return Number.isFinite(n) ? n : null;
  };
  const lang = (hass) => String((hass && hass.language) || "en");
  const plain = (n, hass) => Number(n).toLocaleString(lang(hass), { maximumFractionDigits: 1, useGrouping: false });
  const fmt = (hass, iso) => {
    const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(lang(hass), { day: "2-digit", month: "2-digit", year: "numeric" });
  };
  const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const valid = (state) => !!state && !["unknown", "unavailable", ""].includes(state.state);

  /** What an entry holds: { value, unit, step, left } – pieces, or g / ml; `left`: the rest of an opened pack. */
  proto.shelfAmount = function shelfAmount(row) {
    const states = this._hass.states || {};
    const e = row.dev.entities;
    const attrs = (states[e.text] || {}).attributes || {};
    const unit = (states[e.select] || {}).state;
    const n = valid(states[e.number]) ? Number(states[e.number].state) || 0 : 0;
    if (["grams", "milliliters"].includes(unit)) return n > 0 ? { value: n, unit: unit === "grams" ? "g" : "ml", step: 10, left: false } : null;
    if (PACKS.includes(row.kind)) {
      if (n <= 1 && row.opened && Number(attrs.left_grams) > 0) return { value: Number(attrs.left_grams), unit: /\d\s*(ml|cl|l)\b/i.test(attrs.package || "") ? "ml" : "g", step: 10, left: true };
      return { value: Math.max(1, n), unit: "", step: Math.max(1, Number(attrs.take_step) || 1), left: false };
    }
    return n > 0 ? { value: n, unit: "", step: 1, left: false } : null;
  };
  const withUnit = (n, amount, hass) => `${plain(n, hass)}${amount.unit ? ` ${amount.unit}` : ""}`;

  /** The booking of the commands in shelf.py: message with undo, then the view again. */
  proto._shelfBook = async function _shelfBook(type, msg, message, actions = []) {
    const hass = this._hass;
    const t = shelfTexts(hass);
    let res;
    try {
      // 7.26 (#463): inside a stocktake it belongs to its summary
      const take = this._view === "stocktake" && this._take && this._take.started ? this._take.id : null;
      res = (await hass.callWS({ type: `${DOMAIN}/${type}`, ...msg, ...(take ? { stocktake: take } : {}) })) || {};
    } catch (err) {
      this.showNotice((err && err.message) || t.failed);
      return null;
    }
    const undo = res.undo_id
      ? [{
          label: t.undo, role: "shelf-undo", run: async () => {
            try {
              await this._hass.callWS({ type: `${DOMAIN}/shelf_undo`, undo_id: res.undo_id });
              this.showNotice(t.undone);
            } catch {
              this.showNotice(t.undoFailed);
            }
            if (this._shelfCtx) setTimeout(() => this._shelfCtx && this._shelfCtx.refresh(), 300);
          },
        }]
      : [];
    if (message) this.showNotice(message, [...undo, ...actions]);
    return res;
  };

  proto._shelfSet = async function _shelfSet(row, ctx, amount, value, outcome, more = {}) {
    const t = shelfTexts(this._hass);
    const diff = withUnit(Math.abs(value - amount.value), amount, this._hass);
    const less = value < amount.value;
    const why = less && outcome !== "never" && ctx.mode === "place" && this.whyActions ? this.whyActions(row.content, outcome, row.id) : [];
    const res = await this._shelfBook(
      "shelf_set",
      { device_id: row.id, amount: value, ...(amount.left ? { left: true } : {}), ...(less ? { outcome } : more) },
      less ? t.booked[outcome](row.content, diff) : t.foundDone(row.content, diff),
      why,
    );
    if (!res) return;
    ctx.state.pending.delete(row.id);
    ctx.state.counted.delete(row.id);
    ctx.state.extra = ctx.state.more = null;
    if (res.new_device_id) ctx.mark({ ...row, id: res.new_device_id }, "changed");
    ctx.mark(row, value <= 0 ? "gone" : "changed");
    ctx.later();
  };

  /** One entry. `cls`: the row class of the view. */
  proto.shelfRow = function shelfRow(row, ctx, cls) {
    const hass = this._hass;
    const t = shelfTexts(hass);
    const { state } = ctx;
    const status = ctx.status(row.id);
    const amount = this.shelfAmount(row);
    const line = el("div", `shelfrow ${cls}${status ? ` ${status}` : ""}`);
    line.dataset.id = row.id;
    const over = ["gone", "moved"].includes(status);
    const mayMove = row.kind !== "voucher" && (row.kind !== "container" || isAdmin(hass));
    if (state.picked && !over && mayMove) {
      const pick = input("checkbox", "shelf-pick", t.pickRow(row.content));
      pick.checked = state.picked.has(row.id);
      pick.addEventListener("change", () => {
        if (pick.checked) state.picked.add(row.id);
        else state.picked.delete(row.id);
        ctx.refresh();
      });
      line.append(pick);
    }
    const best = (hass.states || {})[row.dev.entities.date];
    const iso = valid(best) ? String(best.state).slice(0, 10) : null;
    const text = el("span", "text");
    const sub = el("span", "sub", [row.opened || row.openedRest ? "🔓" : null, row.name, row.compartment && !ctx.compartment ? row.compartment : null].filter(Boolean).join(" · "));
    if (best && !over && (iso || (!row.leisure && row.kind !== "household"))) {
      const late = iso && iso < today();
      const date = button(`link date${late ? " expired" : ""}`, iso ? (late ? t.expired : t.date)(fmt(hass, iso)) : t.noDate, () => {
        state.date = state.date === row.id ? null : row.id;
        ctx.refresh();
      }, "shelf-date", t.dateChange);
      date.removeAttribute("aria-label"); // the date itself is read out
      sub.append(" · ", date);
    }
    text.append(el("span", "name", row.content), sub);
    line.append(el("span", "ico", iconOf(row)), text);
    const acts = el("span", "acts");
    line.append(acts);
    if (over) {
      acts.append(el("span", "state", ctx.statusText(status, row.id)));
      return line;
    }
    if (status === "ok") {
      acts.append(button("state", ctx.statusText(status, row.id), () => ctx.mark(row, null), "shelf-again", `${ctx.statusText(status, row.id)} – ${t.again}`));
      return line;
    }
    const pending = state.pending.has(row.id) ? state.pending.get(row.id) : null;
    const set = (value) => {
      const n = Math.max(0, Math.min(99999, amount.unit ? Math.round(value * 10) / 10 : Math.round(value)));
      if (n === amount.value) state.pending.delete(row.id);
      else state.pending.set(row.id, n);
      state.extra = null;
      ctx.refresh();
    };
    const count = state.counted.get(row.id);
    if (amount) {
      const now = pending === null ? amount.value : pending;
      const stepper = el("span", "stepper");
      stepper.setAttribute("role", "group");
      stepper.setAttribute("aria-label", `${amount.unit ? t.amount : t.count}: ${row.content}`);
      const less = button("", amount.step > 1 && !amount.unit ? `−${amount.step}` : "−", () => set(now - amount.step), "shelf-less", t.less);
      less.disabled = now <= 0;
      const value = input("number", "take-count", amount.unit ? t.amount : t.count, String(now));
      value.min = "0";
      value.inputMode = amount.unit ? "decimal" : "numeric";
      value.step = amount.unit ? "any" : "1";
      value.addEventListener("change", () => set(number(value.value) ?? amount.value));
      const more = button("", "＋", () => set(now + (amount.unit ? amount.step : 1)), "shelf-more", t.more);
      stepper.append(less, value, ...(amount.unit ? [el("span", "unit", amount.unit)] : []), more);
      acts.append(stepper);
    }
    if (status === "changed") acts.append(el("span", "state", ctx.statusText(status, row.id)));
    else if (ctx.mode === "take" && pending === null) acts.append(button("primary", "✓", () => ctx.mark(row, "ok"), "take-ok", ctx.okLabel));
    const unfolded = state.more === row.id;
    const menu = button("", "⋯", () => {
      state.more = unfolded ? null : row.id;
      ctx.refresh();
    }, "shelf-menu", t.menu);
    menu.setAttribute("aria-expanded", String(unfolded));
    acts.append(menu);

    if (count !== undefined && amount && pending === null) {
      const box = el("div", "shelfmore");
      box.append(el("span", "state", t.counted(count, amount.value)));
      if (count < amount.value) box.append(button("", t.only(count), () => set(count), "shelf-only"));
      line.append(box);
    }
    if (pending !== null && amount) line.append(this._shelfAsk(row, ctx, amount, pending));
    if (state.date === row.id) line.append(this._shelfDate(row, ctx, iso));
    if (unfolded) {
      const box = el("div", "shelfmore");
      box.dataset.role = "shelf-actions";
      const attrs = ((hass.states || {})[row.dev.entities.text] || {}).attributes || {};
      if (amount && (amount.unit || Number(attrs.net_grams) > 0)) box.append(button("", t.take, () => this.openTakeAmount(row.id, () => ctx.reopen()), "shelf-take"));
      if (mayMove) {
        box.append(button("", t.move, () => this.openShelfMove([row], ctx), "take-elsewhere"));
      }
      if (this.openWeightDialog && row.kind !== "voucher") box.append(button("", t.weigh, () => this.openWeightDialog(row.id), "shelf-weigh"));
      if (this.labelPrintOn && this.labelPrintOn() && row.kind !== "voucher") box.append(button("", this.labelEntryText(), () => this.printLabel(row.id), "shelf-label")); // 7.44 (#268)
      box.append(
        button("", t.open, () => {
          this._closeDialog();
          if (this._view !== "containers") this.setView("containers");
          this.openContainer(row);
        }, "place-open"),
        button("", t.gone, () => {
          state.pending.set(row.id, 0);
          state.more = null;
          ctx.refresh();
        }, "take-gone"),
      );
      line.append(box);
    }
    if (!amount && pending === 0) line.append(this._shelfAsk(row, ctx, { value: 1, unit: "", left: false }, 0));
    return line;
  };

  /** "4 → 2": why less, or: found more. */
  proto._shelfAsk = function _shelfAsk(row, ctx, amount, value) {
    const hass = this._hass;
    const t = shelfTexts(hass);
    const { state } = ctx;
    const box = el("div", "shelfmore ask");
    box.dataset.role = "shelf-ask";
    box.append(el("span", "change", t.change(withUnit(amount.value, amount, hass), withUnit(value, amount, hass))));
    const cancel = button("", "✕", () => {
      state.pending.delete(row.id);
      state.counted.delete(row.id);
      state.extra = null;
      ctx.refresh();
    }, "shelf-cancel", t.cancel);
    const book = (outcome, more) => (ev) => {
      for (const b of box.querySelectorAll("button")) b.disabled = true;
      this._shelfSet(row, ctx, amount, value, outcome, more ? more() : {}).finally(() => {
        for (const b of box.querySelectorAll("button")) b.disabled = false;
      });
      ev.stopPropagation();
    };
    if (value < amount.value) {
      const preset = ctx.mode === "take" && state.preset !== "ask" ? state.preset : null;
      for (const outcome of preset ? [preset] : ["eaten", "thrown", "never"]) {
        box.append(button(outcome === (preset || "eaten") ? "primary" : "", t.outcome[outcome], book(outcome), `take-${outcome}`, t.outcomeTitle[outcome] || null));
      }
      box.append(cancel);
      return box;
    }
    const split = PACKS.includes(row.kind) && !amount.unit;
    if (split && state.extra === row.id) {
      const fields = el("div", "shelffields");
      let date = null;
      if (row.kind !== "household" && !isLeisureArea(row.areaId)) {
        date = input("date", "shelf-new-date", t.dateLabel);
        fields.append(dateField(date, t.dateLabel));
        const photo = this._datePhotoButton ? this._datePhotoButton(date) : null;
        if (photo) fields.append(photo);
      }
      const price = input("text", "shelf-new-price", t.price);
      price.inputMode = "decimal";
      price.placeholder = t.price;
      fields.append(price);
      box.append(fields, button("primary", t.foundNew, book(null, () => ({ ...(date && date.value ? { best_before: date.value } : {}), ...(number(price.value) ? { price: number(price.value) } : {}) })), "shelf-found"), cancel);
      return box;
    }
    box.append(button("primary", t.found, book(null), "shelf-found"));
    if (split) box.append(button("", t.foundMore, () => {
      state.extra = row.id;
      ctx.refresh();
    }, "shelf-found-more"));
    box.append(cancel);
    return box;
  };

  proto._shelfDate = function _shelfDate(row, ctx, iso) {
    const hass = this._hass;
    const t = shelfTexts(hass);
    const box = el("div", "shelfmore");
    const date = input("date", "shelf-date-input", t.dateLabel, iso || "");
    const photo = this._datePhotoButton ? this._datePhotoButton(date) : null;
    box.append(dateField(date, t.dateLabel), ...(photo ? [photo] : []), button("primary", t.save, async () => {
      if (!date.value) return;
      try {
        await hass.callService("date", "set_value", { entity_id: row.dev.entities.date, date: date.value });
      } catch (err) {
        this.showNotice((err && err.message) || t.failed);
        return;
      }
      ctx.state.date = null;
      this.showNotice(t.dateDone(row.content, fmt(hass, date.value)));
      ctx.later();
    }, "shelf-date-save"), button("", "✕", () => {
      ctx.state.date = null;
      ctx.refresh();
    }, null, t.cancel));
    return box;
  };

  /** Scan · select · missing here (above the list), and what to do with the picked ones. */
  proto.shelfTools = function shelfTools(rows, ctx) {
    const t = shelfTexts(this._hass);
    const { state } = ctx;
    const bar = el("div", "shelftools");
    if (state.picked) {
      const chosen = rows.filter((r) => state.picked.has(r.id));
      const go = button("primary", t.picked(chosen.length), () => this.openShelfMove(chosen, ctx), "shelf-move");
      go.disabled = !chosen.length;
      bar.append(go, button("", t.cancel, () => {
        state.picked = null;
        ctx.refresh();
      }, "shelf-pick-cancel"));
      return bar;
    }
    if (this._classic._hasBarcodeScanner && this._classic._hasBarcodeScanner()) bar.append(button("", t.scan, () => this.shelfScanSeries(ctx), "take-scan"));
    if (rows.length > 1) bar.append(button("", t.pick, () => {
      state.picked = new Set();
      ctx.refresh();
    }, "shelf-select"));
    bar.append(button("", t.missing, () => this.openShelfAdd(ctx), "take-add"));
    return bar;
  };

  proto.shelfPreset = function shelfPreset(state) {
    const t = shelfTexts(this._hass);
    const select = el("select");
    select.dataset.f = "take-preset";
    for (const key of ["ask", "eaten", "thrown", "never"]) {
      const o = el("option", "", t.preset[key]);
      o.value = key;
      select.append(o);
    }
    select.value = state.preset;
    select.addEventListener("change", () => {
      state.preset = select.value;
      if (this._shelfCtx) this._shelfCtx.refresh();
    });
    const line = field(t.presetLabel, select);
    line.className = "presetline";
    return line;
  };

  const placeFields = (self, areaId, compartment) => {
    const hass = self._hass;
    const t = shelfTexts(hass);
    const area = el("select");
    area.dataset.f = "area";
    for (const a of [{ id: "", name: t.noArea }, ...listAreas(hass, self._classic.larderLabel, areaId || null, null)]) {
      const o = el("option", "", a.name);
      o.value = a.id;
      area.append(o);
    }
    area.value = areaId || "";
    const comp = input("text", "shelf-compartment", t.compartment, compartment || "");
    comp.dataset.f = "compartment";
    comp.maxLength = 60;
    comp.placeholder = t.compartmentHint;
    return { area, comp, chips: () => area.addEventListener("change", attachCompartmentChips(comp, () => knownCompartments(hass, self._classic._devices, area.value), () => {})) };
  };
  const show = (self, parts, submit = null) => {
    self._form.replaceChildren(...parts);
    self._submit = submit;
    self._overlay.hidden = false;
  };
  const foot = (...buttons) => {
    const row = el("div", "buttons");
    row.append(...buttons);
    return row;
  };
  const submitButton = (text) => {
    const b = el("button", "submit", text);
    b.type = "submit";
    return b;
  };

  /** #456: the picked entries (or a part of each) to another place, one booking. */
  proto.openShelfMove = function openShelfMove(rows, ctx) {
    const hass = this._hass;
    const t = shelfTexts(hass);
    const { area, comp, chips } = placeFields(this, ctx.areaId, "");
    const list = el("div", "codelist placelist");
    const counts = new Map();
    for (const row of rows) {
      const line = el("div", "coderow");
      line.append(el("span", "ico", iconOf(row)), el("span", "text name", row.content));
      const amount = this.shelfAmount(row);
      if (PACKS.includes(row.kind) && amount && !amount.unit && amount.value > 1) {
        const n = input("number", "shelf-move-count", `${t.count}: ${row.content}`, String(amount.value));
        n.min = "1";
        n.max = String(amount.value);
        n.inputMode = "numeric";
        counts.set(row.id, n);
        line.append(n, el("span", "sub", `/ ${amount.value}`));
      }
      list.append(line);
    }
    const back = () => ctx.reopen();
    const submit = submitButton(t.moveGo);
    show(this, [el("h2", "", t.moveTitle(rows.length)), list, field(t.area, area), field(t.compartment, comp), foot(button("cancel", t.cancel, back), submit)], async () => {
      const raw = rows.filter((r) => this.confirmRefreeze && this.isFreezerArea && this.isFreezerArea(area.value) && !this.confirmRefreeze(r));
      if (raw.length) return;
      submit.disabled = true;
      const place = this._placeName(area.value, comp.value.trim());
      const items = rows.map((r) => ({ device_id: r.id, ...(counts.has(r.id) ? { count: Math.max(1, Math.round(number(counts.get(r.id).value) || 1)) } : {}) }));
      const res = await this._shelfBook("shelf_move", { items, area_id: area.value || null, compartment: comp.value.trim() }, t.moved(rows.length, place));
      submit.disabled = false;
      if (!res) return;
      rememberCompartment(area.value, comp.value);
      ctx.state.picked = null;
      for (const r of rows) {
        const n = counts.get(r.id);
        ctx.mark(r, n && Number(n.value) < Number(n.max) ? "changed" : "moved");
      }
      this._closeDialog();
      ctx.later(true);
    });
    chips();
  };

  /** #455: something that lies here but is not in the list: a known product, or a new one. */
  proto.openShelfAdd = function openShelfAdd(ctx, chosen = null) {
    const hass = this._hass;
    const t = shelfTexts(hass);
    const title = el("h2", "", t.addTitle(this._placeName(ctx.areaId, ctx.compartment)));
    const cancel = button("cancel", t.cancel, () => ctx.next());
    const create = (content, product = null, kind = "pack") => {
      this.openItemsDialog(isLeisureArea(ctx.areaId) ? "pack" : kind, { area_id: ctx.areaId, compartment: ctx.compartment, rows: content || product ? [{ content: content || "", quantity: 1, ...(product ? { product } : {}) }] : [], ...(isLeisureArea(ctx.areaId) ? { leisure: true } : {}) });
    };
    if (chosen && !chosen.known) {
      create(chosen.content, chosen.product, chosen.kind);
      return;
    }
    if (chosen) {
      const packs = input("number", "shelf-add-packs", t.addPacks, String(chosen.packs || 1));
      packs.min = "1";
      packs.max = "99";
      packs.inputMode = "numeric";
      const price = input("text", "shelf-add-price", t.price);
      price.inputMode = "decimal";
      const parts = [title, el("p", "nfcitem", chosen.content), field(t.addPacks, packs)];
      let date = null;
      if (chosen.kind !== "household" && !isLeisureArea(ctx.areaId)) {
        date = input("date", "shelf-add-date", t.dateLabel);
        const wrap = field(t.dateLabel, date);
        parts.push(wrap);
        const photo = this._datePhotoButton ? this._datePhotoButton(date) : null;
        if (photo) parts.push(photo);
      }
      const submit = submitButton(t.addGo);
      parts.push(field(t.price, price), foot(cancel, button("", t.addPick, () => this.openShelfAdd(ctx)), submit));
      show(this, parts, async () => {
        submit.disabled = true;
        const res = await this._shelfBook("shelf_add", {
          content: chosen.content, packs: Math.max(1, Math.round(number(packs.value) || 1)), area_id: ctx.areaId || null, compartment: ctx.compartment,
          ...(date && date.value ? { best_before: date.value } : {}), ...(number(price.value) ? { price: number(price.value) } : {}),
        }, t.addDone(chosen.content));
        submit.disabled = false;
        if (!res) return;
        if (res.device_id) ctx.mark({ id: res.device_id }, "changed");
        ctx.next();
        ctx.later();
      });
      return;
    }
    const search = input("search", "shelf-search", t.addSearch);
    search.placeholder = t.addSearch;
    const list = el("div", "codelist placelist");
    const names = new Map();
    for (const r of this._rows()) if (r.content && PACKS.includes(r.kind) && !names.has(r.content.toLowerCase())) names.set(r.content.toLowerCase(), r);
    const fresh = button("", t.addNew, () => create(search.value.trim()), "shelf-add-new");
    const fill = () => {
      const q = search.value.trim().toLowerCase();
      const found = [...names.entries()].filter(([k]) => q.split(/\s+/).every((w) => k.includes(w))).map(([, r]) => r).sort((a, b) => a.content.localeCompare(b.content)).slice(0, 8);
      list.replaceChildren(...(found.length ? found.map((r) => button("shelfhit", `${iconOf(r)} ${r.content}`, () => this.openShelfAdd(ctx, { content: r.content, kind: r.kind, known: true }), "shelf-hit")) : [el("p", "hint", t.addNone)]));
    };
    search.addEventListener("input", fill);
    fill();
    show(this, [title, search, list, fresh, foot(cancel)]);
    search.focus();
  };

  // ---------- Counting by scanning (#457, #458) ----------

  /** The scanner stays open; what needs an answer is asked one after the other when it is closed. */
  proto.shelfScanSeries = function shelfScanSeries(ctx) {
    const t = shelfTexts(this._hass);
    const next = () => ctx.next();
    ctx.state.scanning = true;
    const started = this._classic.scanBarcodeSeries(
      (code) => this.shelfScan(code, ctx),
      () => {
        ctx.state.scanning = false;
        next();
      },
      { title: t.scanTitle, description: t.scanHint, alternative_option_label: t.scanDone },
    );
    if (!started) ctx.state.scanning = false;
  };

  /** One code: counts, ticks off or remembers a question; returns the short message for the scanner. */
  proto.shelfScan = async function shelfScan(code, ctx) {
    const hass = this._hass;
    const t = shelfTexts(hass);
    code = String(code || "").trim();
    const rows = () => rowsAtPlace(this._rows(), ctx.areaId, ctx.compartment);
    const ask = (question) => {
      ctx.state.questions.push(question);
      if (!ctx.state.scanning) ctx.next();
      return question.title;
    };
    let res = null;
    try {
      res = await hass.callWS({ type: `${DOMAIN}/resolve_code`, code });
    } catch {
      res = null;
    }
    if (res && res.device_id) {
      const here = rows().find((r) => r.id === res.device_id);
      if (here) {
        ctx.mark(here, "ok");
        return `✓ ${here.content}`;
      }
      const there = this._rows().find((r) => r.id === res.device_id);
      if (!there || !there.content || (there.kind === "container" && !isAdmin(hass))) {
        const note = ctx.notHere(there);
        this.showNotice(note);
        return note;
      }
      return ask({ title: t.elsewhereTitle(there.content), content: there.content, rows: [there] });
    }
    if (code.replace(/\D/g, "").length < 8) {
      this.showNotice(ctx.notHere(null));
      return ctx.notHere(null);
    }
    let found = null;
    try {
      found = await hass.callWS({ type: `${DOMAIN}/stock_code`, code });
    } catch {
      found = null;
    }
    const ids = new Map(((found && found.entries) || []).map((e) => [e.device_id, e]));
    const here = rows().filter((r) => ids.has(r.id)).sort((a, b) => (a.days ?? 99999) - (b.days ?? 99999));
    if (here.length) return this._shelfCount(here, ctx);
    if (ids.size) {
      const all = this._rows().filter((r) => ids.has(r.id));
      const content = (found.known && found.known.content) || (all[0] || {}).content || found.name || code;
      return ask({ title: t.elsewhereTitle(content), content, kind: (found.known || {}).kind, rows: all });
    }
    const digits = String((found && found.code) || code).replace(/\D/g, "");
    const name = (found && found.name) || "";
    return ask({ title: name || digits, create: { content: name, kind: found && found.product_type && found.product_type !== "food" && !found.leisure ? "household" : "pack", product: { ...((found && found.product) || {}), ean: digits } } });
  };

  /** #457: three scans are three pieces (a pack of several pieces: all of them). */
  proto._shelfCount = function _shelfCount(here, ctx) {
    const t = shelfTexts(this._hass);
    const { state } = ctx;
    const room = here.find((r) => {
      const amount = this.shelfAmount(r);
      return ctx.status(r.id) !== "ok" && (!amount || amount.unit || (state.counted.get(r.id) || 0) < amount.value);
    });
    const row = room || here[here.length - 1];
    const amount = this.shelfAmount(row);
    if (!amount || amount.unit) {
      ctx.mark(row, "ok");
      return `✓ ${row.content}`;
    }
    const attrs = ((this._hass.states || {})[row.dev.entities.text] || {}).attributes || {};
    // nothing left to count: a mark set by hand counts as all of them
    const before = state.counted.has(row.id) ? state.counted.get(row.id) : ctx.status(row.id) === "ok" ? amount.value : 0;
    const n = before + Math.max(1, Number(attrs.pack_size) || 1);
    state.counted.set(row.id, n);
    if (n > amount.value) state.pending.set(row.id, n);
    else state.pending.delete(row.id);
    ctx.mark(row, n === amount.value ? "ok" : null);
    return `${row.content}: ${t.counted(n, amount.value)}`;
  };

  /** The next open question of the scanner, else back to the view. */
  proto.shelfNext = function shelfNext(ctx) {
    const question = ctx.state.questions.shift();
    if (!question) {
      ctx.reopen();
      return;
    }
    if (question.create) {
      this.openShelfAdd(ctx, question.create);
      return;
    }
    const hass = this._hass;
    const t = shelfTexts(hass);
    const list = el("div", "codelist");
    for (const row of question.rows) {
      const amount = this.shelfAmount(row);
      const line = el("div", "coderow");
      line.append(el("span", "text", [this._placeName(row.areaId, row.compartment), amount ? withUnit(amount.value, amount, hass) : null].filter(Boolean).join(" · ")));
      let count = null;
      const acts = el("div", "codeactions");
      if (PACKS.includes(row.kind) && amount && !amount.unit && amount.value > 1) {
        count = input("number", "shelf-here-count", t.count, "1");
        count.min = "1";
        count.max = String(amount.value);
        count.inputMode = "numeric";
        acts.append(count);
      }
      acts.append(button("primary", t.here, async () => {
        const n = count ? Math.max(1, Math.min(amount.value, Math.round(number(count.value) || 1))) : null;
        const res = await this._shelfBook("shelf_move", { items: [{ device_id: row.id, ...(n ? { count: n } : {}) }], area_id: ctx.areaId || null, compartment: ctx.compartment }, t.moved(1, this._placeName(ctx.areaId, ctx.compartment)));
        if (!res) return;
        for (const id of res.device_ids || []) if (id) ctx.mark({ id }, "changed");
        ctx.next();
        ctx.later();
      }, "shelf-here"));
      line.append(acts);
      list.append(line);
    }
    const also = button("", t.also, () => this.openShelfAdd(ctx, { content: question.content, kind: question.kind || (question.rows[0] || {}).kind, known: true }), "shelf-also");
    show(this, [el("h2", "", question.title), list, foot(button("cancel", t.skip, () => ctx.next()), ...(question.rows.some((r) => PACKS.includes(r.kind)) ? [also] : []))]);
  };

  // ---------- ➖ Take an amount (#470) ----------

  proto.openTakeAmount = async function openTakeAmount(deviceId, after = null) {
    const hass = this._hass;
    const t = shelfTexts(hass);
    let info;
    try {
      info = await hass.callWS({ type: `${DOMAIN}/pack_weight_info`, device_id: deviceId });
    } catch {
      this.showNotice(t.failed);
      return;
    }
    const row = this._rows().find((r) => r.id === deviceId);
    const amount = row ? this.shelfAmount(row) : null;
    const unit = (amount && amount.unit) || (/\d\s*(ml|cl|l)\b/i.test((((hass.states || {})[row ? row.dev.entities.text : ""] || {}).attributes || {}).package || "") ? "ml" : "g");
    const have = info.left_grams ?? (amount && amount.unit ? amount.value : info.net_grams);
    const back = () => (after ? after() : this._closeDialog());
    const say = (n) => withUnit(n, { unit }, hass);
    const parts = [el("h2", "", t.takeTitle), el("p", "nfcitem", info.product || (row && row.content) || "")];
    if (!have) {
      show(this, [...parts, el("p", "hint", t.takeUnknown), foot(button("cancel", t.cancel, back), button("submit", t.weigh, () => this.openWeightDialog(deviceId), "shelf-weigh"))]);
      return;
    }
    const field_ = input("text", "take-amount", t.takeAmount(unit));
    field_.inputMode = "decimal";
    const then = el("p", "hint");
    then.dataset.role = "take-after";
    then.setAttribute("role", "status");
    const submit = submitButton(t.takeGo);
    const thrown = button("", t.outcome.thrown, () => book("thrown"), "take-amount-thrown");
    const single = !amount || amount.unit || amount.value <= 1; // several packs: the next one is opened
    const update = () => {
      const n = number(field_.value);
      const rest = n === null ? null : Math.round((have - n) * 10) / 10;
      then.textContent = rest === null || n <= 0 ? "" : rest > 0 ? t.takeAfter(say(rest)) : rest === 0 ? t.takeAll : single ? t.takeTooMuch : "";
      submit.disabled = thrown.disabled = !(n > 0) || (single && rest < 0);
    };
    const chips = el("div", "chips");
    for (const n of [5, 10, 25, 50, 100, 250].filter((x) => x < have).slice(-5)) {
      chips.append(button("chip", say(n), () => {
        field_.value = String(n);
        update();
      }, "take-chip"));
    }
    const book = async (outcome) => {
      const n = number(field_.value);
      if (!(n > 0)) return;
      submit.disabled = thrown.disabled = true;
      const name = info.product || (row && row.content) || "";
      const res = await this._shelfBook("shelf_take", { device_id: deviceId, amount: n, outcome }, t.booked[outcome](name, say(n)));
      update();
      if (!res) return;
      if (after) setTimeout(after, 300);
      else this._closeDialog();
    };
    field_.addEventListener("input", update);
    show(this, [...parts, el("p", "lead", t.takeNow(say(have), info.fill_level)), chips, field(t.takeAmount(unit), field_), then, foot(button("cancel", t.cancel, back), thrown, submit)], () => book("eaten"));
    update();
    field_.focus();
  };
}
