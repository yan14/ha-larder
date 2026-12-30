/**
 * 7.50 (Block 135, #504): cooking with a schedule.
 *
 * - Several dishes side by side in the cooking mode: tabs, one list of timers, each with its own "Cooked".
 * - Ticking off ingredients and steps, the same on every device (the session lives in Home Assistant).
 * - Start in time: what waits overnight is named on the start page, "Dinner at 18:00" says when to start.
 * - Working time beside the total time.
 */
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);
const { button, field } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);

const LONG_IDLE = 12 * 3600; // seconds: a dish from yesterday without a running timer is not being cooked any more

const TEXT = {
  de: {
    hours: (n) => `${n} Std.`,
    minutes: (n) => `${n} Min.`,
    days: (n) => (n === 1 ? "1 Tag" : `${n} Tage`),
    work: (s) => `${s} Arbeit`,
    workField: "davon Arbeitszeit (Minuten, optional)",
    sortWork: "Wenig Arbeit",
    dishes: "Gerichte",
    dishStep: (title, n, total) => `${title}, Schritt ${n} von ${total}`,
    stopDish: "Gericht beenden",
    addDish: "＋ Gericht",
    addPick: "Rezept wählen",
    addGo: "Dazu kochen",
    addNone: "Kein weiteres Rezept im Rezeptbuch.",
    chooseTitle: "Es wird schon gekocht",
    chooseText: (names) => `${names} – soll das neue Gericht dazukommen?`,
    chooseAdd: "＋ Dazu kochen",
    chooseNew: "Neu anfangen",
    chooseNewHint: "„Neu anfangen“ beendet, was gerade gekocht wird, samt Timern.",
    full: "Mehr als sechs Gerichte auf einmal gehen nicht.",
    allSteps: (done, n) => `📋 Alle Schritte${done ? ` (${done} von ${n} erledigt)` : ` (${n})`}`,
    ingredients: (done, n) => `🧾 Zutaten${done ? ` (${done} von ${n} bereit)` : ` (${n})`}`,
    goto: (n) => `Zu Schritt ${n}`,
    startTitle: "⏳ Rechtzeitig anfangen",
    startAt: (d, time) => `${d} etwa ${time} Uhr`,
    startWait: (s) => `braucht etwa ${s} Vorlauf`,
    startFor: (d) => `für ${d}`,
    startDone: "Angefangen",
    dayName: (n) => (n === 0 ? "heute" : n === 1 ? "morgen" : n === -1 ? "gestern" : n > 0 ? `in ${n} Tagen` : `vor ${-n} Tagen`),
    timeButton: "🕕 Essen um …",
    timeSet: (time) => `🕕 Essen um ${time}`,
    begin: (when) => `⏱ anfangen: ${when}`,
    timeTitle: "Wann wird gegessen?",
    timeLabel: "Essen um",
    timeIntro: "Gilt für alle Gerichte dieser Mahlzeit. Larder rechnet zurück, damit alles zusammen fertig ist.",
    timeRow: (when, title) => `${when} · ${title}`,
    timeUnknown: (title) => `${title}: Dauer unbekannt – trag sie im Rezept ein`,
    timeEstimate: "Geschätzt aus der Dauer im Rezept und den Wartezeiten in den Schritten.",
    timeClear: "Uhrzeit löschen",
    save: "Speichern",
    cancel: "Abbrechen",
    failed: "Das hat nicht geklappt.",
  },
  en: {
    hours: (n) => `${n} h`,
    minutes: (n) => `${n} min`,
    days: (n) => (n === 1 ? "1 day" : `${n} days`),
    work: (s) => `${s} work`,
    workField: "of which working time (minutes, optional)",
    sortWork: "Least work",
    dishes: "Dishes",
    dishStep: (title, n, total) => `${title}, step ${n} of ${total}`,
    stopDish: "End this dish",
    addDish: "＋ Dish",
    addPick: "Choose a recipe",
    addGo: "Cook it too",
    addNone: "No other recipe in the recipe book.",
    chooseTitle: "Something is being cooked already",
    chooseText: (names) => `${names} – cook the new dish alongside?`,
    chooseAdd: "＋ Cook it too",
    chooseNew: "Start over",
    chooseNewHint: "“Start over” ends what is being cooked now, with its timers.",
    full: "More than six dishes at once are not possible.",
    allSteps: (done, n) => `📋 All steps${done ? ` (${done} of ${n} done)` : ` (${n})`}`,
    ingredients: (done, n) => `🧾 Ingredients${done ? ` (${done} of ${n} ready)` : ` (${n})`}`,
    goto: (n) => `Go to step ${n}`,
    startTitle: "⏳ Start in time",
    startAt: (d, time) => `${d} at about ${time}`,
    startWait: (s) => `needs about ${s} ahead`,
    startFor: (d) => `for ${d}`,
    startDone: "Started",
    dayName: (n) => (n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : n > 0 ? `in ${n} days` : `${-n} days ago`),
    timeButton: "🕕 Eat at …",
    timeSet: (time) => `🕕 Eat at ${time}`,
    begin: (when) => `⏱ start: ${when}`,
    timeTitle: "When do you eat?",
    timeLabel: "Eat at",
    timeIntro: "Counts for all dishes of this meal. Larder works backwards, so that everything is ready together.",
    timeRow: (when, title) => `${when} · ${title}`,
    timeUnknown: (title) => `${title}: duration unknown – enter it in the recipe`,
    timeEstimate: "Estimated from the duration in the recipe and the waiting times in its steps.",
    timeClear: "Remove the time",
    save: "Save",
    cancel: "Cancel",
    failed: "That did not work.",
  },
  fr: {
    hours: (n) => `${n} h`,
    minutes: (n) => `${n} min`,
    days: (n) => (n === 1 ? "1 jour" : `${n} jours`),
    work: (s) => `${s} de travail`,
    workField: "dont temps de travail (minutes, facultatif)",
    sortWork: "Peu de travail",
    dishes: "Plats",
    dishStep: (title, n, total) => `${title}, étape ${n} sur ${total}`,
    stopDish: "Terminer ce plat",
    addDish: "＋ Plat",
    addPick: "Choisir une recette",
    addGo: "Cuisiner en plus",
    addNone: "Pas d'autre recette dans le livre.",
    chooseTitle: "Une recette est déjà en cours",
    chooseText: (names) => `${names} – cuisiner le nouveau plat en même temps ?`,
    chooseAdd: "＋ Cuisiner en plus",
    chooseNew: "Recommencer",
    chooseNewHint: "« Recommencer » termine ce qui est en cours, avec ses minuteurs.",
    full: "Pas plus de six plats à la fois.",
    allSteps: (done, n) => `📋 Toutes les étapes${done ? ` (${done} sur ${n} faites)` : ` (${n})`}`,
    ingredients: (done, n) => `🧾 Ingrédients${done ? ` (${done} sur ${n} prêts)` : ` (${n})`}`,
    goto: (n) => `Aller à l'étape ${n}`,
    startTitle: "⏳ Commencer à temps",
    startAt: (d, time) => `${d} vers ${time}`,
    startWait: (s) => `demande environ ${s} d'avance`,
    startFor: (d) => `pour ${d}`,
    startDone: "Commencé",
    dayName: (n) => (n === 0 ? "aujourd'hui" : n === 1 ? "demain" : n === -1 ? "hier" : n > 0 ? `dans ${n} jours` : `il y a ${-n} jours`),
    timeButton: "🕕 Manger à …",
    timeSet: (time) => `🕕 Manger à ${time}`,
    begin: (when) => `⏱ commencer : ${when}`,
    timeTitle: "À quelle heure mangez-vous ?",
    timeLabel: "Manger à",
    timeIntro: "Vaut pour tous les plats de ce repas. Larder calcule à rebours pour que tout soit prêt ensemble.",
    timeRow: (when, title) => `${when} · ${title}`,
    timeUnknown: (title) => `${title} : durée inconnue – à saisir dans la recette`,
    timeEstimate: "Estimé d'après la durée de la recette et les temps d'attente des étapes.",
    timeClear: "Supprimer l'heure",
    save: "Enregistrer",
    cancel: "Annuler",
    failed: "Cela n'a pas marché.",
  },
  nl: {
    hours: (n) => `${n} uur`,
    minutes: (n) => `${n} min`,
    days: (n) => (n === 1 ? "1 dag" : `${n} dagen`),
    work: (s) => `${s} werk`,
    workField: "waarvan werktijd (minuten, optioneel)",
    sortWork: "Weinig werk",
    dishes: "Gerechten",
    dishStep: (title, n, total) => `${title}, stap ${n} van ${total}`,
    stopDish: "Gerecht beëindigen",
    addDish: "＋ Gerecht",
    addPick: "Recept kiezen",
    addGo: "Erbij koken",
    addNone: "Geen ander recept in het receptenboek.",
    chooseTitle: "Er wordt al gekookt",
    chooseText: (names) => `${names} – het nieuwe gerecht erbij koken?`,
    chooseAdd: "＋ Erbij koken",
    chooseNew: "Opnieuw beginnen",
    chooseNewHint: "„Opnieuw beginnen” beëindigt wat nu gekookt wordt, met de timers.",
    full: "Meer dan zes gerechten tegelijk kan niet.",
    allSteps: (done, n) => `📋 Alle stappen${done ? ` (${done} van ${n} klaar)` : ` (${n})`}`,
    ingredients: (done, n) => `🧾 Ingrediënten${done ? ` (${done} van ${n} klaar)` : ` (${n})`}`,
    goto: (n) => `Naar stap ${n}`,
    startTitle: "⏳ Op tijd beginnen",
    startAt: (d, time) => `${d} rond ${time}`,
    startWait: (s) => `heeft ongeveer ${s} vooraf nodig`,
    startFor: (d) => `voor ${d}`,
    startDone: "Begonnen",
    dayName: (n) => (n === 0 ? "vandaag" : n === 1 ? "morgen" : n === -1 ? "gisteren" : n > 0 ? `over ${n} dagen` : `${-n} dagen geleden`),
    timeButton: "🕕 Eten om …",
    timeSet: (time) => `🕕 Eten om ${time}`,
    begin: (when) => `⏱ beginnen: ${when}`,
    timeTitle: "Hoe laat eten jullie?",
    timeLabel: "Eten om",
    timeIntro: "Geldt voor alle gerechten van deze maaltijd. Larder rekent terug, zodat alles tegelijk klaar is.",
    timeRow: (when, title) => `${when} · ${title}`,
    timeUnknown: (title) => `${title}: duur onbekend – vul die in bij het recept`,
    timeEstimate: "Geschat op basis van de duur in het recept en de wachttijden in de stappen.",
    timeClear: "Tijd verwijderen",
    save: "Opslaan",
    cancel: "Annuleren",
    failed: "Dat lukte niet.",
  },
};

