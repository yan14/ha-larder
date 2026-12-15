/**
 * Larder dashboard (7.4, Block 89): plan rules, seasonal calendar, CO₂.
 *
 * #353 "🧩 Fill the week" in the week plan: rules per weekday (vegetarian, fish, own tags …), use what expires
 * first, no repeat within n days, prefer seasonal – from the own recipes, without AI; the preview can be changed
 * day by day before it is planned. #354 the seasonal calendar (More → 🌱 Seasonal calendar), 🌱 on the shopping
 * list and in the recipe book. #355 the CO₂ line in the statistics. `installSeason` attaches the methods.
 */

const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    fillButton: "🧩 Woche füllen",
    fillTitle: "🧩 Woche füllen – nach Regeln",
    fillIntro: "Aus deinen eigenen Rezepten, ohne KI. Was schon geplant ist, bleibt; das Ergebnis kannst du vor dem Übernehmen ändern.",
    ruleNone: "—",
    kinds: { vegetarian: "🥕 vegetarisch", vegan: "🌱 vegan", fish: "🐟 Fisch", meat: "🥩 Fleisch", quick: "⚡ schnell", favorite: "♥ Favorit" },
    useExpiring: "Zuerst aufbrauchen, was abläuft",
    preferSeasonal: "Saisonales bevorzugen",
    noRepeat: "Keine Wiederholung innerhalb von … Tagen",
    meal: "Mahlzeit",
    tagsHint: "Eigene Tags („Pasta“, „Kinder“) gibst du einem Rezept beim Bearbeiten.",
    preview: "Vorschau",
    busy: "Einen Moment …",
    keepFree: "— frei lassen —",
    uses: (list) => `🥫 verbraucht: ${list}`,
    seasonal: (list) => `🌱 Saison: ${list}`,
    reasons: { no_recipe: "kein passendes Rezept", repeat: "alle passenden Rezepte waren gerade dran" },
    emptyDay: (day, rule, why) => `${day}${rule ? ` (${rule})` : ""}: ${why}`,
    noRecipes: "Noch keine Rezepte im Rezeptbuch.",
    accept: (n) => `${n} Tage übernehmen`,
    accepted: (n) => `${n} Gerichte geplant.`,
    cancel: "Abbrechen",
    close: "Schließen",
    back: "Regeln",
    menu: "🌱 Saisonkalender",
    inSeason: "🌱 Saison",
    seasonTitle: "🌱 Saisonkalender",
    seasonIntro: "Wann Obst und Gemüse aus der Region (Deutschland, Österreich, Schweiz) Saison hat – frisch vom Feld oder aus dem Lager. Änderbar; die Einkaufsliste und das Rezeptbuch zeigen 🌱.",
    seasonNow: (m, list) => `Jetzt im ${m}: ${list}`,
    seasonEdit: "Monate",
    seasonDelete: "Entfernen",
    seasonAdd: "＋ Eigener Eintrag",
    seasonName: "Name",
    seasonSave: "Speichern",
    seasonReset: "Auf die Liste von Larder zurücksetzen",
    seasonChanged: "geändert",
    seasonOwn: "eigener",
    needMonths: "Bitte mindestens einen Monat wählen.",
    co2: (kg, count, assumed) => `🌍 ca. ${kg} kg CO₂ mit ${count} weggeworfenen Lebensmitteln${assumed ? ` (bei ${assumed} Gewicht geschätzt)` : ""} – Schätzung nach ifeu 2020`,
    tagsLabel: "Tags (mit Komma, z. B. Pasta, Kinder)",
  },
  en: {
    fillButton: "🧩 Fill the week",
    fillTitle: "🧩 Fill the week – by rules",
    fillIntro: "From your own recipes, without AI. What is planned already stays; you can change the result before taking it over.",
    ruleNone: "—",
    kinds: { vegetarian: "🥕 vegetarian", vegan: "🌱 vegan", fish: "🐟 fish", meat: "🥩 meat", quick: "⚡ quick", favorite: "♥ favourite" },
    useExpiring: "Use what expires first",
    preferSeasonal: "Prefer seasonal",
    noRepeat: "No repeat within … days",
    meal: "Meal",
    tagsHint: "Own tags (\"Pasta\", \"Kids\") are given to a recipe when editing it.",
    preview: "Preview",
    busy: "One moment …",
    keepFree: "— leave free —",
    uses: (list) => `🥫 uses up: ${list}`,
    seasonal: (list) => `🌱 in season: ${list}`,
    reasons: { no_recipe: "no fitting recipe", repeat: "every fitting recipe was on recently" },
    emptyDay: (day, rule, why) => `${day}${rule ? ` (${rule})` : ""}: ${why}`,
    noRecipes: "No recipes in the recipe book yet.",
    accept: (n) => `Take over ${n} days`,
    accepted: (n) => `${n} dishes planned.`,
    cancel: "Cancel",
    close: "Close",
    back: "Rules",
    menu: "🌱 Seasonal calendar",
    inSeason: "🌱 in season",
    seasonTitle: "🌱 Seasonal calendar",
    seasonIntro: "When regional fruit and vegetables (Germany, Austria, Switzerland) are in season – fresh from the field or from storage. Can be changed; the shopping list and the recipe book show 🌱.",
    seasonNow: (m, list) => `Now in ${m}: ${list}`,
    seasonEdit: "Months",
    seasonDelete: "Remove",
    seasonAdd: "＋ Own entry",
    seasonName: "Name",
    seasonSave: "Save",
    seasonReset: "Reset to Larder's list",
    seasonChanged: "changed",
    seasonOwn: "own",
    needMonths: "Please choose at least one month.",
    co2: (kg, count, assumed) => `🌍 about ${kg} kg CO₂ with ${count} thrown-away foods${assumed ? ` (weight estimated for ${assumed})` : ""} – estimate after ifeu 2020`,
    tagsLabel: "Tags (comma separated, e.g. Pasta, Kids)",
  },
  fr: {
    fillButton: "🧩 Remplir la semaine",
    fillTitle: "🧩 Remplir la semaine – par règles",
    fillIntro: "Avec tes propres recettes, sans IA. Ce qui est déjà prévu reste ; tu peux modifier le résultat avant de le reprendre.",
    ruleNone: "—",
    emptyDay: (day, rule, why) => `${day}${rule ? ` (${rule})` : ""} : ${why}`,
    kinds: { vegetarian: "🥕 végétarien", vegan: "🌱 vegan", fish: "🐟 poisson", meat: "🥩 viande", quick: "⚡ rapide", favorite: "♥ favori" },
    useExpiring: "D'abord ce qui périme",
    preferSeasonal: "Préférer les produits de saison",
    noRepeat: "Pas de répétition pendant … jours",
    meal: "Repas",
    tagsHint: "Les étiquettes (« Pâtes », « Enfants ») se donnent à une recette en la modifiant.",
    preview: "Aperçu",
    busy: "Un instant …",
    keepFree: "— laisser libre —",
    uses: (list) => `🥫 utilise : ${list}`,
    seasonal: (list) => `🌱 de saison : ${list}`,
    reasons: { no_recipe: "aucune recette adaptée", repeat: "toutes les recettes adaptées ont été servies récemment" },
    noRecipes: "Pas encore de recettes dans le livre.",
    accept: (n) => `Reprendre ${n} jours`,
    accepted: (n) => `${n} plats prévus.`,
    cancel: "Annuler",
    close: "Fermer",
    back: "Règles",
    menu: "🌱 Calendrier des saisons",
    inSeason: "🌱 de saison",
    seasonTitle: "🌱 Calendrier des saisons",
    seasonIntro: "Quand les fruits et légumes régionaux (Allemagne, Autriche, Suisse) sont de saison – frais du champ ou de stock. Modifiable ; la liste de courses et le livre de recettes affichent 🌱.",
    seasonNow: (m, list) => `En ${m} : ${list}`,
    seasonEdit: "Mois",
    seasonDelete: "Retirer",
    seasonAdd: "＋ Entrée personnelle",
    seasonName: "Nom",
    seasonSave: "Enregistrer",
    seasonReset: "Revenir à la liste de Larder",
    seasonChanged: "modifié",
    seasonOwn: "personnel",
    needMonths: "Choisis au moins un mois.",
    co2: (kg, count, assumed) => `🌍 env. ${kg} kg de CO₂ avec ${count} aliments jetés${assumed ? ` (poids estimé pour ${assumed})` : ""} – estimation d'après ifeu 2020`,
    tagsLabel: "Étiquettes (séparées par des virgules, p. ex. Pâtes, Enfants)",
  },
  nl: {
    fillButton: "🧩 Week vullen",
    fillTitle: "🧩 Week vullen – volgens regels",
    fillIntro: "Uit je eigen recepten, zonder AI. Wat al gepland is blijft; je kunt het resultaat aanpassen voor je het overneemt.",
    ruleNone: "—",
    emptyDay: (day, rule, why) => `${day}${rule ? ` (${rule})` : ""}: ${why}`,
    kinds: { vegetarian: "🥕 vegetarisch", vegan: "🌱 veganistisch", fish: "🐟 vis", meat: "🥩 vlees", quick: "⚡ snel", favorite: "♥ favoriet" },
    useExpiring: "Eerst opmaken wat bijna over datum is",
    preferSeasonal: "Seizoensgebonden voorkeur",
    noRepeat: "Geen herhaling binnen … dagen",
    meal: "Maaltijd",
    tagsHint: "Eigen tags („Pasta”, „Kinderen”) geef je een recept bij het bewerken.",
    preview: "Voorbeeld",
    busy: "Een moment …",
    keepFree: "— vrij laten —",
    uses: (list) => `🥫 verbruikt: ${list}`,
    seasonal: (list) => `🌱 seizoen: ${list}`,
    reasons: { no_recipe: "geen passend recept", repeat: "alle passende recepten waren net aan de beurt" },
    noRecipes: "Nog geen recepten in het receptenboek.",
    accept: (n) => `${n} dagen overnemen`,
    accepted: (n) => `${n} gerechten gepland.`,
    cancel: "Annuleren",
    close: "Sluiten",
    back: "Regels",
    menu: "🌱 Seizoenskalender",
    inSeason: "🌱 seizoen",
    seasonTitle: "🌱 Seizoenskalender",
    seasonIntro: "Wanneer groente en fruit uit de regio (Duitsland, Oostenrijk, Zwitserland) seizoen hebben – vers van het veld of uit opslag. Aan te passen; de boodschappenlijst en het receptenboek tonen 🌱.",
    seasonNow: (m, list) => `Nu in ${m}: ${list}`,
    seasonEdit: "Maanden",
    seasonDelete: "Verwijderen",
    seasonAdd: "＋ Eigen item",
    seasonName: "Naam",
    seasonSave: "Opslaan",
    seasonReset: "Terug naar de lijst van Larder",
    seasonChanged: "aangepast",
    seasonOwn: "eigen",
    needMonths: "Kies minstens één maand.",
    co2: (kg, count, assumed) => `🌍 ca. ${kg} kg CO₂ met ${count} weggegooide levensmiddelen${assumed ? ` (gewicht geschat bij ${assumed})` : ""} – schatting naar ifeu 2020`,
    tagsLabel: "Tags (met komma's, bijv. Pasta, Kinderen)",
  },
};

