/**
 * Larder dashboard (7.38, Block 123, #267): own fields for products – organic, origin, for guests …
 * Defined once by an administrator, filled in by everyone at the product, usable in search and filter.
 * Without own fields nothing of this is to be seen besides the entry under More.
 */
const { button } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    menu: "🏷️ Eigene Felder",
    title: "Eigene Felder",
    intro: "Eigene Angaben zu deinen Produkten, z. B. Bio, Herkunft oder „Für Gäste“. Einmal hier festlegen, dann stehen sie auf jeder Produktkarte.",
    empty: "Noch kein eigenes Feld.",
    add: "＋ Neues Feld",
    edit: "Feld ändern",
    create: "Neues Feld",
    name: "Name",
    namePh: "z. B. Herkunft",
    type: "Art",
    types: { text: "Text", bool: "Ja / Nein", choice: "Auswahl" },
    typeFixed: "Die Art lässt sich später nicht mehr ändern.",
    options: "Auswahl",
    optionPh: "z. B. Regional",
    addOption: "＋ Weitere",
    drop: "Entfernen",
    save: "Speichern",
    back: "Zurück",
    close: "Schließen",
    remove: "Feld löschen",
    up: "Nach oben",
    down: "Nach unten",
    used: (n) => (n === 1 ? "bei 1 Produkt ausgefüllt" : `bei ${n} Produkten ausgefüllt`),
    unused: "noch nirgends ausgefüllt",
    removeAsk: (name, n) => `„${name}“ ist ${n === 1 ? "bei 1 Produkt" : `bei ${n} Produkten`} ausgefüllt. Beim Löschen gehen diese Angaben verloren.`,
    removeYes: "Trotzdem löschen",
    optionAsk: "Eine entfernte Auswahl wird noch benutzt. Diese Produkte verlieren die Angabe.",
    optionYes: "Trotzdem speichern",
    yes: "Ja",
    no: "Nein",
    none: "–",
    manage: "Felder verwalten",
    filterAll: (name) => `${name}: alle`,
    filterEmpty: "ohne Angabe",
    filterReset: "Filter aufheben",
    filterNone: "Kein Produkt passt zu diesem Filter.",
    failed: "Das hat nicht geklappt.",
    errors: { no_name: "Bitte einen Namen eintragen.", exists: "Dieses Feld gibt es schon.", too_many: "Mehr als 20 Felder gehen nicht.", no_options: "Bitte mindestens eine Auswahl eintragen.", not_found: "Dieses Feld gibt es nicht mehr." },
    exportFile: "💾 Eigene Felder (Sicherung)",
    importFile: "Eigene Felder einlesen",
    replace: "Vorhandene Angaben überschreiben",
    imported: (r) => `Eingelesen: ${r.fields} ${r.fields === 1 ? "Feld" : "Felder"}, ${r.values} ${r.values === 1 ? "Angabe" : "Angaben"}${r.kept ? `, ${r.kept} eigene behalten` : ""}${r.skipped ? `, ${r.skipped} übersprungen` : ""}.`,
    badFile: "Das ist keine Datei mit eigenen Feldern aus Larder.",
    dataHead: "Sichern und einlesen",
  },
  en: {
    menu: "🏷️ Own fields",
    title: "Own fields",
    intro: "Your own details about products, e.g. organic, origin or “for guests”. Define them here once and every product card has them.",
    empty: "No own field yet.",
    add: "＋ New field",
    edit: "Change field",
    create: "New field",
    name: "Name",
    namePh: "e.g. origin",
    type: "Kind",
    types: { text: "Text", bool: "Yes / no", choice: "Choice" },
    typeFixed: "The kind cannot be changed later.",
    options: "Choices",
    optionPh: "e.g. regional",
    addOption: "＋ Another",
    drop: "Remove",
    save: "Save",
    back: "Back",
    close: "Close",
    remove: "Delete field",
    up: "Move up",
    down: "Move down",
    used: (n) => (n === 1 ? "filled in for 1 product" : `filled in for ${n} products`),
    unused: "not filled in anywhere yet",
    removeAsk: (name, n) => `“${name}” is filled in for ${n === 1 ? "1 product" : `${n} products`}. Deleting it loses these details.`,
    removeYes: "Delete anyway",
    optionAsk: "A removed choice is still in use. These products lose the detail.",
    optionYes: "Save anyway",
    yes: "Yes",
    no: "No",
    none: "–",
    manage: "Manage fields",
    filterAll: (name) => `${name}: all`,
    filterEmpty: "not filled in",
    filterReset: "Clear filter",
    filterNone: "No product matches this filter.",
    failed: "That did not work.",
    errors: { no_name: "Please enter a name.", exists: "This field already exists.", too_many: "More than 20 fields are not possible.", no_options: "Please enter at least one choice.", not_found: "This field no longer exists." },
    exportFile: "💾 Own fields (backup)",
    importFile: "Import own fields",
    replace: "Overwrite existing details",
    imported: (r) => `Imported: ${r.fields} ${r.fields === 1 ? "field" : "fields"}, ${r.values} ${r.values === 1 ? "detail" : "details"}${r.kept ? `, ${r.kept} own kept` : ""}${r.skipped ? `, ${r.skipped} skipped` : ""}.`,
    badFile: "This is not a file with own fields from Larder.",
    dataHead: "Back up and import",
  },
  fr: {
    menu: "🏷️ Champs personnels",
    title: "Champs personnels",
    intro: "Vos propres indications sur les produits, p. ex. bio, origine ou « pour les invités ». Définissez-les une fois ici, elles figurent ensuite sur chaque fiche produit.",
    empty: "Aucun champ personnel pour l'instant.",
    add: "＋ Nouveau champ",
    edit: "Modifier le champ",
    create: "Nouveau champ",
    name: "Nom",
    namePh: "p. ex. origine",
    type: "Type",
    types: { text: "Texte", bool: "Oui / non", choice: "Choix" },
    typeFixed: "Le type ne peut plus être modifié ensuite.",
    options: "Choix possibles",
    optionPh: "p. ex. régional",
    addOption: "＋ Ajouter",
    drop: "Retirer",
    save: "Enregistrer",
    back: "Retour",
    close: "Fermer",
    remove: "Supprimer le champ",
    up: "Monter",
    down: "Descendre",
    used: (n) => (n === 1 ? "rempli pour 1 produit" : `rempli pour ${n} produits`),
    unused: "encore rempli nulle part",
    removeAsk: (name, n) => `« ${name} » est rempli pour ${n === 1 ? "1 produit" : `${n} produits`}. En le supprimant, ces indications sont perdues.`,
    removeYes: "Supprimer quand même",
    optionAsk: "Un choix retiré est encore utilisé. Ces produits perdent l'indication.",
    optionYes: "Enregistrer quand même",
    yes: "Oui",
    no: "Non",
    none: "–",
    manage: "Gérer les champs",
    filterAll: (name) => `${name} : tous`,
    filterEmpty: "non rempli",
    filterReset: "Effacer le filtre",
    filterNone: "Aucun produit ne correspond à ce filtre.",
    failed: "Cela n'a pas fonctionné.",
    errors: { no_name: "Veuillez saisir un nom.", exists: "Ce champ existe déjà.", too_many: "Pas plus de 20 champs.", no_options: "Veuillez saisir au moins un choix.", not_found: "Ce champ n'existe plus." },
    exportFile: "💾 Champs personnels (sauvegarde)",
    importFile: "Importer des champs personnels",
    replace: "Remplacer les indications existantes",
    imported: (r) => `Importé : ${r.fields} champ${r.fields === 1 ? "" : "s"}, ${r.values} indication${r.values === 1 ? "" : "s"}${r.kept ? `, ${r.kept} conservées` : ""}${r.skipped ? `, ${r.skipped} ignorées` : ""}.`,
    badFile: "Ce n'est pas un fichier de champs personnels de Larder.",
    dataHead: "Sauvegarder et importer",
  },
  nl: {
    menu: "🏷️ Eigen velden",
    title: "Eigen velden",
    intro: "Je eigen gegevens bij producten, bijv. bio, herkomst of ‘voor gasten’. Leg ze hier één keer vast, dan staan ze op elke productkaart.",
    empty: "Nog geen eigen veld.",
    add: "＋ Nieuw veld",
    edit: "Veld wijzigen",
    create: "Nieuw veld",
    name: "Naam",
    namePh: "bijv. herkomst",
    type: "Soort",
    types: { text: "Tekst", bool: "Ja / nee", choice: "Keuze" },
    typeFixed: "De soort kan later niet meer worden gewijzigd.",
    options: "Keuzes",
    optionPh: "bijv. regionaal",
    addOption: "＋ Nog een",
    drop: "Verwijderen",
    save: "Opslaan",
    back: "Terug",
    close: "Sluiten",
    remove: "Veld verwijderen",
    up: "Omhoog",
    down: "Omlaag",
    used: (n) => (n === 1 ? "ingevuld bij 1 product" : `ingevuld bij ${n} producten`),
    unused: "nog nergens ingevuld",
    removeAsk: (name, n) => `„${name}” is ingevuld bij ${n === 1 ? "1 product" : `${n} producten`}. Bij verwijderen gaan deze gegevens verloren.`,
    removeYes: "Toch verwijderen",
    optionAsk: "Een verwijderde keuze wordt nog gebruikt. Deze producten verliezen het gegeven.",
    optionYes: "Toch opslaan",
    yes: "Ja",
    no: "Nee",
    none: "–",
    manage: "Velden beheren",
    filterAll: (name) => `${name}: alle`,
    filterEmpty: "niet ingevuld",
    filterReset: "Filter wissen",
    filterNone: "Geen product past bij dit filter.",
    failed: "Dat is niet gelukt.",
    errors: { no_name: "Vul een naam in.", exists: "Dit veld bestaat al.", too_many: "Meer dan 20 velden kan niet.", no_options: "Vul minstens één keuze in.", not_found: "Dit veld bestaat niet meer." },
    exportFile: "💾 Eigen velden (back-up)",
    importFile: "Eigen velden inlezen",
    replace: "Bestaande gegevens overschrijven",
    imported: (r) => `Ingelezen: ${r.fields} ${r.fields === 1 ? "veld" : "velden"}, ${r.values} ${r.values === 1 ? "gegeven" : "gegevens"}${r.kept ? `, ${r.kept} eigen behouden` : ""}${r.skipped ? `, ${r.skipped} overgeslagen` : ""}.`,
    badFile: "Dit is geen bestand met eigen velden van Larder.",
    dataHead: "Opslaan en inlezen",
  },
};

