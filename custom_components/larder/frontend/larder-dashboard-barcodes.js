/**
 * Larder dashboard (7.31, Block 116): the own barcode list – search, correct, import with a preview, export (#477),
 * and what a barcode remembers of its product when it is bought again (#483). For administrators.
 */

const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    menu: "🔖 Barcode-Liste",
    title: "🔖 Barcode-Liste",
    intro: "Produkte, die Larder am Barcode erkennt – auch ohne Internet und wenn nichts mehr da ist. Neue kommen beim Einräumen von selbst dazu.",
    counts: (total, own, imported) => `${total} Barcodes · ${own} eigene · ${imported} importiert`,
    search: "Name, Marke oder Barcode",
    none: "Nichts gefunden.",
    empty: "Noch keine Barcodes.",
    more: (shown, found) => `${shown} von ${found} gezeigt – oben weiter eingrenzen.`,
    stock: (n) => `${n} im Vorrat`,
    imported: "importiert",
    tareShort: (g) => `leer ${g} g`,
    takeOver: (n) => `${n} Barcodes aus Vorrat und früheren Namen übernehmen`,
    takeOverHint: "Einmalig: mit Größe, Gewichten und Platz.",
    takenOver: (n) => `${n} Barcodes übernommen.`,
    double: (list) => `⚠ Ein Barcode, mehrere Produkte im Vorrat: ${list}`,
    add: "＋ Barcode",
    import: "Datei einlesen",
    export: "Als CSV speichern",
    format: "Format: ean,brand,name,pack_grams,aromas (CSV oder JSON). Weitere Spalten bleiben erhalten.",
    close: "Schließen",
    back: "Zurück",
    edit: "Barcode bearbeiten",
    ean: "Barcode",
    name: "Name",
    brand: "Marke",
    grams: "Inhalt der vollen Packung (g)",
    tare: "Leergewicht (g)",
    save: "Speichern",
    remove: "Aus der Liste löschen",
    editHint: "Gilt für den nächsten Einkauf. Im Vorrat wird nichts umbenannt.",
    invalid: "Das ist kein gültiger Barcode.",
    failed: "Das hat gerade nicht geklappt.",
    previewTitle: "Vorschau",
    previewNew: (n) => `${n} neu`,
    previewKnown: (n) => `${n} schon bekannt`,
    previewConflict: (n) => `${n} widersprechen`,
    previewProblems: (n) => `${n} nicht lesbar`,
    conflictHint: "Angehakt = die Angabe aus der Datei gilt. Sonst bleibt deine.",
    conflictMore: (n) => `${n} weitere Widersprüche bleiben, wie sie sind.`,
    conflictAll: "Alle aus der Datei nehmen",
    mine: "bisher",
    file: "Datei",
    problem: { ean: "Barcode ungültig", name: "Name fehlt", duplicate: "zwei Produkte mit demselben Barcode" },
    line: (n) => `Zeile ${n}`,
    take: "Übernehmen",
    done: (r) => [`${r.added} neu`, r.changed ? `${r.changed} geändert` : "", r.kept ? `${r.kept} unverändert gelassen` : ""].filter(Boolean).join(" · "),
    badFile: "In der Datei steht keine Barcode-Liste (Spalten ean und name).",
    tooBig: "Die Datei ist zu groß (höchstens 3 MB).",
    remembered: (parts) => `💾 gemerkt: ${parts}`,
  },
  en: {
    menu: "🔖 Barcode list",
    title: "🔖 Barcode list",
    intro: "Products Larder recognises by their barcode – also offline and when nothing is left. New ones are added when you put them away.",
    counts: (total, own, imported) => `${total} barcodes · ${own} own · ${imported} imported`,
    search: "Name, brand or barcode",
    none: "Nothing found.",
    empty: "No barcodes yet.",
    more: (shown, found) => `${shown} of ${found} shown – narrow it down above.`,
    stock: (n) => `${n} in stock`,
    imported: "imported",
    tareShort: (g) => `empty ${g} g`,
    takeOver: (n) => `Take over ${n} barcodes from stock and earlier names`,
    takeOverHint: "Once: with size, weights and place.",
    takenOver: (n) => `${n} barcodes taken over.`,
    double: (list) => `⚠ One barcode, several products in stock: ${list}`,
    add: "＋ Barcode",
    import: "Read a file",
    export: "Save as CSV",
    format: "Format: ean,brand,name,pack_grams,aromas (CSV or JSON). Other columns are kept.",
    close: "Close",
    back: "Back",
    edit: "Edit barcode",
    ean: "Barcode",
    name: "Name",
    brand: "Brand",
    grams: "Content of the full pack (g)",
    tare: "Empty weight (g)",
    save: "Save",
    remove: "Delete from the list",
    editHint: "Counts for the next purchase. Nothing in stock is renamed.",
    invalid: "This is not a valid barcode.",
    failed: "That did not work just now.",
    previewTitle: "Preview",
    previewNew: (n) => `${n} new`,
    previewKnown: (n) => `${n} already known`,
    previewConflict: (n) => `${n} contradict`,
    previewProblems: (n) => `${n} not readable`,
    conflictHint: "Ticked = what the file says counts. Otherwise yours stays.",
    conflictMore: (n) => `${n} more contradictions stay as they are.`,
    conflictAll: "Take all from the file",
    mine: "so far",
    file: "file",
    problem: { ean: "invalid barcode", name: "name missing", duplicate: "two products with the same barcode" },
    line: (n) => `line ${n}`,
    take: "Take over",
    done: (r) => [`${r.added} new`, r.changed ? `${r.changed} changed` : "", r.kept ? `${r.kept} left as they were` : ""].filter(Boolean).join(" · "),
    badFile: "There is no barcode list in this file (columns ean and name).",
    tooBig: "The file is too big (3 MB at most).",
    remembered: (parts) => `💾 remembered: ${parts}`,
  },
  fr: {
    menu: "🔖 Codes-barres",
    title: "🔖 Liste des codes-barres",
    intro: "Produits que Larder reconnaît à leur code-barres – aussi hors ligne et quand il n'en reste plus. Les nouveaux s'ajoutent au rangement.",
    counts: (total, own, imported) => `${total} codes-barres · ${own} à vous · ${imported} importés`,
    search: "Nom, marque ou code-barres",
    none: "Rien trouvé.",
    empty: "Pas encore de codes-barres.",
    more: (shown, found) => `${shown} sur ${found} affichés – précisez la recherche.`,
    stock: (n) => `${n} en stock`,
    imported: "importé",
    tareShort: (g) => `vide ${g} g`,
    takeOver: (n) => `Reprendre ${n} codes-barres du stock et des anciens noms`,
    takeOverHint: "Une seule fois : avec taille, poids et place.",
    takenOver: (n) => `${n} codes-barres repris.`,
    double: (list) => `⚠ Un code-barres, plusieurs produits en stock : ${list}`,
    add: "＋ Code-barres",
    import: "Lire un fichier",
    export: "Enregistrer en CSV",
    format: "Format : ean,brand,name,pack_grams,aromas (CSV ou JSON). Les autres colonnes sont conservées.",
    close: "Fermer",
    back: "Retour",
    edit: "Modifier le code-barres",
    ean: "Code-barres",
    name: "Nom",
    brand: "Marque",
    grams: "Contenu du paquet plein (g)",
    tare: "Poids à vide (g)",
    save: "Enregistrer",
    remove: "Supprimer de la liste",
    editHint: "Vaut pour le prochain achat. Rien n'est renommé dans le stock.",
    invalid: "Ce n'est pas un code-barres valide.",
    failed: "Cela n'a pas marché.",
    previewTitle: "Aperçu",
    previewNew: (n) => `${n} nouveaux`,
    previewKnown: (n) => `${n} déjà connus`,
    previewConflict: (n) => `${n} contradictoires`,
    previewProblems: (n) => `${n} illisibles`,
    conflictHint: "Coché = l'indication du fichier compte. Sinon la vôtre reste.",
    conflictMore: (n) => `${n} autres contradictions restent telles quelles.`,
    conflictAll: "Tout prendre du fichier",
    mine: "jusqu'ici",
    file: "fichier",
    problem: { ean: "code-barres invalide", name: "nom manquant", duplicate: "deux produits avec le même code-barres" },
    line: (n) => `ligne ${n}`,
    take: "Reprendre",
    done: (r) => [`${r.added} nouveaux`, r.changed ? `${r.changed} modifiés` : "", r.kept ? `${r.kept} inchangés` : ""].filter(Boolean).join(" · "),
    badFile: "Ce fichier ne contient pas de liste de codes-barres (colonnes ean et name).",
    tooBig: "Le fichier est trop grand (3 Mo au plus).",
    remembered: (parts) => `💾 retenu : ${parts}`,
  },
  nl: {
    menu: "🔖 Barcodelijst",
    title: "🔖 Barcodelijst",
    intro: "Producten die Larder aan de barcode herkent – ook offline en als er niets meer is. Nieuwe komen er bij het opbergen vanzelf bij.",
    counts: (total, own, imported) => `${total} barcodes · ${own} eigen · ${imported} geïmporteerd`,
    search: "Naam, merk of barcode",
    none: "Niets gevonden.",
    empty: "Nog geen barcodes.",
    more: (shown, found) => `${shown} van ${found} getoond – zoek hierboven verder.`,
    stock: (n) => `${n} in voorraad`,
    imported: "geïmporteerd",
    tareShort: (g) => `leeg ${g} g`,
    takeOver: (n) => `${n} barcodes uit voorraad en eerdere namen overnemen`,
    takeOverHint: "Eenmalig: met grootte, gewichten en plaats.",
    takenOver: (n) => `${n} barcodes overgenomen.`,
    double: (list) => `⚠ Eén barcode, meerdere producten in voorraad: ${list}`,
    add: "＋ Barcode",
    import: "Bestand inlezen",
    export: "Als CSV opslaan",
    format: "Formaat: ean,brand,name,pack_grams,aromas (CSV of JSON). Andere kolommen blijven bewaard.",
    close: "Sluiten",
    back: "Terug",
    edit: "Barcode bewerken",
    ean: "Barcode",
    name: "Naam",
    brand: "Merk",
    grams: "Inhoud van de volle verpakking (g)",
    tare: "Leeggewicht (g)",
    save: "Opslaan",
    remove: "Uit de lijst verwijderen",
    editHint: "Geldt voor de volgende aankoop. In de voorraad wordt niets hernoemd.",
    invalid: "Dit is geen geldige barcode.",
    failed: "Dat lukte nu niet.",
    previewTitle: "Voorbeeld",
    previewNew: (n) => `${n} nieuw`,
    previewKnown: (n) => `${n} al bekend`,
    previewConflict: (n) => `${n} spreken tegen`,
    previewProblems: (n) => `${n} niet leesbaar`,
    conflictHint: "Aangevinkt = wat in het bestand staat geldt. Anders blijft de jouwe.",
    conflictMore: (n) => `${n} andere tegenspraken blijven zoals ze zijn.`,
    conflictAll: "Alles uit het bestand nemen",
    mine: "tot nu toe",
    file: "bestand",
    problem: { ean: "ongeldige barcode", name: "naam ontbreekt", duplicate: "twee producten met dezelfde barcode" },
    line: (n) => `regel ${n}`,
    take: "Overnemen",
    done: (r) => [`${r.added} nieuw`, r.changed ? `${r.changed} gewijzigd` : "", r.kept ? `${r.kept} ongewijzigd gelaten` : ""].filter(Boolean).join(" · "),
    badFile: "Dit bestand bevat geen barcodelijst (kolommen ean en name).",
    tooBig: "Het bestand is te groot (hoogstens 3 MB).",
    remembered: (parts) => `💾 onthouden: ${parts}`,
  },
};

