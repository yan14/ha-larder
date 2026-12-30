/**
 * Larder dashboard (7.10, Block 95): recipes from elsewhere.
 *
 * #374 🥘 Mealie in the recipe book bar: search Mealie (through Home Assistant's Mealie integration), each hit with
 * the stock check, take one over. #375 plans from the Mealie meal plan carry a "Mealie" mark. #376 More → Import
 * recipes: Paprika, Mealie, Tandoor and Cooklang exports with a preview. #377 recipe ideas from Mealie by what
 * expires soon (without AI). `installMealie` attaches the methods.
 */

const { button } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    button: "🥘 Mealie",
    buttonTitle: "Rezept aus Mealie übernehmen",
    title: "🥘 Rezepte aus Mealie",
    intro: "Sucht in Mealie (über die Mealie-Integration von Home Assistant) und zeigt, was davon im Vorrat ist.",
    query: "Suchbegriff (leer = alle)",
    search: "Suchen",
    busy: "Mealie wird gefragt …",
    none: "In Mealie nichts gefunden.",
    failed: "Mealie hat gerade nicht geantwortet.",
    have: (have, total) => `✓ ${have}/${total} da`,
    missing: (list) => `⚠ fehlt: ${list}`,
    soon: (list) => `⏳ bald weg: ${list}`,
    minutes: (n) => `${n} Min.`,
    take: "Übernehmen",
    taken: (title) => `„${title}“ ist jetzt im Rezeptbuch.`,
    inBook: "📖 Im Rezeptbuch",
    close: "Schließen",
    mark: "Mealie",
    markTitle: "Aus dem Mealie-Essensplan",
    ideasTitle: "🥘 Ideen aus Mealie",
    ideasHint: "Mealie-Rezepte, die verbrauchen, was bald abläuft – ohne KI.",
    ideasLoad: "Ideen laden",
    ideasNone: "Kein Mealie-Rezept passt gerade zum Vorrat.",
    importMenu: "Rezepte importieren",
    importSub: "Larder, Paprika, Mealie, Tandoor, Cooklang",
    importTitle: "📚 Rezepte importieren",
    importIntro: "Wähle eine Export-Datei: Larder (.zip), Paprika (.paprikarecipes), Mealie- oder Tandoor-Export (.zip / .json) oder Cooklang (.cook). Einmalig, nichts geht online.",
    importFile: "Datei wählen",
    importBusy: "Datei wird gelesen …",
    importNone: "In der Datei habe ich keine Rezepte gefunden.",
    importTooBig: "Die Datei ist zu groß (höchstens 100 MB).",
    importFailed: "Das Lesen ging gerade nicht.",
    importFound: (n, dup) => `${n} Rezept${n === 1 ? "" : "e"} gefunden${dup ? `, ${dup} schon im Rezeptbuch` : ""}.`,
    importSkip: "Rezepte, die es schon gibt, überspringen",
    importGo: (n) => `${n} übernehmen`,
    importPhotos: (n) => `📷 mit ${n} ${n === 1 ? "Foto" : "Fotos"}`,
    importDone: (added, skipped) => `${added} Rezept${added === 1 ? "" : "e"} übernommen${skipped ? `, ${skipped} übersprungen` : ""}.`,
    importFull: "Das Rezeptbuch ist voll (500 Rezepte).",
    duplicate: "schon da",
    cancel: "Abbrechen",
  },
  en: {
    button: "🥘 Mealie",
    buttonTitle: "Take a recipe from Mealie",
    title: "🥘 Recipes from Mealie",
    intro: "Searches Mealie (through Home Assistant's Mealie integration) and shows what of it is in stock.",
    query: "Search term (empty = all)",
    search: "Search",
    busy: "Asking Mealie …",
    none: "Nothing found in Mealie.",
    failed: "Mealie did not answer just now.",
    have: (have, total) => `✓ ${have}/${total} in stock`,
    missing: (list) => `⚠ missing: ${list}`,
    soon: (list) => `⏳ expiring: ${list}`,
    minutes: (n) => `${n} min`,
    take: "Take over",
    taken: (title) => `“${title}” is in the recipe book now.`,
    inBook: "📖 In the recipe book",
    close: "Close",
    mark: "Mealie",
    markTitle: "From the Mealie meal plan",
    ideasTitle: "🥘 Ideas from Mealie",
    ideasHint: "Mealie recipes that use what expires soon – without AI.",
    ideasLoad: "Load ideas",
    ideasNone: "No Mealie recipe fits the stock right now.",
    importMenu: "Import recipes",
    importSub: "Larder, Paprika, Mealie, Tandoor, Cooklang",
    importTitle: "📚 Import recipes",
    importIntro: "Choose an export file: Larder (.zip), Paprika (.paprikarecipes), a Mealie or Tandoor export (.zip / .json) or Cooklang (.cook). Once, nothing goes online.",
    importFile: "Choose file",
    importBusy: "Reading the file …",
    importNone: "I found no recipes in the file.",
    importTooBig: "The file is too big (100 MB at most).",
    importFailed: "Reading did not work just now.",
    importFound: (n, dup) => `${n} recipe${n === 1 ? "" : "s"} found${dup ? `, ${dup} already in the recipe book` : ""}.`,
    importSkip: "Skip recipes that are already there",
    importGo: (n) => `Take over ${n}`,
    importPhotos: (n) => `📷 with ${n} ${n === 1 ? "photo" : "photos"}`,
    importDone: (added, skipped) => `${added} recipe${added === 1 ? "" : "s"} taken over${skipped ? `, ${skipped} skipped` : ""}.`,
    importFull: "The recipe book is full (500 recipes).",
    duplicate: "already there",
    cancel: "Cancel",
  },
  fr: {
    button: "🥘 Mealie",
    buttonTitle: "Reprendre une recette de Mealie",
    title: "🥘 Recettes de Mealie",
    intro: "Cherche dans Mealie (via l'intégration Mealie de Home Assistant) et montre ce qui est en stock.",
    query: "Recherche (vide = toutes)",
    search: "Chercher",
    busy: "Mealie est interrogé …",
    none: "Rien trouvé dans Mealie.",
    failed: "Mealie n'a pas répondu.",
    have: (have, total) => `✓ ${have}/${total} en stock`,
    missing: (list) => `⚠ manque : ${list}`,
    soon: (list) => `⏳ à finir : ${list}`,
    minutes: (n) => `${n} min`,
    take: "Reprendre",
    taken: (title) => `« ${title} » est maintenant dans le livre de recettes.`,
    inBook: "📖 Dans le livre de recettes",
    close: "Fermer",
    mark: "Mealie",
    markTitle: "Du planning de repas Mealie",
    ideasTitle: "🥘 Idées de Mealie",
    ideasHint: "Recettes Mealie qui utilisent ce qui périme bientôt – sans IA.",
    ideasLoad: "Charger les idées",
    ideasNone: "Aucune recette Mealie ne convient au stock pour l'instant.",
    importMenu: "Importer des recettes",
    importSub: "Larder, Paprika, Mealie, Tandoor, Cooklang",
    importTitle: "📚 Importer des recettes",
    importIntro: "Choisis un fichier d'export : Larder (.zip), Paprika (.paprikarecipes), export Mealie ou Tandoor (.zip / .json) ou Cooklang (.cook). Une seule fois, rien ne va en ligne.",
    importFile: "Choisir un fichier",
    importBusy: "Lecture du fichier …",
    importNone: "Je n'ai trouvé aucune recette dans le fichier.",
    importTooBig: "Le fichier est trop grand (100 Mo au plus).",
    importFailed: "La lecture n'a pas marché.",
    importFound: (n, dup) => `${n} recette${n === 1 ? "" : "s"} trouvée${n === 1 ? "" : "s"}${dup ? `, ${dup} déjà dans le livre` : ""}.`,
    importSkip: "Ignorer les recettes déjà présentes",
    importGo: (n) => `Reprendre ${n}`,
    importPhotos: (n) => `📷 avec ${n} ${n === 1 ? "photo" : "photos"}`,
    importDone: (added, skipped) => `${added} recette${added === 1 ? "" : "s"} reprise${added === 1 ? "" : "s"}${skipped ? `, ${skipped} ignorée${skipped === 1 ? "" : "s"}` : ""}.`,
    importFull: "Le livre de recettes est plein (500 recettes).",
    duplicate: "déjà là",
    cancel: "Annuler",
  },
  nl: {
    button: "🥘 Mealie",
    buttonTitle: "Recept uit Mealie overnemen",
    title: "🥘 Recepten uit Mealie",
    intro: "Zoekt in Mealie (via de Mealie-integratie van Home Assistant) en toont wat ervan in voorraad is.",
    query: "Zoekterm (leeg = alle)",
    search: "Zoeken",
    busy: "Mealie wordt gevraagd …",
    none: "Niets gevonden in Mealie.",
    failed: "Mealie antwoordde niet.",
    have: (have, total) => `✓ ${have}/${total} in huis`,
    missing: (list) => `⚠ ontbreekt: ${list}`,
    soon: (list) => `⏳ gaat over: ${list}`,
    minutes: (n) => `${n} min`,
    take: "Overnemen",
    taken: (title) => `„${title}” staat nu in het receptenboek.`,
    inBook: "📖 In het receptenboek",
    close: "Sluiten",
    mark: "Mealie",
    markTitle: "Uit het Mealie-maaltijdplan",
    ideasTitle: "🥘 Ideeën uit Mealie",
    ideasHint: "Mealie-recepten die gebruiken wat binnenkort verloopt – zonder AI.",
    ideasLoad: "Ideeën laden",
    ideasNone: "Nu past geen Mealie-recept bij de voorraad.",
    importMenu: "Recepten importeren",
    importSub: "Larder, Paprika, Mealie, Tandoor, Cooklang",
    importTitle: "📚 Recepten importeren",
    importIntro: "Kies een exportbestand: Larder (.zip), Paprika (.paprikarecipes), een Mealie- of Tandoor-export (.zip / .json) of Cooklang (.cook). Eenmalig, er gaat niets online.",
    importFile: "Bestand kiezen",
    importBusy: "Bestand wordt gelezen …",
    importNone: "Ik vond geen recepten in het bestand.",
    importTooBig: "Het bestand is te groot (hoogstens 100 MB).",
    importFailed: "Lezen lukte niet.",
    importFound: (n, dup) => `${n} recept${n === 1 ? "" : "en"} gevonden${dup ? `, ${dup} al in het receptenboek` : ""}.`,
    importSkip: "Recepten die er al zijn overslaan",
    importGo: (n) => `${n} overnemen`,
    importPhotos: (n) => `📷 met ${n} ${n === 1 ? "foto" : "foto's"}`,
    importDone: (added, skipped) => `${added} recept${added === 1 ? "" : "en"} overgenomen${skipped ? `, ${skipped} overgeslagen` : ""}.`,
    importFull: "Het receptenboek is vol (500 recepten).",
    duplicate: "al aanwezig",
    cancel: "Annuleren",
  },
};

