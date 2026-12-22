/**
 * Larder dashboard (7.9, Block 94): recipes in and out, search.
 *
 * #389 the 🔍 search finds recipes too (title, ingredients, tags – tolerant of typos and endings), plus a filter
 * field above the recipe book. #399 📋 a recipe from pasted text (rules, optionally the AI). #400 📤 a recipe as text
 * (share sheet or copy). #401 🖨 a print view of a recipe or a whole cookbook (signed link to
 * /api/larder/recipe.html). `installRecipes2` attaches the methods.
 */

const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    filter: "🔍 Rezepte durchsuchen …",
    searchRecipes: "Rezepte",
    searchHit: (where) => `im Rezept: ${where}`,
    where: { title: "Titel", ingredients: "Zutat", tags: "Tag", steps: "Zubereitung", notes: "Notiz" },
    textShort: "Text",
    textTitle: "📋 Rezept aus Text",
    textIntro: "Füge ein Rezept als Text ein – aus WhatsApp, einer Mail oder einer Webseite. Larder teilt es in Titel, Zutaten und Schritte auf; du prüfst es danach.",
    textLabel: "Text",
    textSplit: "Aufteilen",
    textAi: "✨ Mit KI aufräumen",
    textBusy: "Wird gelesen …",
    textNone: "Darin habe ich kein Rezept gefunden. Steht oben ein Titel und darunter eine Zutat pro Zeile?",
    textFailed: "Das ging gerade nicht.",
    share: "📤 Teilen",
    shareTitle: "📤 Rezept teilen",
    shareHint: "Als Text – für alle, auch ohne Home Assistant.",
    servings: (n) => `Für ${n} Personen`,
    minutes: (n) => `${n} Min.`,
    ingredients: "Zutaten",
    steps: "Zubereitung",
    source: "Quelle",
    copy: "Kopieren",
    copied: "Kopiert.",
    copyFailed: "Kopieren ging nicht – Text ist markiert.",
    send: "Senden …",
    close: "Schließen",
    cancel: "Abbrechen",
    print: "🖨 Drucken",
    printTitle: "🖨 Rezept drucken",
    printBook: (name) => `🖨 „${name}“ drucken`,
    printIntro: "Öffnet eine Druckseite – dort Drucken oder Als PDF sichern.",
    printQr: "QR-Code zum Rezept in Larder",
    printOpen: "Druckseite öffnen",
    printFailed: "Die Druckseite ging gerade nicht.",
  },
  en: {
    filter: "🔍 Search recipes …",
    searchRecipes: "Recipes",
    searchHit: (where) => `in the recipe: ${where}`,
    where: { title: "title", ingredients: "ingredient", tags: "tag", steps: "method", notes: "note" },
    textShort: "Text",
    textTitle: "📋 Recipe from text",
    textIntro: "Paste a recipe as text – from WhatsApp, a mail or a web page. Larder splits it into title, ingredients and steps; you check it afterwards.",
    textLabel: "Text",
    textSplit: "Split",
    textAi: "✨ Tidy up with AI",
    textBusy: "Reading …",
    textNone: "I found no recipe in it. Is there a title at the top and one ingredient per line below?",
    textFailed: "That did not work just now.",
    share: "📤 Share",
    shareTitle: "📤 Share recipe",
    shareHint: "As text – for everyone, also without Home Assistant.",
    servings: (n) => `Serves ${n}`,
    minutes: (n) => `${n} min`,
    ingredients: "Ingredients",
    steps: "Method",
    source: "Source",
    copy: "Copy",
    copied: "Copied.",
    copyFailed: "Copying did not work – the text is selected.",
    send: "Send …",
    close: "Close",
    cancel: "Cancel",
    print: "🖨 Print",
    printTitle: "🖨 Print recipe",
    printBook: (name) => `🖨 Print "${name}"`,
    printIntro: "Opens a print page – print there or save as PDF.",
    printQr: "QR code to the recipe in Larder",
    printOpen: "Open print page",
    printFailed: "The print page did not work just now.",
  },
  fr: {
    filter: "🔍 Chercher des recettes …",
    searchRecipes: "Recettes",
    searchHit: (where) => `dans la recette : ${where}`,
    where: { title: "titre", ingredients: "ingrédient", tags: "tag", steps: "préparation", notes: "note" },
    textShort: "Texte",
    textTitle: "📋 Recette depuis un texte",
    textIntro: "Collez une recette en texte – de WhatsApp, d'un mail ou d'une page web. Larder la découpe ; vous vérifiez ensuite.",
    textLabel: "Texte",
    textSplit: "Découper",
    textAi: "✨ Ranger avec l'IA",
    textBusy: "Lecture …",
    textNone: "Aucune recette trouvée dans ce texte.",
    textFailed: "Cela n'a pas fonctionné.",
    share: "📤 Partager",
    shareTitle: "📤 Partager la recette",
    shareHint: "En texte – pour tous, même sans Home Assistant.",
    servings: (n) => `Pour ${n} personnes`,
    minutes: (n) => `${n} min`,
    source: "Source",
    ingredients: "Ingrédients",
    steps: "Préparation",
    copy: "Copier",
    copied: "Copié.",
    copyFailed: "La copie n'a pas fonctionné – le texte est sélectionné.",
    send: "Envoyer …",
    close: "Fermer",
    cancel: "Annuler",
    print: "🖨 Imprimer",
    printTitle: "🖨 Imprimer la recette",
    printBook: (name) => `🖨 Imprimer « ${name} »`,
    printIntro: "Ouvre une page à imprimer – ou à enregistrer en PDF.",
    printQr: "QR code vers la recette dans Larder",
    printOpen: "Ouvrir la page",
    printFailed: "La page n'a pas fonctionné.",
  },
  nl: {
    filter: "🔍 Recepten zoeken …",
    searchRecipes: "Recepten",
    searchHit: (where) => `in het recept: ${where}`,
    where: { title: "titel", ingredients: "ingrediënt", tags: "tag", steps: "bereiding", notes: "notitie" },
    textShort: "Tekst",
    textTitle: "📋 Recept uit tekst",
    textIntro: "Plak een recept als tekst – uit WhatsApp, een mail of een webpagina. Larder deelt het op; jij controleert het daarna.",
    textLabel: "Tekst",
    textSplit: "Opdelen",
    textAi: "✨ Opruimen met AI",
    textBusy: "Lezen …",
    textNone: "Geen recept gevonden in deze tekst.",
    textFailed: "Dat lukte niet.",
    share: "📤 Delen",
    shareTitle: "📤 Recept delen",
    shareHint: "Als tekst – voor iedereen, ook zonder Home Assistant.",
    servings: (n) => `Voor ${n} personen`,
    minutes: (n) => `${n} min`,
    ingredients: "Ingrediënten",
    steps: "Bereiding",
    source: "Bron",
    copy: "Kopiëren",
    copied: "Gekopieerd.",
    copyFailed: "Kopiëren lukte niet – de tekst is geselecteerd.",
    send: "Versturen …",
    close: "Sluiten",
    cancel: "Annuleren",
    print: "🖨 Afdrukken",
    printTitle: "🖨 Recept afdrukken",
    printBook: (name) => `🖨 „${name}” afdrukken`,
    printIntro: "Opent een afdrukpagina – daar afdrukken of als PDF opslaan.",
    printQr: "QR-code naar het recept in Larder",
    printOpen: "Afdrukpagina openen",
    printFailed: "De afdrukpagina lukte niet.",
  },
};

