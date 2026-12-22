/**
 * Larder dashboard (7.20, #441): "🌐 Translate to <system language>" for recipes.
 *
 * The language is the system language of Home Assistant; its name comes from `Intl.DisplayNames`, never from the texts.
 * `installTranslate` attaches the methods to the dashboard class.
 */

const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    translate: (lang) => `🌐 Nach ${lang} übersetzen`,
    busy: "🌐 Übersetzt …",
    original: "↩ Original wiederherstellen",
    show: "Original ansehen",
    done: (kept) => `Übersetzt.${kept ? ` ${kept} ${kept === 1 ? "Zeile blieb" : "Zeilen blieben"} im Original, weil die Mengen sonst nicht gepasst hätten.` : ""} Bitte kurz prüfen.`,
    back: "Das Original ist wieder da.",
    failed: "Die Übersetzung hat nicht geklappt.",
    changed: "Das Rezept wurde inzwischen geändert – bitte noch einmal versuchen.",
  },
  en: {
    translate: (lang) => `🌐 Translate to ${lang}`,
    busy: "🌐 Translating …",
    original: "↩ Bring back the original",
    show: "Show the original",
    done: (kept) => `Translated.${kept ? ` ${kept} ${kept === 1 ? "line" : "lines"} stayed as written because the amounts would not have matched.` : ""} Please have a quick look.`,
    back: "The original is back.",
    failed: "The translation did not work.",
    changed: "The recipe was changed in the meantime – please try again.",
  },
  fr: {
    translate: (lang) => `🌐 Traduire en ${lang}`,
    busy: "🌐 Traduction …",
    original: "↩ Rétablir l'original",
    show: "Voir l'original",
    done: (kept) => `Traduit.${kept ? ` ${kept} ligne${kept === 1 ? "" : "s"} dans la langue d'origine, car les quantités n'auraient pas correspondu.` : ""} Vérifie rapidement.`,
    back: "L'original est de retour.",
    failed: "La traduction n'a pas marché.",
    changed: "La recette a été modifiée entre-temps – réessaie.",
  },
  nl: {
    translate: (lang) => `🌐 Vertalen naar het ${lang}`,
    busy: "🌐 Vertalen …",
    original: "↩ Origineel terugzetten",
    show: "Origineel bekijken",
    done: (kept) => `Vertaald.${kept ? ` ${kept} ${kept === 1 ? "regel bleef" : "regels bleven"} in het origineel, omdat de hoeveelheden anders niet klopten.` : ""} Kijk het even na.`,
    back: "Het origineel is terug.",
    failed: "Het vertalen lukte niet.",
    changed: "Het recept is intussen gewijzigd – probeer het nog eens.",
  },
};

export function translateTexts(hass) {
  return pickLang(TEXT, hass);
}

// frequent small words of recipes; only words that tell the languages apart
const WORDS = {
  de: "und mit der die das den dem ein eine einen für auf bei aus oder nicht dann zum zur etwa nach geben rühren kochen backen hinzufügen lassen vermengen prise mehl zucker salz pfeffer butter eier milch wasser zwiebel zwiebeln öl backpulver knoblauch",
  en: "and with the of to for from until then into over add stir cook bake heat mix pinch cup cups tablespoon tablespoons teaspoon teaspoons tbsp tsp flour sugar salt pepper eggs milk water onion onions oil butter garlic",
  fr: "et avec le la les des du une un pour dans sur jusqu puis ajouter mélanger cuire faire pincée cuillère soupe café farine sucre sel poivre beurre œufs oeufs lait eau oignon oignons huile ail",
  nl: "en met de het een voor van tot dan op uit voeg toe roer kook bak meng snufje eetlepel eetlepels theelepel bloem suiker zout peper boter eieren melk water ui uien olie knoflook",
  es: "y con el los las una para de hasta luego añadir mezclar cocinar hornear cucharada cucharadas cucharadita harina azúcar sal pimienta mantequilla huevos leche agua cebolla aceite ajo",
  it: "e con il gli le una per di fino poi aggiungere mescolare cuocere cucchiaio cucchiai cucchiaino farina zucchero sale pepe burro uova latte acqua cipolla olio aglio",
};
const SETS = Object.fromEntries(Object.entries(WORDS).map(([lang, words]) => [lang, new Set(words.split(" "))]));

/** The language of a recipe if it is clear ("de", "en" …), else null. */
export function guessLanguage(recipe) {
  const text = [recipe && recipe.title, ...((recipe && recipe.ingredients) || []), ...((recipe && recipe.steps) || [])].join(" ").toLowerCase();
  const words = text.split(/[^\p{L}]+/u).filter(Boolean);
  const hits = Object.entries(SETS).map(([lang, set]) => [lang, words.filter((w) => set.has(w)).length]).sort((a, b) => b[1] - a[1]);
  const [best, second] = hits;
  return best[1] >= 3 && best[1] >= second[1] * 1.5 ? best[0] : null;
}

/** The system language of Home Assistant (not the one of the user). */
export const systemLanguage = (hass) => String((hass && hass.config && hass.config.language) || (hass && hass.language) || "en");

/** "Deutsch", "French" … in the language of the person. */
export function languageName(code, inLanguage) {
  try {
    return new Intl.DisplayNames([inLanguage || code], { type: "language" }).of(code) || code;
  } catch {
    return code;
  }
}

