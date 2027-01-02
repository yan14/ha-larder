/**
 * 7.28 (#481): recipes – ideas of the AI, the own ones, cooking and leftovers – split off from larder-dashboard.js, unchanged.
 */
const { choicesTexts } = await import(`./larder-dashboard-choices.js${new URL(import.meta.url).search}`); // 7.59 (#513)
const { inplaceTexts } = await import(`./larder-dashboard-inplace.js${new URL(import.meta.url).search}`); // 7.58 (#512)
const { addMethods, field } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);
const { vesselTexts } = await import(`./larder-dashboard-vessel.js${new URL(import.meta.url).search}`); // 7.48 (#502)

const { shareTexts } = await import(`./larder-dashboard-share.js${new URL(import.meta.url).search}`); // 7.52 (#506)
const { variantsTexts } = await import(`./larder-dashboard-variants.js${new URL(import.meta.url).search}`); // 7.51 (#505)

export function installRecipes(Dashboard, deps) {
  const { inplaceTexts, viewTexts, DIET_ICONS, DIET_KEYS, DOMAIN, PHOTO_MAX_FILES, RECIPE_PERIODS, balanceTexts, cooking2Texts, dietsOf, dishesTexts, el, fmtAmount, isAdmin, kitchenTexts, listAreas, money, petsOn, preparePhoto, recipeBookTexts, recipeServiceData, recipes2Texts, saveOptions, seasonTexts, sectionOf, setOwnSections, setPets, texts } = deps;
  addMethods(Dashboard, class {
  // ----- Recipes -----

  async loadRecipes() {
    const hass = this._hass;
    if (!hass || !hass.callWS || this._recipesLoading) return;
    this._recipesLoading = true;
    try {
      const res = await hass.callWS({ type: `${DOMAIN}/recipes` });
      this._recipes = Array.isArray(res && res.recipes) ? res.recipes : [];
      this._cookbooks = Array.isArray(res && res.cookbooks) ? res.cookbooks : []; // 7.7 (#391)
      this._substitutes = (res && res.substitutes) || []; // 7.51 (#505)
      this._setEquipment(res); // 7.8 (#395), 7.17 (#415), 7.49 (#503)
    } catch {
      this._recipes = this._recipes || [];
    } finally {
      this._recipesLoading = false;
      this._update();
    }
  }

  /** Read the settings of the integration (default period for recipe ideas). */
  async loadSettings() {
    const hass = this._hass;
    if (!hass || !hass.callWS) return;
    try {
      const res = await hass.callWS({ type: `${DOMAIN}/settings` });
      if (res && res.own_sections) setOwnSections(res.own_sections); // 6.9 (#238)
      const listed = !!(res && res.shopping_list);
      const supply = res ? res.supply_check !== false : true;
      if (supply !== this._supplyCheck) {
        this._supplyCheck = supply;
        this._sig = "";
        this._update();
      }
      if (listed !== this._listChosen) {
        this._listChosen = listed;
        this._sig = "";
        this._update();
      }
      if (setPets(res && res.pets)) {
        this._sig = "";
        this._update();
      }
      this.applyFeatures((res && res.features) || {});
      this.setWarranties(res && res.warranties); // 7.34 (Block 119)
      this.setClaimsDue(res && res.claims_due); // 7.43 (#497)
      this.setLentDue(res && res.lent_due); // 7.60 (#514)
      this.setHoliday(res && res.holiday); // 7.64 (#518)
      if (!this.scopesInUse().includes(this._opts.scope)) this.setScope("food"); // 7.24: pets switched off
      const everyone = !!(res && res.ai_everyone); // 6.38 (#343)
      if (everyone !== !!this._aiEveryone) {
        this._aiEveryone = everyone;
        this._sig = "";
        this._update();
      }
      const days = Number(res && res.recipe_days);
      if (Number.isInteger(days) && days >= 0 && days !== this._recipeDays) {
        this._recipeDays = days;
        this._sig = "";
        this._update();
      }
    } catch {
      /* older version of the integration: the default stays */
    }
  }

  /** 6.16.2: an error the user sees – what failed in words, the technical detail small below (for a bug report). */
  errorBox(message, detail = "", role = "error") {
    const box = el("div", "errorbox");
    box.dataset.role = role;
    box.setAttribute("role", "alert");
    box.append(el("p", "error", message));
    if (detail && detail !== message) box.append(el("p", "errordetail", `${texts(this._hass).errorDetail}: ${detail}`));
    return box;
  }

  /** 6.16 (#263): is this feature in use? (medicines, vouchers, household, prices, meal_plan, recipes) */
  feature(name) {
    return !this._features || this._features[name] !== false;
  }

  /** Scopes of the storage that are in use (food always). */
  scopesInUse() {
    return [
      "food",
      ...[["household", "household"], ["pharmacy", "medicines"], ["voucher", "vouchers"]].filter(([, f]) => this.feature(f)).map(([s]) => s),
      ...(petsOn() ? ["pets"] : []), // 7.24 (#103)
      ...(this.leisureShown() ? ["leisure"] : []), // 7.8.1 (#419)
    ];
  }

  applyFeatures(features) {
    const next = { ...features };
    if (JSON.stringify(next) === JSON.stringify(this._features)) return;
    this._features = next;
    this.labelPrintSync(); // 7.44 (#268)
    this.toggleAttribute("no-prices", !this.feature("prices"));
    if (!this.scopesInUse().includes(this._opts.scope)) this.setScope("food");
    if (this._view === "recipes" && !this.feature("recipes") && !this.feature("meal_plan")) this.setView("start");
    this._sig = "";
    this._update();
  }

  async generateRecipes(containers = null) {
    const hass = this._hass;
    if (!hass || !hass.callWS || this._suggestions === "busy") return;
    const period = this._opts.recipePeriod;
    this._chosenFor = containers && containers.length ? [...containers] : null;
    // 6.16.2: the ideas show on the recipe tab – also when the week tab was open (else an error went unseen)
    if (this.feature("recipes")) this._recipeTab = "recipes";
    this._suggestions = "busy";
    this._savedSuggestions = new Set();
    this._update();
    try {
      const res = await hass.callWS({
        type: "call_service",
        domain: DOMAIN,
        service: "suggest_recipes",
        service_data: {
          ...(this._chosenFor ? { containers: this._chosenFor } : recipeServiceData(period)),
          ...(this._opts.recipeServings > 0 ? { servings: this._opts.recipeServings } : {}),
        },
        return_response: true,
      });
      const out = (res && res.response) || {};
      this._suggestions = Array.isArray(out.recipes) ? out.recipes : [];
      if (!this._suggestions.length) {
        const used = this._chosenFor ? "chosen" : period === "all" ? null : Number.isInteger(out.days) ? out.days : period === "default" ? this._recipeDays : Number(period);
        this._suggestions = { none: true, days: used };
      }
    } catch (err) {
      // 6.16.2: a clear message in the page and as a notice, the technical detail small below it
      this._suggestions = { error: true, detail: (err && err.message) || "" };
      if (this.showNotice) this.showNotice(`⚠ ${texts(hass).recipesFailed}`);
    }
    this._update();
  }

  /** Upload photos (or a PDF), the AI reads the recipe; the draft opens for checking. */
  async readRecipePhotos(files) {
    const hass = this._hass;
    if (!hass || !hass.fetchWithAuth || this._photo === "busy") return;
    const t = texts(hass);
    if (files.length > PHOTO_MAX_FILES) {
      this._photo = { error: t.photoTooMany(PHOTO_MAX_FILES) };
      this._update();
      return;
    }
    this._photo = "busy";
    this._update();
    try {
      const form = new FormData();
      // 7.7 (#388): the first photo (no PDF) can become the recipe's photo
      this._recipePhotoFile = files[0] && String(files[0].type || "").startsWith("image/") ? files[0] : null;
      for (const file of await Promise.all(files.map(preparePhoto))) form.append("file", file, file.name || "recipe");
      const res = await hass.fetchWithAuth(`/api/${DOMAIN}/recipe_photo`, { method: "POST", body: form });
      let body = {};
      try {
        body = await res.json();
      } catch {
        body = {};
      }
      if (!res.ok || !body.recipe) {
        const failure = new Error(body.message || t.photoFailed);
        failure.technical = !body.error || body.error === "recipe_photo_failed"; // 6.16.2: else the message says it in words
        throw failure;
      }
      this._photo = null;
      this._update();
      this.openRecipeDialog({ ...body.recipe, source: "photo" });
    } catch (err) {
      this._photo = err && err.technical === false ? { error: err.message } : { error: true, detail: (err && err.message) || "" };
      this._update();
    }
  }

  /** 6.17 (#294): a recipe from photos or from a PDF – two ways, like the receipt. */
  openRecipeFileChoice() {
    const t = texts(this._hass);
    const choice = (role, icon, name, hint, accept) => {
      const b = el("button", "choice");
      b.type = "button";
      b.dataset.role = role;
      b.append(el("span", "ico", icon), el("span", "name", name), el("span", "sub", hint));
      b.addEventListener("click", () => {
        this._closeDialog();
        this._photoInput.accept = accept;
        this._photoInput.multiple = accept.startsWith("image");
        this._photoInput.click();
      });
      return b;
    };
    const choices = el("div", "choices");
    choices.append(
      choice("recipe-photo", "📷", t.photoChoicePhoto, t.photoChoicePhotoHint, "image/*"),
      choice("recipe-pdf", "📄", t.photoChoicePdf, t.photoChoicePdfHint, "application/pdf"),
    );
    const cancel = el("button", "cancel", t.cancel);
    cancel.type = "button";
    cancel.addEventListener("click", () => this._closeDialog());
    const buttons = el("div", "buttons");
    buttons.append(cancel);
    this._form.replaceChildren(el("h2", "", `📷 ${t.photoRead}`), el("p", "hint", t.photoChoiceIntro), choices, buttons);
    this._submit = null;
    this._overlay.hidden = false;
  }

  async _saveRecipe(payload) {
    const res = await this._hass.callWS({ type: `${DOMAIN}/recipe_save`, ...payload });
    let recipe = res && res.recipe;
    if (recipe) {
      // 7.7 (#388): the photo address comes with the list – keep it after editing
      const old = (this._recipes || []).find((r) => r.id === recipe.id);
      if (old && old.image && old.own_image) recipe = { ...recipe, image: old.image, own_image: true };
      else if (recipe.image_url) recipe = { ...recipe, image: recipe.image_url };
      const others = (this._recipes || []).filter((r) => r.id !== recipe.id);
      this._recipes = payload.recipe_id
        ? (this._recipes || []).map((r) => (r.id === recipe.id ? recipe : r))
        : [recipe, ...others];
    }
    return recipe;
  }

  async saveSuggestion(index) {
    const recipe = this._suggestions[index];
    if (!recipe || this._savedSuggestions.has(index)) return;
    this._savedSuggestions.add(index);
    this._update();
    try {
      await this._saveRecipe({
        title: recipe.title,
        ingredients: [...(recipe.uses || []), ...(recipe.extra_ingredients || [])],
        steps: recipe.steps || [],
        minutes: recipe.minutes || undefined,
        source: "ai",
        ...(dietsOf(recipe).length ? { diets: recipe.diets } : {}),
      });
    } catch {
      this._savedSuggestions.delete(index);
    }
    this._sig = "";
    this._update();
  }

  async deleteRecipe(recipe) {
    const t = texts(this._hass);
    if (!window.confirm(t.confirmDelete(recipe.title))) return;
    try {
      await this._hass.callWS({ type: `${DOMAIN}/recipe_delete`, recipe_id: recipe.id });
      this._recipes = (this._recipes || []).filter((r) => r.id !== recipe.id);
      if (this._openRecipe === recipe.id) this._openRecipe = null;
    } catch {
      /* was already deleted: reload the list */
      this.loadRecipes();
    }
    this._sig = "";
    this._update();
  }

  _recipeNode(recipe, t, { suggestion = null } = {}) {
    const node = el("article", "recipe");
    node.dataset.id = recipe.id || "";
    const h = el("h3", "", recipe.title);
    if (recipe.minutes || recipe.work_minutes) h.append(el("span", "meta", this.recipeTime(recipe)));
    const mark = suggestion === null ? this.recipeRatingMark(recipe) : null; // 7.7 (#390)
    if (mark) h.append(mark);
    const pic = suggestion === null ? this.recipeImage(recipe) : null; // 7.7 (#388)
    if (pic) {
      node.classList.add("withpic");
      node.append(pic);
    }
    node.append(h);
    const fit = suggestion === null && this._opts.recipeSort === "fit" && this._cookRanking && this._cookRanking.get(recipe.id);
    if (fit) {
      const line = el("div", "sub fit", t.fitLine(fit));
      line.dataset.role = "recipe-fit";
      node.append(line);
      const there = this.fitThere(fit); // 7.62 (#516)
      if (there) node.append(there);
      const standIn = this.standInNode ? this.standInNode(fit.stand_ins) : null; // 7.51 (#505)
      if (standIn) line.append(" ", standIn);
    }
    const ingredients = suggestion !== null ? [...(recipe.uses || []), ...(recipe.extra_ingredients || [])] : recipe.ingredients || [];
    const steps = recipe.steps || [];
    const expanded = suggestion !== null || this._openRecipe === recipe.id;
    if (suggestion === null && recipe.source === "ai") node.append(el("div", "tag", t.fromAi));
    if (suggestion === null && recipe.source === "photo") node.append(el("div", "tag", t.fromPhoto));
    if (suggestion === null && recipe.source === "link") {
      const tag = el("div", "tag", t.fromLink);
      if (recipe.url) {
        const a = el("a", "", ` ↗`);
        a.href = recipe.url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        tag.append(a);
      }
      node.append(tag);
    }
    if (dietsOf(recipe).length) {
      // 6.15.1 (#291): diet tags of the recipe (AI ideas bring them along)
      const tags = el("div", "tag diets", recipe.diets.map((d) => `${DIET_ICONS[d] || ""} ${t.diets[d] || d}`).join(" · "));
      tags.dataset.role = "recipe-diets";
      node.append(tags);
    }
    if ((recipe.tags || []).length || (recipe.seasonal || []).length) {
      // 7.4 (#353, #354): own tags and what is in season now
      const st = seasonTexts(this._hass);
      const parts = [...(recipe.tags || []).map((g) => `#${g}`), ...((recipe.seasonal || []).length ? [st.seasonal(recipe.seasonal.join(", "))] : [])];
      const extra = el("div", "tag", parts.join(" · "));
      extra.dataset.role = "recipe-tags";
      node.append(extra);
    }
    if (suggestion === null) {
      // 7.8 (#394, #395): how often and when last, what it needs
      const cooked = this.cookedLine(recipe);
      if (cooked) node.append(cooked);
      const equipment = this.equipmentChips(recipe);
      if (equipment) node.append(equipment);
    }
    if (suggestion === null) {
      h.addEventListener("click", () => {
        this._openRecipe = this._openRecipe === recipe.id ? null : recipe.id;
        this._sig = "";
        this._update();
      });
    }
    if (expanded) {
      const body = el("div", "body");
      if (suggestion === null && recipe.id) body.append(this.recipeRatingRow(recipe)); // 7.7 (#390): the household rates
      if (suggestion === null && recipe.id) body.append(this._noteNode(recipe.id, recipe.note)); // 7.18 (#416)
      const history = suggestion === null ? this.cookedHistory(recipe) : null; // 7.8 (#394)
      if (history) body.append(history);
      // 6.14 (#186/#260): portions for n persons and the cost, for recipes of the book
      let shown = ingredients;
      let parts = null; // 6.15 (#258/#259): lines with "only check" and the recipe they come from
      let stepsShown = steps;
      if (suggestion === null && recipe.id) {
        const persons = (this._recipePersons || {})[recipe.id] || null;
        const info = this._recipeInfo && this._recipeInfo.get(this.recipeScaleKey(recipe.id));
        if (!info) this.loadRecipeInfo(recipe.id, persons);
        else {
          shown = info.lines || ingredients;
          parts = info.parts || null;
          if (info.steps && info.steps.length) stepsShown = info.steps; // 7.1 (#358): °F as °C
          const tin = this.tinNode(recipe); // 7.51 (#505)
          if (tin) body.append(tin);
          if (info.servings && !tin) {
            const row = el("div", "persons");
            row.dataset.role = "recipe-persons";
            const set = (n) => {
              this._recipePersons = { ...(this._recipePersons || {}), [recipe.id]: Math.max(1, Math.min(100, n)) };
              this._sig = "";
              this._update();
            };
            const minus = el("button", "", "−");
            minus.type = "button";
            minus.dataset.role = "persons-minus";
            minus.addEventListener("click", () => set(info.for - 1));
            const plus = el("button", "", "＋");
            plus.type = "button";
            plus.dataset.role = "persons-plus";
            plus.addEventListener("click", () => set(info.for + 1));
            row.append(el("span", "", "👥"), minus, el("span", "count", t.persons(info.for)), plus);
            if (info.for !== info.servings) row.append(el("span", "sub", t.personsBase(info.servings)));
            body.append(row);
          }
          body.append(...this.recipeChoiceRows(recipe, info)); // 7.59 (#513)
          if (info.nutrition) {
            // 6.15 (#261): per serving, from the nutrition of the products in stock
            const n = info.nutrition;
            const line = el("div", "sub nutrition", t.recipeNutrition(n));
            line.dataset.role = "recipe-nutrition";
            body.append(line);
          }
          if (info.cost && info.cost.total !== null && info.cost.total !== undefined) {
            const comma = /^(de|fr|nl)/.test(this._lang());
            const cost = el("div", "sub cost priceinfo", t.recipeCost(money(info.cost.per_serving ?? info.cost.total, comma), money(info.cost.total, comma), info.cost.unpriced, !!info.cost.per_serving));
            cost.dataset.role = "recipe-cost";
            body.append(cost);
          }
        }
      }
      if (shown.length) {
        body.append(el("h4", "", t.ingredients));
        const ul = el("ul");
        // 6.0 (#165): ✓ for what is in stock (a word of a container's or pack's content in the ingredient)
        const have = this._stockWords();
        const info = suggestion === null && recipe.id && this._recipeInfo && this._recipeInfo.get(this.recipeScaleKey(recipe.id));
        const inStock = info && info.there ? new Set(info.there) : null; // 7.62 (#516): the same answer as "Cooked" and "What is missing"
        let from = null;
        for (const part of parts || shown.map((line) => (sectionOf(line) ? { line: sectionOf(line), section: true } : { line }))) {
          const item = part.line;
          if (part.section) {
            // 7.7 (#393): "Für den Teig:" – a heading, no ingredient
            const head = el("li", "section", item);
            head.dataset.role = "recipe-section";
            ul.append(head);
            from = null;
            continue;
          }
          if ((part.from || null) !== from) {
            from = part.from || null;
            if (from) {
              const head = el("li", "fromrecipe", `📖 ${from}`);
              head.dataset.role = "recipe-from";
              ul.append(head);
            }
          }
          const words = String(item).toLowerCase().split(/[^a-zäöüßéèàç]+/);
          const there = inStock ? inStock.has(item) : suggestion === null && words.some((w) => w.length >= 4 && have.has(w));
          const text = `${there ? "✓ " : ""}${this.amountText(item)}${part.check_only ? ` · ${t.checkOnlyMark}` : ""}`; // 7.8 (#397): ½
          const li = el("li", `${there ? "have" : ""}${part.from ? " inrecipe" : ""}`.trim(), text);
          if (part.original) {
            // 7.1 (#358): cups, ounces, pounds were converted – the original stays visible
            const orig = el("span", "sub original", ` (${part.original})`);
            orig.dataset.role = "recipe-original";
            li.append(orig);
          }
          ul.append(li);
        }
        body.append(ul);
      }
      if (stepsShown.length) {
        body.append(el("h4", "", t.steps));
        const ol = el("ol");
        for (const step of stepsShown) ol.append(el("li", "", step));
        body.append(ol);
      }
      const original = suggestion === null ? this.recipeOriginalNode(recipe) : null; // 7.20 (#441)
      if (original) body.append(original);
      node.append(body);
    }
    if (suggestion !== null || expanded) {
      const actions = el("div", "actions");
      const plan = el("button", "", `📅 ${t.plan}`);
      plan.type = "button";
      plan.dataset.role = "plan";
      plan.hidden = !this.feature("meal_plan"); // 6.16 (#263)
      plan.addEventListener("click", () => this.openPlanDialog(recipe, suggestion !== null));
      actions.append(plan);
      if (suggestion === null && recipe.id && ((recipe.steps || []).length || (recipe.ingredients || []).length)) {
        // 7.1 (#351): step by step in large type, the screen stays on, timers from the steps
        const k = kitchenTexts(this._hass);
        const mode = el("button", "", k.start);
        mode.type = "button";
        mode.className = "primary"; // 7.54 (#508): what one opens a recipe for
        mode.dataset.role = "cook-mode";
        mode.setAttribute("aria-label", k.startLabel(recipe.title));
        mode.addEventListener("click", () => this.openCooking(recipe, (this._recipePersons || {})[recipe.id] || null));
        actions.prepend(mode);
      }
      if (suggestion === null && recipe.id) {
        // 6.4 (#136): cooked – takes the ingredients from the stock
        const cook = el("button", "", t.cook);
        cook.type = "button";
        cook.dataset.role = "cook";
        cook.addEventListener("click", () => this.openCookDialog(recipe));
        actions.append(cook);
        actions.append(this.recipeMissingButton(recipe)); // 7.53 (#507)
      }
      // 7.54 (#508): share stays, everything rarely used is under "More", deleting at its very end
      const rare = [];
      if (suggestion === null && recipe.id) {
        const [share, ...rest] = this.recipeOutButtons(recipe); // 7.9 (#400, #401)
        actions.append(share);
        rare.push(...rest);
      }
      if (!isAdmin(this._hass)) {
        node.append(actions);
        const more = suggestion === null && recipe.id ? this.recipeMoreNode(recipe, rare) : null; // 7.51 (#505)
        if (more) node.append(more);
        return node;
      }
      if (suggestion !== null) {
        const done = this._savedSuggestions.has(suggestion);
        const save = el("button", "", done ? t.saved : t.save);
        save.type = "button";
        save.dataset.role = "save-suggestion";
        save.disabled = done;
        save.addEventListener("click", () => this.saveSuggestion(suggestion));
        actions.append(save);
      } else {
        const edit = el("button", "", t.edit);
        edit.type = "button";
        edit.dataset.role = "edit";
        edit.addEventListener("click", () => this.openRecipeDialog(recipe));
        rare.push(edit, ...this.recipePhotoButtons(recipe), ...this.recipeTranslateButtons(recipe)); // 7.7 (#388), 7.20 (#441)
        const del = el("button", "danger", t.delete);
        del.type = "button";
        del.dataset.role = "delete";
        del.addEventListener("click", () => this.deleteRecipe(recipe));
        if (recipe.id) rare.push(del);
        else actions.append(edit, del);
      }
      node.append(actions);
      const more = suggestion === null && recipe.id ? this.recipeMoreNode(recipe, rare) : null; // 7.51 (#505)
      if (more) node.append(more);
    }
    return node;
  }

  /** Recipes · Week (5.5, #144): the meal plan and the week suggestion get a tab of their own. */
  _recipeTabs(t) {
    const bar = el("div", "groupbar");
    bar.setAttribute("role", "tablist");
    bar.dataset.role = "recipe-tabs";
    const tabs = [["recipes", `📖 ${t.views.recipes}`, "recipes"], ["week", `📅 ${t.weekTab}`, "meal_plan"]].filter(([, , f]) => this.feature(f)); // 6.16 (#263)
    if (tabs.length < 2) return document.createDocumentFragment();
    for (const [tab, label] of tabs) {
      const btn = el("button", tab === this._recipeTab ? "active" : "", label);
      btn.type = "button";
      btn.dataset.tab = tab;
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(tab === this._recipeTab));
      btn.addEventListener("click", () => {
        this._recipeTab = tab;
        if (tab === "week") this.loadPlans();
        this._sig = "";
        this._update();
      });
      bar.append(btn);
    }
    return bar;
  }

  _renderWeek(t) {
    const frag = document.createDocumentFragment();
    frag.append(this._recipeTabs(t));
    const planned = this._plannedBox(t, true);
    if (planned) frag.append(planned);
    else frag.append(el("p", "note", t.weekNone));
    const week = el("div", "bar week");
    week.append(this._weekButton());
    week.append(this._planFillButton()); // 7.4 (#353): without AI, by rules
    // 6.17 (#295): the plan on paper
    const print = el("button", "", `🖨 ${balanceTexts(this._hass).printShort}`);
    print.type = "button";
    print.dataset.role = "plan-print";
    print.addEventListener("click", () => this.openWeekPrint());
    week.append(print);
    if (!((this._plans && this._plans.plans) || []).length) {
      // 6.14 (#252): a note or products without a recipe, also before anything is planned
      const entry = el("button", "", `＋ ${t.planEntry}`);
      entry.type = "button";
      entry.dataset.role = "plan-entry";
      entry.addEventListener("click", () => this.openPlanDialog(null));
      week.append(entry);
    }
    frag.append(week);
    // 6.29 (#325): the free days of the next week – one tap plans something there
    const free = this.freeDays ? this.freeDays() : null;
    if (free) frag.append(free);
    this._main.replaceChildren(frag);
  }

  _renderRecipes(t) {
    // 6.16 (#263): only the part that is in use
    if (!this.feature("recipes")) this._recipeTab = "week";
    else if (!this.feature("meal_plan")) this._recipeTab = "recipes";
    if (this._recipeTab === "week") {
      this._renderWeek(t);
      return;
    }
    const frag = document.createDocumentFragment();
    const vt = viewTexts(this._hass);
    frag.append(this._recipeTabs(t));
    // 7.54 (#508): search and list first; adding, sorting and the ideas of the AI fold into one line each
    const sorts = [
      ["newest", t.sortNewest], ["name", t.sortName], ["fit", t.sortFit], ["rating", recipeBookTexts(this._hass).sortRating],
      ["cooked", cooking2Texts(this._hass).sortCooked], ["longago", cooking2Texts(this._hass).sortLongAgo], // 7.8 (#394)
      ["work", dishesTexts(this._hass).sortWork], // 7.50 (#504)
    ];
    const setSort = (value) => {
      this._opts.recipeSort = value;
      saveOptions(this._opts);
      if (value === "fit") this.loadCookRanking();
      this._sig = "";
      this._update();
    };
    const fits = this._opts.recipeSort === "fit";
    const view = this.foldNode("recipe-view", `⚙ ${sorts.find(([key]) => key === this._opts.recipeSort)[1]}`, "viewfold");
    const bar = el("div", "bar");
    bar.append(this._select(sorts, this._opts.recipeSort, setSort, t.sort));
    if (this._canGenerate()) {
      const pick = el("button", "", `☑ ${t.pickShort}`); // 6.9 (#233): words, not symbols only
      pick.type = "button";
      pick.dataset.role = "pick";
      pick.setAttribute("aria-label", t.recipesPick);
      pick.title = t.recipesPick;
      pick.addEventListener("click", () => this.startSelecting());
      bar.append(pick);
    }
    const mixes = this.mixesButton(); // 7.22 (#436)
    if (mixes) bar.append(mixes);
    if ((this._recipes || []).length) bar.append(this.amountToggle()); // 7.8: ½ / 0,5
    view.append(bar);
    const viewrow = el("div", "viewrow");
    if ((this._recipes || []).length) {
      const fit = el("button", `chip${fits ? " active" : ""}`, vt.fits);
      fit.type = "button";
      fit.dataset.role = "recipe-fits";
      fit.setAttribute("aria-pressed", String(fits));
      fit.addEventListener("click", () => setSort(fits ? "newest" : "fit"));
      viewrow.append(fit, this.timeChip()); // 7.62 (#516)
    }
    viewrow.append(view);
    const searchrow = el("div", "viewrow searchrow1");
    if ((this._recipes || []).length) searchrow.append(this.recipeFilterField()); // 7.9 (#389)
    if (isAdmin(this._hass)) {
      const adding = this.foldNode("recipe-add", vt.addRecipe, "addfold");
      const ways = el("div", "bar");
      if (this._canGenerate() && this._hass.fetchWithAuth) {
        // a recipe from a photo goes into the recipe book – that stays with the administrators
        const photo = el("button", "", `📷 ${t.photoShort}`);
        photo.type = "button";
        photo.dataset.role = "photo";
        photo.setAttribute("aria-label", t.photoRead);
        photo.title = t.photoRead;
        photo.disabled = this._photo === "busy";
        photo.addEventListener("click", () => this.openRecipeFileChoice()); // 6.17 (#294): photo or PDF
        ways.append(photo);
      }
      // 6.0 (#165): take over a recipe from a link
      const link = el("button", "", `🔗 ${t.linkShort}`);
      link.type = "button";
      link.dataset.role = "recipe-link";
      link.setAttribute("aria-label", t.linkTitle);
      link.title = t.linkTitle;
      link.addEventListener("click", () => this.openRecipeLink());
      ways.append(link);
      const text = this.recipeTextButton(); // 7.9 (#399): from pasted text
      if (text) ways.append(text);
      const mealie = this.mealieButton(); // 7.10 (#374): from Mealie
      if (mealie) ways.append(mealie);
      const add = el("button", "", `✎ ${t.recipeNew}`);
      add.type = "button";
      add.dataset.role = "add-recipe";
      add.setAttribute("aria-label", t.recipeNew);
      add.addEventListener("click", () => this.openRecipeDialog());
      ways.append(add);
      adding.append(ways);
      searchrow.append(adding);
    } else {
      const adding = this.foldNode("recipe-add", vt.addRecipe, "addfold"); // 7.63 (#517): said, not hidden
      adding.append(this.adminNote("Recipes"));
      searchrow.append(adding);
    }
    frag.append(searchrow, viewrow);
    const planned = this.feature("meal_plan") ? this._plannedBox(t, false) : null;
    if (planned) {
      // the next days stay in reach here, everything else is under Week
      planned.dataset.role = "planned-next";
      const now = new Date();
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      const plans = (this._plans && this._plans.plans) || [];
      const first = plans.find((p) => p.date === today && p.title);
      const fold = this.foldNode("planned", first ? vt.planned(first.title, plans.length - 1) : vt.plannedLater(plans.length));
      fold.append(planned);
      frag.append(fold);
    }
    const ai = el("div", "bar ai");
    if (this._canGenerate()) {
      const period = this._select(
        RECIPE_PERIODS.map((key) => [
          key,
          key === "default" ? t.periodDefault(this._recipeDays) : key === "all" ? t.periodAll : t.periodDays(Number(key)),
        ]),
        this._opts.recipePeriod,
        (value) => {
          this._opts.recipePeriod = value;
          saveOptions(this._opts);
        },
        t.period,
      );
      period.dataset.role = "period";
      const servings = this._select(
        [["0", t.servingsDefault], ...[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => [String(n), t.servingsN(n)])],
        String(this._opts.recipeServings || 0),
        (value) => {
          this._opts.recipeServings = Number(value);
          saveOptions(this._opts);
        },
        t.servings,
      );
      servings.dataset.role = "servings";
      ai.append(period, servings);
      const gen = el("button", "", `✨ ${t.recipesGenerate}`);
      gen.type = "button";
      gen.dataset.role = "generate";
      gen.disabled = this._suggestions === "busy";
      gen.addEventListener("click", () => this.generateRecipes());
      ai.append(gen);
    }
    if (ai.childElementCount) {
      // 6.9 (#227): a box with a heading, so the choices do not look like part of the recipe book
      const box = el("section", "stat aibox");
      box.dataset.role = "ai-box";
      box.append(el("h3", "", t.aiBoxTitle), el("p", "hint", t.aiBoxHint), ai);
      const fold = this.foldNode("ai", vt.aiFold);
      fold.append(box);
      frag.append(fold);
    } else if (this._aiSetupHint()) frag.append(this._aiSetupHint());
    const mealieIdeas = this.mealieIdeasBox(); // 7.10 (#377)
    if (mealieIdeas) frag.append(mealieIdeas);

    if (this._photo === "busy") frag.append(el("p", "note", t.photoBusy));
    else if (this._photo && this._photo.error) {
      frag.append(this.errorBox(this._photo.detail ? t.photoFailed : typeof this._photo.error === "string" ? this._photo.error : t.photoFailed, this._photo.detail, "photo-error"));
    }
    const s = this._suggestions;
    if (s === "busy") {
      frag.append(el("p", "note", t.recipesBusy));
    } else if (s && s.error) {
      frag.append(this.errorBox(typeof s.error === "string" ? s.error : t.recipesFailed, s.detail, "recipes-error"));
    } else if (s && s.none) {
      frag.append(el("p", "note", s.days === "chosen" ? t.recipesNoneChosen : s.days === null ? t.recipesNoneAll : t.recipesNone(s.days)));
    } else if (Array.isArray(s) && s.length) {
      frag.append(el("h2", "", this._chosenFor ? t.suggestionsChosen(this._chosenFor.length) : t.suggestions));
      s.forEach((recipe, i) => frag.append(this._recipeNode(recipe, t, { suggestion: i })));
      frag.append(el("h2", "", t.views.recipes));
    }

    const lang = this._lang();
    let list = [...(this._recipes || [])];
    if (this._opts.recipeSort === "name") list.sort((a, b) => a.title.localeCompare(b.title, lang, { sensitivity: "base" }));
    if (this._opts.recipeSort === "rating") list = this.sortByRating(list); // 7.7 (#390)
    if (["cooked", "longago"].includes(this._opts.recipeSort)) list = this.sortByCooked(list, this._opts.recipeSort); // 7.8 (#394)
    if (this._opts.recipeSort === "work") list = this.sortByWork(list); // 7.50 (#504)
    if (this._opts.recipeSort === "fit") {
      // 6.4 (#138): what can be cooked from the stock, without AI – fitting ones first, the rest after
      if (!this._cookRanking) this.loadCookRanking();
      const rank = this._cookRanking || new Map();
      const order = [...rank.keys()];
      list.sort((a, b) => (rank.has(a.id) ? order.indexOf(a.id) : 1e6) - (rank.has(b.id) ? order.indexOf(b.id) : 1e6));
      if (this._cookRanking && !rank.size && list.length) frag.append(el("p", "note", t.fitNone));
    }
    // 7.7 (#391): cookbooks and favourites as chips above the book
    if ((this._recipes || []).length) {
      const cookbooks = this.cookbookBar();
      // 7.8: (administrators) the household's kitchen equipment
      if (isAdmin(this._hass)) {
        const eq = el("button", "link", cooking2Texts(this._hass).equipment);
        eq.type = "button";
        eq.dataset.role = "equipment-manage";
        eq.addEventListener("click", () => this.openEquipmentDialog());
        cookbooks.append(eq);
      }
      // 7.9 (#401): print the chosen cookbook
      const chosen = (this._cookbooks || []).find((b) => b.id === this._cookbook);
      if (chosen) {
        const print = el("button", "link", recipes2Texts(this._hass).printBook(chosen.name));
        print.type = "button";
        print.dataset.role = "cookbook-print";
        print.addEventListener("click", () => this.openRecipePrint({ cookbook: chosen }));
        cookbooks.append(print);
        if (isAdmin(this._hass)) {
          const out = el("button", "link", shareTexts(this._hass).exportShort); // 7.52 (#506)
          out.type = "button";
          out.dataset.role = "cookbook-export";
          out.addEventListener("click", () => this.openRecipeExport(chosen));
          cookbooks.append(out);
        }
      }
      // 7.54 (#508): the chips stay, what one sets up once is with the view
      const setup = el("div", "bar");
      setup.append(...["cookbook-new", "tags-manage", "equipment-manage"].map((role) => cookbooks.querySelector(`[data-role="${role}"]`)).filter(Boolean));
      if (setup.childElementCount) view.append(setup);
      if (cookbooks.childElementCount > 1) frag.append(cookbooks);
      const news = this.equipmentNews(); // 7.49 (#503)
      if (news) frag.append(news);
      const byDevice = this.equipmentFilter(list);
      const filters = byDevice.node || el("div", "bar devicefilter");
      filters.append(this.timeSelect()); // 7.62 (#516): next to devices and tins
      (this._recipeDevice ? frag : view).append(filters);
      list = byDevice.list;
    }
    list = this.applyCookbook(list);
    list = this.filterRecipes(list); // 7.9 (#389): the filter field
    // 6.15.1 (#291): filter by diet (only the diets some recipe carries)
    const tagged = DIET_KEYS.filter((d) => list.some((r) => dietsOf(r).includes(d)));
    if (tagged.length) {
      const chips = el("div", "dietfilter");
      chips.dataset.role = "diet-filter";
      for (const key of ["", ...tagged]) {
        const chip = el("button", `chip${(this._recipeDiet || "") === key ? " active" : ""}`, key ? `${DIET_ICONS[key]} ${t.diets[key]}` : t.dietAll);
        chip.type = "button";
        chip.dataset.diet = key;
        chip.addEventListener("click", () => {
          this._recipeDiet = key || null;
          this._sig = "";
          this._update();
        });
        chips.append(chip);
      }
      frag.append(chips);
    }
    if (this._recipeDiet) list = list.filter((r) => dietsOf(r).includes(this._recipeDiet));
    const byTime = this.timeFilter(list); // 7.62 (#516)
    if (byTime.node) frag.append(byTime.node);
    list = byTime.list;
    if (!this._recipes) frag.append(el("p", "note", "…")); // 7.36: still on their way
    else if (!list.length && byTime.node) { /* it says so already */ }
    else if (!list.length) frag.append(el("p", "note", this._recipeDevice && (this._recipes || []).length ? cooking2Texts(this._hass).filterNone : this._cookbook && (this._recipes || []).length ? recipeBookTexts(this._hass).cookbookEmpty : t.recipesEmpty));
    // 7.62 (#516): "Fits the stock" shows what fits, the others are folded
    const ranking = this._opts.recipeSort === "fit" && this._cookRanking;
    const draw = (recipe) => this._recipeNode(recipe, t);
    frag.append(...(ranking ? list.filter((r) => ranking.has(r.id)) : list).map(draw));
    const rest = ranking ? this.fitRest(list.filter((r) => !ranking.has(r.id)), draw) : null;
    if (rest) frag.append(rest);
    this._main.replaceChildren(frag);
  }

  /** 6.5 (#179, #180): what has to go this week – 🧊 freeze where it keeps, or plan it into the week. */
  async openRescue() {
    const hass = this._hass;
    const t = texts(hass);
    let data = { items: [] };
    try {
      data = await hass.callWS({ type: `${DOMAIN}/rescue_list` });
    } catch {
      /* empty list */
    }
    const lang = this._lang();
    const status = el("p", "hint");
    status.setAttribute("role", "status");
    const list = el("div", "rescuelist");
    for (const item of data.items || []) {
      const row = el("div", "putrow");
      row.dataset.id = item.device_id || "";
      const date = item.best_before ? new Date(`${item.best_before}T00:00:00`).toLocaleDateString(lang, { day: "numeric", month: "short" }) : "";
      const text = el("span", "text");
      text.append(el("span", "name", `${item.frozen ? "🧊 " : ""}${item.content}`), el("span", "sub", [item.area, date].filter(Boolean).join(" · ")));
      row.append(text);
      if (item.freezable && item.device_id) {
        const freeze = el("button", "", t.rescueFreeze);
        freeze.type = "button";
        freeze.dataset.role = "rescue-freeze";
        freeze.addEventListener("click", async () => {
          const row = this._rows().find((r) => r.id === item.device_id);
          if (row && this.confirmRefreeze && !this.confirmRefreeze(row)) return; // 6.25 (#190)
          freeze.disabled = true;
          try {
            const res = await hass.callWS({ type: `${DOMAIN}/freeze`, device_id: item.device_id });
            const until = res.best_before ? new Date(`${res.best_before}T00:00:00`).toLocaleDateString(lang, { day: "numeric", month: "short", year: "numeric" }) : "";
            status.textContent = t.rescueFrozen(item.content, until);
            freeze.remove();
          } catch {
            status.textContent = t.rescueFailed;
            freeze.disabled = false;
          }
        });
        row.append(freeze);
      }
      list.append(row);
    }
    const plan = el("button", "submit", t.rescuePlan);
    plan.type = "button";
    plan.dataset.role = "rescue-plan";
    plan.addEventListener("click", () => {
      this._recipeTab = "week";
      this.setView("recipes");
      if (this.openWeekSuggest) this.openWeekSuggest();
    });
    const close = el("button", "cancel", t.close);
    close.type = "button";
    close.addEventListener("click", () => this._closeDialog());
    const buttons = el("div", "buttons");
    buttons.append(close, ...((data.items || []).length ? [plan] : []));
    this._form.replaceChildren(el("h2", "", t.rescueTitle), el("p", "hint", (data.items || []).length ? t.rescueIntro : t.rescueNone), list, status, buttons);
    this._submit = null;
    this._overlay.hidden = false;
  }

  /** 6.4 (#138): recipes of the book ranked by what is in stock. */
  async loadCookRanking() {
    if (this._cookRankingBusy || !this._hass || !this._hass.callWS) return;
    this._cookRankingBusy = true;
    try {
      const res = await this._hass.callWS({ type: `${DOMAIN}/cook_ranking` });
      this._cookRanking = new Map((res.recipes || []).map((r) => [r.recipe_id, r]));
    } catch {
      this._cookRanking = new Map();
    } finally {
      this._cookRankingBusy = false;
    }
    this._sig = "";
    this._update();
  }

  /** 6.14 (#186/#260): scaled lines and cost of a recipe for n persons (cached until the stock changes). */
  async loadRecipeInfo(recipeId, persons = null) {
    const key = this.recipeScaleKey(recipeId);
    const { scale } = this.recipeScale({ id: recipeId }); // 7.51 (#505)
    this._recipeInfo = this._recipeInfo || new Map();
    this._recipeInfoBusy = this._recipeInfoBusy || new Set();
    if (this._recipeInfoBusy.has(key) || !this._hass || !this._hass.callWS) return;
    this._recipeInfoBusy.add(key);
    try {
      const res = await this._hass.callWS({ type: `${DOMAIN}/recipe_info`, recipe_id: recipeId, ...(scale ? { scale } : persons ? { servings: persons } : {}), ...this.recipeChoices({ id: recipeId }) });
      this._recipeInfo.set(key, res);
    } catch {
      this._recipeInfo.set(key, { lines: null, servings: null, for: null, cost: null, failed: true });
    } finally {
      this._recipeInfoBusy.delete(key);
    }
    this._sig = "";
    this._update();
  }

  /** 6.4 (#136): cooked from the recipe book – check what is taken from the stock, then take it. */
  async openCookDialog(recipe, scaled = null) {
    const hass = this._hass;
    const t = texts(hass);
    let data;
    try {
      data = await hass.callWS({ type: `${DOMAIN}/cook_check`, recipe_id: recipe.id, ...(scaled || { ...this.recipeScale(recipe), ...this.recipeChoices(recipe) }) }); // 7.51 (#505): also for another tin
    } catch {
      this.showNotice(t.cookFailed);
      return;
    }
    const lang = this._lang();
    const selects = [];
    const list = el("div", "cooklist");
    // 7.59 (#513): chosen here at the latest
    list.append(...this.choiceRows(data.choices, (key, name) => {
      const before = scaled ? scaled.choices : this.recipeChoices(recipe).choices;
      this.openCookDialog(recipe, { ...(scaled || this.recipeScale(recipe)), choices: { ...before, [key]: name } });
    }));
    for (const ing of data.ingredients || []) {
      const row = el("div", "cookrow");
      row.append(el("span", "line", `${ing.from ? "📖 " : ""}${ing.line}`));
      // 6.15 (#258): an ingredient only to check – administrators switch it per recipe
      if (!ing.staple && !ing.from && isAdmin(hass)) {
        const wrap = el("label", "check checkonly");
        const box = el("input");
        box.type = "checkbox";
        box.checked = !!ing.check_only;
        box.dataset.role = "cook-check-only";
        box.addEventListener("change", async () => {
          try {
            await hass.callWS({ type: `${DOMAIN}/recipe_check_only`, recipe_id: recipe.id, line: ing.line, check_only: box.checked });
          } catch {
            box.checked = !box.checked;
            return;
          }
          this._recipeInfo = null;
          this.openCookDialog(recipe, scaled);
        });
        wrap.append(box, el("span", "", t.checkOnly));
        row.append(wrap);
      }
      if (ing.staple) {
        row.append(el("span", "sub", t.cookStaple));
      } else if (ing.check_only) {
        row.append(el("span", "sub", ing.matches.length ? t.checkOnlyThere : t.checkOnlyMissing));
      } else if (ing.matches.length) {
        const select = el("select");
        select.dataset.f = "cook-pick";
        const none = el("option", "", t.cookNot);
        none.value = "";
        select.append(none);
        for (const m of ing.matches) {
          const date = m.best_before ? new Date(`${m.best_before}T00:00:00`).toLocaleDateString(lang, { day: "numeric", month: "short" }) : null;
          const o = el("option", "", [`${m.frozen ? "🧊 " : ""}${m.content}`, m.area, date].filter(Boolean).join(" · "));
          o.value = m.device_id;
          select.append(o);
        }
        select.value = ing.pick || "";
        select._take = ing.take || 1; // 6.14 (#186): packs for the scaled amount
        select._pick = ing.pick || "";
        select._use = ing.use || null; // 7.15 (#405): the amount from the opened pack or container
        selects.push(select);
        row.append(select);
        if (ing.use) {
          const comma = /^(de|fr|nl)/.test(String(hass.language || "").toLowerCase());
          const fmt = (v) => fmtAmount(v, ing.use.unit, comma);
          const use = el("span", "sub", t.cookUse(fmt(ing.use.amount), fmt(ing.use.left), !!ing.use.approx));
          use.dataset.role = "cook-use";
          row.append(use);
        }
        if (ing.short) {
          // 6.11 (#255): there, but too little for the recipe
          const comma = /^(de|fr|nl)/.test(String(hass.language || "").toLowerCase());
          const fmt = (v) => fmtAmount(v, ing.short.unit, comma);
          const hint = el("span", "sub warn", t.cookShort(fmt(ing.short.have), fmt(ing.short.need)));
          hint.dataset.role = "cook-short";
          row.append(hint);
        }
      } else if ((ing.substitutes || []).length) {
        // 7.1 (#357): missing – but something in stock can stand in (what expires first first)
        const select = el("select");
        select.dataset.f = "cook-substitute";
        select.setAttribute("aria-label", t.cookSubstituteLabel(ing.line));
        const none = el("option", "", t.cookNot);
        none.value = "";
        select.append(none);
        for (const m of ing.substitutes) {
          const date = m.best_before ? new Date(`${m.best_before}T00:00:00`).toLocaleDateString(lang, { day: "numeric", month: "short" }) : null;
          const o = el("option", "", [`↔ ${m.content}`, m.area, date].filter(Boolean).join(" · "));
          o.value = m.device_id;
          select.append(o);
        }
        select.value = "";
        select._take = 1;
        select._pick = "";
        selects.push(select);
        row.append(select);
        const hint = el("span", "sub", t.cookSubstitute(ing.substitutes[0].content));
        hint.dataset.role = "cook-substitute-hint";
        row.append(hint);
        if (ing.substitutes[0].note) row.append(el("span", "sub", ing.substitutes[0].note));
      } else {
        row.append(el("span", "sub", t.cookNot));
      }
      const ideas = (ing.substitutes || []).length ? null : this.ideasNode(ing.ideas); // 7.62 (#516)
      if (ideas) row.append(ideas);
      if (ing.planned) {
        const hint = el("span", "sub warn", this.plannedText(ing.planned)); // 7.59 (#513)
        hint.dataset.role = "cook-planned";
        row.append(hint);
      }
      const own = ing.own_substitutes || []; // 7.51 (#505)
      if (own.length && !ing.matches.length && !(ing.substitutes || []).some((s) => s.own)) {
        const hint = el("span", "sub", variantsTexts(hass).swapOwn(own.map((s) => s.use.join(", ") + (s.note ? ` (${s.note})` : "")).join(" · ")));
        hint.dataset.role = "cook-own-substitute";
        row.append(hint);
      }
      list.append(row);
    }
    const status = el("p", "hint");
    const take = el("button", "submit", selects.length ? t.cookTake : `✓ ${t.planCooked}`); // 7.53 (#507): nothing to take – say so
    take.type = "button";
    take.dataset.role = "cook-take";
    take.addEventListener("click", async () => {
      const ids = [...new Set(selects.map((s) => s.value).filter(Boolean))];
      take.disabled = true;
      let res = { emptied: 0, taken: 0 };
      try {
        const amounts = {};
        const grams = {};
        for (const sel of selects) {
          if (!sel.value || sel.value !== sel._pick) continue;
          if (sel._use && sel._use.amount > 0) grams[sel.value] = (grams[sel.value] || 0) + sel._use.amount; // 7.15 (#405)
          else if (sel._take > 1) amounts[sel.value] = sel._take;
        }
        // 7.8 (#394): also with nothing taken – "cooked" goes into the history
        const servings = data.for; // 7.51: for the history – was never sent before
        res = await hass.callWS({
          type: `${DOMAIN}/cook_done`, device_ids: ids, recipe_id: recipe.id, ...(!recipe.id && recipe.title ? { title: recipe.title } : {}),
          ...(Object.keys(amounts).length ? { amounts } : {}), ...(Object.keys(grams).length ? { grams } : {}), ...(servings ? { servings } : {}),
        });
      } catch {
        status.textContent = t.cookFailed;
        take.disabled = false;
        return;
      }
      if (ids.length) this.showNotice(t.cookDone(res));
      this._cookRanking = null;
      this._recipeInfo = null;
      if (recipe.id) await this.loadRecipes();
      this.openLeftovers(recipe.title, recipe.id ? this.cookedFeedback(recipe.id) : []);
    });
    const cancel = el("button", "cancel", t.close || "✕");
    cancel.type = "button";
    cancel.addEventListener("click", () => this._closeDialog());
    const buttons = el("div", "buttons");
    buttons.append(cancel, take);
    const parts = [el("h2", "", t.cookTitle(recipe.title)), el("p", "hint", selects.length ? t.cookIntro : t.cookNone), list, status, buttons];
    this._form.replaceChildren(...parts);
    this._submit = null;
    this._overlay.hidden = false;
  }

  /**
   * 6.4 (#137): after cooking – the leftovers straight into an empty container (fill dialog prefilled).
   * 6.35 (#339): also without a recipe (*🥡 Store leftovers* on the start page and under More): what is left is typed
   * in, and besides an empty container a bag or a box without a label work too.
   */
  openLeftovers(title = null, extra = []) {
    const t = texts(this._hass);
    const free = !title;
    const empties = this._homeRows().filter((r) => r.kind === "container" && r.content === "");
    const parts = [el("h2", "", free ? t.leftStore : t.leftTitle), ...extra]; // 7.8 (#394): ⭐ and the plate first
    let what = null;
    const error = el("div", "error");
    error.setAttribute("role", "alert");
    if (free) {
      what = el("input");
      what.type = "text";
      what.maxLength = 120;
      what.dataset.f = "leftover-name";
      what.placeholder = t.leftWhatPlaceholder;
      const label = el("label", "field");
      label.append(el("span", "", t.leftWhat), what);
      parts.push(label, el("p", "hint", empties.length ? t.leftIntroFree : t.leftNone));
    } else parts.push(el("p", "hint", empties.length ? t.leftIntro(title) : t.leftNone));
    const name = () => {
      const value = free ? what.value.trim() : title;
      if (!value) {
        error.textContent = t.leftNeedName;
        what.focus();
      }
      return value;
    };
    const preset = (value) => (this.leftoverPreset ? this.leftoverPreset(value) : { content: value });
    const chips = el("div", "chips");
    // 7.55 (#509): the container goes somewhere else than where it stood empty
    const place = el("select");
    if (empties.length) {
      place.dataset.f = "leftover-place";
      for (const a of [{ id: "", name: inplaceTexts(this._hass).placeKeep }, ...listAreas(this._hass, this._classic.larderLabel, null, "food")]) {
        const option = el("option", "", a.name);
        option.value = a.id;
        place.append(option);
      }
      parts.push(field(inplaceTexts(this._hass).place, place));
    }
    for (const row of empties.slice(0, 12)) {
      const chip = el("button", "chip", [row.name, row.size, row.areaName].filter(Boolean).join(" · "));
      chip.type = "button";
      chip.dataset.id = row.id;
      chip.dataset.role = "leftover-container";
      chip.addEventListener("click", async () => {
        const value = name();
        if (!value) return;
        if (place.value && place.value !== row.areaId) {
          try {
            await this._hass.callWS({ type: `${DOMAIN}/pack_move`, device_id: row.id, count: 1, area_id: place.value, compartment: "" });
          } catch (err) {
            error.textContent = (err && err.message) || inplaceTexts(this._hass).failed;
            return;
          }
        }
        this._closeDialog();
        // 6.25 (#191): "leftover from 27 Nov" in the contents and on the label, and the short leftovers shelf life
        const filled = preset(value);
        if (this.isFreezerArea && this.isFreezerArea(place.value || row.areaId)) delete filled.bestBefore; // 7.58 (#512): frozen it keeps for months – Larder estimates
        this._classic.openFillDialog(row.id, filled);
      });
      chips.append(chip);
    }
    if (isAdmin(this._hass) && this.openVessel) {
      // 7.48 (#502): or into a container Larder does not know yet
      const add = el("button", "chip", vesselTexts(this._hass).newContainer);
      add.type = "button";
      add.dataset.role = "leftover-new";
      add.addEventListener("click", () => {
        const value = name();
        if (!value) return;
        const p = preset(value);
        this._closeDialog();
        this.openVessel({ preset: { ...p, guess: true } });
      });
      chips.append(add);
    }
    if (chips.children.length) parts.push(chips);
    if (free) {
      // without a container: a bag, or a box without a tag (an entry like a pack)
      const other = el("div", "chips");
      for (const [role, label, kind] of [["leftover-bag", t.leftBag, "bag"], ["leftover-box", t.leftBox, "pack"]]) {
        const b = el("button", "chip", label);
        b.type = "button";
        b.dataset.role = role;
        b.addEventListener("click", () => {
          const value = name();
          if (!value) return;
          const p = preset(value);
          this._closeDialog();
          this.openItemsDialog(kind, { rows: [{ content: p.content, date: p.bestBefore, unit: "portions", quantity: 1 }], ...(kind === "bag" || kind === "pack" ? { dateGuess: p.bestBefore } : {}) });
        });
        other.append(b);
      }
      parts.push(other);
    }
    parts.push(error);
    const no = el("button", "cancel", free ? t.cancel : t.leftNo);
    no.type = "button";
    no.dataset.role = "leftover-no";
    no.addEventListener("click", () => this._closeDialog());
    const buttons = el("div", "buttons");
    buttons.append(no);
    parts.push(buttons);
    this._form.replaceChildren(...parts);
    this._submit = null;
    this._overlay.hidden = false;
  }

  /** Words of everything in stock (contents with at least 4 letters), for ✓ next to recipe ingredients. */
  _stockWords() {
    const words = new Set();
    for (const row of this._homeRows()) {
      for (const w of String(row.content || "").toLowerCase().split(/[^a-zäöüßéèàç]+/)) if (w.length >= 4) words.add(w);
    }
    return words;
  }

  /** 🔗 A recipe from a link (6.0, #165): the page's recipe data, checked in the recipe dialog before saving. */
  openRecipeLink() {
    const hass = this._hass;
    const t = texts(hass);
    const url = el("input");
    url.type = "url";
    url.dataset.f = "recipe-url";
    url.placeholder = "https://…";
    const status = el("p", "hint", t.linkIntro);
    status.setAttribute("role", "status");
    const cancel = el("button", "cancel", t.cancel);
    cancel.type = "button";
    cancel.addEventListener("click", () => this._closeDialog());
    const submit = el("button", "submit", t.linkRead);
    submit.type = "submit";
    submit.dataset.role = "recipe-link-read";
    const buttons = el("div", "buttons");
    buttons.append(cancel, submit);
    this._submit = async () => {
      const value = url.value.trim();
      if (!/^https?:\/\//.test(value)) {
        status.textContent = t.linkInvalid;
        return;
      }
      submit.disabled = true;
      status.textContent = t.linkBusy;
      try {
        const res = await hass.callWS({ type: `${DOMAIN}/recipe_from_url`, url: value });
        this.openRecipeDialog(res.recipe);
        if (res.recipe && res.recipe.ai && this.showNotice) this.showNotice(t.linkAiRead); // 6.16.1 (#293)
      } catch (err) {
        const code = err && err.code;
        status.textContent = this.shareError(err) || (code === "no_recipe" ? t.linkNone : code === "blocked" ? t.linkBlocked : t.linkFailed);
        submit.disabled = false;
      }
    };
    const label = el("label", "", t.linkLabel);
    label.append(url);
    this._form.replaceChildren(el("h2", "", t.linkTitle), label, status, buttons);
    this._overlay.hidden = false;
    url.focus();
  }

  openRecipeDialog(recipe = null) {
    const t = texts(this._hass);
    this._editing = recipe;
    this._submit = () => this._submitRecipe();
    const form = this._form;
    const title = el("input");
    title.type = "text";
    title.maxLength = 120;
    title.dataset.f = "title";
    title.value = recipe ? recipe.title : "";
    const minutes = el("input");
    minutes.type = "number";
    minutes.min = "1";
    minutes.max = "1440";
    minutes.inputMode = "numeric";
    minutes.dataset.f = "minutes";
    minutes.value = recipe && recipe.minutes ? String(recipe.minutes) : "";
    // 7.50 (#504): how much of it is work
    const work = el("input");
    work.type = "number";
    work.min = "1";
    work.max = "1440";
    work.inputMode = "numeric";
    work.dataset.f = "work-minutes";
    work.value = recipe && recipe.work_minutes ? String(recipe.work_minutes) : "";
    // 6.14 (#186): servings – the base for scaling portions
    const servings = el("input");
    servings.type = "number";
    servings.min = "1";
    servings.max = "100";
    servings.inputMode = "numeric";
    servings.dataset.f = "servings";
    servings.value = recipe && recipe.servings ? String(recipe.servings) : "";
    // 6.15.1 (#291): diets of the recipe
    const dietBox = el("div", "checks diets");
    dietBox.dataset.role = "recipe-diet-checks";
    for (const key of DIET_KEYS) {
      const wrap = el("label", "check");
      const box = el("input");
      box.type = "checkbox";
      box.value = key;
      box.checked = dietsOf(recipe).includes(key);
      wrap.append(box, el("span", "", `${DIET_ICONS[key]} ${t.diets[key]}`));
      dietBox.append(wrap);
    }
    this._dietBox = dietBox;
    // 7.4 (#353): own tags for the plan rules
    const tagsInput = el("input");
    tagsInput.type = "text";
    tagsInput.maxLength = 200;
    tagsInput.dataset.f = "recipe-tags";
    tagsInput.value = recipe && recipe.tags ? recipe.tags.join(", ") : "";
    this._equipmentField = this.equipmentField(recipe); // 7.8 (#395)
    const ingredients = el("textarea");
    ingredients.dataset.f = "ingredients";
    ingredients.value = recipe ? (recipe.ingredients || []).join("\n") : "";
    const steps = el("textarea");
    steps.dataset.f = "steps";
    steps.value = recipe ? (recipe.steps || []).join("\n") : "";
    const error = el("div", "error");
    error.setAttribute("role", "alert");
    const buttons = el("div", "buttons");
    const cancel = el("button", "cancel", t.cancel);
    cancel.type = "button";
    cancel.addEventListener("click", () => this._closeDialog());
    const submit = el("button", "submit", t.save);
    submit.type = "submit";
    buttons.append(cancel, submit);
    form.replaceChildren(
      el("h2", "", recipe && recipe.id ? t.recipeEdit : recipe && recipe.source === "photo" ? t.photoCheck : recipe && recipe.source === "link" ? t.linkCheck : t.recipeNew),
      ...(recipe && recipe.source === "link" && recipe.url && !recipe.id ? [el("p", "hint", t.linkFrom(recipe.url))] : []),
      this.translateField({ title, ingredients, steps }), // 7.20 (#441)
      field(t.recipeTitle, title),
      field(t.recipeMinutes, minutes),
      field(dishesTexts(this._hass).workField, work),
      field(t.recipeServings, servings),
      field(t.recipeDiets, dietBox),
      field(seasonTexts(this._hass).tagsLabel, tagsInput),
      field(t.recipeIngredients, ingredients),
      el("p", "hint", choicesTexts(this._hass).editHint), // 7.59 (#513)
      field(t.recipeSteps, steps),
      field(this._equipmentField.label, this._equipmentField.node),
      error,
      buttons,
    );
    this._overlay.hidden = false;
    title.focus();
  }

  async _submitRecipe() {
    const t = texts(this._hass);
    const form = this._form;
    const value = (name) => form.querySelector(`[data-f="${name}"]`).value;
    const error = form.querySelector(".error");
    const title = value("title").trim();
    if (!title) {
      error.textContent = t.recipeNeedTitle;
      return;
    }
    const lines = (text) => text.split("\n").map((l) => l.trim()).filter(Boolean);
    const minutes = parseInt(value("minutes"), 10);
    const payload = { title, ingredients: lines(value("ingredients")), steps: lines(value("steps")) };
    if (minutes > 0) payload.minutes = Math.min(minutes, 1440);
    const work = parseInt(value("work-minutes"), 10); // 7.50 (#504)
    if (work > 0) payload.work_minutes = Math.min(work, 1440);
    else if (this._editing && this._editing.work_minutes) payload.work_minutes = null; // empty clears it
    const servings = parseInt(value("servings"), 10);
    if (servings > 0) payload.servings = Math.min(servings, 100);
    if (this._dietBox) {
      const diets = [...this._dietBox.querySelectorAll("input:checked")].map((b) => b.value);
      if (diets.length || dietsOf(this._editing).length) payload.diets = diets; // empty clears them
    }
    const tagsField = form.querySelector('[data-f="recipe-tags"]');
    if (tagsField) {
      const tags = tagsField.value.split(",").map((g) => g.trim()).filter(Boolean).slice(0, 20);
      if (tags.length || (this._editing && (this._editing.tags || []).length)) payload.tags = tags; // empty clears them
    }
    if (this._equipmentField && this._equipmentField.changed()) payload.equipment = this._equipmentField.value(); // 7.8 (#395)
    if (this._equipmentField && this._equipmentField.cookwareChanged()) payload.cookware = this._equipmentField.cookware(); // 7.49 (#503)
    if (this._translatedFrom) payload.original = this._translatedFrom; // 7.20 (#441)
    if (this._editing && this._editing.id) payload.recipe_id = this._editing.id;
    else if (this._editing && this._editing.source === "photo") payload.source = "photo";
    else if (this._editing && this._editing.source === "text") payload.source = "text"; // 7.9 (#399)
    else if (this._editing && this._editing.source === "link") {
      payload.source = "link"; // 6.0 (#165)
      if (this._editing.url) payload.url = this._editing.url;
      if (this._editing.image_url) payload.image_url = this._editing.image_url; // 7.7 (#388): the picture of the page
    }
    const firstPhoto = !payload.recipe_id && this._editing && this._editing.source === "photo" ? this._recipePhotoFile : null;
    form.querySelector("button.submit").disabled = true;
    try {
      const saved = await this._saveRecipe(payload);
      this._closeDialog();
      this.showNotice(inplaceTexts(this._hass).recipeSaved(payload.title)); // 7.58 (#512)
      // 7.7 (#388): the first photo of a photo import becomes the recipe's photo
      this._recipePhotoFile = null;
      if (firstPhoto && saved && saved.id) await this.uploadRecipePhoto(saved.id, firstPhoto, { quiet: true });
    } catch {
      error.textContent = t.recipeSaveFailed;
    } finally {
      form.querySelector("button.submit").disabled = false;
    }
    this._sig = "";
    this._update();
  }
  });
}