export function recipes2Texts(hass) {
  return pickLang(TEXT, hass);
}

// ----- #389: tolerant matching -----

const FOLD = { ä: "a", ö: "o", ü: "u", ß: "ss", é: "e", è: "e", ê: "e", à: "a", â: "a", ç: "c", î: "i", ï: "i", ô: "o", û: "u", ë: "e" };

export function fold(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[äöüßéèêàâçîïôûë]/g, (c) => FOLD[c] || c);
}

function words(text) {
  return fold(text).split(/[^a-z0-9]+/).filter(Boolean);
}

/** Without a plural or case ending: "kartoffeln" → "kartoffel", "tomaten" → "tomat", "eggs" → "egg". */
function stem(word) {
  return word.length > 4 ? word.replace(/(?:en|er|es|n|s|e)$/, "") : word;
}

/** Damerau–Levenshtein (adjacent swaps count once: "lasange" → "lasagne" = 1). */
export function distance(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j += 1) d[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

function wordMatches(q, w) {
  if (w.startsWith(q) || w.includes(q)) return true;
  if (q.length >= 4 && stem(w) === stem(q)) return true;
  if (q.length >= 4 && w.startsWith(stem(q))) return true;
  const allowed = q.length >= 8 ? 2 : q.length >= 5 ? 1 : 0;
  return allowed > 0 && (distance(q, w) <= allowed || distance(q, w.slice(0, q.length)) <= allowed);
}

/** Recipes matching every word of the query, best first; each with where it was found. */
export function recipeMatches(recipes, query) {
  const qs = words(query).filter((w) => w.length >= 2);
  if (!qs.length) return [];
  const out = [];
  for (const recipe of recipes || []) {
    const fields = {
      title: words(recipe.title),
      tags: (recipe.tags || []).flatMap((t) => words(t)),
      ingredients: (recipe.ingredients || []).flatMap((l) => words(l)),
      steps: (recipe.steps || []).flatMap((l) => words(l)),
      notes: [recipe.note, ...(recipe.cooked || []).map((e) => e.note)].filter(Boolean).flatMap((l) => words(l)), // 7.18 (#416)
    };
    let score = 0;
    let where = null;
    let all = true;
    for (const q of qs) {
      const hit = ["title", "tags", "ingredients", "steps", "notes"].find((f) => fields[f].some((w) => wordMatches(q, w)));
      if (!hit) {
        all = false;
        break;
      }
      score += { title: 4, tags: 3, ingredients: 2, steps: 1, notes: 1 }[hit];
      where = where || hit;
    }
    if (all) out.push({ recipe, score, where });
  }
  return out.sort((a, b) => b.score - a.score || a.recipe.title.localeCompare(b.recipe.title));
}

/** #400: a recipe as plain text (scaled lines when given). */
export function recipeText(recipe, t, { lines = null, servings = null } = {}) {
  const out = [recipe.title || ""];
  const meta = [];
  if (servings) meta.push(t.servings(servings));
  if (recipe.minutes) meta.push(t.minutes(recipe.minutes));
  if (meta.length) out.push(meta.join(" · "));
  out.push("", `${t.ingredients}:`);
  for (const part of lines || (recipe.ingredients || []).map((line) => ({ line }))) {
    const line = String(part.line || "");
    if (/^(portionen|servings|portions|porties)\s*:/i.test(line)) continue;
    const section = part.section || (/:\s*$/.test(line) && line.length <= 60 && !/\d/.test(line));
    out.push(section ? `\n${line.replace(/:\s*$/, "")}:` : `• ${line}`);
  }
  if ((recipe.steps || []).length) {
    out.push("", `${t.steps}:`);
    recipe.steps.forEach((step, i) => out.push(`${i + 1}. ${step}`));
  }
  if (recipe.url) out.push("", `${t.source}: ${recipe.url}`);
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function installRecipes2(Dashboard, { el, DOMAIN, isAdmin }) {
  const proto = Dashboard.prototype;
  const button = (cls, label, onClick, role) => {
    const b = el("button", cls, label);
    b.type = "button";
    if (role) b.dataset.role = role;
    if (onClick) b.addEventListener("click", onClick);
    return b;
  };

  // ----- #389 -----

  /** The filter field above the recipe book (kept across redraws, focus stays). */
  proto.recipeFilterField = function recipeFilterField() {
    const t = recipes2Texts(this._hass);
    if (!this._recipeFilterInput) {
      const input = el("input");
      input.type = "search";
      input.autocomplete = "off";
      input.dataset.role = "recipe-filter";
      input.addEventListener("input", () => {
        this._recipeQuery = input.value;
        const at = input.selectionStart;
        this._sig = "";
        this._update();
        if (input.isConnected) {
          input.focus();
          try {
            input.setSelectionRange(at, at);
          } catch {
            /* not every type */
          }
        }
      });
      this._recipeFilterInput = input;
    }
    const input = this._recipeFilterInput;
    input.placeholder = t.filter;
    input.setAttribute("aria-label", t.filter);
    if (input.value !== (this._recipeQuery || "")) input.value = this._recipeQuery || "";
    const row = el("div", "bar search recipefilter");
    row.append(this._clearable(input));
    return row;
  };

  proto.filterRecipes = function filterRecipes(list) {
    const q = (this._recipeQuery || "").trim();
    if (!q) return list;
    const order = new Map(recipeMatches(list, q).map((m, i) => [m.recipe.id, i]));
    return list.filter((r) => order.has(r.id)).sort((a, b) => order.get(a.id) - order.get(b.id));
  };

  /** Rows for the 🔍 search in the header. */
  proto.recipeSearchRows = function recipeSearchRows(query) {
    if (!Array.isArray(this._recipes)) return [];
    const t = recipes2Texts(this._hass);
    return recipeMatches(this._recipes, query)
      .slice(0, 8)
      .map(({ recipe, where }) => {
        const item = button("searchrow", "", () => {
          this._closeDialog();
          this._recipeTab = "recipes";
          this._recipeQuery = "";
          this.setView("recipes");
          this._openRecipe = recipe.id; // after setView, which closes open recipes
          this._sig = "";
          this._update();
        }, "search-recipe");
        item.append(el("span", "name", `📖 ${recipe.title}`), el("span", "sub", where === "title" ? t.searchRecipes : t.searchHit(t.where[where])));
        return item;
      });
  };

  // ----- #399 -----

  proto.openRecipeText = function openRecipeText() {
    const hass = this._hass;
    const t = recipes2Texts(hass);
    const area = el("textarea");
    area.rows = 12;
    area.dataset.f = "recipe-text";
    area.maxLength = 20000;
    const label = el("label", "", t.textLabel);
    label.append(area);
    const status = el("p", "hint");
    status.setAttribute("role", "status");
    const read = async (ai) => {
      const text = area.value.trim();
      if (!text) return;
      status.textContent = t.textBusy;
      for (const b of buttons.querySelectorAll("button")) b.disabled = true;
      try {
        const res = await hass.callWS({ type: `${DOMAIN}/recipe_from_text`, text, ...(ai ? { ai: true } : {}) });
        this.openRecipeDialog(res.recipe);
      } catch (err) {
        status.textContent = err && err.code === "no_recipe" ? t.textNone : t.textFailed;
        for (const b of buttons.querySelectorAll("button")) b.disabled = false;
      }
    };
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.cancel, () => this._closeDialog()));
    if (this._canGenerate && this._canGenerate()) buttons.append(button("", t.textAi, () => read(true), "recipe-text-ai"));
    const split = el("button", "submit", t.textSplit);
    split.type = "submit";
    split.dataset.role = "recipe-text-split";
    buttons.append(split);
    this._submit = () => read(false);
    this._form.replaceChildren(el("h2", "", t.textTitle), el("p", "hint", t.textIntro), label, status, buttons);
    this._overlay.hidden = false;
    area.focus();
  };

  // ----- #400 -----

  proto.openRecipeShare = function openRecipeShare(recipe) {
    const t = recipes2Texts(this._hass);
    const persons = (this._recipePersons || {})[recipe.id] || null;
    const info = this._recipeInfo instanceof Map ? this._recipeInfo.get(`${recipe.id}:${persons || ""}`) : null;
    const text = recipeText(recipe, t, { lines: info && info.parts ? info.parts : null, servings: (info && info.for) || null });
    const area = el("textarea");
    area.readOnly = true;
    area.rows = 14;
    area.value = text;
    area.dataset.f = "recipe-share-text";
    area.setAttribute("aria-label", t.shareTitle);
    const status = el("p", "hint");
    status.setAttribute("role", "status");
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.close, () => this._closeDialog()));
    buttons.append(
      button("", t.copy, async () => {
        try {
          await navigator.clipboard.writeText(text);
          status.textContent = t.copied;
        } catch {
          area.select();
          status.textContent = t.copyFailed;
        }
      }, "recipe-share-copy"),
    );
    if (typeof navigator !== "undefined" && navigator.share) {
      buttons.append(
        button("submit", t.send, async () => {
          try {
            await navigator.share({ title: recipe.title, text });
          } catch {
            /* cancelled */
          }
        }, "recipe-share-send"),
      );
    }
    this._submit = null;
    this._form.replaceChildren(el("h2", "", t.shareTitle), el("p", "hint", t.shareHint), area, status, buttons);
    this._overlay.hidden = false;
  };

  // ----- #401 -----

  proto.openRecipePrint = function openRecipePrint({ recipe = null, cookbook = null } = {}) {
    const hass = this._hass;
    const t = recipes2Texts(hass);
    const box = el("label", "check");
    const qr = el("input");
    qr.type = "checkbox";
    qr.dataset.f = "print-qr";
    qr.checked = !!(this._opts && this._opts.printQr);
    box.append(qr, el("span", "", t.printQr));
    const link = el("a", "pdf", t.printOpen);
    link.target = "_blank";
    link.rel = "noopener";
    link.dataset.role = "recipe-print-open";
    link.hidden = true;
    link.addEventListener("click", () => setTimeout(() => this._closeDialog(), 0));
    const status = el("p", "hint");
    const refresh = async () => {
      if (this._opts) this._opts.printQr = qr.checked;
      link.hidden = true;
      const params = new URLSearchParams();
      if (cookbook) params.set("cookbook", cookbook.id);
      else {
        params.set("id", recipe.id);
        const persons = (this._recipePersons || {})[recipe.id];
        if (persons) params.set("servings", String(persons));
      }
      if (qr.checked) params.set("qr", "1");
      try {
        const signed = await hass.callWS({ type: "auth/sign_path", path: `/api/${DOMAIN}/recipe.html?${params}`, expires: 300 });
        link.href = hass.hassUrl ? hass.hassUrl(signed.path) : signed.path;
        link.hidden = false;
        status.textContent = "";
      } catch {
        status.textContent = t.printFailed;
      }
    };
    qr.addEventListener("change", refresh);
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.close, () => this._closeDialog()));
    this._submit = null;
    this._form.replaceChildren(el("h2", "", cookbook ? t.printBook(cookbook.name) : t.printTitle), el("p", "hint", t.printIntro), box, link, status, buttons);
    this._overlay.hidden = false;
    return refresh();
  };

  /** The buttons in an open recipe: 📤 share and 🖨 print (everyone). */
  proto.recipeOutButtons = function recipeOutButtons(recipe) {
    const t = recipes2Texts(this._hass);
    return [
      button("", t.share, () => this.openRecipeShare(recipe), "recipe-share"),
      button("", t.print, () => this.openRecipePrint({ recipe }), "recipe-print"),
    ];
  };

  /** 📋 Text in the recipe book bar (administrators – the recipe book stays with them). */
  proto.recipeTextButton = function recipeTextButton() {
    if (!isAdmin(this._hass)) return null;
    const t = recipes2Texts(this._hass);
    const b = button("", `📋 ${t.textShort}`, () => this.openRecipeText(), "recipe-text");
    b.title = t.textTitle;
    b.setAttribute("aria-label", t.textTitle);
    return b;
  };
}