export function dishesTexts(hass) {
  return pickLang(TEXT, hass);
}

/** "45 min", "2 h", "2 h 30 min", "2 days" */
export function spanOf(t, minutes) {
  if (minutes >= 2880 && minutes % 1440 === 0) return t.days(minutes / 1440);
  if (minutes < 120) return t.minutes(minutes);
  const rest = minutes % 60;
  return `${t.hours(Math.floor(minutes / 60))}${rest ? ` ${t.minutes(rest)}` : ""}`;
}

/** Days from one day ("2026-12-29…") to another, without time zones. */
const dayDiff = (from, to) => Math.round((Date.parse(`${to.slice(0, 10)}T00:00:00Z`) - Date.parse(`${from.slice(0, 10)}T00:00:00Z`)) / 86400000);
const isoToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** When to start for a time to eat: {day, time} by the clock on the wall. */
export function startFor(date, time, minutes) {
  if (!time || !minutes) return null;
  const at = new Date(Date.parse(`${date}T${time}:00Z`) - minutes * 60000).toISOString();
  return { day: at.slice(0, 10), time: at.slice(11, 16) };
}

export function installDishes(Dashboard, { el, DOMAIN }) {
  const proto = Dashboard.prototype;

  // ----- several dishes -----

  proto.cookedTitles = function cookedTitles() {
    const s = this._cooking;
    return s ? (s.dishes || [s]).map((d) => d.title) : [];
  };

  /** Before a dish starts while another one is being cooked: beside it, or start over? Answers true, false or null (cancelled). */
  proto.askAddDish = function askAddDish() {
    const s = this._cooking;
    if (!s) return Promise.resolve(false);
    const old = s.started && Date.now() / 1000 - s.started > LONG_IDLE;
    if (old && !s.dishes && !(s.timers || []).some((x) => !x.done)) return Promise.resolve(false);
    const t = dishesTexts(this._hass);
    return new Promise((resolve) => {
      const answer = (value) => {
        this._submit = null;
        this._closeDialog();
        resolve(value);
      };
      const buttons = el("div", "buttons");
      const again = button("cancel", t.chooseNew, () => answer(false), "cook-start-over");
      const add = button("submit", t.chooseAdd, () => answer(true), "cook-start-add");
      buttons.append(again, add);
      this._form.replaceChildren(el("h2", "", t.chooseTitle), el("p", "", t.chooseText(this.cookedTitles().join(", "))), el("p", "hint", t.chooseNewHint), buttons);
      this._submit = null;
      this._overlay.hidden = false;
      add.focus();
    });
  };

  /** The dishes as tabs, only with more than one; "＋ Dish" is always there. */
  proto.cookTabs = function cookTabs(session) {
    const t = dishesTexts(this._hass);
    const bar = el("div", "cookdishes");
    bar.dataset.role = "cook-dishes";
    if ((session.dishes || []).length > 1) {
      bar.setAttribute("role", "group");
      bar.setAttribute("aria-label", t.dishes);
      for (const dish of session.dishes) {
        const b = button(dish.active ? "active" : "", "", async () => {
          const next = await this._cookCall({ type: "cooking_switch", data: { session: dish.id } });
          if (next) this._setCooking(next);
        }, "cook-dish");
        b.dataset.dish = dish.id;
        b.setAttribute("aria-pressed", String(!!dish.active));
        b.setAttribute("aria-label", t.dishStep(dish.title, dish.step + 1, Math.max(1, dish.steps)));
        b.append(el("span", "", dish.title), el("span", "sub", `${dish.step + 1}/${Math.max(1, dish.steps)}`));
        bar.append(b);
      }
    }
    return bar;
  };

  proto.cookAddButton = function cookAddButton(root) {
    return button("", dishesTexts(this._hass).addDish, () => this.pickDish(root.querySelector(".cookhead")), "cook-add");
  };

  /** One more dish from within the cooking mode: what is planned for today first. */
  proto.pickDish = async function pickDish(bar) {
    const t = dishesTexts(this._hass);
    const open = bar.parentElement && bar.parentElement.querySelector("[data-role=cook-pick]");
    if (open) {
      open.remove();
      return;
    }
    if (!this._recipes && this.loadRecipes) await this.loadRecipes();
    const cooking = new Set((this._cooking.dishes || [this._cooking]).map((d) => d.recipe_id));
    const today = new Set(((this._plans && this._plans.plans) || []).filter((p) => p.date === isoToday()).map((p) => p.recipe_id));
    const recipes = (this._recipes || []).filter((r) => !cooking.has(r.id));
    recipes.sort((a, b) => Number(today.has(b.id)) - Number(today.has(a.id)) || a.title.localeCompare(b.title));
    const box = el("div", "cookpick");
    box.dataset.role = "cook-pick";
    if (!recipes.length) box.append(el("p", "hint", t.addNone));
    else {
      const select = el("select");
      select.setAttribute("aria-label", t.addPick);
      for (const r of recipes) {
        const option = el("option", "", `${today.has(r.id) ? "📅 " : ""}${r.title}`);
        option.value = r.id;
        select.append(option);
      }
      box.append(select, button("submit", t.addGo, () => this.openCooking(recipes.find((r) => r.id === select.value), null, { add: true }), "cook-pick-go"));
    }
    bar.after(box);
  };

  // ----- ticking off -----

  proto._cookTicked = async function _cookTicked(session, kind, index, done) {
    const next = await this._cookCall({ type: "cooking_tick", data: { kind, index, done, ...(session.id ? { session: session.id } : {}) } });
    if (next) this._setCooking(next);
  };

  proto._cookFold = function _cookFold(key, cls, title, first = false) {
    const box = el("details", cls);
    this._cookFolds = this._cookFolds || {};
    box.open = key in this._cookFolds ? this._cookFolds[key] : first;
    box.addEventListener("toggle", () => (this._cookFolds[key] = box.open)); // stays open when something is ticked
    box.append(el("summary", "", title));
    return box;
  };

  proto._cookCheck = function _cookCheck(session, kind, index, label) {
    const box = el("input");
    box.type = "checkbox";
    box.checked = ((session.ticked || {})[kind] || []).includes(index);
    box.dataset.role = `cook-tick-${kind}`;
    box.dataset.index = String(index);
    box.setAttribute("aria-label", label);
    box.addEventListener("change", () => this._cookTicked(session, kind, index, box.checked));
    return box;
  };

  proto.cookIngredients = function cookIngredients(session) {
    const t = dishesTexts(this._hass);
    const parts = session.parts && session.parts.length ? session.parts : (session.lines || []).map((line) => ({ line }));
    const done = ((session.ticked || {}).lines || []).length;
    const box = this._cookFold(`lines-${session.id || ""}`, "cookings", t.ingredients(done, parts.length), !(session.steps || []).length);
    const ul = el("ul", "cookticks");
    parts.forEach((part, i) => {
      const li = el("li");
      const label = el("label");
      const text = el("span", "", part.line);
      if (part.original) text.append(el("span", "sub original", ` (${part.original})`));
      if (part.section) li.append(el("strong", "", part.line));
      else {
        const swap = this.swapNode ? this.swapNode(session, part.line) : null; // 7.51 (#505)
        if (swap) text.append(swap);
        label.append(this._cookCheck(session, "lines", i, part.line), text);
        li.append(label);
      }
      ul.append(li);
    });
    box.append(ul);
    return box;
  };

  proto.cookAllSteps = function cookAllSteps(session) {
    const steps = session.steps || [];
    if (steps.length < 2) return null;
    const t = dishesTexts(this._hass);
    const done = ((session.ticked || {}).steps || []).length;
    const box = this._cookFold(`steps-${session.id || ""}`, "cookings", t.allSteps(done, steps.length));
    const ol = el("ol", "cookticks");
    steps.forEach((step, i) => {
      const li = el("li", i === session.step ? "now" : "");
      const go = button("link", `${i + 1}. ${step.text}`, async () => {
        const next = await this._cookCall({ type: "cooking_step", data: { step: i, ...(session.id ? { session: session.id } : {}) } });
        if (next) this._setCooking(next);
      }, "cook-goto");
      go.title = t.goto(i + 1);
      li.append(this._cookCheck(session, "steps", i, `${i + 1}. ${step.text}`), go);
      ol.append(li);
    });
    box.append(ol);
    return box;
  };

  // ----- start in time -----

  /** Start page: planned dishes that need a long time, until somebody taps "Started". */
  proto.startInTimeBox = function startInTimeBox() {
    const items = (this._plans && this._plans.start) || [];
    if (!items.length) return null;
    const t = dishesTexts(this._hass);
    const box = el("section", "stat startintime");
    box.dataset.role = "start-in-time";
    box.append(el("h3", "", t.startTitle));
    for (const item of items) {
      const row = el("div", "startrow");
      const wait = (item.waits || []).reduce((n, w) => n + w.minutes, 0);
      const when = item.start ? t.startAt(t.dayName(dayDiff(isoToday(), item.start)), item.start.slice(11, 16)) : t.startWait(spanOf(t, wait));
      const name = el("div", "name");
      name.append(el("span", "", `${item.title} ${t.startFor(t.dayName(item.days_until))}`), el("span", "sub", when));
      if (item.waits && item.waits.length) name.append(el("span", "sub", item.waits[0].text));
      const done = button("", `✓ ${t.startDone}`, async () => {
        done.disabled = true;
        try {
          await this._hass.callWS({ type: `${DOMAIN}/plan_started`, plan_ids: [item.plan_id] });
        } catch {
          this.showNotice(t.failed);
        }
        this.loadPlans();
      }, "start-done");
      row.append(name, done);
      box.append(row);
    }
    return box;
  };

  /** In the week plan: when to eat (one time for all dishes of a meal) and when to start this one. */
  proto.planTimeParts = function planTimeParts(plan) {
    if (plan.kind === "note") return {};
    const t = dishesTexts(this._hass);
    const act = button("act", plan.time ? t.timeSet(plan.time) : t.timeButton, () => this.openMealTime(plan), "plan-time");
    if (!plan.start) return { act };
    const day = dayDiff(plan.date, plan.start);
    const line = el("span", "used", t.begin(day ? t.startAt(t.dayName(dayDiff(isoToday(), plan.start)), plan.start.slice(11, 16)) : plan.start.slice(11, 16)));
    line.dataset.role = "plan-start";
    return { act, line };
  };

  proto.openMealTime = function openMealTime(plan) {
    const t = dishesTexts(this._hass);
    const plans = ((this._plans && this._plans.plans) || []).filter((p) => p.date === plan.date && p.meal === plan.meal && p.kind !== "note");
    const input = el("input");
    input.type = "time";
    input.dataset.f = "meal-time";
    input.value = plan.time || ((this._plans && this._plans.mealTimes) || {})[plan.meal] || "";
    const list = el("ul", "mealtimes");
    list.dataset.role = "meal-schedule";
    list.setAttribute("aria-live", "polite");
    const show = () => {
      const rows = plans.map((p) => ({ p, at: startFor(p.date, input.value, p.total_minutes) }));
      rows.sort((a, b) => (a.at ? a.at.day + a.at.time : "9999").localeCompare(b.at ? b.at.day + b.at.time : "9999"));
      list.replaceChildren(
        ...(input.value ? rows : []).map(({ p, at }) => {
          if (!at) return el("li", "sub", t.timeUnknown(p.title));
          const when = at.day === p.date ? at.time : t.startAt(t.dayName(dayDiff(isoToday(), at.day)), at.time);
          return el("li", "", t.timeRow(when, p.title));
        }),
      );
    };
    input.addEventListener("input", show);
    show();
    const status = el("p", "error");
    status.setAttribute("role", "alert");
    const send = async (time) => {
      try {
        await this._hass.callWS({ type: `${DOMAIN}/plan_time`, plan_id: plan.id, time });
      } catch {
        status.textContent = t.failed;
        return;
      }
      this._closeDialog();
      this.loadPlans();
    };
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.cancel, () => this._closeDialog()));
    if (plan.time) buttons.append(button("cancel", t.timeClear, () => send(null), "meal-time-clear"));
    const save = el("button", "submit", t.save);
    save.type = "submit";
    buttons.append(save);
    this._editing = null;
    this._form.replaceChildren(el("h2", "", t.timeTitle), el("p", "hint", t.timeIntro), field(t.timeLabel, input), list, el("p", "hint", t.timeEstimate), status, buttons);
    this._submit = () => (input.value ? send(input.value) : undefined);
    this._overlay.hidden = false;
    input.focus();
  };

  // ----- working time -----

  /** "13 h · 45 min work" */
  proto.recipeTime = function recipeTime(recipe) {
    const t = dishesTexts(this._hass);
    const work = recipe.work_minutes && recipe.work_minutes !== recipe.minutes ? t.work(spanOf(t, recipe.work_minutes)) : "";
    return [recipe.minutes ? spanOf(t, recipe.minutes) : "", work].filter(Boolean).join(" · ");
  };

  proto.sortByWork = function sortByWork(list) {
    const of = (r) => r.work_minutes || r.minutes || Infinity;
    return [...list].sort((a, b) => of(a) - of(b) || 0);
  };
}