export function fieldTexts(hass) {
  return pickLang(TEXT, hass);
}

/** Like product_key in the backend (casefold: "ß" compares as "ss"). */
const keyOf = (content) => String(content || "").split(/\s+/).filter(Boolean).join(" ").toLowerCase().replaceAll("ß", "ss");
const EMPTY = "\u0000"; // filter "not filled in"

/** The values of a product by field id. */
export function valuesOf(data, content) {
  const entry = data && data.values && data.values[keyOf(content)];
  return (entry && entry.values) || {};
}

/** Found by the search: the text or the choice, for yes/no the name of the field. */
export function fieldHit(data, content, query) {
  const q = String(query || "").trim().toLocaleLowerCase();
  if (!q || !data || !data.fields) return null;
  const own = valuesOf(data, content);
  for (const f of data.fields) {
    const value = own[f.id];
    const text = value === true ? f.name : typeof value === "string" ? value : "";
    if (text && text.toLocaleLowerCase().includes(q)) return value === true ? f.name : `${f.name}: ${value}`;
  }
  return null;
}

/** Does a product fit the chosen filters ({field id: value as text})? */
export function fieldsFit(data, content, filter) {
  const own = valuesOf(data, content);
  return Object.entries(filter || {}).every(([id, want]) => {
    if (!data.fields.some((f) => f.id === id)) return true; // the field is gone
    const value = own[id];
    return want === EMPTY ? value === undefined : value !== undefined && String(value).toLocaleLowerCase() === want.toLocaleLowerCase();
  });
}

