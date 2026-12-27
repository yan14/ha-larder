/**
 * Larder dashboard (7.42, #496): the animals, what they must not have, and how long their food lasts.
 *
 * * "Our animals": name, kind, intolerances; how long the food lasts for all of them and what it costs a month.
 * * Checks of the products on the shopping list, in the dialogs of putting away and in the product view. They never say
 *   that something fits – at most that it is not in the ingredients.
 * * Product view: kind of food, amounts per day, days after opening, ingredients (Open Pet Food Facts, typed, photo).
 * Only with the feature *Pets*. `installPetFood` attaches the methods to the dashboard class.
 */

const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    menu: "🐾 Unsere Tiere",
    title: "Unsere Tiere",
    intro: "Trag ein, was ein Tier nicht bekommen darf. Larder prüft damit Futter beim Einräumen und auf der Einkaufsliste.",
    none: "Noch kein Tier eingetragen.",
    add: "＋ Tier hinzufügen",
    create: "Neues Tier",
    edit: "Tier ändern",
    name: "Name",
    kind: "Tierart",
    kinds: { cat: "Katze", dog: "Hund", small: "Kleintier", bird: "Vogel", fish: "Fisch", other: "Anderes Tier" },
    avoid: "Darf nicht bekommen",
    avoidOwn: "Anderes, mit Komma getrennt",
    avoidNone: "keine Unverträglichkeit eingetragen",
    avoidLine: (terms) => `kein: ${terms}`,
    terms: { chicken: "Huhn", turkey: "Pute", duck: "Ente", beef: "Rind", pork: "Schwein", lamb: "Lamm", rabbit: "Kaninchen", fish: "Fisch", egg: "Ei", milk: "Milch", grain: "Getreide", wheat: "Weizen", corn: "Mais", soy: "Soja", potato: "Kartoffel", pea: "Erbse" },
    save: "Speichern",
    back: "Zurück",
    close: "Schließen",
    remove: "Tier löschen",
    removeAsk: (name) => `${name} mit allen Tagesmengen löschen?`,
    removeYes: "Ja, löschen",
    errors: { no_name: "Bitte einen Namen eintragen.", exists: "Dieses Tier gibt es schon.", too_many: "Mehr als 20 Tiere gehen nicht.", not_found: "Dieses Tier gibt es nicht mehr." },
    failed: "Das hat nicht geklappt.",
    contains: (name, terms) => `🚫 ${name}: enthält ${terms}`,
    unclear: (name, terms) => `❔ ${name}: ${terms} nicht ausgeschlossen`,
    unknown: (name) => `❔ ${name}: Zutaten unbekannt`,
    not_listed: (name, terms) => `${name}: ${terms} steht nicht in den Zutaten`,
    caution: "Nur ein Hinweis nach Name und Zutatenliste. Rezepturen ändern sich, im Zweifel zählt die Packung. Fragen zur Verträglichkeit beantwortet die Tierarztpraxis.",
    reach: "So lange reicht das Futter",
    reachNone: "Trag in der Produktansicht ein, wie viel ein Tier am Tag bekommt. Dann steht hier, wie lange das Futter reicht.",
    days: (n) => (n === 0 ? "reicht keinen ganzen Tag mehr" : n === 1 ? "reicht noch 1 Tag" : `reicht noch ${n} Tage`),
    noStock: "nichts mehr da",
    noSize: "Packungsgröße fehlt",
    costTotal: (v) => `Futter kostet etwa ${v} im Monat.`,
    costOf: (name, v) => `${name}: ${v}`,
    costMissing: (names) => `Ohne Preis und nicht mitgerechnet: ${names}`,
    section: "🐾 Futter",
    food: "Art",
    foods: { "": "nicht bekannt", wet: "Nassfutter", dry: "Trockenfutter", treat: "Snack", none: "kein Futter" },
    amounts: "Menge am Tag",
    amountOf: (name) => `${name}, Menge am Tag`,
    units: { g: "g", ml: "ml", pcs: "Stück" },
    opened: "Nach dem Öffnen haltbar (Tage)",
    openedDefault: (n, wet) => (wet ? `Ohne Angabe rechnet Larder mit ${n} Tagen im Kühlschrank. Was auf der Packung steht, geht vor.` : `Ohne Angabe rechnet Larder mit ${n} Tagen, trocken und gut verschlossen. Was auf der Packung steht, geht vor.`),
    ingredients: "Zutaten",
    ingredientsPh: "wie auf der Packung",
    sources: { openpetfoodfacts: "aus Open Pet Food Facts", photo: "vom Etikettfoto", manual: "von Hand" },
    lookup: "Bei Open Pet Food Facts nachsehen",
    lookupNone: "Dort stehen keine Zutaten.",
    photo: "📷 Etikett fotografieren",
    reading: "Das Etikett wird gelesen …",
    read: "Gelesen. Bitte mit der Packung vergleichen, dann speichern.",
    feed: "Futtermittel",
    feeds: { "": "nicht bekannt", complete: "Alleinfutter", complementary: "Ergänzungsfutter" },
    analysis: "Analyse (%)",
    values: { protein: "Rohprotein", fat: "Rohfett", fibre: "Rohfaser", ash: "Rohasche", moisture: "Feuchte" },
    saved: "Gespeichert.",
  },
  en: {
    menu: "🐾 Our animals",
    title: "Our animals",
    intro: "Enter what an animal must not have. Larder then checks food when putting it away and on the shopping list.",
    none: "No animal entered yet.",
    add: "＋ Add an animal",
    create: "New animal",
    edit: "Change animal",
    name: "Name",
    kind: "Kind",
    kinds: { cat: "Cat", dog: "Dog", small: "Small animal", bird: "Bird", fish: "Fish", other: "Other animal" },
    avoid: "Must not have",
    avoidOwn: "Something else, separated by commas",
    avoidNone: "no intolerance entered",
    avoidLine: (terms) => `no: ${terms}`,
    terms: { chicken: "chicken", turkey: "turkey", duck: "duck", beef: "beef", pork: "pork", lamb: "lamb", rabbit: "rabbit", fish: "fish", egg: "egg", milk: "milk", grain: "cereals", wheat: "wheat", corn: "maize", soy: "soy", potato: "potato", pea: "pea" },
    save: "Save",
    back: "Back",
    close: "Close",
    remove: "Delete animal",
    removeAsk: (name) => `Delete ${name} with all amounts per day?`,
    removeYes: "Yes, delete",
    errors: { no_name: "Please enter a name.", exists: "This animal already exists.", too_many: "More than 20 animals are not possible.", not_found: "This animal no longer exists." },
    failed: "That did not work.",
    contains: (name, terms) => `🚫 ${name}: contains ${terms}`,
    unclear: (name, terms) => `❔ ${name}: ${terms} not ruled out`,
    unknown: (name) => `❔ ${name}: ingredients unknown`,
    not_listed: (name, terms) => `${name}: ${terms} not in the ingredients`,
    caution: "Only a hint from the name and the list of ingredients. Recipes change; when in doubt, the package counts. Ask your vet about intolerances.",
    reach: "How long the food lasts",
    reachNone: "Enter in the product view how much an animal gets per day. Then this shows how long the food lasts.",
    days: (n) => (n === 0 ? "does not last a whole day" : n === 1 ? "lasts 1 more day" : `lasts ${n} more days`),
    noStock: "none left",
    noSize: "pack size missing",
    costTotal: (v) => `Food costs about ${v} a month.`,
    costOf: (name, v) => `${name}: ${v}`,
    costMissing: (names) => `Without a price and not counted: ${names}`,
    section: "🐾 Food",
    food: "Kind",
    foods: { "": "not known", wet: "Wet food", dry: "Dry food", treat: "Treat", none: "not food" },
    amounts: "Amount per day",
    amountOf: (name) => `${name}, amount per day`,
    units: { g: "g", ml: "ml", pcs: "pcs" },
    opened: "Keeps after opening (days)",
    openedDefault: (n, wet) => (wet ? `Without an entry Larder counts ${n} days in the fridge. What the package says comes first.` : `Without an entry Larder counts ${n} days, dry and well closed. What the package says comes first.`),
    ingredients: "Ingredients",
    ingredientsPh: "as on the package",
    sources: { openpetfoodfacts: "from Open Pet Food Facts", photo: "from a photo of the label", manual: "typed in" },
    lookup: "Look it up at Open Pet Food Facts",
    lookupNone: "There are no ingredients there.",
    photo: "📷 Photograph the label",
    reading: "Reading the label …",
    read: "Read. Please compare with the package, then save.",
    feed: "Feed",
    feeds: { "": "not known", complete: "Complete food", complementary: "Complementary food" },
    analysis: "Analysis (%)",
    values: { protein: "Crude protein", fat: "Crude fat", fibre: "Crude fibre", ash: "Crude ash", moisture: "Moisture" },
    saved: "Saved.",
  },
  fr: {
    menu: "🐾 Nos animaux",
    title: "Nos animaux",
    intro: "Indiquez ce qu'un animal ne doit pas recevoir. Larder vérifie alors les aliments au rangement et sur la liste de courses.",
    none: "Aucun animal pour l'instant.",
    add: "＋ Ajouter un animal",
    create: "Nouvel animal",
    edit: "Modifier l'animal",
    name: "Nom",
    kind: "Espèce",
    kinds: { cat: "Chat", dog: "Chien", small: "Petit animal", bird: "Oiseau", fish: "Poisson", other: "Autre animal" },
    avoid: "Ne doit pas recevoir",
    avoidOwn: "Autre chose, séparé par des virgules",
    avoidNone: "aucune intolérance indiquée",
    avoidLine: (terms) => `sans : ${terms}`,
    terms: { chicken: "poulet", turkey: "dinde", duck: "canard", beef: "bœuf", pork: "porc", lamb: "agneau", rabbit: "lapin", fish: "poisson", egg: "œuf", milk: "lait", grain: "céréales", wheat: "blé", corn: "maïs", soy: "soja", potato: "pomme de terre", pea: "pois" },
    save: "Enregistrer",
    back: "Retour",
    close: "Fermer",
    remove: "Supprimer l'animal",
    removeAsk: (name) => `Supprimer ${name} avec toutes les quantités par jour ?`,
    removeYes: "Oui, supprimer",
    errors: { no_name: "Veuillez saisir un nom.", exists: "Cet animal existe déjà.", too_many: "Pas plus de 20 animaux.", not_found: "Cet animal n'existe plus." },
    failed: "Cela n'a pas fonctionné.",
    contains: (name, terms) => `🚫 ${name} : contient ${terms}`,
    unclear: (name, terms) => `❔ ${name} : ${terms} pas exclu`,
    unknown: (name) => `❔ ${name} : ingrédients inconnus`,
    not_listed: (name, terms) => `${name} : ${terms} absent des ingrédients`,
    caution: "Simple indication d'après le nom et la liste d'ingrédients. Les recettes changent ; en cas de doute, l'emballage fait foi. Pour les intolérances, demandez au vétérinaire.",
    reach: "Combien de temps dure la nourriture",
    reachNone: "Indiquez sur la fiche produit combien un animal reçoit par jour. La durée s'affiche alors ici.",
    days: (n) => (n === 0 ? "ne suffit plus pour un jour entier" : n === 1 ? "suffit encore 1 jour" : `suffit encore ${n} jours`),
    noStock: "plus rien",
    noSize: "taille du paquet manquante",
    costTotal: (v) => `La nourriture coûte environ ${v} par mois.`,
    costOf: (name, v) => `${name} : ${v}`,
    costMissing: (names) => `Sans prix et non compté : ${names}`,
    section: "🐾 Nourriture",
    food: "Type",
    foods: { "": "inconnu", wet: "Aliment humide", dry: "Aliment sec", treat: "Friandise", none: "pas un aliment" },
    amounts: "Quantité par jour",
    amountOf: (name) => `${name}, quantité par jour`,
    units: { g: "g", ml: "ml", pcs: "pièces" },
    opened: "Se conserve après ouverture (jours)",
    openedDefault: (n, wet) => (wet ? `Sans indication, Larder compte ${n} jours au réfrigérateur. L'emballage est prioritaire.` : `Sans indication, Larder compte ${n} jours, au sec et bien fermé. L'emballage est prioritaire.`),
    ingredients: "Ingrédients",
    ingredientsPh: "comme sur l'emballage",
    sources: { openpetfoodfacts: "d'Open Pet Food Facts", photo: "d'une photo de l'étiquette", manual: "saisi à la main" },
    lookup: "Chercher sur Open Pet Food Facts",
    lookupNone: "Aucun ingrédient n'y figure.",
    photo: "📷 Photographier l'étiquette",
    reading: "Lecture de l'étiquette …",
    read: "Lu. Comparez avec l'emballage, puis enregistrez.",
    feed: "Aliment",
    feeds: { "": "inconnu", complete: "Aliment complet", complementary: "Aliment complémentaire" },
    analysis: "Analyse (%)",
    values: { protein: "Protéines brutes", fat: "Matières grasses", fibre: "Fibres brutes", ash: "Cendres brutes", moisture: "Humidité" },
    saved: "Enregistré.",
  },
  nl: {
    menu: "🐾 Onze dieren",
    title: "Onze dieren",
    intro: "Vul in wat een dier niet mag krijgen. Larder controleert voer dan bij het opruimen en op de boodschappenlijst.",
    none: "Nog geen dier ingevuld.",
    add: "＋ Dier toevoegen",
    create: "Nieuw dier",
    edit: "Dier wijzigen",
    name: "Naam",
    kind: "Diersoort",
    kinds: { cat: "Kat", dog: "Hond", small: "Klein dier", bird: "Vogel", fish: "Vis", other: "Ander dier" },
    avoid: "Mag niet krijgen",
    avoidOwn: "Iets anders, met komma's gescheiden",
    avoidNone: "geen intolerantie ingevuld",
    avoidLine: (terms) => `geen: ${terms}`,
    terms: { chicken: "kip", turkey: "kalkoen", duck: "eend", beef: "rund", pork: "varken", lamb: "lam", rabbit: "konijn", fish: "vis", egg: "ei", milk: "melk", grain: "granen", wheat: "tarwe", corn: "maïs", soy: "soja", potato: "aardappel", pea: "erwt" },
    save: "Opslaan",
    back: "Terug",
    close: "Sluiten",
    remove: "Dier verwijderen",
    removeAsk: (name) => `${name} met alle hoeveelheden per dag verwijderen?`,
    removeYes: "Ja, verwijderen",
    errors: { no_name: "Vul een naam in.", exists: "Dit dier bestaat al.", too_many: "Meer dan 20 dieren kan niet.", not_found: "Dit dier bestaat niet meer." },
    failed: "Dat is niet gelukt.",
    contains: (name, terms) => `🚫 ${name}: bevat ${terms}`,
    unclear: (name, terms) => `❔ ${name}: ${terms} niet uitgesloten`,
    unknown: (name) => `❔ ${name}: ingrediënten onbekend`,
    not_listed: (name, terms) => `${name}: ${terms} staat niet bij de ingrediënten`,
    caution: "Alleen een aanwijzing op basis van naam en ingrediënten. Recepten veranderen; bij twijfel telt de verpakking. Vraag de dierenarts naar intoleranties.",
    reach: "Zo lang gaat het voer mee",
    reachNone: "Vul bij het product in hoeveel een dier per dag krijgt. Dan staat hier hoe lang het voer meegaat.",
    days: (n) => (n === 0 ? "niet genoeg voor een hele dag" : n === 1 ? "nog voor 1 dag" : `nog voor ${n} dagen`),
    noStock: "niets meer in huis",
    noSize: "grootte van de verpakking ontbreekt",
    costTotal: (v) => `Voer kost ongeveer ${v} per maand.`,
    costOf: (name, v) => `${name}: ${v}`,
    costMissing: (names) => `Zonder prijs en niet meegeteld: ${names}`,
    section: "🐾 Voer",
    food: "Soort",
    foods: { "": "niet bekend", wet: "Natvoer", dry: "Droogvoer", treat: "Snack", none: "geen voer" },
    amounts: "Hoeveelheid per dag",
    amountOf: (name) => `${name}, hoeveelheid per dag`,
    units: { g: "g", ml: "ml", pcs: "stuks" },
    opened: "Houdbaar na openen (dagen)",
    openedDefault: (n, wet) => (wet ? `Zonder opgave rekent Larder met ${n} dagen in de koelkast. Wat op de verpakking staat gaat voor.` : `Zonder opgave rekent Larder met ${n} dagen, droog en goed gesloten. Wat op de verpakking staat gaat voor.`),
    ingredients: "Ingrediënten",
    ingredientsPh: "zoals op de verpakking",
    sources: { openpetfoodfacts: "van Open Pet Food Facts", photo: "van een foto van het etiket", manual: "met de hand" },
    lookup: "Opzoeken bij Open Pet Food Facts",
    lookupNone: "Daar staan geen ingrediënten.",
    photo: "📷 Etiket fotograferen",
    reading: "Het etiket wordt gelezen …",
    read: "Gelezen. Vergelijk met de verpakking en sla dan op.",
    feed: "Voertype",
    feeds: { "": "niet bekend", complete: "Volledig voer", complementary: "Aanvullend voer" },
    analysis: "Analyse (%)",
    values: { protein: "Ruw eiwit", fat: "Ruw vet", fibre: "Ruwe celstof", ash: "Ruwe as", moisture: "Vocht" },
    saved: "Opgeslagen.",
  },
};

