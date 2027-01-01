/**
 * 7.28 (#481): the meal plan – split off from larder-dashboard.js, unchanged.
 */
const { inplaceTexts } = await import(`./larder-dashboard-inplace.js${new URL(import.meta.url).search}`); // 7.58 (#512)
const { addMethods, field } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);

export function installPlan(Dashboard, deps) {
  const { DOMAIN, el, isAdmin, money, scopeOfKind, sortRows, texts, inplaceTexts } = deps;
  addMethods(Dashboard, class {
  // ----- Wochenplan -----

  async loadPlans() {
    const hass = this._hass;
    if (!hass || !hass.callWS) return;
    try {
      const res = await hass.callWS({ type: `${DOMAIN}/plan_list` });
      this._plans = { plans: (res && res.plans) || [], thaw: (res && res.thaw) || [], start: (res && res.start) || [], mealTimes: (res && res.meal_times) || {}, meals: (res && res.meals) || [], weekCost: (res && res.week_cost) || null };
    } catch {
      this._plans = null;
    }
    this._update();
    if (this._plans && this._plans.plans.length) this.loadWeekNutrition(); // 7.12 (#384)
  }

  _thawBox(t) {
    const thaw = (this._plans && this._plans.thaw) || [];
    if (!thaw.length) return null;
    const box = el("section", "stat thaw");
    box.append(el("h3", "", t.thawTitle));
    const list = el("ul", "missing");
    for (const item of thaw) list.append(el("li", "", t.thawItem(item)));
    const done = el("button", "", `✓ ${t.thawDone}`);
    done.type = "button";
    done.dataset.role = "thawed";
    done.addEventListener("click", async () => {
      try {
        await this._hass.callWS({ type: `${DOMAIN}/thawed`, device_ids: thaw.map((i) => i.device_id).filter(Boolean) });
      } catch {
        /* stays as it is */
      }
      this.loadPlans();
    });
    box.append(list, done);
    return box;
  }

  /** Planned dishes; on the start page the next seven days, on the recipe page all with delete. */
  _plannedBox(t, withDelete) {
    let plans = (this._plans && this._plans.plans) || [];
    if (!withDelete) {
      const limit = new Date();
      limit.setDate(limit.getDate() + 7);
      plans = plans.filter((p) => new Date(`${p.date}T00:00:00`) <= limit);
    }
    if (!plans.length) return null; // 6.14: the week tab shows its own hint; "＋ Entry" sits with the week suggestion
    const box = el("section", "stat planned");
    box.append(el("h3", "", t.planned));
    const lang = this._lang();
    const comma = /^(de|fr|nl)/.test(lang);
    if (withDelete) {
      // 6.14 (#185/#252/#253): what the week costs, one shopping list for the week, a note or product entry
      const head = el("div", "planhead");
      const week = this._plans && this._plans.weekCost;
      if (week && week.total !== null && week.total !== undefined) {
        const cost = el("span", "sub priceinfo", t.planWeekCost(money(week.total, comma), week.unpriced));
        cost.dataset.role = "plan-week-cost";
        head.append(cost);
      }
      if (plans.length) {
        const shopWeek = el("button", "act", `🛒 ${t.planWeekShopping}`);
        shopWeek.type = "button";
        shopWeek.dataset.role = "plan-week-shopping";
        shopWeek.addEventListener("click", async () => {
          shopWeek.disabled = true;
          try {
            const res = await this._hass.callWS({ type: `${DOMAIN}/plan_week_shopping` });
            this.showNotice(res.added.length ? t.planWeekShoppingDone(res.added) : t.planWeekShoppingNone);
          } catch (err) {
            this.showNotice(err && err.code === "no_shopping_list" ? t.planNoList : t.planFailed);
          }
          shopWeek.disabled = false;
        });
        head.append(shopWeek);
      }
      const note = el("button", "act", `＋ ${t.planEntry}`);
      note.type = "button";
      note.dataset.role = "plan-entry";
      note.addEventListener("click", () => this.openPlanDialog(null));
      head.append(note);
      box.append(head);
    }
    const list = el("ul", "plans");
    for (const plan of plans) {
      const li = el("li");
      li.dataset.plan = plan.id;
      const used = plan.containers.map((c) => `${c.content || c.name}${c.frozen && !c.thawed ? " 🧊" : ""}`).join(", ");
      const meals = (this._plans && this._plans.meals) || [];
      const icon = plan.kind === "note" ? "📝 " : plan.kind === "products" ? "📦 " : "";
      // 6.15.1 (#290): tapping a dish opens its recipe (ingredients and steps)
      const titleEl = plan.kind === "note" ? el("span", "title", `${icon}${plan.title}`) : el("button", "title link", `${icon}${plan.title}`);
      if (plan.kind !== "note") {
        titleEl.type = "button";
        titleEl.dataset.role = "plan-open";
        titleEl.addEventListener("click", () => this.openPlannedRecipe(plan));
      }
      li.append(el("span", "day", `${t.planDay(plan.date, lang)}${meals.length > 1 && plan.meal ? ` · ${plan.meal}` : ""}`), titleEl);
      if (plan.source === "mealie") li.append(this.mealieMark()); // 7.10 (#375)
      if (used) li.append(el("span", "used", used));
      const past = this.planPastNode(plan); // 7.62 (#516)
      if (past) li.append(past);
      for (const node of [this.planChoiceNode(plan), this.planTakenNode(plan)]) if (node) li.append(node); // 7.59 (#513)
      if (plan.cost && plan.cost.total !== null && plan.cost.total !== undefined) {
        const cost = el("span", "used priceinfo", t.planCost(money(plan.cost.total, comma), plan.cost.unpriced));
        cost.dataset.role = "plan-cost";
        li.append(cost);
      }
      const timing = this.planTimeParts(plan); // 7.50 (#504)
      if (timing.line) li.append(timing.line);
      const standIn = this.standInNode ? this.standInNode(plan.stand_ins) : null; // 7.51 (#505)
      if (standIn) li.append(standIn);
      const actions = el("span", "planactions");
      const cooked = el("button", "act", `✓ ${t.planCooked}`);
      cooked.type = "button";
      cooked.dataset.role = "plan-cooked";
      cooked.addEventListener("click", async () => {
        try {
          const res = await this._hass.callWS({ type: `${DOMAIN}/plan_cooked`, plan_id: plan.id });
          this.showNotice(t.planCookedDone(res || {}));
          if (res && res.recipe_id) await this.loadRecipes(); // 7.8 (#394): ⭐ and a photo of the plate
          this.openLeftovers(plan.title, res && res.recipe_id ? this.cookedFeedback(res.recipe_id) : []); // 6.4 (#137)
        } catch {
          this.showNotice(t.planFailed);
        }
        this.loadPlans();
      });
      actions.append(cooked);
      // 6.14 (#187): move it to tomorrow
      // 7.53 (#507): "Tomorrow" only moves what is planned for today (or earlier)
      const now = new Date();
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      const later = el("button", "act", `→ ${plan.date > today ? t.planDayLater : t.planTomorrow}`);
      later.type = "button";
      later.dataset.role = "plan-tomorrow";
      later.addEventListener("click", async () => {
        try {
          await this._hass.callWS({ type: `${DOMAIN}/plan_move`, plan_id: plan.id, days: 1 });
        } catch {
          this.showNotice(t.planFailed);
        }
        this.loadPlans();
      });
      actions.append(later);
      // 7.55 (#509): or to any other day
      const other = el("button", "act", inplaceTexts(this._hass).otherDay);
      other.type = "button";
      other.dataset.role = "plan-other-day";
      other.addEventListener("click", () => this.openPlanDay(plan));
      if (withDelete) actions.append(other);
      if (withDelete && timing.act) actions.append(timing.act);
      const lacking = this.planLacking(plan);
      if (lacking.length) {
        const shop = el("button", "act", `🛒 ${t.planShopping(lacking.length)}`);
        shop.type = "button";
        shop.dataset.role = "plan-shopping";
        shop.title = lacking.join(", ");
        shop.addEventListener("click", async () => {
          try {
            const res = await this._hass.callWS({ type: `${DOMAIN}/plan_shopping`, plan_id: plan.id });
            this.showNotice(t.planShoppingDone(res.added));
          } catch (err) {
            this.showNotice(err && err.code === "no_shopping_list" ? t.planNoList : t.planFailed);
          }
        });
        actions.append(shop);
      }
      li.append(actions);
      if (withDelete) {
        const del = el("button", "", "✕");
        del.type = "button";
        del.dataset.role = "plan-delete";
        del.setAttribute("aria-label", t.planDelete);
        del.title = t.planDelete;
        del.addEventListener("click", async () => {
          try {
            const res = await this._hass.callWS({ type: `${DOMAIN}/plan_delete`, plan_id: plan.id });
            const gone = this.planShoppingNotice ? this.planShoppingNotice(res && res.shopping) : null; // 7.18 (#417)
            if (gone) this.showNotice(gone);
          } catch {
            /* already gone */
          }
          this.loadPlans();
        });
        // 6.17: ✕ at the end of the first line (next to the dish), not on a line of its own
        li.insertBefore(del, li.querySelector(".used") || actions);
      }
      list.append(li);
    }
    box.append(list);
    const nutrition = withDelete ? this.weekNutritionBox() : null; // 7.12 (#384)
    if (nutrition) box.append(nutrition);
    return box;
  }

  /** 7.53 (#507): show a recipe of the book, unfolded and in view (setView closes open recipes, so it comes first). */
  openBookRecipe(recipeId) {
    this._recipeTab = "recipes";
    this.setView("recipes");
    this._openRecipe = recipeId;
    this._sig = "";
    this._update();
    const node = [...this._main.querySelectorAll(".recipe[data-id]")].find((n) => n.dataset.id === recipeId);
    if (node && node.scrollIntoView) node.scrollIntoView({ block: "start" });
  }

  /** 6.15.1 (#290): the recipe of a planned dish – the book's recipe, else the ingredients and steps kept with the plan. */
  openPlannedRecipe(plan) {
    const t = texts(this._hass);
    const book = plan.recipe_id && (this._recipes || []).find((r) => r.id === plan.recipe_id);
    if (book) {
      if (plan.choices) this.setRecipeChoices(book.id, plan.choices); // 7.59 (#513)
      this.takePersons(book.id, plan.servings); // 7.62 (#516)
      this.openBookRecipe(book.id);
      return;
    }
    const parts = [el("h2", "", plan.title)];
    const ingredients = plan.ingredients || [];
    if (ingredients.length) {
      parts.push(el("h4", "", t.ingredients));
      const ul = el("ul");
      for (const line of ingredients) ul.append(el("li", "", line));
      parts.push(ul);
    }
    const steps = plan.steps || [];
    if (steps.length) {
      parts.push(el("h4", "", t.steps));
      const ol = el("ol");
      for (const step of steps) ol.append(el("li", "", step));
      parts.push(ol);
    } else parts.push(el("p", "hint", t.planNoSteps));
    const status = el("p", "hint");
    const buttons = el("div", "buttons");
    const close = el("button", "cancel", t.close);
    close.type = "button";
    close.addEventListener("click", () => this._closeDialog());
    buttons.append(close);
    if (isAdmin(this._hass) && steps.length) {
      const save = el("button", "submit", `📖 ${t.planToBook}`);
      save.type = "button";
      save.dataset.role = "plan-to-book";
      save.addEventListener("click", async () => {
        save.disabled = true;
        try {
          await this._saveRecipe({ title: plan.title, ingredients, steps, source: "ai" });
          status.textContent = t.planSavedToBook;
        } catch {
          save.disabled = false;
          status.textContent = t.planFailed;
        }
      });
      buttons.append(save);
    }
    parts.push(status, buttons);
    this._form.replaceChildren(...parts);
    this._submit = null;
    this._overlay.hidden = false;
  }

  /** Dialog: plan a dish for a day, with the containers needed for it. */
  openPlanDialog(recipe, suggestion = false, { date = null } = {}) {
    const t = texts(this._hass);
    // 6.14 (#252): without a recipe – a note (leftovers, eating out) or products from the stock
    const form = this._form;
    this._editing = null;
    const title = el("input");
    title.type = "text";
    title.maxLength = 120;
    title.dataset.f = "title";
    title.value = (recipe && recipe.title) || "";
    const day = el("input");
    day.type = "date";
    day.dataset.f = "date";
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const pad = (n) => String(n).padStart(2, "0");
    day.value = date || `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}`;
    // 6.29 (#325): "Wednesday" instead of counting in the calendar – today, tomorrow and the next days by name
    const dayChips = this.dayChips ? this.dayChips(day) : null;
    // filled containers; preselected what occurs in the recipe (for suggestions the "uses")
    const words = ((recipe && (suggestion ? recipe.uses : recipe.ingredients)) || []).map((w) => String(w).toLowerCase());
    // 6.27 (newbie test): only food – no batteries, medicines or vouchers in "containers needed"
    const filled = sortRows(this._homeRows().filter((r) => r.content !== "" && scopeOfKind(r.kind) === "food"), "name", this._lang());
    const boxes = el("div", "checks");
    const marks = [];
    boxes.dataset.role = "plan-containers";
    for (const row of filled) {
      const wrap = el("label", "check");
      const box = el("input");
      box.type = "checkbox";
      box.value = row.id;
      const content = row.content.toLowerCase();
      // not preselected when already past its date (still selectable by hand)
      box.checked = !(typeof row.days === "number" && row.days < 0) && words.some((w) => w && (w.includes(content) || content.includes(w)));
      wrap.append(box, el("span", "", `${row.content} (${row.name})`));
      const mark = el("span", "sub warn");
      mark.dataset.role = "plan-past";
      wrap.append(mark);
      marks.push([mark, row]);
      boxes.append(wrap);
    }
    // 7.62 (#516): what is past its date, today or on the chosen day
    const markPast = () => marks.forEach(([mark, row]) => (mark.textContent = this.pastMark(row, day.value)));
    markPast();
    day.addEventListener("change", markPast);
    day.addEventListener("input", markPast);
    if (!filled.length) boxes.append(el("p", "hint", t.planNoContainers));
    const error = el("div", "error");
    error.setAttribute("role", "alert");
    const buttons = el("div", "buttons");
    const cancel = el("button", "cancel", t.cancel);
    cancel.type = "button";
    cancel.addEventListener("click", () => this._closeDialog());
    const submit = el("button", "submit", `📅 ${t.plan}`);
    submit.type = "submit";
    buttons.append(cancel, submit);
    const containersLabel = el("div", "hint", recipe ? t.planContainers : t.planProducts);
    // 6.14 (#251): the meal of the day
    const meals = (this._plans && this._plans.meals && this._plans.meals.length ? this._plans.meals : t.defaultMeals) || [];
    const meal = el("select");
    meal.dataset.f = "meal";
    for (const m of meals) {
      const o = el("option", "", m);
      o.value = m;
      meal.append(o);
    }
    meal.value = meals[meals.length - 1] || "";
    // 6.14 (#186): for how many persons (recipes of the book with servings)
    let persons = null;
    if (recipe && recipe.id && !suggestion) {
      persons = el("input");
      persons.type = "number";
      persons.min = "1";
      persons.max = "100";
      persons.inputMode = "numeric";
      persons.dataset.f = "servings";
      persons.value = String((this._recipePersons || {})[recipe.id] || recipe.servings || "");
      persons.placeholder = "–";
    }
    if (!recipe) title.placeholder = t.planNoteHint;
    const choice = recipe && recipe.id && !suggestion ? this.planChoices(recipe) : null; // 7.59 (#513)
    form.replaceChildren(
      el("h2", "", recipe ? t.planTitle : t.planEntryTitle),
      field(recipe ? t.planDish : t.planEntryName, title),
      ...(dayChips ? [dayChips] : []),
      field(t.planDate, day),
      ...(meals.length > 1 ? [field(t.planMeal, meal)] : []),
      ...(persons ? [field(t.planPersons, persons)] : []),
      ...(choice ? [choice] : []),
      containersLabel,
      boxes,
      error,
      buttons,
    );
    this._submit = async () => {
      const name = title.value.trim();
      if (!name) {
        error.textContent = t.planNeedTitle;
        return;
      }
      const deviceIds = [...boxes.querySelectorAll("input:checked")].map((b) => b.value);
      try {
        await this._hass.callWS({
          type: `${DOMAIN}/plan_add`,
          date: day.value,
          title: name,
          device_ids: deviceIds,
          ingredients: (recipe && (suggestion ? [...(recipe.uses || []), ...(recipe.extra_ingredients || [])] : recipe.ingredients)) || [],
          ...(recipe && recipe.id && !suggestion ? { recipe_id: recipe.id } : {}),
          ...(meals.length > 1 && meal.value ? { meal: meal.value } : {}),
          ...(persons && parseInt(persons.value, 10) > 0 ? { servings: parseInt(persons.value, 10) } : {}),
          ...(choice ? choice.choices() : {}),
          ...(recipe && suggestion && (recipe.steps || []).length ? { steps: recipe.steps } : {}), // 6.15.1 (#290)
        });
      } catch {
        error.textContent = t.planSaveFailed;
        return;
      }
      this._closeDialog();
      this.showNotice(inplaceTexts(this._hass).planned(name, new Date(`${day.value}T12:00:00`).toLocaleDateString(this._lang(), { weekday: "short", day: "numeric", month: "numeric" }).replace(/\.$/, ""))); // 7.58 (#512)
      this.loadPlans();
    };
    this._overlay.hidden = false;
  }
  });
}
