/**
 * 7.51 (Block 136, #505): a recipe your own way – another baking tin, own substitutes, a copy, an earlier version.
 */
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);
const { button, field, isAdmin } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);

const { inplaceTexts } = await import(`./larder-dashboard-inplace.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    more: "⋯ Mehr",
    tin: "🍰 Backform umrechnen",
    tinIntro: "Larder rechnet die Zutaten nach der Fläche der Form um. Kennst du beide Höhen, nach dem Volumen.",
    tinFrom: "Form im Rezept",
    tinTo: "Deine Form",
    shapes: { round: "rund (Springform)", square: "quadratisch", rect: "rechteckig", loaf: "Kastenform", tray: "Backblech" },
    a: "Durchmesser (cm)", side: "Seite (cm)", long: "Länge (cm)", short: "Breite (cm)", h: "Höhe (cm, freiwillig)",
    tinGuess: "Übliche Größe – bitte nachmessen.",
    tinResult: (f) => `Zutaten × ${f}`,
    tinTime: "Die Backzeit ändert sich: Eine flachere Schicht ist früher fertig, eine höhere später. Mach die Stäbchenprobe, statt nur auf die Uhr zu sehen.",
    tinGo: "Umrechnen",
    tinBad: "Bitte Größen zwischen 5 und 60 cm eintragen.",
    tinActive: (label, f) => `🍰 Umgerechnet auf ${label} (× ${f})`,
    tinReset: "Zurück zur Originalgröße",
    tinLabel: (shape, a, b) => (shape === "round" ? `⌀ ${a} cm` : `${a} × ${b || a} cm`),
    swap: "↔ Ersatz",
    swapTitle: "↔ Eigener Ersatz",
    swapIntro: "Was nehmt ihr stattdessen? Larder schlägt es bei „Gekocht“, bei fehlenden Zutaten und im Kochmodus vor.",
    swapFor: "Statt",
    swapUse: "nehmen wir (mehrere mit Komma)",
    swapNote: "Hinweis (z. B. gleiche Menge)",
    swapOnly: "nur in diesem Rezept",
    swapAdd: "Hinzufügen",
    swapNone: "Noch kein eigener Ersatz.",
    swapLine: (from, to) => `${from} → ${to}`,
    swapHere: "nur hier",
    swapDelete: (from) => `Ersatz für ${from} löschen`,
    swapNeed: "Bitte beides eintragen.",
    swapThere: (name) => `↔ ${name} ist da`,
    swapInstead: (name) => `↔ ${name}`,
    swapOwn: (names) => `Euer Ersatz: ${names}`,
    copy: "⧉ Kopieren",
    copyTitle: "Rezept kopieren",
    copyIntro: "Die Kopie bekommt Text, Notiz und Foto. Sterne und Verlauf bleiben beim Original.",
    copyName: (title) => `${title} (Kopie)`,
    copyField: "Name der Kopie",
    copyDone: (title) => `„${title}“ angelegt.`,
    versions: (n) => `🕘 Frühere Fassungen (${n})`,
    versionsTitle: "🕘 Frühere Fassungen",
    versionsIntro: "Die letzten fünf. Holst du eine zurück, bleibt die jetzige als Fassung erhalten.",
    versionUntil: (when, by) => `gültig bis ${when}${by ? `, geändert von ${by}` : ""}`,
    versionBack: "↩ Zurückholen",
    versionDone: "Die Fassung ist wieder da.",
    missing: "🛒 Was fehlt?",
    missingTitle: "Was fehlt für dieses Rezept?",
    missingHint: "Angehakt kommt auf die Einkaufsliste.",
    missingNone: "Es ist alles da.",
    missingAdd: "Auf die Einkaufsliste",
    missingDone: (n) => `${n} auf der Einkaufsliste.`,
    missingSome: (n) => `${n} auf der Einkaufsliste, der Rest stand schon drauf.`,
    missingNoList: "Bitte zuerst in den Einstellungen eine Einkaufsliste wählen.",
    save: "Speichern", cancel: "Schließen", failed: "Das hat nicht geklappt.",
  },
  en: {
    more: "⋯ More",
    tin: "🍰 Convert the baking tin",
    tinIntro: "Larder converts the ingredients by the area of the tin. If you know both heights, by volume.",
    tinFrom: "Tin in the recipe",
    tinTo: "Your tin",
    shapes: { round: "round (springform)", square: "square", rect: "rectangular", loaf: "loaf tin", tray: "baking tray" },
    a: "Diameter (cm)", side: "Side (cm)", long: "Length (cm)", short: "Width (cm)", h: "Height (cm, optional)",
    tinGuess: "Usual size – please measure yours.",
    tinResult: (f) => `Ingredients × ${f}`,
    tinTime: "The baking time changes: a flatter layer is done earlier, a higher one later. Test with a skewer instead of only watching the clock.",
    tinGo: "Convert",
    tinBad: "Please enter sizes between 5 and 60 cm.",
    tinActive: (label, f) => `🍰 Converted to ${label} (× ${f})`,
    tinReset: "Back to the original size",
    tinLabel: (shape, a, b) => (shape === "round" ? `⌀ ${a} cm` : `${a} × ${b || a} cm`),
    swap: "↔ Substitutes",
    swapTitle: "↔ Own substitutes",
    swapIntro: "What do you take instead? Larder suggests it at “Cooked”, for missing ingredients and in the cooking mode.",
    swapFor: "Instead of",
    swapUse: "we take (several with commas)",
    swapNote: "Note (e.g. same amount)",
    swapOnly: "only in this recipe",
    swapAdd: "Add",
    swapNone: "No own substitutes yet.",
    swapLine: (from, to) => `${from} → ${to}`,
    swapHere: "only here",
    swapDelete: (from) => `Delete the substitute for ${from}`,
    swapNeed: "Please fill in both.",
    swapThere: (name) => `↔ ${name} is there`,
    swapInstead: (name) => `↔ ${name}`,
    swapOwn: (names) => `Your substitute: ${names}`,
    copy: "⧉ Copy",
    copyTitle: "Copy the recipe",
    copyIntro: "The copy gets text, note and photo. Stars and history stay with the original.",
    copyName: (title) => `${title} (copy)`,
    copyField: "Name of the copy",
    copyDone: (title) => `“${title}” added.`,
    versions: (n) => `🕘 Earlier versions (${n})`,
    versionsTitle: "🕘 Earlier versions",
    versionsIntro: "The last five. If you take one back, the present one is kept as a version.",
    versionUntil: (when, by) => `valid until ${when}${by ? `, changed by ${by}` : ""}`,
    versionBack: "↩ Take back",
    versionDone: "The version is back.",
    missing: "🛒 What is missing?",
    missingTitle: "What is missing for this recipe?",
    missingHint: "What is ticked goes onto the shopping list.",
    missingNone: "Everything is there.",
    missingAdd: "Onto the shopping list",
    missingDone: (n) => `${n} on the shopping list.`,
    missingSome: (n) => `${n} on the shopping list, the rest was already on it.`,
    missingNoList: "Please choose a shopping list in the settings first.",
    save: "Save", cancel: "Close", failed: "That did not work.",
  },
  fr: {
    more: "⋯ Plus",
    tin: "🍰 Convertir le moule",
    tinIntro: "Larder convertit les ingrédients selon la surface du moule. Si vous connaissez les deux hauteurs, selon le volume.",
    tinFrom: "Moule de la recette",
    tinTo: "Votre moule",
    shapes: { round: "rond (à charnière)", square: "carré", rect: "rectangulaire", loaf: "moule à cake", tray: "plaque de cuisson" },
    a: "Diamètre (cm)", side: "Côté (cm)", long: "Longueur (cm)", short: "Largeur (cm)", h: "Hauteur (cm, facultatif)",
    tinGuess: "Taille courante – mesurez la vôtre.",
    tinResult: (f) => `Ingrédients × ${f}`,
    tinTime: "Le temps de cuisson change : une couche plus fine cuit plus vite, une plus épaisse moins vite. Vérifiez avec une pique plutôt qu'à la montre.",
    tinGo: "Convertir",
    tinBad: "Saisissez des tailles entre 5 et 60 cm.",
    tinActive: (label, f) => `🍰 Converti pour ${label} (× ${f})`,
    tinReset: "Revenir à la taille d'origine",
    tinLabel: (shape, a, b) => (shape === "round" ? `⌀ ${a} cm` : `${a} × ${b || a} cm`),
    swap: "↔ Remplacer",
    swapTitle: "↔ Vos remplacements",
    swapIntro: "Que prenez-vous à la place ? Larder le propose avec « Cuisiné », pour les ingrédients manquants et en mode cuisine.",
    swapFor: "Au lieu de",
    swapUse: "nous prenons (plusieurs avec des virgules)",
    swapNote: "Remarque (p. ex. même quantité)",
    swapOnly: "seulement dans cette recette",
    swapAdd: "Ajouter",
    swapNone: "Pas encore de remplacement.",
    swapLine: (from, to) => `${from} → ${to}`,
    swapHere: "seulement ici",
    swapDelete: (from) => `Supprimer le remplacement de ${from}`,
    swapNeed: "Remplissez les deux champs.",
    swapThere: (name) => `↔ ${name} est là`,
    swapInstead: (name) => `↔ ${name}`,
    swapOwn: (names) => `Votre remplacement : ${names}`,
    copy: "⧉ Copier",
    copyTitle: "Copier la recette",
    copyIntro: "La copie reçoit le texte, la note et la photo. Les étoiles et l'historique restent à l'original.",
    copyName: (title) => `${title} (copie)`,
    copyField: "Nom de la copie",
    copyDone: (title) => `« ${title} » ajoutée.`,
    versions: (n) => `🕘 Versions précédentes (${n})`,
    versionsTitle: "🕘 Versions précédentes",
    versionsIntro: "Les cinq dernières. Si vous en reprenez une, l'actuelle est gardée comme version.",
    versionUntil: (when, by) => `valable jusqu'au ${when}${by ? `, modifiée par ${by}` : ""}`,
    versionBack: "↩ Reprendre",
    versionDone: "La version est de retour.",
    missing: "🛒 Que manque-t-il ?",
    missingTitle: "Que manque-t-il pour cette recette ?",
    missingHint: "Ce qui est coché va sur la liste de courses.",
    missingNone: "Tout est là.",
    missingAdd: "Sur la liste de courses",
    missingDone: (n) => `${n} sur la liste de courses.`,
    missingSome: (n) => `${n} sur la liste de courses, le reste y était déjà.`,
    missingNoList: "Choisissez d'abord une liste de courses dans les réglages.",
    save: "Enregistrer", cancel: "Fermer", failed: "Cela n'a pas marché.",
  },
  nl: {
    more: "⋯ Meer",
    tin: "🍰 Bakvorm omrekenen",
    tinIntro: "Larder rekent de ingrediënten om naar de oppervlakte van de vorm. Weet je beide hoogtes, dan naar de inhoud.",
    tinFrom: "Vorm in het recept",
    tinTo: "Jouw vorm",
    shapes: { round: "rond (springvorm)", square: "vierkant", rect: "rechthoekig", loaf: "cakevorm", tray: "bakplaat" },
    a: "Doorsnede (cm)", side: "Zijde (cm)", long: "Lengte (cm)", short: "Breedte (cm)", h: "Hoogte (cm, optioneel)",
    tinGuess: "Gangbare maat – meet even na.",
    tinResult: (f) => `Ingrediënten × ${f}`,
    tinTime: "De baktijd verandert: een dunnere laag is eerder klaar, een hogere later. Prik met een satéprikker in plaats van alleen op de klok te kijken.",
    tinGo: "Omrekenen",
    tinBad: "Vul maten tussen 5 en 60 cm in.",
    tinActive: (label, f) => `🍰 Omgerekend naar ${label} (× ${f})`,
    tinReset: "Terug naar de oorspronkelijke maat",
    tinLabel: (shape, a, b) => (shape === "round" ? `⌀ ${a} cm` : `${a} × ${b || a} cm`),
    swap: "↔ Vervanging",
    swapTitle: "↔ Eigen vervanging",
    swapIntro: "Wat nemen jullie in plaats daarvan? Larder stelt het voor bij “Gekookt”, bij ontbrekende ingrediënten en in de kookmodus.",
    swapFor: "In plaats van",
    swapUse: "nemen wij (meerdere met komma's)",
    swapNote: "Opmerking (bijv. zelfde hoeveelheid)",
    swapOnly: "alleen in dit recept",
    swapAdd: "Toevoegen",
    swapNone: "Nog geen eigen vervanging.",
    swapLine: (from, to) => `${from} → ${to}`,
    swapHere: "alleen hier",
    swapDelete: (from) => `Vervanging voor ${from} verwijderen`,
    swapNeed: "Vul allebei in.",
    swapThere: (name) => `↔ ${name} is er`,
    swapInstead: (name) => `↔ ${name}`,
    swapOwn: (names) => `Jullie vervanging: ${names}`,
    copy: "⧉ Kopiëren",
    copyTitle: "Recept kopiëren",
    copyIntro: "De kopie krijgt tekst, notitie en foto. Sterren en geschiedenis blijven bij het origineel.",
    copyName: (title) => `${title} (kopie)`,
    copyField: "Naam van de kopie",
    copyDone: (title) => `“${title}” toegevoegd.`,
    versions: (n) => `🕘 Eerdere versies (${n})`,
    versionsTitle: "🕘 Eerdere versies",
    versionsIntro: "De laatste vijf. Haal je er een terug, dan blijft de huidige als versie bewaard.",
    versionUntil: (when, by) => `geldig tot ${when}${by ? `, gewijzigd door ${by}` : ""}`,
    versionBack: "↩ Terughalen",
    versionDone: "De versie is terug.",
    missing: "🛒 Wat ontbreekt?",
    missingTitle: "Wat ontbreekt voor dit recept?",
    missingHint: "Wat is aangevinkt komt op de boodschappenlijst.",
    missingNone: "Alles is er.",
    missingAdd: "Op de boodschappenlijst",
    missingDone: (n) => `${n} op de boodschappenlijst.`,
    missingSome: (n) => `${n} op de boodschappenlijst, de rest stond er al.`,
    missingNoList: "Kies eerst een boodschappenlijst in de instellingen.",
    save: "Opslaan", cancel: "Sluiten", failed: "Dat lukte niet.",
  },
};

