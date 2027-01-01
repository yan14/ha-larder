/**
 * Larder dashboard: batch cooking and planning – container sizes, free containers, batch cooking (splitting one
 * dish over several containers) and the week plan suggestion from containers that expire soon.
 *
 * `installCook` attaches the methods to the dashboard class (like larder-dashboard-items.js).
 */


/** 6.0: texts in the user's language; French and Dutch fall back to English for anything missing. */
const { button, field } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    batchStepDish: "1. Gericht und Menge",
    batchContainersStep: "2. Leere Behälter wählen",
    batchSizesHead: "3. Größe der variablen Behälter",
    // 6.8 (#214): say what is free
    free: (list) => `Leere Behälter: ${list}`,
    freeNone: "Leere Behälter: keine",
    sizesTitle: "Behältergrößen",
    // 6.9 (#228): with an example
    sizesIntro: "Hat ein Behälter immer dieselbe Größe (z. B. 1 l), stellst du sie auf seiner Karte ein. Manche Deckel passen auf verschieden große Behälter – z. B. ein Vakuumdeckel auf ein 0,5-l- und ein 1-l-Glas. Diese Behälter sind „variabel“; trage hier ein, wie viele lose Gläser welcher Größe du dafür hast (z. B. 3 × 0,5 l, 2 × 1 l). Beim Befüllen wählst du dann die Größe.",
    sizesLoose: "Lose Behälter",
    sizesSize: "Größe",
    sizesCount: "Anzahl",
    sizesAdd: "＋ Größe",
    sizesOverview: "Übersicht",
    sizesRow: (r) => `${r.size}: ${r.free} frei von ${r.total}`,
    sizesNone: "Noch keine Größen hinterlegt.",
    save: "Speichern",
    cancel: "Abbrechen",
    close: "Schließen",
    menuSizes: "Behältergrößen",
    menuBatch: "Vorkochen",
    batchTitle: "Vorkochen",
    batchIntro: "Ein Gericht auf mehrere leere Behälter aufteilen. Danach öffnet sich das Befüllen für alle gewählten Behälter, mit der Menge je Behälter.",
    batchDish: "Gericht",
    batchTotal: "Menge insgesamt",
    batchNone: "Kein leerer Behälter da.",
    batchVariable: "variabel",
    batchSuggest: "Passende vorschlagen",
    batchNoFit: "Vorschlagen geht nur mit einer Menge in Portionen, ml oder g und mit Behältern, deren Größe bekannt ist. Wähle die Behälter selbst.",
    batchSplit: (n, list) => (n ? `${n} ${n === 1 ? "Behälter" : "Behälter"}: ${list}` : "Noch kein Behälter gewählt."),
    batchOver: (rest) => ` – ${rest} ml passen nicht hinein, noch einen Behälter wählen.`,
    batchRoom: (n) => ` – gerechnet mit 400 ml je Portion, Platz für etwa ${n}.`,
    batchFull: " Noch einen Behälter wählen.",
    batchNext: "Weiter zum Befüllen",
    batchNeed: "Gericht eintragen und mindestens einen Behälter wählen.",
    units: { portions: "Portionen", milliliters: "ml", grams: "g", pieces: "Stück" },
    weekButton: "🪄 Woche vorschlagen",
    weekTitle: "Vorschlag für die nächsten Tage",
    weekBusy: "Larder sucht Gerichte …",
    weekNone: "Kein Vorschlag: Für die Behälter, die bald ablaufen, passt kein Rezept (oder es läuft nichts ab).",
    weekError: (e) => `KI: ${e}`,
    weekAiFailed: "Die KI konnte keine Gerichte vorschlagen – angezeigt wird nur, was aus dem Rezeptbuch passt.",
    weekUses: (list) => `Verbraucht: ${list}`,
    weekSource: { book: "📖 Rezeptbuch", ai: "🤖 KI" },
    weekRemove: "Entfernen",
    weekOther: "↻ Anderes",
    weekAccept: "Übernehmen",
    weekAccepted: (n) => `${n} ${n === 1 ? "Gericht" : "Gerichte"} im Wochenplan.`,
    weekDay: (iso) => {
      const d = new Date(`${iso}T00:00:00`);
      return d.toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "numeric" });
    },
  },
  en: {
    batchStepDish: "1. Dish and amount",
    batchContainersStep: "2. Choose empty containers",
    batchSizesHead: "3. Size of the variable containers",
    free: (list) => `Empty containers: ${list}`,
    freeNone: "Empty containers: none",
    sizesTitle: "Container sizes",
    sizesIntro: "If a container always has the same size (e.g. 1 l), set it on its card. Some lids fit containers of different sizes – e.g. a vacuum lid on a 0.5 l and a 1 l jar. Those containers are “variable”; enter here how many loose containers of which size you have for them (e.g. 3 × 0.5 l, 2 × 1 l). When filling, you then choose the size.",
    sizesLoose: "Loose boxes",
    sizesSize: "Size",
    sizesCount: "Count",
    sizesAdd: "＋ Size",
    sizesOverview: "Overview",
    sizesRow: (r) => `${r.size}: ${r.free} free of ${r.total}`,
    sizesNone: "No sizes yet.",
    save: "Save",
    cancel: "Cancel",
    close: "Close",
    menuSizes: "Container sizes",
    menuBatch: "Batch cooking",
    batchTitle: "Batch cooking",
    batchIntro: "Split one dish into several empty containers. Then the fill dialog opens for all chosen containers, with the amount per container.",
    batchDish: "Dish",
    batchTotal: "Total amount",
    batchNone: "No empty container.",
    batchVariable: "variable",
    batchSuggest: "Suggest fitting ones",
    batchNoFit: "Suggesting needs an amount in portions, ml or g and containers with a known size. Choose the containers yourself.",
    batchSplit: (n, list) => (n ? `${n} ${n === 1 ? "container" : "containers"}: ${list}` : "No container chosen yet."),
    batchOver: (rest) => ` – ${rest} ml do not fit, choose another container.`,
    batchRoom: (n) => ` – counted with 400 ml per portion, room for about ${n}.`,
    batchFull: " Choose another container.",
    batchNext: "Continue to filling",
    batchNeed: "Enter a dish and choose at least one container.",
    units: { portions: "portions", milliliters: "ml", grams: "g", pieces: "pieces" },
    weekButton: "🪄 Suggest week",
    weekTitle: "Suggestion for the next days",
    weekBusy: "Larder is looking for dishes …",
    weekNone: "No suggestion: no recipe fits the containers that expire soon (or nothing expires).",
    weekError: (e) => `AI: ${e}`,
    weekAiFailed: "The AI could not suggest dishes – only what fits from the recipe book is shown.",
    weekUses: (list) => `Uses: ${list}`,
    weekSource: { book: "📖 Recipe book", ai: "🤖 AI" },
    weekRemove: "Remove",
    weekOther: "↻ Other",
    weekAccept: "Accept",
    weekAccepted: (n) => `${n} ${n === 1 ? "dish" : "dishes"} in the meal plan.`,
    weekDay: (iso) => {
      const d = new Date(`${iso}T00:00:00`);
      return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
    },
  },
  fr: {
    batchStepDish: "1. Plat et quantité",
    batchContainersStep: "2. Choisir les contenants vides",
    batchSizesHead: "3. Taille des contenants variables",
    free: (list) => `Contenants vides : ${list}`,
    freeNone: "Contenants vides : aucun",
    sizesTitle: "Tailles des contenants",
    sizesIntro: "Si un contenant a toujours la même taille (p. ex. 1 l), règle-la sur sa fiche. Certains couvercles vont sur des bocaux de tailles différentes – p. ex. un couvercle sous vide sur un bocal de 0,5 l et de 1 l. Ces contenants sont « variables » ; indique ici combien de bocaux de chaque taille tu as (p. ex. 3 × 0,5 l, 2 × 1 l). En remplissant, tu choisis alors la taille.",
    sizesLoose: "Contenants en vrac",
    sizesSize: "Taille",
    sizesCount: "Nombre",
    sizesAdd: "＋ Taille",
    sizesOverview: "Aperçu",
    sizesRow: (r) => `${r.size} : ${r.free} libres sur ${r.total}`,
    sizesNone: "Pas encore de tailles.",
    save: "Enregistrer",
    cancel: "Annuler",
    close: "Fermer",
    menuSizes: "Tailles des contenants",
    menuBatch: "Cuisiner en quantité",
    batchTitle: "Cuisiner en quantité",
    batchIntro: "Répartissez un plat dans plusieurs contenants vides. Le dialogue de remplissage s'ouvre ensuite pour tous les contenants choisis, avec la quantité par contenant.",
    batchDish: "Plat",
    batchTotal: "Quantité totale",
    batchNone: "Aucun contenant vide.",
    batchVariable: "variable",
    batchSuggest: "Proposer des contenants adaptés",
    batchNoFit: "La proposition demande une quantité en portions, ml ou g et des contenants de taille connue. Choisissez les contenants vous-même.",
    batchSplit: (n, list) => (n ? `${n} ${n === 1 ? "contenant" : "contenants"} : ${list}` : "Aucun contenant choisi."),
    batchOver: (rest) => ` – ${rest} ml ne rentrent pas, choisissez un autre contenant.`,
    batchRoom: (n) => ` – calculé avec 400 ml par portion, de la place pour environ ${n}.`,
    batchFull: " Choisissez un autre contenant.",
    batchNext: "Continuer vers le remplissage",
    batchNeed: "Saisissez un plat et choisissez au moins un contenant.",
    units: { portions: "portions", milliliters: "ml", grams: "g", pieces: "lieux" },
    weekButton: "🪄 Proposer la semaine",
    weekTitle: "Suggestion pour les prochains jours",
    weekBusy: "Larder cherche des plats …",
    weekNone: "Pas de suggestion : aucune recette ne convient aux contenants bientôt périmés (ou rien ne périme).",
    weekError: (e) => `IA : ${e}`,
    weekAiFailed: "L'IA n'a pas pu proposer de plats – seul ce qui convient du livre de recettes est affiché.",
    weekUses: (list) => `Utilise : ${list}`,
    weekSource: { book: "📖 Livre de recettes", ai: "🤖 IA" },
    weekRemove: "Retirer",
    weekOther: "↻ Autre",
    weekAccept: "Accepter",
    weekAccepted: (n) => `${n} ${n === 1 ? "plat" : "plats"} dans le planning des repas.`,
    weekDay: (iso) => {
      const d = new Date(`${iso}T00:00:00`);
      return d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });
    },
  },
  nl: {
    batchStepDish: "1. Gerecht en hoeveelheid",
    batchContainersStep: "2. Lege dozen kiezen",
    batchSizesHead: "3. Maat van de variabele dozen",
    free: (list) => `Lege dozen: ${list}`,
    freeNone: "Lege dozen: geen",
    sizesTitle: "Doosgroottes",
    sizesIntro: "Heeft een doos altijd dezelfde maat (bv. 1 l), stel die dan in op de kaart. Sommige deksels passen op bakjes van verschillende maten – bv. een vacuümdeksel op een pot van 0,5 l en 1 l. Die dozen zijn „variabel”; vul hier in hoeveel losse bakjes van welke maat je hebt (bv. 3 × 0,5 l, 2 × 1 l). Bij het vullen kies je dan de maat.",
    sizesLoose: "Losse dozen",
    sizesSize: "Grootte",
    sizesCount: "Aantal",
    sizesAdd: "＋ Grootte",
    sizesOverview: "Overzicht",
    sizesRow: (r) => `${r.size}: ${r.free} van ${r.total} vrij`,
    sizesNone: "Nog geen groottes.",
    save: "Opslaan",
    cancel: "Annuleren",
    close: "Sluiten",
    menuSizes: "Doosgroottes",
    menuBatch: "Voorkoken",
    batchTitle: "Voorkoken",
    batchIntro: "Verdeel één gerecht over meerdere lege dozen. Daarna opent het vuldialoog voor alle gekozen dozen, met de hoeveelheid per doos.",
    batchDish: "Gerecht",
    batchTotal: "Totale hoeveelheid",
    batchNone: "Geen lege doos.",
    batchVariable: "wisselend",
    batchSuggest: "Passende voorstellen",
    batchNoFit: "Voorstellen kan alleen met een hoeveelheid in porties, ml of g en met dozen waarvan de maat bekend is. Kies de dozen zelf.",
    batchSplit: (n, list) => (n ? `${n} ${n === 1 ? "doos" : "dozen"}: ${list}` : "Nog geen doos gekozen."),
    batchOver: (rest) => ` – ${rest} ml past niet, kies nog een doos.`,
    batchRoom: (n) => ` – gerekend met 400 ml per portie, plaats voor ongeveer ${n}.`,
    batchFull: " Kies nog een doos.",
    batchNext: "Verder naar vullen",
    batchNeed: "Vul een gerecht in en kies minstens één doos.",
    units: { portions: "porties", milliliters: "ml", grams: "g", pieces: "stuks" },
    weekButton: "🪄 Week voorstellen",
    weekTitle: "Voorstel voor de komende dagen",
    weekBusy: "Larder zoekt gerechten …",
    weekNone: "Geen voorstel: geen recept past bij de dozen die binnenkort verlopen (of er verloopt niets).",
    weekError: (e) => `AI: ${e}`,
    weekAiFailed: "De AI kon geen gerechten voorstellen – alleen wat uit het receptenboek past wordt getoond.",
    weekUses: (list) => `Gebruikt: ${list}`,
    weekSource: { book: "📖 Receptenboek", ai: "🤖 AI" },
    weekRemove: "Verwijderen",
    weekOther: "↻ Ander",
    weekAccept: "Overnemen",
    weekAccepted: (n) => `${n} ${n === 1 ? "gerecht" : "gerechten"} in het maaltijdplan.`,
    weekDay: (iso) => {
      const d = new Date(`${iso}T00:00:00`);
      return d.toLocaleDateString("nl-NL", { weekday: "short", day: "numeric", month: "short" });
    },
  },
};

