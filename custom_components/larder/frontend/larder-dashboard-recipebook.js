/**
 * Larder dashboard (7.7, Block 92): recipe book 2 – photos, rating, order.
 *
 * #388 a photo per recipe (own photo made small in the browser and kept in Home Assistant, or the picture of the
 * recipe page from a link import, or the first photo of a photo import) – in the book, the recipe, the cooking mode
 * and the kitchen view. #390 ⭐ 1–5 and ♥ (the whole household), sort and filter by them. #391 cookbooks: hand-picked
 * or a saved filter, as chips above the book. #392 managing tags: counts, rename/merge, delete, give several recipes
 * a tag. #393 ingredient sections ("Für den Teig:") as headings. `installRecipeBook` attaches the methods.
 */

const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    photo: "📷 Foto",
    photoChange: "📷 Foto ändern",
    photoRemove: "Foto entfernen",
    photoSaved: "Foto gespeichert.",
    photoRemoved: "Foto entfernt.",
    photoFailed: "Das Foto ging nicht.",
    photoAlt: (title) => `Foto: ${title}`,
    rate: (n) => `${n} von 5 Sternen`,
    rateClear: "Bewertung entfernen",
    favorite: "Favorit",
    favoriteOff: "Kein Favorit mehr",
    rated: (n) => `${"★".repeat(n)}${"☆".repeat(5 - n)}`,
    rateFailed: "Bewertung ging nicht.",
    sortRating: "Beste zuerst",
    all: "Alle",
    favorites: "♥ Favoriten",
    cookbookNew: "＋ Kochbuch",
    cookbookTitle: "📚 Kochbuch",
    cookbookEdit: "Kochbuch bearbeiten",
    cookbookName: "Name",
    cookbookKind: "Welche Rezepte?",
    kindPicked: "Selbst auswählen",
    kindFilter: "Nach Filter (wird automatisch voll)",
    filterTags: "Tags (alle davon, mit Komma)",
    filterIngredient: "Zutat enthält",
    filterRating: "Mindestens Sterne",
    filterFavorites: "Nur Favoriten",
    filterDiets: "Ernährung",
    pickRecipes: "Rezepte",
    needName: "Bitte einen Namen eingeben.",
    cookbookSaved: "Kochbuch gespeichert.",
    cookbookDelete: "Kochbuch löschen",
    cookbookDeleteAsk: (name) => `Kochbuch „${name}“ löschen? Die Rezepte bleiben.`,
    cookbookFailed: "Das ging nicht.",
    cookbookEmpty: "In diesem Kochbuch ist noch nichts.",
    cookbookCount: (n) => `${n} Rezepte`,
    tagsManage: "🏷 Tags",
    tagsTitle: "🏷 Tags verwalten",
    tagsNone: "Noch keine Tags. Tags gibst du einem Rezept beim Bearbeiten oder hier mehreren auf einmal.",
    tagCount: (n) => (n === 1 ? "1 Rezept" : `${n} Rezepte`),
    tagRename: "Umbenennen",
    tagRenameAsk: (tag) => `Neuer Name für #${tag} (ein vorhandener Name führt beide zusammen):`,
    tagDelete: "Löschen",
    tagDeleteAsk: (tag, n) => `#${tag} aus ${n === 1 ? "1 Rezept" : `${n} Rezepten`} entfernen?`,
    tagAddTitle: "Tag mehreren Rezepten geben",
    tagAddName: "Tag",
    tagAdd: "Vergeben",
    tagAdded: (n) => `${n} Rezepte bekommen den Tag.`,
    tagNeed: "Bitte Tag und mindestens ein Rezept wählen.",
    tagDone: "Erledigt.",
    close: "Schließen",
    cancel: "Abbrechen",
    save: "Speichern",
    section: "Abschnitt",
  },
  en: {
    photo: "📷 Photo",
    photoChange: "📷 Change photo",
    photoRemove: "Remove photo",
    photoSaved: "Photo saved.",
    photoRemoved: "Photo removed.",
    photoFailed: "The photo did not work.",
    photoAlt: (title) => `Photo: ${title}`,
    rate: (n) => `${n} of 5 stars`,
    rateClear: "Remove rating",
    favorite: "Favourite",
    favoriteOff: "No longer a favourite",
    rated: (n) => `${"★".repeat(n)}${"☆".repeat(5 - n)}`,
    rateFailed: "Rating did not work.",
    sortRating: "Best first",
    all: "All",
    favorites: "♥ Favourites",
    cookbookNew: "＋ Cookbook",
    cookbookTitle: "📚 Cookbook",
    cookbookEdit: "Edit cookbook",
    cookbookName: "Name",
    cookbookKind: "Which recipes?",
    kindPicked: "Pick them myself",
    kindFilter: "By a filter (fills itself)",
    filterTags: "Tags (all of them, with commas)",
    filterIngredient: "Ingredient contains",
    filterRating: "At least stars",
    filterFavorites: "Favourites only",
    filterDiets: "Diet",
    pickRecipes: "Recipes",
    needName: "Please enter a name.",
    cookbookSaved: "Cookbook saved.",
    cookbookDelete: "Delete cookbook",
    cookbookDeleteAsk: (name) => `Delete the cookbook "${name}"? The recipes stay.`,
    cookbookFailed: "That did not work.",
    cookbookEmpty: "Nothing in this cookbook yet.",
    cookbookCount: (n) => `${n} recipes`,
    tagsManage: "🏷 Tags",
    tagsTitle: "🏷 Manage tags",
    tagsNone: "No tags yet. Give a recipe tags when editing it, or several recipes one here.",
    tagCount: (n) => (n === 1 ? "1 recipe" : `${n} recipes`),
    tagRename: "Rename",
    tagRenameAsk: (tag) => `New name for #${tag} (an existing name merges both):`,
    tagDelete: "Delete",
    tagDeleteAsk: (tag, n) => `Remove #${tag} from ${n === 1 ? "1 recipe" : `${n} recipes`}?`,
    tagAddTitle: "Give several recipes a tag",
    tagAddName: "Tag",
    tagAdd: "Add",
    tagAdded: (n) => `${n} recipes got the tag.`,
    tagNeed: "Please choose a tag and at least one recipe.",
    tagDone: "Done.",
    close: "Close",
    cancel: "Cancel",
    save: "Save",
    section: "Section",
  },
  fr: {
    photo: "📷 Photo",
    photoChange: "📷 Changer la photo",
    photoRemove: "Supprimer la photo",
    photoSaved: "Photo enregistrée.",
    photoRemoved: "Photo supprimée.",
    photoFailed: "La photo n'a pas fonctionné.",
    photoAlt: (title) => `Photo : ${title}`,
    rate: (n) => `${n} sur 5 étoiles`,
    rateClear: "Supprimer la note",
    favorite: "Favori",
    favoriteOff: "Plus favori",
    rateFailed: "La note n'a pas fonctionné.",
    sortRating: "Meilleures d'abord",
    all: "Toutes",
    favorites: "♥ Favoris",
    cookbookNew: "＋ Livre",
    cookbookTitle: "📚 Livre de recettes",
    cookbookEdit: "Modifier le livre",
    cookbookName: "Nom",
    cookbookKind: "Quelles recettes ?",
    kindPicked: "Les choisir moi-même",
    kindFilter: "Par un filtre (se remplit seul)",
    filterTags: "Tags (tous, séparés par des virgules)",
    filterIngredient: "Ingrédient contient",
    filterRating: "Au moins étoiles",
    filterFavorites: "Favoris seulement",
    filterDiets: "Régime",
    pickRecipes: "Recettes",
    needName: "Veuillez saisir un nom.",
    cookbookSaved: "Livre enregistré.",
    cookbookDelete: "Supprimer le livre",
    cookbookDeleteAsk: (name) => `Supprimer le livre « ${name} » ? Les recettes restent.`,
    cookbookFailed: "Cela n'a pas fonctionné.",
    cookbookEmpty: "Rien dans ce livre pour l'instant.",
    cookbookCount: (n) => `${n} recettes`,
    rated: (n) => `${"★".repeat(n)}${"☆".repeat(5 - n)}`,
    tagsManage: "🏷 Tags",
    tagAddName: "Tag",
    tagsTitle: "🏷 Gérer les tags",
    tagsNone: "Pas encore de tags.",
    tagCount: (n) => (n === 1 ? "1 recette" : `${n} recettes`),
    tagRename: "Renommer",
    tagRenameAsk: (tag) => `Nouveau nom pour #${tag} (un nom existant fusionne les deux) :`,
    tagDelete: "Supprimer",
    tagDeleteAsk: (tag, n) => `Retirer #${tag} de ${n} recette(s) ?`,
    tagAddTitle: "Donner un tag à plusieurs recettes",
    tagAdd: "Ajouter",
    tagAdded: (n) => `${n} recettes ont reçu le tag.`,
    tagNeed: "Choisissez un tag et au moins une recette.",
    tagDone: "Fait.",
    close: "Fermer",
    cancel: "Annuler",
    save: "Enregistrer",
    section: "Partie",
  },
  nl: {
    photo: "📷 Foto",
    photoChange: "📷 Foto wijzigen",
    photoRemove: "Foto verwijderen",
    photoSaved: "Foto opgeslagen.",
    photoRemoved: "Foto verwijderd.",
    photoFailed: "De foto lukte niet.",
    photoAlt: (title) => `Foto: ${title}`,
    rate: (n) => `${n} van 5 sterren`,
    rateClear: "Beoordeling verwijderen",
    favorite: "Favoriet",
    favoriteOff: "Geen favoriet meer",
    rateFailed: "Beoordelen lukte niet.",
    sortRating: "Beste eerst",
    all: "Alle",
    favorites: "♥ Favorieten",
    cookbookNew: "＋ Kookboek",
    cookbookTitle: "📚 Kookboek",
    cookbookEdit: "Kookboek bewerken",
    cookbookName: "Naam",
    cookbookKind: "Welke recepten?",
    kindPicked: "Zelf kiezen",
    kindFilter: "Met een filter (vult zichzelf)",
    filterTags: "Tags (allemaal, met komma's)",
    filterIngredient: "Ingrediënt bevat",
    filterRating: "Minstens sterren",
    filterFavorites: "Alleen favorieten",
    filterDiets: "Dieet",
    pickRecipes: "Recepten",
    needName: "Voer een naam in.",
    cookbookSaved: "Kookboek opgeslagen.",
    cookbookDelete: "Kookboek verwijderen",
    cookbookDeleteAsk: (name) => `Kookboek "${name}" verwijderen? De recepten blijven.`,
    cookbookFailed: "Dat lukte niet.",
    cookbookEmpty: "Nog niets in dit kookboek.",
    cookbookCount: (n) => `${n} recepten`,
    rated: (n) => `${"★".repeat(n)}${"☆".repeat(5 - n)}`,
    tagsManage: "🏷 Tags",
    tagAddName: "Tag",
    tagsTitle: "🏷 Tags beheren",
    tagsNone: "Nog geen tags.",
    tagCount: (n) => (n === 1 ? "1 recept" : `${n} recepten`),
    tagRename: "Hernoemen",
    tagRenameAsk: (tag) => `Nieuwe naam voor #${tag} (een bestaande naam voegt beide samen):`,
    tagDelete: "Verwijderen",
    tagDeleteAsk: (tag, n) => `#${tag} uit ${n} recept(en) verwijderen?`,
    tagAddTitle: "Meerdere recepten een tag geven",
    tagAdd: "Toevoegen",
    tagAdded: (n) => `${n} recepten kregen de tag.`,
    tagNeed: "Kies een tag en minstens één recept.",
    tagDone: "Klaar.",
    close: "Sluiten",
    cancel: "Annuleren",
    save: "Opslaan",
    section: "Deel",
  },
};