export function seasonTexts(hass) {
  return pickLang(TEXT, hass);
}

/** Month names of the user's language (index 1–12). */
export function monthNames(hass, style = "short") {
  const fmt = new Intl.DateTimeFormat((hass && hass.language) || "de", { month: style });
  return [null, ...Array.from({ length: 12 }, (_, i) => fmt.format(new Date(2026, i, 15)))];
}

/** [11, 12, 1, 2] → "Nov–Feb"; gaps as separate ranges ("Mär–Mai, Sep–Nov"). */
export function monthsText(months, names) {
  const set = new Set(months || []);
  if (set.size === 12) return `${names[1]}–${names[12]}`;
  // start of a range: in the set, the month before not
  const starts = [...set].filter((m) => !set.has(m === 1 ? 12 : m - 1)).sort((a, b) => a - b);
  return starts
    .map((start) => {
      let end = start;
      while (set.has(end === 12 ? 1 : end + 1) && (end === 12 ? 1 : end + 1) !== start) end = end === 12 ? 1 : end + 1;
      return end === start ? names[start] : `${names[start]}–${names[end]}`;
    })
    .join(", ");
}

/** Weekday names Monday … Sunday (0–6 like Python's weekday()). */
export function weekdayNames(hass) {
  const fmt = new Intl.DateTimeFormat((hass && hass.language) || "de", { weekday: "long" });
  return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(2024, 0, 1 + i)));
}