export function cookTexts(hass) {
  return pickLang(TEXT, hass);
}

/** Size in litres ("500 ml" → 0.5, "1,5 l" → 1.5); null if not recognisable. */
export function litres(size) {
  const m = /^(\d+(?:[.,]\d+)?)\s*(ml|cl|l|liter|litre)?$/i.exec(String(size || "").trim());
  if (!m) return null;
  const n = Number(m[1].replace(",", "."));
  const unit = (m[2] || "l").toLowerCase();
  return unit === "ml" ? n / 1000 : unit === "cl" ? n / 100 : n;
}

/**
 * Distribute a quantity over the chosen containers. With millilitres and known sizes: every container as full
 * as it holds (the rest into the last one); else evenly (whole numbers, the remainder to the first ones).
 */
export function splitAmount(total, unit, sizes) {
  const n = sizes.length;
  if (!n || !(total > 0)) return sizes.map(() => 0);
  const caps = sizes.map((s) => litres(s));
  if (unit === "milliliters" && caps.every((c) => c)) {
    // every container as full as it holds; what is left does not fit (see overflow)
    let rest = total;
    return caps.map((c) => {
      const take = Math.min(rest, Math.round(c * 1000));
      rest -= take;
      return Math.max(0, take);
    });
  }
  if (["portions", "grams"].includes(unit) && caps.every((c) => c)) {
    // 7.62 (#516): the larger container gets more – always the one that is the least full
    const step = unit === "grams" ? Math.max(1, Math.round(total / 100)) : 1;
    const out = caps.map(() => 0);
    for (let rest = total; rest > 0; rest -= step) {
      const at = caps.reduce((best, c, i) => ((out[i] + step) / c < (out[best] + step) / caps[best] - 1e-9 ? i : best), 0);
      out[at] += Math.min(step, rest);
    }
    return out;
  }
  const base = Math.floor(total / n);
  const extra = total - base * n;
  return sizes.map((_, i) => base + (i < extra ? 1 : 0));
}