export function recipeBookTexts(hass) {
  return pickLang(TEXT, hass);
}

/** #393: "Für den Teig:" – a heading among the ingredients (like section_line in Python). */
export function sectionOf(line) {
  const text = String(line || "").trim().replace(/\s+/g, " ");
  if (!text.endsWith(":") || text.length > 60 || text.length < 3 || /\d/.test(text)) return null;
  return text.slice(0, -1).trim() || null;
}

/** All tags of the book with how many recipes carry them (case-insensitive, the first spelling wins). */
export function tagCounts(recipes) {
  const out = new Map();
  for (const recipe of recipes || []) {
    for (const tag of recipe.tags || []) {
      const key = tag.toLowerCase();
      const entry = out.get(key) || { tag, count: 0 };
      entry.count += 1;
      out.set(key, entry);
    }
  }
  return [...out.values()].sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

export function installRecipeBook(Dashboard, { el, DOMAIN, isAdmin, shrinkPicture, DIET_KEYS, DIET_ICONS, dietName }) {
  const proto = Dashboard.prototype;
  const button = (cls, label, onClick, role) => {
    const b = el("button", cls, label);
    b.type = "button";
    if (role) b.dataset.role = role;
    if (onClick) b.addEventListener("click", onClick);
    return b;
  };
  const field = (label, control) => {
    const wrap = el("label", "", label);
    wrap.append(control);
    return wrap;
  };
  const refresh = (self) => {
    self._sig = "";
    self._update();
  };
  const replaceRecipe = (self, id, change) => {
    self._recipes = (self._recipes || []).map((r) => (r.id === id ? { ...r, ...change } : r));
  };

  // ----- #388: photos -----

  /** The photo of a recipe (own, link picture) – null without one. */
  proto.recipeImage = function recipeImage(recipe, cls = "recipepic") {
    if (!recipe || !recipe.image) return null;
    const img = el("img", cls);
    img.src = recipe.image;
    img.alt = recipeBookTexts(this._hass).photoAlt(recipe.title || "");
    img.loading = "lazy";
    img.referrerPolicy = "no-referrer"; // a picture of a recipe page: no address of this Home Assistant to the site
    img.dataset.role = "recipe-image";
    img.addEventListener("error", () => img.remove());
    return img;
  };

  proto.uploadRecipePhoto = async function uploadRecipePhoto(recipeId, file, { quiet = false } = {}) {
    const t = recipeBookTexts(this._hass);
    let data = null;
    if (file) {
      try {
        data = await shrinkPicture(file, 640);
      } catch {
        if (!quiet) this.showNotice(t.photoFailed);
        return false;
      }
    }
    try {
      const res = await this._hass.callWS({ type: `${DOMAIN}/recipe_picture`, recipe_id: recipeId, data, ...(file ? {} : { drop_link_image: true }) });
      replaceRecipe(this, recipeId, { image: res.image || undefined, own_image: !!res.own_image, ...(file ? {} : { image_url: undefined }) });
    } catch {
      if (!quiet) this.showNotice(t.photoFailed);
      return false;
    }
    if (!quiet) this.showNotice(file ? t.photoSaved : t.photoRemoved);
    refresh(this);
    return true;
  };

  /** The photo buttons of a recipe (administrators – the recipe book stays with them). */
  proto.recipePhotoButtons = function recipePhotoButtons(recipe) {
    const t = recipeBookTexts(this._hass);
    const out = [];
    const file = el("input");
    file.type = "file";
    file.accept = "image/*";
    file.hidden = true;
    file.dataset.role = "recipe-photo-file";
    file.addEventListener("change", () => {
      const picked = file.files && file.files[0];
      file.value = "";
      if (picked) this.uploadRecipePhoto(recipe.id, picked);
    });
    out.push(button("", recipe.image ? t.photoChange : t.photo, () => file.click(), "recipe-photo"), file);
    if (recipe.image) out.push(button("link", t.photoRemove, () => this.uploadRecipePhoto(recipe.id, null), "recipe-photo-remove"));
    return out;
  };

  // ----- #390: rating and favourites -----

  proto.recipeRatingMark = function recipeRatingMark(recipe) {
    const parts = [];
    if (recipe.favorite) parts.push("♥");
    if (recipe.rating) parts.push(recipeBookTexts(this._hass).rated(recipe.rating));
    if (!parts.length) return null;
    const span = el("span", "meta rating", parts.join(" "));
    span.dataset.role = "recipe-rating-mark";
    return span;
  };

  proto.rateRecipe = async function rateRecipe(recipe, change) {
    const before = { rating: recipe.rating, favorite: recipe.favorite };
    replaceRecipe(this, recipe.id, change); // shows at once
    refresh(this);
    try {
      const res = await this._hass.callWS({ type: `${DOMAIN}/recipe_rate`, recipe_id: recipe.id, ...change });
      replaceRecipe(this, recipe.id, { rating: res.rating || undefined, favorite: !!res.favorite });
    } catch {
      replaceRecipe(this, recipe.id, before);
      this.showNotice(recipeBookTexts(this._hass).rateFailed);
    }
    refresh(this);
  };

  proto.recipeRatingRow = function recipeRatingRow(recipe) {
    const t = recipeBookTexts(this._hass);
    const row = el("div", "ratingrow");
    row.dataset.role = "recipe-rating";
    for (let n = 1; n <= 5; n += 1) {
      const on = (recipe.rating || 0) >= n;
      const star = button(`star${on ? " on" : ""}`, on ? "★" : "☆", () => this.rateRecipe(recipe, { rating: recipe.rating === n ? 0 : n }), "recipe-star");
      star.setAttribute("aria-label", recipe.rating === n ? t.rateClear : t.rate(n));
      star.setAttribute("aria-pressed", String(on));
      star.dataset.n = String(n);
      row.append(star);
    }
    const heart = button(`heart${recipe.favorite ? " on" : ""}`, recipe.favorite ? "♥" : "♡", () => this.rateRecipe(recipe, { favorite: !recipe.favorite }), "recipe-favorite");
    heart.setAttribute("aria-label", recipe.favorite ? t.favoriteOff : t.favorite);
    heart.setAttribute("aria-pressed", String(!!recipe.favorite));
    row.append(heart);
    return row;
  };

  /** Favourites first, then by stars, then the newest (the list comes newest first). */
  proto.sortByRating = function sortByRating(list) {
    return list
      .map((r, i) => [r, i])
      .sort(([a, i], [b, j]) => (b.favorite ? 1 : 0) - (a.favorite ? 1 : 0) || (b.rating || 0) - (a.rating || 0) || i - j)
      .map(([r]) => r);
  };

  // ----- #391: cookbooks -----

  /** The chips above the book: all · ♥ favourites · the cookbooks · ＋ (admins) · 🏷 tags (admins). */
  proto.cookbookBar = function cookbookBar() {
    const t = recipeBookTexts(this._hass);
    const bar = el("div", "dietfilter cookbooks");
    bar.dataset.role = "cookbooks";
    const current = this._cookbook || "";
    const chip = (key, label, role, title) => {
      const b = button(`chip${current === key ? " active" : ""}`, label, () => {
        this._cookbook = key || null;
        refresh(this);
      }, role);
      b.dataset.cookbook = key;
      b.setAttribute("aria-pressed", String(current === key));
      if (title) b.title = title;
      return b;
    };
    bar.append(chip("", t.all, "cookbook-all"));
    if ((this._recipes || []).some((r) => r.favorite)) bar.append(chip("fav", t.favorites, "cookbook-favorites"));
    for (const book of this._cookbooks || []) {
      const c = chip(book.id, `📚 ${book.name}`, "cookbook-chip", t.cookbookCount((book.recipe_ids || []).length));
      if (isAdmin(this._hass)) c.addEventListener("dblclick", () => this.openCookbookDialog(book));
      bar.append(c);
    }
    if (isAdmin(this._hass)) {
      const active = (this._cookbooks || []).find((b) => b.id === current);
      if (active) bar.append(button("link", `✎ ${t.cookbookEdit}`, () => this.openCookbookDialog(active), "cookbook-edit"));
      bar.append(button("link", t.cookbookNew, () => this.openCookbookDialog(null), "cookbook-new"));
      bar.append(button("link", t.tagsManage, () => this.openTagManager(), "tags-manage"));
    }
    return bar;
  };

  proto.applyCookbook = function applyCookbook(list) {
    if (!this._cookbook) return list;
    if (this._cookbook === "fav") return list.filter((r) => r.favorite);
    const book = (this._cookbooks || []).find((b) => b.id === this._cookbook);
    if (!book) {
      this._cookbook = null;
      return list;
    }
    const ids = new Set(book.recipe_ids || []);
    return list.filter((r) => ids.has(r.id));
  };

  proto.openCookbookDialog = function openCookbookDialog(book) {
    const t = recipeBookTexts(this._hass);
    const form = this._form;
    const name = el("input");
    name.type = "text";
    name.maxLength = 40;
    name.dataset.f = "cookbook-name";
    name.value = book ? book.name : "";
    const filter = (book && book.filter) || {};
    const isFilter = book ? book.kind === "filter" : false;
    const kind = el("select");
    kind.dataset.f = "cookbook-kind";
    for (const [key, label] of [["picked", t.kindPicked], ["filter", t.kindFilter]]) {
      const o = el("option", "", label);
      o.value = key;
      o.selected = (key === "filter") === isFilter;
      kind.append(o);
    }
    // hand-picked
    const picked = el("div", "checks recipepicks");
    picked.dataset.role = "cookbook-recipes";
    const chosen = new Set(book && !isFilter ? book.recipe_ids || [] : []);
    for (const recipe of this._recipes || []) {
      const wrap = el("label", "check");
      const box = el("input");
      box.type = "checkbox";
      box.value = recipe.id;
      box.checked = chosen.has(recipe.id);
      wrap.append(box, el("span", "", recipe.title));
      picked.append(wrap);
    }
    // by filter
    const filterBox = el("div", "cookfilter");
    filterBox.dataset.role = "cookbook-filter";
    const tags = el("input");
    tags.type = "text";
    tags.dataset.f = "filter-tags";
    tags.value = (filter.tags || []).join(", ");
    const ingredient = el("input");
    ingredient.type = "text";
    ingredient.maxLength = 40;
    ingredient.dataset.f = "filter-ingredient";
    ingredient.value = filter.ingredient || "";
    const rating = el("select");
    rating.dataset.f = "filter-rating";
    for (let n = 0; n <= 5; n += 1) {
      const o = el("option", "", n ? "★".repeat(n) : "—");
      o.value = String(n);
      o.selected = (filter.min_rating || 0) === n;
      rating.append(o);
    }
    const favWrap = el("label", "check");
    const fav = el("input");
    fav.type = "checkbox";
    fav.dataset.f = "filter-favorites";
    fav.checked = !!filter.favorites;
    favWrap.append(fav, el("span", "", t.filterFavorites));
    const diets = el("div", "checks diets");
    diets.dataset.role = "filter-diets";
    for (const key of DIET_KEYS) {
      const wrap = el("label", "check");
      const box = el("input");
      box.type = "checkbox";
      box.value = key;
      box.checked = (filter.diets || []).includes(key);
      wrap.append(box, el("span", "", `${DIET_ICONS[key] || ""} ${dietName(this._hass, key)}`));
      diets.append(wrap);
    }
    filterBox.append(field(t.filterTags, tags), field(t.filterIngredient, ingredient), field(t.filterRating, rating), favWrap, field(t.filterDiets, diets));
    const show = () => {
      picked.hidden = kind.value !== "picked";
      filterBox.hidden = kind.value !== "filter";
    };
    kind.addEventListener("change", show);
    show();
    const error = el("div", "error");
    error.setAttribute("role", "alert");
    const buttons = el("div", "buttons");
    if (book) {
      buttons.append(button("danger", t.cookbookDelete, async () => {
        if (!window.confirm(t.cookbookDeleteAsk(book.name))) return;
        try {
          await this._hass.callWS({ type: `${DOMAIN}/cookbook_delete`, cookbook_id: book.id });
        } catch {
          error.textContent = t.cookbookFailed;
          return;
        }
        this._cookbooks = (this._cookbooks || []).filter((b) => b.id !== book.id);
        if (this._cookbook === book.id) this._cookbook = null;
        this._closeDialog();
        refresh(this);
      }, "cookbook-delete"));
    }
    const submit = el("button", "submit", t.save);
    submit.type = "submit";
    buttons.append(button("cancel", t.cancel, () => this._closeDialog()), submit);
    this._submit = async () => {
      const value = name.value.trim();
      if (!value) {
        error.textContent = t.needName;
        return;
      }
      const msg = { type: `${DOMAIN}/cookbook_save`, name: value, ...(book ? { cookbook_id: book.id } : {}) };
      if (kind.value === "picked") msg.recipe_ids = [...picked.querySelectorAll("input:checked")].map((b) => b.value);
      else {
        msg.filter = {
          tags: tags.value.split(",").map((s) => s.trim()).filter(Boolean),
          ingredient: ingredient.value.trim(),
          min_rating: Number(rating.value),
          favorites: fav.checked,
          diets: [...diets.querySelectorAll("input:checked")].map((b) => b.value),
        };
      }
      submit.disabled = true;
      try {
        const res = await this._hass.callWS(msg);
        const saved = { ...res.cookbook, kind: kind.value };
        const others = (this._cookbooks || []).filter((b) => b.id !== saved.id);
        this._cookbooks = book ? (this._cookbooks || []).map((b) => (b.id === saved.id ? saved : b)) : [...others, saved];
        this._cookbook = saved.id;
        this._closeDialog();
        this.showNotice(t.cookbookSaved);
      } catch {
        error.textContent = t.cookbookFailed;
      } finally {
        submit.disabled = false;
      }
      refresh(this);
    };
    form.replaceChildren(
      el("h2", "", book ? t.cookbookEdit : t.cookbookTitle),
      field(t.cookbookName, name),
      field(t.cookbookKind, kind),
      picked,
      filterBox,
      error,
      buttons,
    );
    this._overlay.hidden = false;
    name.focus();
  };

  // ----- #392: tags -----

  proto.openTagManager = function openTagManager() {
    const hass = this._hass;
    const t = recipeBookTexts(hass);
    const form = this._form;
    const status = el("p", "hint");
    status.setAttribute("role", "status");
    const call = async (msg) => {
      try {
        await hass.callWS({ type: `${DOMAIN}/recipe_tags`, ...msg });
      } catch {
        status.textContent = t.cookbookFailed;
        return false;
      }
      await this.loadRecipes();
      this.openTagManager();
      this.showNotice(t.tagDone);
      return true;
    };
    const counts = tagCounts(this._recipes);
    const list = el("ul", "taglist");
    list.dataset.role = "tag-list";
    for (const { tag, count } of counts) {
      const li = el("li");
      li.append(el("span", "tagname", `#${tag}`), el("span", "sub", t.tagCount(count)));
      li.append(
        button("link", t.tagRename, () => {
          const next = window.prompt(t.tagRenameAsk(tag), tag);
          if (next && next.trim() && next.trim() !== tag) call({ action: "rename", tag, new: next.trim() });
        }, "tag-rename"),
        button("link danger", t.tagDelete, () => {
          if (window.confirm(t.tagDeleteAsk(tag, count))) call({ action: "delete", tag });
        }, "tag-delete"),
      );
      list.append(li);
    }
    // several recipes at once
    const add = el("details", "tagadd");
    add.append(el("summary", "", t.tagAddTitle));
    const name = el("input");
    name.type = "text";
    name.maxLength = 30;
    name.dataset.f = "tag-add-name";
    name.setAttribute("list", "larder-tag-names");
    const names = el("datalist");
    names.id = "larder-tag-names";
    for (const { tag } of counts) {
      const o = el("option");
      o.value = tag;
      names.append(o);
    }
    const picks = el("div", "checks recipepicks");
    picks.dataset.role = "tag-add-recipes";
    for (const recipe of this._recipes || []) {
      const wrap = el("label", "check");
      const box = el("input");
      box.type = "checkbox";
      box.value = recipe.id;
      wrap.append(box, el("span", "", recipe.title));
      picks.append(wrap);
    }
    add.append(
      field(t.tagAddName, name),
      names,
      picks,
      button("", t.tagAdd, async () => {
        const ids = [...picks.querySelectorAll("input:checked")].map((b) => b.value);
        const tag = name.value.trim();
        if (!tag || !ids.length) {
          status.textContent = t.tagNeed;
          return;
        }
        await call({ action: "add", tag, recipe_ids: ids });
      }, "tag-add"),
    );
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.close, () => this._closeDialog()));
    this._submit = null;
    form.replaceChildren(el("h2", "", t.tagsTitle), ...(counts.length ? [list] : [el("p", "hint", t.tagsNone)]), add, status, buttons);
    this._overlay.hidden = false;
  };
}