export function installSeason(Dashboard, { el, DOMAIN }) {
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
  const check = (label, checked, f) => {
    const wrap = el("label", "check");
    const box = el("input");
    box.type = "checkbox";
    box.checked = !!checked;
    box.dataset.f = f;
    wrap.append(box, el("span", "", label));
    return { wrap, box };
  };
  const ruleLabel = (t, rule) => (!rule ? "" : rule.startsWith("#") ? rule : t.kinds[rule] || rule);
  const dayText = (hass, iso) => new Date(`${iso}T12:00:00`).toLocaleDateString(hass.language || "de", { weekday: "short", day: "numeric", month: "numeric" });

  // ----- #353: fill the week by rules -----

  proto.openPlanFill = async function openPlanFill() {
    const hass = this._hass;
    const t = seasonTexts(hass);
    let data = { rules: { weekdays: {}, use_expiring: true, no_repeat_days: 14, prefer_seasonal: true, meal: "" }, kinds: [], tags: [], meals: [] };
    try {
      data = (await hass.callWS({ type: `${DOMAIN}/plan_rules` })) || data;
    } catch {
      /* defaults */
    }
    const arr = (v) => (Array.isArray(v) ? v : []);
    const rules = data.rules && typeof data.rules === "object" ? data.rules : {};
    data = { ...data, kinds: arr(data.kinds), tags: arr(data.tags), meals: arr(data.meals) };
    const days = weekdayNames(hass);
    const grid = el("div", "planrules");
    grid.dataset.role = "plan-rules";
    const selects = [];
    days.forEach((name, i) => {
      const select = el("select");
      select.dataset.f = `rule-${i}`;
      const options = [["", t.ruleNone], ...(data.kinds || []).map((k) => [k, t.kinds[k] || k]), ...(data.tags || []).map((tag) => [`#${tag.toLowerCase()}`, `#${tag}`])];
      for (const [value, label] of options) {
        const o = el("option", "", label);
        o.value = value;
        select.append(o);
      }
      const current = (rules.weekdays || {})[String(i)] || "";
      if (current && ![...select.options].some((o) => o.value === current)) {
        const o = el("option", "", current);
        o.value = current;
        select.append(o);
      }
      select.value = current;
      selects.push(select);
      grid.append(field(name, select));
    });
    const expiring = check(t.useExpiring, rules.use_expiring, "rule-expiring");
    const seasonal = check(t.preferSeasonal, rules.prefer_seasonal, "rule-seasonal");
    const repeat = el("input");
    repeat.type = "number";
    repeat.min = "0";
    repeat.max = "60";
    repeat.value = String(rules.no_repeat_days ?? 14);
    repeat.dataset.f = "rule-repeat";
    const meal = el("select");
    meal.dataset.f = "rule-meal";
    for (const m of data.meals || []) {
      const o = el("option", "", m);
      o.value = m;
      meal.append(o);
    }
    if (data.meals && data.meals.length) meal.value = rules.meal && data.meals.includes(rules.meal) ? rules.meal : data.meals[data.meals.length - 1];
    const status = el("p", "hint");
    status.setAttribute("role", "status");
    const preview = button("submit", t.preview, async () => {
      preview.disabled = true;
      status.textContent = t.busy;
      const weekdays = {};
      selects.forEach((s, i) => (weekdays[String(i)] = s.value || null));
      try {
        await hass.callWS({
          type: `${DOMAIN}/plan_rules_save`,
          weekdays,
          use_expiring: expiring.box.checked,
          prefer_seasonal: seasonal.box.checked,
          no_repeat_days: Math.max(0, Math.min(60, parseInt(repeat.value, 10) || 0)),
          ...(meal.value ? { meal: meal.value } : {}),
        });
        const res = await hass.callWS({ type: `${DOMAIN}/plan_fill`, days: 7 });
        this._showPlanFill(res || { days: [], empty: [] });
      } catch (err) {
        status.textContent = (err && err.message) || "?";
        preview.disabled = false;
      }
    }, "plan-fill-preview");
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.cancel, () => this._closeDialog()), preview);
    this._form.replaceChildren(
      el("h2", "", t.fillTitle),
      el("p", "hint", t.fillIntro),
      grid,
      el("p", "hint", t.tagsHint),
      expiring.wrap,
      seasonal.wrap,
      field(t.noRepeat, repeat),
      ...(data.meals && data.meals.length > 1 ? [field(t.meal, meal)] : []),
      status,
      buttons,
    );
    this._submit = null;
    this._overlay.hidden = false;
  };

  proto._showPlanFill = function _showPlanFill(res) {
    const hass = this._hass;
    const t = seasonTexts(hass);
    const list = el("div", "weeklist");
    list.dataset.role = "plan-fill-list";
    const chosen = [];
    for (const day of res.days || []) {
      const card = el("div", "weekday");
      card.dataset.date = day.date;
      const select = el("select");
      select.dataset.f = "fill-choice";
      select.setAttribute("aria-label", dayText(hass, day.date));
      const options = [{ recipe_id: day.recipe_id, title: day.title, ingredients: day.ingredients }, ...(day.alternatives || [])];
      options.forEach((o, i) => {
        const opt = el("option", "", o.title);
        opt.value = String(i);
        select.append(opt);
      });
      const free = el("option", "", t.keepFree);
      free.value = "";
      select.append(free);
      const head = el("div", "head");
      head.append(el("span", "day", dayText(hass, day.date)), ...(day.rule ? [el("span", "src", ruleLabel(t, day.rule))] : []));
      card.append(head, select);
      const notes = [];
      if ((day.uses || []).length) notes.push(t.uses(day.uses.map((u) => u.content).join(", ")));
      if ((day.seasonal || []).length) notes.push(t.seasonal(day.seasonal.join(", ")));
      const sub = el("div", "sub", notes.join(" · "));
      card.append(sub);
      select.addEventListener("change", () => {
        sub.hidden = select.value !== "0";
        accept.textContent = t.accept(chosen.filter((c) => c.select.value !== "").length);
      });
      chosen.push({ day, options, select });
      list.append(card);
    }
    const empty = (res.empty || []).map((e) => el("p", "hint", t.emptyDay(dayText(hass, e.date), ruleLabel(t, e.rule), t.reasons[e.reason] || e.reason)));
    const accept = button("submit", t.accept(chosen.length), async () => {
      accept.disabled = true;
      let planned = 0;
      for (const { day, options, select } of chosen) {
        if (select.value === "") continue;
        const pick = options[Number(select.value)];
        try {
          await hass.callWS({
            type: `${DOMAIN}/plan_add`,
            date: day.date,
            title: pick.title,
            recipe_id: pick.recipe_id,
            ingredients: pick.ingredients || [],
            device_ids: select.value === "0" ? (day.uses || []).map((u) => u.device_id).filter(Boolean) : [],
            ...(day.meal ? { meal: day.meal } : {}),
          });
          planned += 1;
        } catch {
          /* the other days still */
        }
      }
      this._closeDialog();
      if (this.showNotice) this.showNotice(t.accepted(planned));
      if (this.loadPlans) this.loadPlans();
    }, "plan-fill-accept");
    accept.disabled = !chosen.length;
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.back, () => this.openPlanFill(), "plan-fill-back"), accept);
    const parts = [el("h2", "", t.fillTitle)];
    if (!res.recipes && !(res.days || []).length) parts.push(el("p", "note", t.noRecipes));
    parts.push(list, ...empty, buttons);
    this._form.replaceChildren(...parts);
    this._submit = null;
    this._overlay.hidden = false;
  };

  proto._planFillButton = function _planFillButton() {
    return button("", seasonTexts(this._hass).fillButton, () => this.openPlanFill(), "plan-fill");
  };

  // ----- #354: the seasonal calendar -----

  proto.openSeason = async function openSeason(data = null) {
    const hass = this._hass;
    const t = seasonTexts(hass);
    if (!data) {
      try {
        data = (await hass.callWS({ type: `${DOMAIN}/season` })) || { entries: [], now: [] };
      } catch {
        data = { entries: [], now: [] };
      }
    }
    const short = monthNames(hass, "short");
    const long = monthNames(hass, "long");
    const month = Number(data.month) || new Date().getMonth() + 1;
    const arr = (v) => (Array.isArray(v) ? v : []);
    const now = el("p", "lead", t.seasonNow(long[month], arr(data.now).join(", ")));
    now.dataset.role = "season-now";
    const list = el("div", "cardlist");
    list.dataset.role = "season-list";
    for (const entry of arr(data.entries)) {
      const row = el("div", `cardrow${arr(entry.months).includes(month) ? " seasonnow" : ""}`);
      row.dataset.season = entry.id;
      const text = el("span", "name");
      const marks = [entry.changed ? t.seasonChanged : null, entry.builtin ? null : t.seasonOwn].filter(Boolean).join(", ");
      text.append(el("span", "", `${(entry.months || []).includes(month) ? "🌱 " : ""}${entry.name}`), el("span", "sub", `${monthsText(entry.months, short)}${marks ? ` · ${marks}` : ""}`));
      row.append(
        text,
        button("link", t.seasonEdit, () => this._seasonEdit(entry), "season-edit"),
        button("link", t.seasonDelete, async () => this.openSeason(await hass.callWS({ type: `${DOMAIN}/season_delete`, season_id: entry.id })), "season-delete"),
      );
      list.append(row);
    }
    const buttons = el("div", "buttons");
    buttons.append(
      button("link", t.seasonReset, async () => this.openSeason(await hass.callWS({ type: `${DOMAIN}/season_delete`, reset: true })), "season-reset"),
      button("", t.seasonAdd, () => this._seasonEdit(null), "season-add"),
      button("cancel", t.close, () => this._closeDialog()),
    );
    this._form.replaceChildren(el("h2", "", t.seasonTitle), el("p", "hint", t.seasonIntro), now, list, buttons);
    this._submit = null;
    this._overlay.hidden = false;
  };

  proto._seasonEdit = function _seasonEdit(entry) {
    const hass = this._hass;
    const t = seasonTexts(hass);
    const short = monthNames(hass, "short");
    const name = el("input");
    name.type = "text";
    name.maxLength = 40;
    name.value = entry ? entry.name : "";
    name.dataset.f = "season-name";
    const months = new Set(entry ? entry.months : []);
    const chips = el("div", "chips months");
    chips.dataset.role = "season-months";
    for (let m = 1; m <= 12; m += 1) {
      const chip = button(`chip${months.has(m) ? " active" : ""}`, short[m], () => {
        if (months.has(m)) months.delete(m);
        else months.add(m);
        chip.classList.toggle("active", months.has(m));
        chip.setAttribute("aria-pressed", String(months.has(m)));
      });
      chip.dataset.month = String(m);
      chip.setAttribute("aria-pressed", String(months.has(m)));
      chips.append(chip);
    }
    const status = el("p", "hint");
    status.setAttribute("role", "status");
    const save = button("submit", t.seasonSave, async () => {
      if (!name.value.trim()) {
        name.focus();
        return;
      }
      if (!months.size) {
        status.textContent = t.needMonths;
        return;
      }
      const msg = { type: `${DOMAIN}/season_save`, name: name.value.trim(), months: [...months].sort((a, b) => a - b) };
      if (entry) msg.season_id = entry.id;
      try {
        await hass.callWS(msg);
      } catch (err) {
        status.textContent = (err && err.message) || "?";
        return;
      }
      this.openSeason();
    }, "season-save");
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.cancel, () => this.openSeason()), save);
    this._form.replaceChildren(el("h2", "", entry ? entry.name : t.seasonAdd), field(t.seasonName, name), chips, status, buttons);
    this._submit = null;
    this._overlay.hidden = false;
  };
}