export function barcodeTexts(hass) {
  return pickLang(TEXT, hass);
}

/** "💾 gemerkt: 200 g · leer 35 g" – what a barcode fills in; empty when it knows no size. */
export function rememberedText(hass, r) {
  if (!r || (!r.net && !r.tare)) return "";
  const t = barcodeTexts(hass);
  const num = (v) => new Intl.NumberFormat((hass && hass.language) || "de", { maximumFractionDigits: 1 }).format(v);
  return t.remembered([r.net ? `${num(r.net)} ${r.unit || "g"}` : "", r.tare ? t.tareShort(num(r.tare)) : ""].filter(Boolean).join(" · "));
}

export const MAX_FILE = 3000000;

export function installBarcodes(Dashboard, { el, DOMAIN, isAdmin }) {
  const proto = Dashboard.prototype;
  const button = (cls, label, run, role) => {
    const b = el("button", cls, label);
    b.type = "button";
    if (role) b.dataset.role = role;
    b.addEventListener("click", run);
    return b;
  };
  const describe = (e) => [e.brand, e.name].filter(Boolean).join(" · ") + (e.pack_grams ? ` · ${e.pack_grams} g` : "");

  proto.openBarcodes = async function openBarcodes(note = "") {
    const hass = this._hass;
    if (!isAdmin(hass)) return;
    const t = barcodeTexts(hass);
    const status = el("p", "hint", note);
    status.setAttribute("role", "status");
    status.dataset.role = "barcode-status";
    const counts = el("p", "hint");
    const list = el("div", "mealielist");
    list.dataset.role = "barcode-list";
    const box = el("div");
    const search = el("input");
    search.type = "search";
    search.placeholder = t.search;
    search.setAttribute("aria-label", t.search);
    search.dataset.f = "barcode-search";
    let asked = 0;
    const load = async () => {
      const mine = ++asked;
      let res;
      try {
        res = await hass.callWS({ type: `${DOMAIN}/barcodes`, search: search.value.trim() });
      } catch {
        status.textContent = t.failed;
        return;
      }
      if (mine !== asked) return; // typed on meanwhile
      counts.textContent = t.counts(res.total, res.own, res.imported);
      box.replaceChildren();
      if (res.take_over) {
        const go = button("submit", t.takeOver(res.take_over), async () => {
          go.disabled = true;
          try {
            const done = await hass.callWS({ type: `${DOMAIN}/barcodes_take_over` });
            status.textContent = t.takenOver(done.added);
          } catch {
            status.textContent = t.failed;
          }
          await load();
        }, "barcode-take-over");
        box.append(go, el("p", "hint", t.takeOverHint));
      }
      if ((res.double || []).length) {
        const p = el("p", "note", t.double(res.double.slice(0, 5).map((d) => `${d.ean} (${d.names.join(" / ")})`).join("; ")));
        p.dataset.role = "barcode-double";
        box.append(p);
      }
      list.replaceChildren(
        ...res.items.map((e) => {
          const row = button("barcoderow", "", () => this._editBarcode(e), "barcode-row");
          row.append(
            el("span", "name", describe(e)),
            el("span", "sub", [e.ean, e.tare ? t.tareShort(e.tare) : "", e.in_stock ? t.stock(e.in_stock) : "", e.list === "imported" ? t.imported : ""].filter(Boolean).join(" · ")),
          );
          return row;
        }),
      );
      if (!res.items.length) list.append(el("p", "note", res.total ? t.none : t.empty));
      else if (res.found > res.items.length) list.append(el("p", "hint", t.more(res.items.length, res.found)));
    };
    let wait = null;
    search.addEventListener("input", () => {
      clearTimeout(wait);
      wait = setTimeout(load, 250);
    });
    const file = el("input");
    file.type = "file";
    file.accept = ".csv,.json,text/csv,application/json";
    file.hidden = true;
    file.dataset.f = "barcode-file";
    file.addEventListener("change", async () => {
      const chosen = file.files && file.files[0];
      if (!chosen) return;
      if (chosen.size > MAX_FILE) {
        status.textContent = t.tooBig;
        return;
      }
      await this._previewBarcodes(await chosen.text(), status);
      file.value = "";
    });
    const save = el("a", "pdf", t.export);
    save.dataset.role = "barcode-export";
    save.target = "_blank";
    save.rel = "noopener";
    const tools = el("div", "bar");
    tools.append(button("", t.add, () => this._editBarcode(null), "barcode-add"), button("", t.import, () => file.click(), "barcode-import"), save, file);
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.close, () => this._closeDialog(), "barcode-close"));
    this._submit = null;
    this._form.replaceChildren(el("h2", "", t.title), el("p", "hint", t.intro), counts, box, status, this._clearable ? this._clearable(search) : search, list, tools, el("p", "hint", t.format), buttons);
    this._overlay.hidden = false;
    await load();
    try {
      save.href = await this._signedUrl(`/api/${DOMAIN}/export/barcodes.csv`);
    } catch {
      save.hidden = true;
    }
  };

  /** Enter a barcode or correct one (null = new). */
  proto._editBarcode = function _editBarcode(entry) {
    const hass = this._hass;
    const t = barcodeTexts(hass);
    const fields = {};
    const field = (name, label, value, type = "text") => {
      const i = el("input");
      i.type = "text";
      i.dataset.f = `barcode-${name}`;
      i.value = value === undefined || value === null ? "" : String(value);
      if (type === "number") i.inputMode = "decimal";
      const wrap = el("label", "", label);
      wrap.append(i);
      fields[name] = i;
      return wrap;
    };
    const number = (v) => {
      const n = parseFloat(String(v).replace(",", "."));
      return n > 0 ? n : null;
    };
    const parts = [
      field("ean", t.ean, entry && entry.ean, "number"), field("name", t.name, entry && entry.name), field("brand", t.brand, entry && entry.brand),
      field("grams", t.grams, entry && entry.pack_grams, "number"), field("tare", t.tare, entry && entry.tare, "number"),
    ];
    if (entry) fields.ean.readOnly = true;
    const status = el("p", "error");
    status.setAttribute("role", "alert");
    const buttons = el("div", "buttons");
    const submit = el("button", "submit", t.save);
    submit.type = "submit";
    submit.dataset.role = "barcode-save";
    buttons.append(button("cancel", t.back, () => this.openBarcodes(), "barcode-back"));
    if (entry) {
      buttons.append(button("remove", t.remove, async () => {
        try {
          await hass.callWS({ type: `${DOMAIN}/barcode_remove`, ean: entry.ean });
          await this.openBarcodes();
        } catch {
          status.textContent = t.failed;
        }
      }, "barcode-remove"));
    }
    buttons.append(submit);
    this._form.replaceChildren(el("h2", "", entry ? t.edit : t.add), ...parts, el("p", "hint", t.editHint), status, buttons);
    this._submit = async () => {
      const name = fields.name.value.trim();
      const ean = fields.ean.value.replace(/\D/g, "");
      if (!name || ean.length < 8) {
        status.textContent = ean.length < 8 ? t.invalid : t.name;
        return;
      }
      try {
        await hass.callWS({ type: `${DOMAIN}/barcode_set`, ean, name, brand: fields.brand.value.trim() || null, pack_grams: number(fields.grams.value), tare: number(fields.tare.value) });
      } catch (err) {
        status.textContent = err && err.code === "invalid_code" ? t.invalid : t.failed;
        return;
      }
      await this.openBarcodes();
    };
    this._overlay.hidden = false;
  };

  /** What a file would change; contradictions are decided one by one, nothing changes before "take over". */
  proto._previewBarcodes = async function _previewBarcodes(text, status) {
    const hass = this._hass;
    const t = barcodeTexts(hass);
    let seen;
    try {
      seen = await hass.callWS({ type: `${DOMAIN}/barcodes_preview`, text });
    } catch (err) {
      status.textContent = err && err.code === "invalid_file" ? t.badFile : t.failed;
      return;
    }
    const parts = [el("h2", "", t.previewTitle)];
    const sum = [t.previewNew(seen.new), t.previewKnown(seen.known)];
    if (seen.conflict_count) sum.push(t.previewConflict(seen.conflict_count));
    if (seen.problem_count) sum.push(t.previewProblems(seen.problem_count));
    const line = el("p", "", sum.join(" · "));
    line.dataset.role = "barcode-preview";
    parts.push(line);
    for (const e of seen.sample || []) parts.push(el("p", "hint", `${e.ean} · ${describe(e)}`));
    const boxes = [];
    if (seen.conflicts.length) {
      parts.push(el("p", "hint", t.conflictHint));
      const check = (label, role) => {
        const wrap = el("label", "check");
        const c = el("input");
        c.type = "checkbox";
        c.dataset.role = role;
        wrap.append(c, el("span", "", label));
        return [wrap, c];
      };
      if (seen.conflicts.length > 1) {
        const [wrap, all] = check(t.conflictAll, "barcode-conflict-all");
        all.addEventListener("change", () => boxes.forEach((b) => (b.box.checked = all.checked)));
        parts.push(wrap);
      }
      for (const c of seen.conflicts) {
        const [wrap, box] = check(`${c.ean} – ${t.mine}: ${describe(c.have)} · ${t.file}: ${describe(c.file)}`, "barcode-conflict");
        boxes.push({ ean: c.ean, box });
        parts.push(wrap);
      }
      if (seen.conflict_count > seen.conflicts.length) parts.push(el("p", "hint", t.conflictMore(seen.conflict_count - seen.conflicts.length)));
    }
    for (const p of seen.problems.slice(0, 10)) parts.push(el("p", "hint", `⚠ ${t.line(p.line)}: ${t.problem[p.reason]} ${[p.ean, p.name].filter(Boolean).join(" · ")}`));
    const error = el("p", "error");
    error.setAttribute("role", "alert");
    const buttons = el("div", "buttons");
    const submit = el("button", "submit", t.take);
    submit.type = "submit";
    submit.dataset.role = "barcode-take";
    submit.disabled = !(seen.new || seen.known || seen.conflicts.length);
    buttons.append(button("cancel", t.back, () => this.openBarcodes(), "barcode-back"), submit);
    this._form.replaceChildren(...parts, error, buttons);
    this._overlay.hidden = false;
    this._submit = async () => {
      submit.disabled = true;
      try {
        const res = await hass.callWS({ type: `${DOMAIN}/barcodes_import`, text, replace: boxes.filter((b) => b.box.checked).map((b) => b.ean) });
        await this.openBarcodes(t.done(res));
      } catch {
        error.textContent = t.failed;
        submit.disabled = false;
      }
    };
  };
}