export function mealieTexts(hass) {
  return pickLang(TEXT, hass);
}

export const IMPORT_ACCEPT = ".paprikarecipes,.paprikarecipe,.zip,.json,.cook";

export function installMealie(Dashboard, { el, DOMAIN, isAdmin }) {
  const proto = Dashboard.prototype;
  /** Is the Mealie integration there? Asked once; redraws when the answer comes. */
  proto.mealieStatus = function mealieStatus() {
    if (this._mealie !== undefined) return this._mealie;
    this._mealie = null;
    const hass = this._hass;
    if (!hass || !hass.callWS) return null;
    hass
      .callWS({ type: `${DOMAIN}/mealie_status` })
      .then((res) => {
        this._mealie = res || { available: false };
      })
      .catch(() => {
        this._mealie = { available: false };
      })
      .finally(() => {
        this._sig = "";
        this._update();
      });
    return null;
  };

  const available = (self) => !!(self.mealieStatus() || {}).available;

  /** One hit (search or idea): title, time, stock check and the button. */
  proto._mealieRow = function _mealieRow(hit, t, onTaken) {
    const row = el("div", "mealierow");
    row.dataset.role = "mealie-hit";
    const head = el("div", "mealiehead");
    head.append(el("strong", "", hit.title));
    if (hit.minutes) head.append(el("span", "sub", ` · ${t.minutes(hit.minutes)}`));
    row.append(head);
    const info = [];
    if (hit.total) info.push(t.have(hit.have, hit.total));
    if ((hit.soon_names || []).length) info.push(t.soon(hit.soon_names.join(", ")));
    if ((hit.missing || []).length) info.push(t.missing(hit.missing.slice(0, 4).join(", ")));
    if (info.length) row.append(el("div", "hint", info.join(" · ")));
    if (hit.book_id) {
      row.append(
        button("link", t.inBook, () => {
          this._closeDialog();
          this._recipeTab = "recipes";
          this.setView("recipes");
          this._openRecipe = hit.book_id;
          this._sig = "";
          this._update();
        }, "mealie-open"),
      );
    } else if (isAdmin(this._hass)) {
      const take = button("", t.take, async () => {
        take.disabled = true;
        try {
          const res = await this._hass.callWS({ type: `${DOMAIN}/mealie_take`, recipe_id: hit.slug || hit.mealie_id });
          hit.book_id = res.recipe.id;
          this.showNotice(t.taken(res.recipe.title));
          await this.loadRecipes();
          if (onTaken) onTaken();
        } catch {
          take.disabled = false;
          this.showNotice(t.failed);
        }
      }, "mealie-take");
      row.append(take);
    }
    return row;
  };

  /** #374: search Mealie and take a recipe over. */
  proto.openMealieSearch = function openMealieSearch() {
    const t = mealieTexts(this._hass);
    const query = el("input");
    query.type = "search";
    query.dataset.f = "mealie-query";
    query.placeholder = t.query;
    query.setAttribute("aria-label", t.query);
    const status = el("p", "hint");
    status.setAttribute("role", "status");
    const list = el("div", "mealielist");
    list.dataset.role = "mealie-results";
    let hits = [];
    const draw = () => list.replaceChildren(...hits.map((hit) => this._mealieRow(hit, t, draw)));
    const run = async () => {
      status.textContent = t.busy;
      list.replaceChildren();
      try {
        const res = await this._hass.callWS({ type: `${DOMAIN}/mealie_search`, query: query.value.trim() });
        hits = res.recipes || [];
        status.textContent = hits.length ? "" : t.none;
        draw();
      } catch {
        status.textContent = t.failed;
      }
    };
    query.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        run();
      }
    });
    const bar = el("div", "bar");
    bar.append(this._clearable(query), button("", t.search, run, "mealie-search"));
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.close, () => this._closeDialog()));
    this._submit = null;
    this._form.replaceChildren(el("h2", "", t.title), el("p", "hint", t.intro), bar, status, list, buttons);
    this._overlay.hidden = false;
    return run();
  };

  /** 🥘 Mealie in the recipe book bar (administrators, only with the Mealie integration). */
  proto.mealieButton = function mealieButton() {
    if (!isAdmin(this._hass) || !available(this)) return null;
    const t = mealieTexts(this._hass);
    const b = button("", t.button, () => this.openMealieSearch(), "mealie");
    b.title = t.buttonTitle;
    b.setAttribute("aria-label", t.buttonTitle);
    return b;
  };

  /** #377: ideas from Mealie by what expires soon – loaded on request (Mealie is asked for many recipes). */
  proto.mealieIdeasBox = function mealieIdeasBox() {
    if (!available(this)) return null;
    const t = mealieTexts(this._hass);
    const box = el("section", "stat aibox");
    box.dataset.role = "mealie-ideas";
    box.append(el("h3", "", t.ideasTitle), el("p", "hint", t.ideasHint));
    const ideas = this._mealieIdeas;
    if (ideas === "busy") box.append(el("p", "note", t.busy));
    else if (ideas && ideas.error) box.append(el("p", "note", t.failed));
    else if (Array.isArray(ideas)) {
      if (!ideas.length) box.append(el("p", "note", t.ideasNone));
      for (const idea of ideas) box.append(this._mealieRow(idea, t, () => this._update()));
    } else {
      box.append(
        button("", t.ideasLoad, async () => {
          this._mealieIdeas = "busy";
          this._sig = "";
          this._update();
          try {
            this._mealieIdeas = (await this._hass.callWS({ type: `${DOMAIN}/mealie_ideas` })).recipes || [];
          } catch {
            this._mealieIdeas = { error: true };
          }
          this._sig = "";
          this._update();
        }, "mealie-ideas-load"),
      );
    }
    return box;
  };

  /** #375: the mark on a plan from the Mealie meal plan. */
  proto.mealieMark = function mealieMark() {
    const t = mealieTexts(this._hass);
    const mark = el("span", "badge mealiemark", t.mark);
    mark.title = t.markTitle;
    mark.dataset.role = "plan-mealie";
    return mark;
  };

  /** #376: More → Import recipes – a file, a preview, then take them over. */
  proto.openRecipeImport = function openRecipeImport() {
    const hass = this._hass;
    const t = mealieTexts(hass);
    const file = el("input");
    file.type = "file";
    file.accept = IMPORT_ACCEPT;
    file.dataset.f = "recipe-import-file";
    file.setAttribute("aria-label", t.importFile);
    const status = el("p", "hint");
    status.setAttribute("role", "status");
    const out = el("div", "importpreview");
    out.dataset.role = "import-preview";
    const skipWrap = el("label", "check");
    const skip = el("input");
    skip.type = "checkbox";
    skip.checked = true;
    skip.dataset.f = "import-skip";
    skipWrap.append(skip, el("span", "", t.importSkip));
    skipWrap.hidden = true;
    let preview = null;
    const go = button("submit", t.importGo(0), null, "import-go");
    go.disabled = true;
    const count = () => (preview ? preview.recipes.filter((r) => !(skip.checked && r.duplicate)).length : 0);
    const refresh = () => {
      go.textContent = t.importGo(count());
      go.disabled = !count();
    };
    skip.addEventListener("change", refresh);
    file.addEventListener("change", async () => {
      const chosen = file.files && file.files[0];
      if (!chosen) return;
      preview = null;
      out.replaceChildren();
      skipWrap.hidden = true;
      refresh();
      if (chosen.size > 100 * 1024 * 1024) {
        status.textContent = t.importTooBig;
        return;
      }
      status.textContent = t.importBusy;
      try {
        const res = await hass.fetchWithAuth(`/api/${DOMAIN}/recipe_import?name=${encodeURIComponent(chosen.name)}`, { method: "POST", body: chosen });
        if (!res.ok) {
          status.textContent = res.status === 413 ? t.importTooBig : res.status === 400 ? t.importNone : t.importFailed;
          return;
        }
        preview = await res.json();
      } catch {
        status.textContent = t.importFailed;
        return;
      }
      status.textContent = `${t.importFound(preview.count, preview.duplicates)}${preview.photos ? ` ${t.importPhotos(preview.photos)}` : ""}`;
      skipWrap.hidden = !preview.duplicates;
      const list = el("ul", "importlist");
      for (const recipe of preview.recipes.slice(0, 50)) {
        const li = el("li", recipe.duplicate ? "dup" : "", recipe.title);
        if (recipe.duplicate) li.append(el("span", "sub", ` · ${t.duplicate}`));
        list.append(li);
      }
      if (preview.recipes.length > 50) list.append(el("li", "sub", `+ ${preview.recipes.length - 50}`));
      out.replaceChildren(list);
      refresh();
    });
    go.addEventListener("click", async () => {
      if (!preview) return;
      go.disabled = true;
      try {
        const res = await hass.callWS({ type: `${DOMAIN}/recipe_import`, recipes: preview.recipes, skip_duplicates: skip.checked, ...(preview.token ? { token: preview.token } : {}) });
        this._closeDialog();
        this.showNotice(res.full ? `${t.importDone(res.added, res.skipped)} ${t.importFull}` : t.importDone(res.added, res.skipped));
        await this.loadRecipes();
      } catch {
        status.textContent = t.importFailed;
        go.disabled = false;
      }
    });
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.cancel, () => this._closeDialog()), go);
    this._submit = null;
    this._form.replaceChildren(el("h2", "", t.importTitle), el("p", "hint", t.importIntro), file, status, skipWrap, out, buttons);
    this._overlay.hidden = false;
  };
}