export function installTranslate(Dashboard, { el, DOMAIN, isAdmin }) {
  const proto = Dashboard.prototype;
  const button = (label, onClick, role) => {
    const b = el("button", "", label);
    b.type = "button";
    b.dataset.role = role;
    b.addEventListener("click", onClick);
    return b;
  };

  /** Is translating offered for this recipe? */
  proto.canTranslate = function canTranslate(recipe) {
    const hass = this._hass;
    if (!isAdmin(hass) || !hass.services || !hass.services.ai_task) return false;
    if (!recipe || !((recipe.ingredients || []).length || (recipe.steps || []).length)) return false;
    return guessLanguage(recipe) !== systemLanguage(hass).toLowerCase().slice(0, 2);
  };

  proto._translateLabel = function _translateLabel() {
    const hass = this._hass;
    return translateTexts(hass).translate(languageName(systemLanguage(hass), hass.language));
  };

  const failText = (t, err) => {
    if (err && err.code === "changed") return t.changed;
    return `${t.failed}${err && err.message ? ` (${err.message})` : ""}`;
  };

  /** In an open saved recipe: translate, or bring the original back. */
  proto.recipeTranslateButtons = function recipeTranslateButtons(recipe) {
    const hass = this._hass;
    const t = translateTexts(hass);
    const out = [];
    const put = (res) => {
      this._recipes = (this._recipes || []).map((r) => {
        if (r.id !== recipe.id) return r;
        const next = { ...r, ...res.recipe };
        if (!res.recipe.original) delete next.original;
        return next;
      });
      if (this._recipeInfo) for (const key of [...this._recipeInfo.keys()]) if (String(key).startsWith(`${recipe.id}:`)) this._recipeInfo.delete(key);
      this._sig = "";
      this._update();
    };
    if (this.canTranslate(recipe)) {
      const busy = this._translating === recipe.id;
      const b = button(busy ? t.busy : this._translateLabel(), async () => {
        this._translating = recipe.id;
        b.disabled = true;
        b.textContent = t.busy;
        try {
          const res = await hass.callWS({ type: `${DOMAIN}/recipe_translate`, recipe_id: recipe.id });
          this._translating = null;
          put(res);
          this.showNotice(t.done(res.kept || 0));
        } catch (err) {
          this._translating = null;
          this._sig = "";
          this._update();
          this.showNotice(failText(t, err));
        }
      }, "recipe-translate");
      b.disabled = busy;
      out.push(b);
    }
    if (recipe.original && isAdmin(hass)) {
      out.push(button(t.original, async () => {
        try {
          put(await hass.callWS({ type: `${DOMAIN}/recipe_original`, recipe_id: recipe.id }));
          this.showNotice(t.back);
        } catch (err) {
          this.showNotice(failText(t, err));
        }
      }, "recipe-original-back"));
    }
    return out;
  };

  /** The original below a translated recipe, folded (everyone). */
  proto.recipeOriginalNode = function recipeOriginalNode(recipe) {
    const o = recipe.original;
    if (!o) return null;
    const box = el("details", "recipeoriginal");
    box.dataset.role = "recipe-original-text";
    box.append(el("summary", "", translateTexts(this._hass).show), el("p", "name", o.title));
    if ((o.ingredients || []).length) {
      const ul = el("ul");
      for (const line of o.ingredients) ul.append(el("li", "", line));
      box.append(ul);
    }
    if ((o.steps || []).length) {
      const ol = el("ol");
      for (const line of o.steps) ol.append(el("li", "", line));
      box.append(ol);
    }
    return box;
  };

  /**
   * In the recipe dialog (check after an import, or edit): translates what is in the fields; nothing is saved yet.
   * `fields`: the three controls. The original waits in `this._translatedFrom` for saving.
   */
  proto.translateField = function translateField({ title, ingredients, steps }) {
    const hass = this._hass;
    const t = translateTexts(hass);
    this._translatedFrom = null;
    const lines = (node) => node.value.split("\n").map((l) => l.trim()).filter(Boolean);
    const read = () => ({ title: title.value.trim(), ingredients: lines(ingredients), steps: lines(steps) });
    const write = (r) => {
      title.value = r.title;
      ingredients.value = r.ingredients.join("\n");
      steps.value = r.steps.join("\n");
    };
    const box = el("div", "translaterow");
    const status = el("p", "hint");
    status.setAttribute("role", "status");
    status.dataset.role = "translate-status";
    const go = button(this._translateLabel(), async () => {
      const from = read();
      go.disabled = true;
      go.textContent = t.busy;
      status.textContent = "";
      try {
        const res = await hass.callWS({ type: `${DOMAIN}/recipe_translate`, title: from.title || "–", ingredients: from.ingredients, steps: from.steps });
        const now = read();
        if (!box.isConnected) return;
        if (JSON.stringify(now) !== JSON.stringify(from)) {
          status.textContent = t.changed; // typed on meanwhile: nothing is overwritten
        } else {
          write({ ...res.recipe, title: from.title ? res.recipe.title : "" });
          this._translatedFrom = { ...from, title: from.title || res.recipe.title };
          status.textContent = t.done(res.kept || 0);
        }
      } catch (err) {
        status.textContent = failText(t, err);
      }
      sync();
    }, "translate-draft");
    const undo = button(t.original, () => {
      write(this._translatedFrom);
      this._translatedFrom = null;
      status.textContent = t.back;
      sync();
    }, "translate-undo");
    const sync = () => {
      go.disabled = false;
      go.textContent = this._translateLabel();
      go.hidden = !this.canTranslate(read());
      undo.hidden = !this._translatedFrom;
    };
    for (const node of [title, ingredients, steps]) node.addEventListener("input", sync);
    box.append(go, undo, status);
    sync();
    return box;
  };
}