export function installFields(Dashboard, { el, DOMAIN, isAdmin }) {
  const proto = Dashboard.prototype;
  const labelled = (label, control, cls = "") => {
    const wrap = el("label", cls, label);
    wrap.append(control);
    return wrap;
  };
  const option = (value, label) => {
    const o = el("option", "", label);
    o.value = value;
    return o;
  };

  /** Fields and values; asked once, `fresh` asks again. Never fails: without an answer there are no fields. */
  proto.loadFields = async function loadFields(fresh = false) {
    const hass = this._hass;
    if (!hass || !hass.callWS) return null;
    if (fresh) this._fieldsAsked = null;
    if (!this._fieldsAsked) {
      this._fieldsAsked = hass
        .callWS({ type: `${DOMAIN}/fields` })
        .then((res) => this._takeFields(res))
        .catch(() => {
          this._fieldsAsked = null; // the next time again
          return this._fields || null;
        });
    }
    return this._fieldsAsked;
  };

  proto._takeFields = function _takeFields(res) {
    this._fields = { fields: Array.isArray(res && res.fields) ? res.fields : [], values: (res && res.values) || {} };
    return this._fields;
  };

  const has = (dashboard) => !!(dashboard._fields && dashboard._fields.fields.length);

  proto.fieldHit = function hit(content, query) {
    return has(this) ? fieldHit(this._fields, content, query) : null;
  };

  /** The search knows the own fields as soon as they are there; asked with the first query. */
  proto._fieldsForSearch = function _fieldsForSearch(input, done = null) {
    if (this._fields) return;
    this.loadFields().then((data) => {
      if (!data || !data.fields.length || !input.isConnected || !input.value.trim()) return;
      if (done) done();
      else if (this._view === "containers") this._refreshResults(); // 7.48 (#502): drawing the whole page would take the focus away
      else {
        this._sig = "";
        this._update();
      }
    });
  };

  /** "Bio · Herkunft: Spanien" for the stock view, empty without values. */
  proto.fieldsLine = function fieldsLine(content) {
    if (!has(this)) return null;
    const own = valuesOf(this._fields, content);
    const t = fieldTexts(this._hass);
    const parts = this._fields.fields
      .filter((f) => own[f.id] !== undefined)
      .map((f) => (own[f.id] === true ? f.name : `${f.name}: ${own[f.id] === false ? t.no : own[f.id]}`));
    if (!parts.length) return null;
    const line = el("div", "sub", parts.join(" · "));
    line.dataset.role = "own-fields";
    return line;
  };

  /** The same right below the name on the product card; follows the inputs further down. */
  proto.fieldsHead = function fieldsHead(content) {
    const head = el("div");
    this._fieldsHead = () => head.replaceChildren(...[this.fieldsLine(content)].filter(Boolean));
    this._fieldsHead();
    return head;
  };

  /** The inputs on the product card; each is saved on its own. */
  proto.fieldInputs = function fieldInputs(content) {
    if (!has(this)) return [];
    const hass = this._hass;
    const t = fieldTexts(hass);
    const box = el("section", "ownfields");
    box.dataset.role = "field-inputs";
    box.append(el("h3", "", t.title));
    for (const f of this._fields.fields) {
      const value = valuesOf(this._fields, content)[f.id];
      const input = el(f.type === "text" ? "input" : "select");
      if (f.type === "text") {
        input.type = "text";
        input.maxLength = 120;
        const known = [...new Set(Object.values(this._fields.values).map((v) => v.values[f.id]).filter(Boolean))].sort((a, b) => a.localeCompare(b));
        if (known.length) {
          const list = el("datalist");
          list.id = `larder-f-${f.id}`;
          list.append(...known.map((k) => option(k, "")));
          input.setAttribute("list", list.id);
          box.append(list);
        }
      } else {
        input.append(option("", t.none), ...(f.type === "bool" ? [option("true", t.yes), option("false", t.no)] : f.options.map((o) => option(o, o))));
      }
      let before = value === undefined ? "" : String(value);
      input.value = before;
      input.dataset.f = `field-${f.id}`;
      input.addEventListener("change", async () => {
        const text = input.value.trim();
        const send = text === "" ? null : f.type === "bool" ? text === "true" : text;
        try {
          this._takeFields(await hass.callWS({ type: `${DOMAIN}/field_value`, content, field_id: f.id, value: send }));
          before = text;
          if (this._fieldsHead) this._fieldsHead();
          if (this._view === "stock") {
            this._sig = "";
            this._update();
          }
        } catch {
          input.value = before;
          this.showNotice(t.failed);
        }
      });
      box.append(labelled(f.name, input, "ownfield"));
    }
    if (isAdmin(hass)) box.append(button("link", t.manage, () => this.openFields(), "fields-manage"));
    return [box];
  };

  // ----- filter of the stock view -----

  proto.fieldFilterOn = function fieldFilterOn() {
    return has(this) && this._fields.fields.some((f) => (this._fieldFilter || {})[f.id]);
  };

  /** Products and groups that fit the chosen filter. */
  proto.filterByFields = function filterByFields(products, groups) {
    if (!this.fieldFilterOn()) return { products, groups };
    const shown = products.filter((p) => fieldsFit(this._fields, p.name, this._fieldFilter));
    const names = new Set(shown.map((p) => p.name));
    return { products: shown, groups: (groups || []).filter((g) => g.members.some((m) => names.has(m.name))) };
  };

  /** One choice per field; only what these products have filled in is offered. */
  proto.fieldFilterBar = function fieldFilterBar(products, redraw) {
    if (!has(this)) return null;
    const t = fieldTexts(this._hass);
    const bar = el("div", "fieldfilter");
    bar.dataset.role = "field-filter";
    const filter = (this._fieldFilter = this._fieldFilter || {});
    const reset = button("link", t.filterReset, () => {
      this._fieldFilter = {};
      for (const s of bar.querySelectorAll("select")) s.value = "";
      reset.hidden = true;
      redraw();
    }, "field-filter-reset");
    for (const f of this._fields.fields) {
      const used = new Map();
      for (const p of products) {
        const value = valuesOf(this._fields, p.name)[f.id];
        if (value !== undefined && !used.has(String(value).toLocaleLowerCase())) used.set(String(value).toLocaleLowerCase(), String(value));
      }
      if (!used.size && !filter[f.id]) continue;
      const select = el("select");
      select.dataset.field = f.id;
      select.setAttribute("aria-label", f.name);
      const name = (v) => (f.type === "bool" ? (v === "true" ? t.yes : t.no) : v);
      const values = f.type === "choice" ? f.options.filter((o) => used.has(o.toLocaleLowerCase())) : [...used.values()].sort((a, b) => (f.type === "bool" ? b.localeCompare(a) : a.localeCompare(b)));
      select.append(option("", t.filterAll(f.name)), ...values.map((v) => option(v, `${f.name}: ${name(v)}`)), option(EMPTY, `${f.name}: ${t.filterEmpty}`));
      if (filter[f.id] && ![...select.options].some((o) => o.value === filter[f.id])) delete filter[f.id];
      select.value = filter[f.id] || "";
      select.addEventListener("change", () => {
        if (select.value) this._fieldFilter[f.id] = select.value;
        else delete this._fieldFilter[f.id];
        reset.hidden = !this.fieldFilterOn();
        redraw();
      });
      bar.append(select);
    }
    if (!bar.children.length) return null;
    reset.hidden = !this.fieldFilterOn();
    bar.append(reset);
    return bar;
  };

  proto.fieldFilterNone = function fieldFilterNone() {
    return el("p", "note", fieldTexts(this._hass).filterNone);
  };

  // ----- 🏷️ the page to define them -----

  const message = (t, err) => (err && t.errors[err.code]) || t.failed;

  proto.openFields = async function openFields(note = "") {
    const hass = this._hass;
    if (!isAdmin(hass)) return;
    const t = fieldTexts(hass);
    const data = (await this.loadFields(true)) || this._takeFields(null);
    const status = el("p", "hint", note);
    status.setAttribute("role", "status");
    status.dataset.role = "fields-status";
    const list = el("div", "fieldlist");
    list.dataset.role = "field-list";
    data.fields.forEach((f, n) => {
      const used = Object.values(data.values).filter((v) => v.values[f.id] !== undefined).length;
      const row = el("div", "fieldrow");
      row.dataset.id = f.id;
      const open = button("barcoderow", "", () => this._editField(f), "field-edit");
      open.append(el("span", "name", f.name), el("span", "sub", `${t.types[f.type]}${f.type === "choice" ? ` (${f.options.join(", ")})` : ""} · ${used ? t.used(used) : t.unused}`));
      const move = (by, sign, label) => {
        const b = button("fieldmove", sign, async () => {
          try {
            this._takeFields(await hass.callWS({ type: `${DOMAIN}/field_move`, field_id: f.id, by }));
            this.openFields();
          } catch (err) {
            status.textContent = message(t, err);
          }
        });
        b.setAttribute("aria-label", `${label}: ${f.name}`);
        b.disabled = by < 0 ? n === 0 : n === data.fields.length - 1;
        return b;
      };
      row.append(open, move(-1, "↑", t.up), move(1, "↓", t.down));
      list.append(row);
    });
    if (!data.fields.length) list.append(el("p", "note", t.empty));

    // export and import
    const files = el("details", "labellook");
    files.append(el("summary", "", t.dataHead));
    if (data.fields.length) {
      const link = el("a", "pdf", t.exportFile);
      link.dataset.role = "fields-export";
      link.target = "_blank";
      link.rel = "noopener";
      files.append(link);
      Promise.resolve(this._signedUrl(`/api/${DOMAIN}/export/fields.json`)).then((url) => (link.href = url), () => (status.textContent = t.failed));
    }
    const file = el("input");
    file.type = "file";
    file.accept = ".json,application/json";
    file.dataset.f = "fields-file";
    const replace = el("input");
    replace.type = "checkbox";
    replace.dataset.f = "fields-replace";
    const check = el("label", "check");
    check.append(replace, el("span", "", t.replace));
    file.addEventListener("change", async () => {
      const chosen = file.files && file.files[0];
      if (!chosen) return;
      try {
        const res = await hass.callWS({ type: `${DOMAIN}/fields_import`, data: JSON.parse(await chosen.text()), replace: replace.checked });
        this._takeFields(res);
        this.openFields(t.imported(res.result));
      } catch {
        status.textContent = t.badFile;
      }
      file.value = "";
    });
    files.append(labelled(t.importFile, file), check);

    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.close, () => {
      this._closeDialog();
      this._sig = "";
      this._update();
    }, "fields-close"));
    this._form.replaceChildren(el("h2", "", t.title), el("p", "hint", t.intro), status, list, button("outline", t.add, () => this._editField(null), "field-add"), files, buttons);
    this._submit = null;
    this._overlay.hidden = false;
  };

  /** Add or change one field. */
  proto._editField = function _editField(field) {
    const hass = this._hass;
    const t = fieldTexts(hass);
    const error = el("div", "error");
    error.setAttribute("role", "alert");
    const name = el("input");
    name.type = "text";
    name.maxLength = 40;
    name.placeholder = t.namePh;
    name.value = field ? field.name : "";
    name.dataset.f = "field-name";
    const kind = el("select");
    kind.dataset.f = "field-kind";
    kind.append(...["bool", "choice", "text"].map((k) => option(k, t.types[k])));
    kind.value = field ? field.type : "bool";
    kind.disabled = !!field;
    const choices = el("div", "fieldoptions");
    choices.dataset.role = "field-options";
    const rows = el("div");
    const addRow = (value = "") => {
      const row = el("div", "fieldrow");
      const input = el("input");
      input.type = "text";
      input.maxLength = 40;
      input.placeholder = t.optionPh;
      input.value = value;
      input.setAttribute("aria-label", t.options);
      if (value) input.dataset.was = value; // renamed: the products move along
      const drop = button("fieldmove", "✕", () => row.remove());
      drop.setAttribute("aria-label", `${t.drop}${value ? `: ${value}` : ""}`);
      row.append(input, drop);
      rows.append(row);
      return input;
    };
    for (const o of (field && field.options) || ["", ""]) addRow(o);
    choices.append(el("div", "hint", t.options), rows, button("link", t.addOption, () => addRow().focus(), "field-option-add"));
    const sync = () => (choices.hidden = kind.value !== "choice");
    kind.addEventListener("change", sync);
    sync();

    // a second tap when something filled in would be lost
    const confirm = (text, label, run) => {
      const yes = button("outline", label, run, "field-force");
      error.replaceChildren(el("p", "", text), yes);
    };
    const save = async (force = false) => {
      error.textContent = "";
      const msg = { type: `${DOMAIN}/field_save`, name: name.value.trim(), kind: kind.value, ...(field ? { field_id: field.id } : {}), ...(force ? { force: true } : {}) };
      if (kind.value === "choice") {
        msg.options = [...rows.querySelectorAll("input")].filter((i) => i.value.trim()).map((i) => ({ name: i.value.trim(), ...(i.dataset.was ? { was: i.dataset.was } : {}) }));
      }
      try {
        this._takeFields(await hass.callWS(msg));
        await this.openFields();
      } catch (err) {
        if (err && err.code === "in_use") confirm(t.optionAsk, t.optionYes, () => save(true));
        else error.textContent = message(t, err);
      }
    };
    const remove = async (force = false) => {
      error.textContent = "";
      try {
        this._takeFields(await hass.callWS({ type: `${DOMAIN}/field_remove`, field_id: field.id, ...(force ? { force: true } : {}) }));
        await this.openFields();
      } catch (err) {
        const used = Object.values(this._fields.values).filter((v) => v.values[field.id] !== undefined).length;
        if (err && err.code === "in_use") confirm(t.removeAsk(field.name, used), t.removeYes, () => remove(true));
        else error.textContent = message(t, err);
      }
    };
    const buttons = el("div", "buttons");
    const submit = el("button", "submit", t.save);
    submit.type = "submit";
    submit.dataset.role = "field-save";
    buttons.append(button("cancel", t.back, () => this.openFields(), "field-back"), submit);
    this._form.replaceChildren(
      el("h2", "", field ? t.edit : t.create),
      labelled(t.name, name),
      labelled(t.type, kind),
      ...(field ? [] : [el("p", "hint", t.typeFixed)]),
      choices,
      error,
      ...(field ? [button("link", t.remove, () => remove(), "field-remove")] : []),
      buttons,
    );
    this._submit = () => save();
    this._overlay.hidden = false;
    if (!field) setTimeout(() => name.focus(), 0);
  };
}