export function variantsTexts(hass) {
  return pickLang(TEXT, hass);
}

const SHAPES = ["round", "square", "rect", "loaf", "tray"];
// what a tin of this shape mostly measures – only to start with, the hint asks to measure
const USUAL = { round: { a: 26 }, square: { a: 20 }, rect: { a: 30, b: 20 }, loaf: { a: 30, b: 11 }, tray: { a: 45, b: 37 } };
const one = (shape) => shape === "round" || shape === "square";

/** "500 g Linsen, rot" → "Linsen" */
export const bareName = (line) => String(line).replace(/^[\d\s.,/½¼¾⅓⅔]+(?:(?:kg|g|ml|l|el|tl|tbsp|tsp|cups?|stück|dosen?|becher|prise)\b\.?)?\s*/i, "").split(/[,(]/)[0].trim();

/** How much of the recipe the new tin takes: area, or volume when both heights are known. */
export function tinFactor(from, to) {
  const area = (tin) => (tin.shape === "round" ? (Math.PI * tin.a * tin.a) / 4 : tin.a * (tin.b || tin.a));
  const ratio = (area(to) / area(from)) * (from.h && to.h ? to.h / from.h : 1);
  return Math.round(ratio * 100) / 100;
}

export function installVariants(Dashboard, { el, DOMAIN, saveOptions }) {
  const proto = Dashboard.prototype;

  proto._decimal = function _decimal(value) {
    return Number(value).toLocaleString(this._lang(), { maximumFractionDigits: 2 });
  };

  /** What the recipe is scaled by at the moment: {scale, tin} or {servings} or nothing. */
  proto.recipeScale = function recipeScale(recipe) {
    const tin = (this._recipeTins || {})[recipe.id];
    if (tin) return { scale: tin.scale };
    const persons = (this._recipePersons || {})[recipe.id];
    return persons ? { servings: persons } : {};
  };

  proto.recipeScaleKey = function recipeScaleKey(recipeId) {
    const tin = (this._recipeTins || {})[recipeId];
    const { choices } = this.recipeChoices({ id: recipeId }); // 7.59 (#513)
    return `${tin ? `${recipeId}:×${tin.scale}` : `${recipeId}:${(this._recipePersons || {})[recipeId] || ""}`}${choices ? `:${JSON.stringify(choices)}` : ""}`;
  };

  /** The line above the ingredients while a recipe is converted. */
  proto.tinNode = function tinNode(recipe) {
    const tin = (this._recipeTins || {})[recipe.id];
    if (!tin) return null;
    const t = variantsTexts(this._hass);
    const box = el("div", "tinactive");
    box.dataset.role = "recipe-tin";
    box.append(el("strong", "", t.tinActive(tin.label, this._decimal(tin.scale))), el("p", "sub", t.tinTime), button("link", t.tinReset, () => {
      delete this._recipeTins[recipe.id];
      this._sig = "";
      this._update();
    }, "tin-reset"));
    return box;
  };

  /** Cooking mode, first step: this is for another tin. */
  proto.tinHint = function tinHint(session) {
    const t = variantsTexts(this._hass);
    const box = el("p", "cookready");
    box.dataset.role = "cook-tin";
    box.append(el("strong", "", `${t.tinActive(session.tin || "", this._decimal(session.scale))}. `), t.tinTime);
    return box;
  };

  /** "⋯ More" of an open recipe: what is needed now and then. */
  proto.recipeMoreNode = function recipeMoreNode(recipe, rare = []) {
    const t = variantsTexts(this._hass);
    const bakes = recipe.tin || (recipe.needs || []).includes("oven") || (recipe.needs_cookware || []).some((k) => ["springform", "baking_dish"].includes(k));
    const items = [...(bakes ? [button("", t.tin, () => this.openTinDialog(recipe), "recipe-tin-open")] : []), ...(recipe.id ? [button("", inplaceTexts(this._hass).readyAt, () => this.openReadyAt(recipe), "recipe-ready-at")] : [])];
    if (isAdmin(this._hass)) {
      items.push(button("", t.swap, () => this.openSubstitutes(recipe), "recipe-swap"), button("", t.copy, () => this.openRecipeCopy(recipe), "recipe-copy"));
      if (recipe.versions) items.push(button("", t.versions(recipe.versions), () => this.openVersions(recipe), "recipe-versions"));
    }
    items.unshift(...rare.filter((b) => b.dataset.role !== "delete"));
    items.push(...rare.filter((b) => b.dataset.role === "delete")); // 7.54 (#508): not next to anything
    if (!items.length) return null;
    const box = el("details", "recipemore");
    box.dataset.role = "recipe-more";
    box.open = this._recipeMoreOpen === recipe.id;
    box.addEventListener("toggle", () => (this._recipeMoreOpen = box.open ? recipe.id : this._recipeMoreOpen === recipe.id ? null : this._recipeMoreOpen));
    const row = el("div", "actions");
    row.append(...items);
    box.append(el("summary", "", t.more), row);
    return box;
  };

  // ----- baking tins -----

  proto._tinFields = function _tinFields(name, tin, known) {
    const t = variantsTexts(this._hass);
    const box = el("fieldset", "tinfields");
    box.dataset.role = `tin-${name}`;
    box.append(el("legend", "", name === "from" ? t.tinFrom : t.tinTo));
    const shape = el("select");
    shape.dataset.f = `tin-${name}-shape`;
    shape.setAttribute("aria-label", name === "from" ? t.tinFrom : t.tinTo);
    for (const key of SHAPES) {
      const option = el("option", "", t.shapes[key]);
      option.value = key;
      shape.append(option);
    }
    const input = (key, value) => {
      const node = el("input");
      node.type = "number";
      node.min = "1";
      node.max = "60";
      node.step = "0.1";
      node.inputMode = "decimal";
      node.dataset.f = `tin-${name}-${key}`;
      node.value = value ? String(value) : "";
      return node;
    };
    const a = input("a", tin.a);
    const b = input("b", tin.b);
    const h = input("h", tin.h);
    const sizes = el("div", "tinsizes");
    const guess = el("p", "hint", known ? "" : t.tinGuess);
    const draw = () => {
      const key = shape.value;
      sizes.replaceChildren(field(key === "round" ? t.a : key === "square" ? t.side : t.long, a), ...(one(key) ? [] : [field(t.short, b)]), field(t.h, h));
    };
    shape.value = tin.shape;
    draw();
    shape.addEventListener("change", () => {
      const usual = USUAL[shape.value];
      a.value = String(usual.a);
      b.value = usual.b ? String(usual.b) : "";
      guess.textContent = t.tinGuess;
      draw();
    });
    for (const node of [a, b]) node.addEventListener("input", () => (guess.textContent = ""));
    box.append(shape, sizes, guess);
    return {
      box,
      value: () => {
        const n = (node) => Number(String(node.value).replace(",", ".")) || 0;
        const out = { shape: shape.value, a: n(a), ...(one(shape.value) ? {} : { b: n(b) }), ...(n(h) ? { h: n(h) } : {}) };
        const sides = [out.a, ...(one(out.shape) ? [] : [out.b])];
        return sides.every((v) => v >= 5 && v <= 60) && (!out.h || (out.h >= 1 && out.h <= 30)) ? out : null;
      },
    };
  };

  proto.openTinDialog = function openTinDialog(recipe) {
    const t = variantsTexts(this._hass);
    const start = recipe.tin || { shape: "round", ...USUAL.round };
    const from = this._tinFields("from", start, !!recipe.tin);
    const mine = this._opts && this._opts.tin && SHAPES.includes(this._opts.tin.shape) ? this._opts.tin : null;
    const to = this._tinFields("to", mine || { shape: start.shape, ...USUAL[start.shape] }, !!mine);
    const result = el("p", "tinresult");
    result.dataset.role = "tin-result";
    result.setAttribute("aria-live", "polite");
    const error = el("p", "error");
    error.setAttribute("role", "alert");
    const show = () => {
      const [x, y] = [from.value(), to.value()];
      result.textContent = x && y ? t.tinResult(this._decimal(tinFactor(x, y))) : "";
    };
    const buttons = el("div", "buttons");
    const go = el("button", "submit", t.tinGo);
    go.type = "submit";
    buttons.append(button("cancel", t.cancel, () => this._closeDialog()), go);
    this._editing = null;
    this._form.replaceChildren(el("h2", "", t.tin), el("p", "hint", t.tinIntro), from.box, to.box, result, el("p", "hint", t.tinTime), error, buttons);
    for (const box of [from.box, to.box]) for (const kind of ["input", "change"]) box.addEventListener(kind, show);
    show();
    this._submit = () => {
      const [x, y] = [from.value(), to.value()];
      if (!x || !y) {
        error.textContent = t.tinBad;
        return;
      }
      const scale = Math.max(0.1, Math.min(10, tinFactor(x, y)));
      this._recipeTins = { ...(this._recipeTins || {}), [recipe.id]: { scale, label: t.tinLabel(y.shape, this._decimal(y.a), y.b && this._decimal(y.b)) } };
      if (scale === 1) delete this._recipeTins[recipe.id];
      if (this._recipePersons) delete this._recipePersons[recipe.id]; // one way of scaling at a time
      if (this._opts) {
        this._opts.tin = y;
        saveOptions(this._opts);
      }
      this._closeDialog();
      this._sig = "";
      this._update();
    };
    this._overlay.hidden = false;
  };

  // ----- own substitutes -----

  proto.openSubstitutes = function openSubstitutes(recipe) {
    const t = variantsTexts(this._hass);
    const list = el("ul", "swaplist");
    list.dataset.role = "swap-list";
    const error = el("p", "error");
    error.setAttribute("role", "alert");
    const text = (name, max) => {
      const input = el("input");
      input.type = "text";
      input.maxLength = max;
      input.dataset.f = name;
      return input;
    };
    const what = text("swap-for", 60);
    const use = text("swap-use", 200);
    const note = text("swap-note", 120);
    const options = el("datalist");
    options.id = "larder-swap-names";
    what.setAttribute("list", options.id);
    const info = recipe && this._recipeInfo && this._recipeInfo.get(this.recipeScaleKey(recipe.id));
    for (const line of (info && info.lines) || (recipe && recipe.ingredients) || []) {
      const option = el("option");
      option.value = bareName(line);
      if (option.value) options.append(option);
    }
    const only = el("label", "check");
    const box = el("input");
    box.type = "checkbox";
    box.dataset.f = "swap-only";
    only.append(box, el("span", "", t.swapOnly));
    const save = async (msg) => {
      try {
        const res = await this._hass.callWS({ type: `${DOMAIN}/substitute_save`, ...msg });
        this._substitutes = res.substitutes || [];
      } catch {
        error.textContent = t.failed;
        return false;
      }
      error.textContent = "";
      this._recipeInfo = null;
      this._cookRanking = null;
      draw();
      return true;
    };
    const draw = () => {
      const rules = (this._substitutes || []).filter((r) => !r.recipe_id || !recipe || r.recipe_id === recipe.id);
      list.replaceChildren(
        ...rules.map((r) => {
          const li = el("li");
          const words = el("span", "name", t.swapLine(r.for, r.use.join(", ")));
          const sub = [r.note, r.recipe_id ? (recipe ? t.swapHere : ((this._recipes || []).find((x) => x.id === r.recipe_id) || {}).title || "") : ""].filter(Boolean).join(" · ");
          if (sub) words.append(el("span", "sub", ` (${sub})`));
          const x = button("", "✕", () => save({ substitute_id: r.id, for: r.for, use: [] }), "swap-delete");
          x.setAttribute("aria-label", t.swapDelete(r.for));
          li.append(words, x);
          return li;
        }),
      );
      if (!rules.length) list.append(el("li", "hint", t.swapNone));
    };
    draw();
    const buttons = el("div", "buttons");
    const add = el("button", "submit", t.swapAdd);
    add.type = "submit";
    buttons.append(button("cancel", t.cancel, () => {
      this._closeDialog();
      this._sig = "";
      this._update();
    }), add);
    this._editing = null;
    this._form.replaceChildren(el("h2", "", t.swapTitle), el("p", "hint", t.swapIntro), list, field(t.swapFor, what), options, this.ideaChips(what, use, note), field(t.swapUse, use), field(t.swapNote, note), ...(recipe ? [only] : []), error, buttons);
    this._submit = async () => {
      const uses = use.value.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 5);
      if (!what.value.trim() || !uses.length) {
        error.textContent = t.swapNeed;
        return;
      }
      // 7.55 (#509): the same product twice – what is new joins the line that is there
      const scope = recipe && box.checked ? recipe.id : null;
      const same = (this._substitutes || []).find((r) => r.for.trim().toLowerCase() === what.value.trim().toLowerCase() && (r.recipe_id || null) === scope);
      if (same) {
        const known = same.use.map((u) => u.toLowerCase());
        const more = uses.filter((u) => !known.includes(u.toLowerCase()));
        const line = t.swapLine(same.for, [...same.use, ...more].slice(0, 5).join(", "));
        if (more.length && same.use.length < 5) {
          if (!(await save({ substitute_id: same.id, for: same.for, use: [...same.use, ...more].slice(0, 5), note: note.value.trim() || same.note || "", ...(scope ? { recipe_id: scope } : {}) }))) return;
        }
        error.textContent = inplaceTexts(this._hass).swapSame(line);
        what.value = "";
        use.value = "";
        note.value = "";
        return;
      }
      if (await save({ for: what.value.trim(), use: uses, note: note.value.trim(), ...(box.checked ? { recipe_id: recipe.id } : {}) })) {
        what.value = "";
        use.value = "";
        note.value = "";
        what.focus();
      }
    };
    this._overlay.hidden = false;
  };

  /** Cooking mode: below an ingredient what can stand in. */
  proto.swapNode = function swapNode(session, line) {
    const swap = (session.swaps || {})[line];
    if (!swap) return null;
    const t = variantsTexts(this._hass);
    const node = el("span", "sub swap", ` ${swap.there ? t.swapThere(swap.use) : t.swapInstead(swap.use)}${swap.note ? ` (${swap.note})` : ""}`);
    node.dataset.role = "cook-swap";
    return node;
  };

  /** Week plan and "what fits": "cream → oat cream is there". */
  proto.standInNode = function standInNode(standIns) {
    const names = Object.entries(standIns || {});
    if (!names.length) return null;
    const t = variantsTexts(this._hass);
    const node = el("span", "used", `${names.map(([line, use]) => t.swapLine(line, use)).join(" · ")}`);
    node.dataset.role = "stand-ins";
    return node;
  };

  // ----- 7.53 (#507): what is missing, onto the shopping list -----

  proto.recipeMissingButton = function recipeMissingButton(recipe) {
    return button("", variantsTexts(this._hass).missing, () => this.openMissing(recipe), "recipe-missing");
  };

  proto.openMissing = async function openMissing(recipe) {
    const t = variantsTexts(this._hass);
    let rows;
    try {
      rows = (await this._hass.callWS({ type: `${DOMAIN}/cook_check`, recipe_id: recipe.id, ...this.recipeScale(recipe), ...this.recipeChoices(recipe) })).ingredients || [];
    } catch {
      this.showNotice(t.failed);
      return;
    }
    const lines = rows.filter((r) => (!r.matches.length || r.planned) && !r.staple && bareName(r.line)); // 7.59 (#513): also what other dishes need
    const list = el("div", "checks");
    list.dataset.role = "missing-list";
    for (const r of lines) {
      const wrap = el("label", "check");
      const box = el("input");
      box.type = "checkbox";
      box.value = bareName(r.line);
      box.checked = !(r.substitutes || []).length; // something in stock can stand in
      const text = el("span", "", r.line);
      if ((r.substitutes || []).length) text.append(el("span", "sub", ` ${t.swapThere(r.substitutes[0].content)}`));
      if (r.planned) text.append(el("span", "sub", ` ${this.plannedText(r.planned)}`));
      const ideas = (r.substitutes || []).length ? null : this.ideasNode(r.ideas); // 7.62 (#516)
      if (ideas) text.append(" ", ideas);
      wrap.append(box, text);
      list.append(wrap);
    }
    const status = el("p", "hint");
    status.setAttribute("role", "status");
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.cancel, () => this._closeDialog()));
    if (lines.length) {
      const add = el("button", "submit", t.missingAdd);
      add.type = "submit";
      buttons.append(add);
    }
    this._editing = null;
    this._form.replaceChildren(el("h2", "", t.missingTitle), el("p", "hint", lines.length ? t.missingHint : t.missingNone), list, status, buttons);
    this._submit = async () => {
      const items = [...new Set([...list.querySelectorAll("input:checked")].map((b) => b.value))];
      if (!items.length) return;
      try {
        const res = await this._hass.callWS({ type: `${DOMAIN}/shopping_add_many`, items });
        if (!res.added.length && !res.already.length) {
          status.textContent = t.missingNoList;
          return;
        }
        this._closeDialog();
        this.showNotice(res.already.length ? t.missingSome(res.added.length) : t.missingDone(res.added.length));
      } catch {
        status.textContent = t.failed;
      }
    };
    this._overlay.hidden = false;
  };

  // ----- copy and earlier versions -----

  proto.openRecipeCopy = function openRecipeCopy(recipe) {
    const t = variantsTexts(this._hass);
    const name = el("input");
    name.type = "text";
    name.maxLength = 120;
    name.dataset.f = "copy-title";
    name.value = t.copyName(recipe.title).slice(0, 120);
    const error = el("p", "error");
    error.setAttribute("role", "alert");
    const buttons = el("div", "buttons");
    const save = el("button", "submit", t.save);
    save.type = "submit";
    buttons.append(button("cancel", t.cancel, () => this._closeDialog()), save);
    this._editing = null;
    this._form.replaceChildren(el("h2", "", t.copyTitle), el("p", "hint", t.copyIntro), field(t.copyField, name), error, buttons);
    this._submit = async () => {
      if (!name.value.trim()) return;
      save.disabled = true;
      try {
        const res = await this._hass.callWS({ type: `${DOMAIN}/recipe_copy`, recipe_id: recipe.id, title: name.value.trim() });
        this._closeDialog();
        await this.loadRecipes();
        this.showNotice(t.copyDone(res.recipe.title));
        this.openRecipeDialog((this._recipes || []).find((r) => r.id === res.recipe.id) || res.recipe); // to change it right away
      } catch {
        error.textContent = t.failed;
        save.disabled = false;
      }
    };
    this._overlay.hidden = false;
    name.focus();
  };

  proto.openVersions = async function openVersions(recipe) {
    const t = variantsTexts(this._hass);
    let versions = [];
    try {
      versions = (await this._hass.callWS({ type: `${DOMAIN}/recipe_versions`, recipe_id: recipe.id })).versions || [];
    } catch {
      this.showNotice(t.failed);
      return;
    }
    const error = el("p", "error");
    error.setAttribute("role", "alert");
    const list = el("div", "versions");
    list.dataset.role = "version-list";
    for (const v of versions) {
      const box = el("details");
      const when = new Date(v.until).toLocaleString(this._lang(), { dateStyle: "medium", timeStyle: "short" });
      box.append(el("summary", "", `${v.title} – ${t.versionUntil(when, v.by)}`));
      const ul = el("ul");
      for (const line of v.ingredients || []) ul.append(el("li", "", line));
      const ol = el("ol");
      for (const line of v.steps || []) ol.append(el("li", "", line));
      const back = button("", t.versionBack, async () => {
        back.disabled = true;
        try {
          await this._hass.callWS({ type: `${DOMAIN}/recipe_restore`, recipe_id: recipe.id, version: v.id });
        } catch {
          error.textContent = t.failed;
          back.disabled = false;
          return;
        }
        this._closeDialog();
        this._recipeInfo = null;
        await this.loadRecipes();
        this.showNotice(t.versionDone);
      }, "version-restore");
      box.append(ul, ol, back);
      list.append(box);
    }
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.cancel, () => this._closeDialog()));
    this._editing = null;
    this._submit = null;
    this._form.replaceChildren(el("h2", "", t.versionsTitle), el("p", "hint", t.versionsIntro), list, error, buttons);
    this._overlay.hidden = false;
  };
}