export function petFoodTexts(hass) {
  return pickLang(TEXT, hass);
}

/** The words of a check in the user's language; own terms stay as typed. */
export function checkText(hass, c) {
  const t = petFoodTexts(hass);
  return t[c.level](c.name, c.terms.map((term) => t.terms[term] || term).join(", "));
}

const ICONS = { cat: "🐈", dog: "🐕", small: "🐹", bird: "🐦", fish: "🐟", other: "🐾" };

export function installPetFood(Dashboard, { el, DOMAIN, petsOn, isPet, preparePhoto }) {
  const proto = Dashboard.prototype;
  const button = (cls, label, run, role) => {
    const b = el("button", cls, label);
    b.type = "button";
    if (role) b.dataset.role = role;
    b.addEventListener("click", run);
    return b;
  };
  const labelled = (label, control, cls = "") => {
    const wrap = el("label", cls, label);
    wrap.append(control);
    return wrap;
  };
  const select = (texts, value, role) => {
    const s = el("select");
    s.dataset.f = role;
    for (const [key, label] of Object.entries(texts)) {
      const o = el("option", "", label);
      o.value = key;
      s.append(o);
    }
    s.value = value || "";
    return s;
  };
  const field = (role, value, mode = "decimal") => {
    const i = el("input");
    i.type = "text";
    i.inputMode = mode;
    i.maxLength = 8;
    i.dataset.f = role;
    i.value = value;
    return i;
  };
  const lang = (hass) => String((hass && hass.language) || "de");
  const euro = (hass, v) => new Intl.NumberFormat(lang(hass), { style: "currency", currency: "EUR" }).format(v);
  const shown = (hass, v) => (v === undefined || v === null ? "" : new Intl.NumberFormat(lang(hass), { maximumFractionDigits: 2, useGrouping: false }).format(v));
  const numberOf = (text) => {
    const n = Number(String(text).trim().replace(",", "."));
    return String(text).trim() && Number.isFinite(n) && n >= 0 ? n : null;
  };
  const errorText = (t, err) => (err && t.errors[err.code]) || t.failed;

  /** Lines for the checks; `all`: also when nothing was found in the ingredients. */
  const checkLines = (hass, checks, all = false) =>
    (checks || []).filter((c) => all || c.level !== "not_listed").map((c) => {
      const line = el("span", `sub petcheck ${c.level}`, checkText(hass, c));
      line.dataset.role = "pet-check";
      return line;
    });

  // ----- shopping list and putting away -----

  /** Ask for several products at once: [{content, ean}] → a list of checks each; [] when nothing can be said. */
  proto.petChecks = async function petChecks(items) {
    if (!petsOn() || !items.length) return [];
    try {
      const res = await this._hass.callWS({ type: `${DOMAIN}/pet_check`, items: items.slice(0, 300) });
      return (res && res.items) || [];
    } catch {
      return [];
    }
  };

  proto.loadShopPets = async function loadShopPets(data, nameOf) {
    this._shopPets = {};
    if (!petsOn() || !data || !Array.isArray(data.items)) return;
    const names = [...new Set(data.items.map((i) => nameOf(i.summary)))].slice(0, 300);
    const found = await this.petChecks(names.map((content) => ({ content })));
    found.forEach((checks, i) => {
      if (checks.length) this._shopPets[names[i]] = checks;
    });
  };

  proto.shopPetLines = function shopPetLines(name) {
    return petsOn() ? checkLines(this._hass, (this._shopPets || {})[name]) : [];
  };

  /** Below the rows of a dialog: `items` = [{content, ean, node}]; the lines are replaced when asked again. */
  proto.markPets = async function markPets(items) {
    const asked = items.filter((i) => i.content);
    for (const { node } of items) node._petAsked = (node._petAsked || 0) + 1;
    const stamps = asked.map(({ node }) => node._petAsked);
    const found = await this.petChecks(asked.map(({ content, ean }) => ({ content, ...(ean ? { ean } : {}) })));
    for (const { node, content } of items) {
      const at = asked.findIndex((a) => a.node === node);
      if (at >= 0 && stamps[at] !== node._petAsked) continue; // typed on meanwhile
      for (const old of node.querySelectorAll('[data-role="pet-check"]')) old.remove();
      if (content && at >= 0) node.append(...checkLines(this._hass, found[at]));
    }
  };

  // ----- the animals -----

  proto.openPets = async function openPets() {
    const hass = this._hass;
    const t = petFoodTexts(hass);
    let data = null;
    try {
      data = await hass.callWS({ type: `${DOMAIN}/pets` });
    } catch {
      data = null;
    }
    const parts = [el("h2", "", t.title)];
    if (!data || data.off) parts.push(el("p", "error", t.failed));
    else {
      parts.push(el("p", "hint", t.intro));
      const list = el("div", "fieldlist");
      list.dataset.role = "pet-list";
      for (const a of data.animals) {
        const row = button("barcoderow", "", () => this._editPet(a, data.avoid), "pet-edit");
        row.append(el("span", "name", `${ICONS[a.kind] || ICONS.other} ${a.name}`), el("span", "sub", a.avoid.length ? t.avoidLine(a.avoid.map((x) => t.terms[x] || x).join(", ")) : t.avoidNone));
        list.append(row);
      }
      if (!data.animals.length) list.append(el("p", "note", t.none));
      parts.push(list, button("outline", t.add, () => this._editPet(null, data.avoid), "pet-add"));
      if (data.animals.length) parts.push(...reachParts(this, data));
    }
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.close, () => this._closeDialog(), "pet-close"));
    this._form.replaceChildren(...parts, buttons);
    this._submit = null;
    this._overlay.hidden = false;
  };

  /** Way in from the statistics of the pets. */
  proto.petsButton = function petsButton() {
    const bar = el("div", "bar");
    bar.append(button("", petFoodTexts(this._hass).menu, () => this.openPets(), "stats-pets"));
    return bar;
  };

  const reachParts = (page, data) => {
    const hass = page._hass;
    const t = petFoodTexts(hass);
    const parts = [el("h3", "", t.reach)];
    const list = el("ul", "petreach");
    list.dataset.role = "pet-reach";
    for (const p of data.products) {
      const warn = checkLines(hass, p.checks).slice(0, 3);
      if (!p.amounts && !warn.length) continue;
      const li = el("li");
      li.append(button("link name", p.name, () => page.openProduct(p.name), "pet-product"));
      if (p.amounts) {
        const state = p.missing === "size" ? t.noSize : !p.count ? t.noStock : p.days === null || p.days === undefined ? "" : t.days(p.days);
        if (state) li.append(el("span", p.days !== null && p.days < 7 && p.missing !== "size" ? "low" : "", state));
      }
      li.append(...warn);
      list.append(li);
    }
    if (list.children.length) parts.push(list);
    if (!data.products.some((p) => p.amounts)) parts.push(el("p", "note", t.reachNone));
    if (data.cost) {
      const cost = el("p", "petcost", t.costTotal(euro(hass, data.cost.total)));
      cost.dataset.role = "pet-cost";
      const each = data.animals.filter((a) => data.cost.animals[a.id]).map((a) => t.costOf(a.name, euro(hass, data.cost.animals[a.id])));
      if (each.length > 1) cost.append(el("span", "sub", each.join(" · ")));
      if (data.cost.unpriced.length) cost.append(el("span", "sub", t.costMissing(data.cost.unpriced.join(", "))));
      parts.push(cost);
    }
    if (data.animals.some((a) => a.avoid.length)) parts.push(el("p", "note", t.caution));
    return parts;
  };

  proto._editPet = function _editPet(animal, terms) {
    const hass = this._hass;
    const t = petFoodTexts(hass);
    const error = el("div", "error");
    error.setAttribute("role", "alert");
    const name = el("input");
    name.type = "text";
    name.maxLength = 40;
    name.dataset.f = "pet-name";
    name.value = animal ? animal.name : "";
    const kind = select(Object.fromEntries(Object.entries(t.kinds).map(([k, v]) => [k, `${ICONS[k]} ${v}`])), animal ? animal.kind : "cat", "pet-kind");
    const chosen = new Set(animal ? animal.avoid : []);
    const group = el("fieldset", "petavoid");
    group.dataset.role = "pet-avoid";
    group.append(el("legend", "", t.avoid));
    for (const term of terms || Object.keys(t.terms)) {
      const label = el("label", "check");
      const box = el("input");
      box.type = "checkbox";
      box.value = term;
      box.checked = chosen.has(term);
      label.append(box, el("span", "", t.terms[term] || term));
      group.append(label);
    }
    const own = el("input");
    own.type = "text";
    own.maxLength = 200;
    own.dataset.f = "pet-own";
    own.value = [...chosen].filter((x) => !(terms || Object.keys(t.terms)).includes(x)).join(", ");
    const save = async () => {
      error.textContent = "";
      const avoid = [...[...group.querySelectorAll("input:checked")].map((b) => b.value), ...own.value.split(",").map((x) => x.trim().slice(0, 40)).filter(Boolean)].slice(0, 20);
      try {
        await hass.callWS({ type: `${DOMAIN}/pet_animal_save`, name: name.value.trim(), kind: kind.value, avoid, ...(animal ? { animal_id: animal.id } : {}) });
        await this.openPets();
      } catch (err) {
        error.textContent = errorText(t, err);
      }
    };
    const remove = () => {
      const yes = button("outline", t.removeYes, async () => {
        try {
          await hass.callWS({ type: `${DOMAIN}/pet_animal_delete`, animal_id: animal.id });
          await this.openPets();
        } catch (err) {
          error.textContent = errorText(t, err);
        }
      }, "pet-delete-yes");
      error.replaceChildren(el("p", "", t.removeAsk(animal.name)), yes);
    };
    const submit = el("button", "submit", t.save);
    submit.type = "submit";
    submit.dataset.role = "pet-save";
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.back, () => this.openPets(), "pet-back"), submit);
    this._form.replaceChildren(
      el("h2", "", animal ? t.edit : t.create), labelled(t.name, name), labelled(t.kind, kind), group, labelled(t.avoidOwn, own),
      ...(animal ? [button("link", t.remove, remove, "pet-delete")] : []), error, buttons,
    );
    this._submit = save;
    this._overlay.hidden = false;
  };

  // ----- one product -----

  /** Product view: checks, kind of food, amounts per day, after opening, ingredients. Fills in by itself. */
  proto.petFoodSection = function petFoodSection(p) {
    if (!petsOn() || !isPet(p)) return null;
    const box = el("section", "petfood");
    box.dataset.role = "pet-food";
    this._hass.callWS({ type: `${DOMAIN}/pet_product`, content: p.name }).then((data) => {
      if (data && !data.off) this._fillPetFood(box, p.name, data);
    }).catch(() => {}); // an older backend: as before
    return box;
  };

  proto._fillPetFood = function _fillPetFood(box, content, data, note = "") {
    const hass = this._hass;
    const t = petFoodTexts(hass);
    const status = el("p", "hint", note);
    status.setAttribute("role", "status");
    status.dataset.role = "pet-status";
    const send = async (changes) => {
      try {
        this._fillPetFood(box, content, await hass.callWS({ type: `${DOMAIN}/pet_product_save`, content, ...changes }), t.saved);
        this._shopPets = null;
      } catch {
        status.textContent = t.failed;
      }
    };
    const open = [...box.querySelectorAll("details")].filter((d) => d.open).map((d) => d.dataset.role);
    const parts = [el("h3", "", t.section)];
    const food = select(t.foods, data.food, "pet-food-kind");
    food.addEventListener("change", () => send({ food: food.value || null }));
    if (data.food !== "none") {
      const lines = checkLines(hass, data.checks, true);
      if (lines.length) {
        const checks = el("div", "petchecks");
        checks.append(...lines, el("span", "sub", t.caution));
        parts.push(checks);
      }
    }
    parts.push(labelled(t.food, food));
    if (data.food !== "none") {
      if (data.animals.length) {
        const amounts = el("fieldset", "petamounts");
        amounts.dataset.role = "pet-amounts";
        amounts.append(el("legend", "", t.amounts));
        const rows = data.animals.map((a) => {
          const have = data.amounts[a.id] || {};
          const amount = field("pet-amount", shown(hass, have.amount));
          amount.setAttribute("aria-label", t.amountOf(a.name));
          const unit = select(t.units, have.unit || "g", "pet-unit");
          unit.setAttribute("aria-label", t.amountOf(a.name));
          const row = el("div", "petamount");
          row.append(el("span", "name", `${ICONS[a.kind] || ICONS.other} ${a.name}`), amount, unit);
          amounts.append(row);
          return { id: a.id, amount, unit };
        });
        const save = () => send({ amounts: Object.fromEntries(rows.filter((r) => numberOf(r.amount.value)).map((r) => [r.id, { amount: numberOf(r.amount.value), unit: r.unit.value }])) });
        for (const r of rows) {
          r.amount.addEventListener("change", save);
          r.unit.addEventListener("change", () => numberOf(r.amount.value) && save());
        }
        parts.push(amounts);
      } else parts.push(button("link", t.add, () => this.openPets(), "pet-add-first"));
      if (data.food !== "treat") {
        const opened = field("pet-opened", data.opened_after ? String(data.opened_after) : "", "numeric");
        if (data.opened_default) opened.placeholder = String(data.opened_default);
        opened.addEventListener("change", async () => {
          const days = Math.min(365, Math.round(numberOf(opened.value) || 0));
          try {
            await hass.callWS({ type: `${DOMAIN}/opened_after`, content, days: days || null, source: "label" });
            opened.value = days ? String(days) : "";
            status.textContent = t.saved;
          } catch {
            status.textContent = t.failed;
          }
        });
        parts.push(labelled(t.opened, opened));
        if (data.opened_default) parts.push(el("p", "hint", t.openedDefault(data.opened_default, data.food === "wet")));
      }
      parts.push(label(this, content, data, send, status, open));
    }
    box.replaceChildren(...parts, status);
  };

  /** Ingredients and analysis: typed, looked up or read from a photo; kept only with "Save". */
  const label = (page, content, data, send, status, open) => {
    const hass = page._hass;
    const t = petFoodTexts(hass);
    const box = el("details", "petlabel");
    box.dataset.role = "pet-label";
    box.open = open.includes("pet-label");
    box.append(el("summary", "", `${t.ingredients}${data.source ? ` (${t.sources[data.source]})` : ""}`));
    const text = el("textarea");
    text.rows = 4;
    text.maxLength = 4000;
    text.placeholder = t.ingredientsPh;
    text.setAttribute("aria-label", t.ingredients);
    text.dataset.f = "pet-ingredients";
    text.value = data.ingredients || "";
    const feed = select(t.feeds, data.feed_type, "pet-feed");
    const values = el("fieldset", "petvalues");
    values.append(el("legend", "", t.analysis));
    const inputs = Object.entries(t.values).map(([key, name]) => {
      const input = field(`pet-${key}`, shown(hass, (data.analysis || {})[key]));
      values.append(labelled(name, input));
      return [key, input];
    });
    let source = "manual";
    let read = null; // from the photo: kind of food and days after opening, saved along
    const tools = el("div", "readbuttons");
    if (data.code) {
      tools.append(button("outline", t.lookup, async () => {
        try {
          const res = await hass.callWS({ type: `${DOMAIN}/pet_lookup`, content });
          page._fillPetFood(box.parentElement, content, res, res.found ? "" : t.lookupNone);
        } catch {
          status.textContent = t.failed;
        }
      }, "pet-lookup"));
    }
    if (page._canGenerate && page._canGenerate() && hass.fetchWithAuth) {
      const file = el("input");
      file.type = "file";
      file.accept = "image/*";
      file.hidden = true;
      file.dataset.f = "pet-photo";
      const shoot = button("outline", t.photo, () => file.click(), "pet-photo");
      file.addEventListener("change", async () => {
        const picked = file.files && file.files[0];
        file.value = "";
        if (!picked) return;
        shoot.disabled = true;
        status.textContent = t.reading;
        try {
          const body = new FormData();
          body.append("file", await preparePhoto(picked), "label.jpg");
          const res = await hass.fetchWithAuth(`/api/${DOMAIN}/pet_read`, { method: "POST", body });
          const found = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(found.message || t.failed);
          if (found.ingredients) {
            text.value = found.ingredients;
            source = "photo";
          }
          if (found.feed_type) feed.value = found.feed_type;
          for (const [key, input] of inputs) if ((found.analysis || {})[key] !== undefined) input.value = shown(hass, found.analysis[key]);
          read = found;
          status.textContent = t.read;
        } catch (err) {
          status.textContent = (err && err.message) || t.failed;
        } finally {
          shoot.disabled = false;
        }
      });
      tools.append(shoot, file);
    }
    const save = button("outline", t.save, async () => {
      const days = read && read.opened_days && !data.opened_after ? read.opened_days : 0;
      if (days) await hass.callWS({ type: `${DOMAIN}/opened_after`, content, days, source: "label" }).catch(() => {});
      await send({
        ingredients: text.value.trim(), source, feed_type: feed.value || null, ...(read && read.food && !data.food ? { food: read.food } : {}),
        analysis: Object.fromEntries(inputs.map(([key, input]) => [key, numberOf(input.value)]).filter(([, v]) => v !== null)),
      });
    }, "pet-label-save");
    box.append(tools, text, labelled(t.feed, feed), values, save);
    return box;
  };
}