/** How much of a unit a container holds, in litres: a portion counts as 400 ml, a gram as a millilitre; pieces are unknown. */
export const PORTION = 0.4;
export const inLitres = (total, unit) => (unit === "portions" ? total * PORTION : ["milliliters", "grams"].includes(unit) ? total / 1000 : 0);

/** For millilitres the smallest selection of containers (largest first) that holds the quantity. */
export function suggestContainers(total, options) {
  const sorted = options.filter((o) => litres(o.size)).sort((a, b) => litres(b.size) - litres(a.size));
  const chosen = [];
  let rest = total;
  for (const o of sorted) {
    if (rest <= 0) break;
    chosen.push(o);
    rest -= litres(o.size) * 1000;
  }
  // took too much: replace the largest one that is just enough by a smaller one
  if (chosen.length && rest < 0) {
    const last = chosen[chosen.length - 1];
    const fit = sorted.filter((o) => !chosen.includes(o) && litres(o.size) * 1000 >= litres(last.size) * 1000 + rest).pop();
    if (fit && litres(fit.size) < litres(last.size)) chosen[chosen.length - 1] = fit;
  }
  return chosen;
}

export function installCook(Dashboard, { el, isAdmin, DOMAIN }) {
  const proto = Dashboard.prototype;
  const buttonsRow = (...buttons) => {
    const row = el("div", "buttons");
    row.append(...buttons);
    return row;
  };

  // ---------- Sizes ----------

  proto.loadSizes = async function loadSizes() {
    const hass = this._hass;
    if (!hass || !hass.callWS) return;
    try {
      this._sizes = await hass.callWS({ type: `${DOMAIN}/sizes` });
    } catch {
      this._sizes = null;
    }
    this._sig = "";
    this._update();
  };

  /** Line "Free: 3 × 1 l, 1 × 0.5 l" for the storage view (null without sizes). */
  proto._freeLine = function _freeLine() {
    const rows = (this._sizes && this._sizes.overview) || [];
    if (!rows.length || (this.feature && !this.feature("containers"))) return null; // 6.28 (#320)
    const t = cookTexts(this._hass);
    const free = rows.filter((r) => r.free > 0);
    const line = el("p", "freesizes", free.length ? t.free(free.map((r) => `${r.free} × ${r.size}`).join(", ")) : t.freeNone);
    line.dataset.role = "free-sizes";
    line.addEventListener("click", () => this.openSizesDialog());
    return line;
  };

  proto.openSizesDialog = async function openSizesDialog() {
    const hass = this._hass;
    const t = cookTexts(hass);
    if (!this._sizes) await this.loadSizes();
    const data = this._sizes || { overview: [], loose: {} };
    const list = el("div", "looselist");
    const addRow = (size = "", count = "") => {
      const row = el("div", "looserow");
      const s = el("input");
      s.type = "text";
      s.maxLength = 20;
      s.placeholder = "1 l";
      s.value = size;
      s.dataset.f = "loose-size";
      s.setAttribute("aria-label", t.sizesSize);
      const c = el("input");
      c.type = "number";
      c.min = "0";
      c.max = "999";
      c.inputMode = "numeric";
      c.value = count === "" ? "" : String(count);
      c.dataset.f = "loose-count";
      c.setAttribute("aria-label", t.sizesCount);
      row.append(s, el("span", "", "×"), c);
      list.append(row);
    };
    for (const [size, count] of Object.entries(data.loose || {})) addRow(size, count);
    if (!Object.keys(data.loose || {}).length) addRow();
    const add = button("", t.sizesAdd, () => addRow());
    add.dataset.role = "loose-add";
    const overview = el("ul", "sizeoverview");
    for (const r of data.overview || []) overview.append(el("li", "", t.sizesRow(r)));
    if (!(data.overview || []).length) overview.append(el("li", "", t.sizesNone));
    const save = button("submit", t.save, async () => {
      const loose = {};
      for (const row of list.querySelectorAll(".looserow")) {
        const size = row.querySelector('[data-f="loose-size"]').value.trim();
        const count = parseInt(row.querySelector('[data-f="loose-count"]').value, 10) || 0;
        if (size && count > 0) loose[size] = (loose[size] || 0) + count;
      }
      try {
        this._sizes = await hass.callWS({ type: `${DOMAIN}/loose_set`, loose });
      } catch {
        /* stays open */
        return;
      }
      this._closeDialog();
      this._sig = "";
      this._update();
    });
    save.dataset.role = "loose-save";
    this._form.replaceChildren(
      el("h2", "", t.sizesTitle),
      el("p", "hint", t.sizesIntro),
      el("h3", "", t.sizesLoose),
      list,
      add,
      el("h3", "", t.sizesOverview),
      overview,
      buttonsRow(button("cancel", t.cancel, () => this._closeDialog()), save),
    );
    this._submit = null;
    this._overlay.hidden = false;
  };

  // ---------- Vorkochen ----------

  proto.openBatchDialog = async function openBatchDialog(preset = {}) {
    const hass = this._hass;
    const t = cookTexts(hass);
    if (!this._sizes) await this.loadSizes();
    const states = hass.states || {};
    const looseSizes = ((this._sizes && this._sizes.overview) || []).filter((r) => r.free > 0).map((r) => r.size);
    const empties = this._homeRows().filter((r) => r.kind === "container" && r.content === "");
    const dish = el("input");
    dish.type = "text";
    dish.maxLength = 255;
    dish.dataset.f = "batch-dish";
    dish.value = preset.content || "";
    const total = el("input");
    total.type = "number";
    total.min = "1";
    total.max = "99999";
    total.inputMode = "numeric";
    total.dataset.f = "batch-total";
    const unit = el("select");
    unit.dataset.f = "batch-unit";
    for (const key of ["portions", "milliliters", "grams", "pieces"]) {
      const o = el("option", "", t.units[key]);
      o.value = key;
      unit.append(o);
    }
    const qty = el("span", "qty");
    qty.append(total, unit);
    const list = el("div", "batchlist");
    const sizeList = el("div", "batchsizes");
    const sizeHead = el("h3", "", t.batchSizesHead);
    const options = [];
    for (const row of empties) {
      const attrs = (states[row.dev.entities.text] || {}).attributes || {};
      const line = el("label", "check batchrow");
      const box = el("input");
      box.type = "checkbox";
      box.dataset.id = row.id;
      const option = { id: row.id, box, size: attrs.size_variable ? null : attrs.size_fixed || null, variable: !!attrs.size_variable };
      line.append(box, el("span", "", [row.name, row.areaName, option.variable ? t.batchVariable : option.size].filter(Boolean).join(" · ")));
      if (option.variable && looseSizes.length) {
        // 6.9 (#229): the size of a variable container is its own step below, only for chosen ones
        const sizeLine = el("label", "field batchsize");
        sizeLine.dataset.id = row.id;
        sizeLine.hidden = true;
        const pick = el("select");
        pick.dataset.f = "batch-size";
        for (const s of ["", ...looseSizes]) {
          const o = el("option", "", s || "–");
          o.value = s;
          pick.append(o);
        }
        pick.value = attrs.size_last && looseSizes.includes(attrs.size_last) ? attrs.size_last : "";
        pick.addEventListener("change", () => {
          option.size = pick.value || null;
          sync();
        });
        option.size = pick.value || null;
        option.pick = pick;
        sizeLine.append(el("span", "", row.name), pick);
        option.sizeLine = sizeLine;
        sizeList.append(sizeLine);
      }
      box.addEventListener("change", () => sync());
      options.push(option);
      list.append(line);
    }
    if (!empties.length) list.append(el("p", "hint", t.batchNone));
    const preview = el("p", "hint");
    preview.dataset.role = "batch-preview";
    const error = el("div", "error");
    error.setAttribute("role", "alert");
    const chosen = () => options.filter((o) => o.box.checked);
    const amounts = () => {
      const picked = chosen();
      return splitAmount(parseInt(total.value, 10) || 0, unit.value, picked.map((o) => o.size));
    };
    const sync = () => {
      const picked = chosen();
      for (const o of options) if (o.sizeLine) o.sizeLine.hidden = !o.box.checked;
      const sizesShown = options.some((o) => o.sizeLine && o.box.checked);
      sizeHead.hidden = !sizesShown;
      sizeList.hidden = !sizesShown;
      const parts = amounts();
      const want = parseInt(total.value, 10) || 0;
      const over = picked.length ? want - parts.reduce((a, q) => a + q, 0) : 0;
      preview.textContent = t.batchSplit(picked.length, parts.map((q) => (q ? `${q} ${t.units[unit.value]}` : "–")).join(", ")) + (over > 0 ? t.batchOver(over) : "");
      if (unit.value === "portions" && picked.length && picked.every((o) => litres(o.size))) {
        const room = Math.round(picked.reduce((sum, o) => sum + litres(o.size), 0) / PORTION);
        preview.textContent += t.batchRoom(room) + (room < want ? t.batchFull : "");
      }
    };
    total.addEventListener("input", sync);
    unit.addEventListener("change", sync);
    const suggest = button("", t.batchSuggest, () => {
      const want = parseInt(total.value, 10) || 0;
      const picks = inLitres(want, unit.value) ? suggestContainers(Math.round(inLitres(want, unit.value) * 1000), options.filter((o) => o.size)) : []; // 7.62 (#516): portions and grams, too
      // 7.58 (#512): without a suggestion say why, and keep what was ticked
      error.textContent = picks.length ? "" : t.batchNoFit;
      if (!picks.length) return;
      for (const o of options) o.box.checked = picks.includes(o);
      sync();
    });
    suggest.dataset.role = "batch-suggest";
    const next = button("submit", t.batchNext, () => {
      const picked = chosen();
      const content = dish.value.trim();
      if (!content || !picked.length) {
        error.textContent = t.batchNeed;
        return;
      }
      const parts = amounts();
      const quantities = {};
      const sizes = {};
      picked.forEach((o, i) => {
        if (parts[i]) quantities[o.id] = parts[i];
        if (o.variable && o.size) sizes[o.id] = o.size;
      });
      this._closeDialog();
      this._classic.openFillDialog(picked.map((o) => o.id), { content, quantities, unit: unit.value, sizes });
    });
    next.dataset.role = "batch-next";
    this._form.replaceChildren(
      el("h2", "", t.batchTitle),
      el("p", "hint", t.batchIntro),
      el("h3", "", t.batchStepDish),
      field(t.batchDish, dish),
      field(t.batchTotal, qty),
      el("h3", "", t.batchContainersStep),
      list,
      suggest,
      sizeHead,
      sizeList,
      preview,
      error,
      buttonsRow(button("cancel", t.cancel, () => this._closeDialog()), next),
    );
    sync();
    this._submit = null;
    this._overlay.hidden = false;
  };

  // ---------- Week plan suggestion ----------

  proto.openWeekSuggest = async function openWeekSuggest() {
    const hass = this._hass;
    const t = cookTexts(hass);
    const form = this._form;
    form.replaceChildren(el("h2", "", t.weekTitle), el("p", "hint", t.weekBusy));
    this._submit = null;
    this._overlay.hidden = false;
    let res;
    try {
      res = await hass.callWS({ type: `${DOMAIN}/plan_suggest` });
    } catch (err) {
      res = { days: [], others: [], error: (err && err.message) || "?" };
    }
    const days = [...(res.days || [])];
    const others = [...(res.others || [])];
    const render = () => {
      const list = el("div", "weeklist");
      days.forEach((day, i) => {
        const card = el("div", "weekday");
        card.dataset.date = day.date;
        const head = el("div", "head");
        head.append(el("span", "day", t.weekDay(day.date)), el("span", "title", day.title), el("span", "src", t.weekSource[day.source] || ""));
        card.append(head, el("div", "sub", t.weekUses(day.uses.map((u) => (u.frozen ? `🧊 ${u.content}` : u.content)).join(", "))));
        const acts = el("div", "acts");
        if (others.length) {
          const other = button("", t.weekOther, () => {
            const next = others.shift();
            others.push({ ...day, date: undefined });
            days[i] = { ...next, date: day.date };
            render();
          });
          other.dataset.role = "week-other";
          acts.append(other);
        }
        const remove = button("", t.weekRemove, () => {
          days.splice(i, 1);
          render();
        });
        remove.dataset.role = "week-remove";
        acts.append(remove);
        card.append(acts);
        list.append(card);
      });
      const parts = [el("h2", "", t.weekTitle)];
      if (days.length) parts.push(list);
      else parts.push(el("p", "hint", t.weekNone));
      if (res.error) parts.push(this.errorBox ? this.errorBox(t.weekAiFailed, res.error, "week-error") : el("p", "error", t.weekError(res.error))); // 6.16.2
      const accept = button("submit", t.weekAccept, async () => {
        accept.disabled = true;
        for (const day of days) {
          try {
            await hass.callWS({
              type: `${DOMAIN}/plan_add`,
              date: day.date,
              title: day.title,
              device_ids: day.uses.map((u) => u.device_id).filter(Boolean),
              ...(day.recipe_id ? { recipe_id: day.recipe_id } : {}),
              ingredients: day.ingredients || [],
              ...(day.steps && day.steps.length ? { steps: day.steps } : {}), // 6.15.1 (#290): how the AI dish is made
            });
          } catch {
            /* continue with the other days */
          }
        }
        this._closeDialog();
        this.showNotice(t.weekAccepted(days.length));
        this.loadPlans();
      });
      accept.dataset.role = "week-accept";
      accept.disabled = !days.length;
      parts.push(buttonsRow(button("cancel", t.cancel, () => this._closeDialog()), accept));
      form.replaceChildren(...parts);
    };
    render();
  };

  proto._weekButton = function _weekButton() {
    const b = button("", cookTexts(this._hass).weekButton, () => this.openWeekSuggest());
    b.dataset.role = "week-suggest";
    return b;
  };

  proto.cookMenuTexts = function cookMenuTexts() {
    const t = cookTexts(this._hass);
    return { sizes: `📏 ${t.menuSizes}`, batch: `🍲 ${t.menuBatch}` };
  };

  proto.canBatch = function canBatch() {
    return isAdmin(this._hass) && (!this.feature || this.feature("containers")); // 6.28 (#320)
  };
}
