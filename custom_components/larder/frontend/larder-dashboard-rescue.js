/**
 * Larder dashboard (7.12, Block 97): rescue rate and the nutrition of the week plan.
 *
 * #383 in the statistics: the rescue rate of this month (eaten vs. thrown away) with the months before, the streak
 * (*12 days nothing thrown away*) and the household's milestones (no ranking between people). #384 below the week
 * plan: energy and protein per portion of the planned dishes, the share of vegetables, meat and fish days and hints.
 * Orientation, not a diet tracker. `installRescue` attaches the methods.
 */

const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    title: "🛟 Rettungsquote",
    rate: (month, r) => `${month}: ${r} % verbraucht statt weggeworfen`,
    counts: (e, t) => `${e} gegessen, ${t} weggeworfen`,
    none: "Diesen Monat gibt es noch nichts zu zählen.",
    streak: (n) => (n ? `🔥 Seit ${n} Tag${n === 1 ? "" : "en"} nichts weggeworfen` : "🔥 Heute wurde etwas weggeworfen – die Serie beginnt neu"),
    best: (n) => `Rekord: ${n} Tage`,
    months: "Die Monate davor",
    milestones: "🏅 Meilensteine",
    newOne: "neu",
    next: (label, n) => `Als Nächstes: ${label} (noch ${n})`,
    hint: "Für den ganzen Haushalt – keine Rangliste. Abschalten: Einstellungen → Benachrichtigungen → Meilensteine.",
    weekTitle: "🥗 Die Woche im Überblick",
    perPortion: (k, p) => `Pro Portion zusammen: ${k} kcal, ${p} g Eiweiß`,
    avg: (k, p) => `im Schnitt ${k} kcal und ${p} g Eiweiß pro Gericht`,
    incomplete: (n, all) => `unvollständig: Nährwerte für ${n} von ${all} Gerichten`,
    noNutrition: "Für die geplanten Gerichte kennt Larder noch keine Nährwerte (sie kommen von den Produkten im Vorrat).",
    veg: (p) => `🥦 Gemüse und Obst: ${p} % der Zutaten`,
    days: (m, f, v) => `🥩 ${m} Fleisch- · 🐟 ${f} Fisch- · 🥗 ${v} vegetarische Tage`,
    note: "Zur Orientierung – kein Ernährungs-Tracker.",
  },
  en: {
    title: "🛟 Rescue rate",
    rate: (month, r) => `${month}: ${r} % used up instead of thrown away`,
    counts: (e, t) => `${e} eaten, ${t} thrown away`,
    none: "There is nothing to count this month yet.",
    streak: (n) => (n ? `🔥 Nothing thrown away for ${n} day${n === 1 ? "" : "s"}` : "🔥 Something was thrown away today – the streak starts again"),
    best: (n) => `Record: ${n} days`,
    months: "The months before",
    milestones: "🏅 Milestones",
    newOne: "new",
    next: (label, n) => `Next: ${label} (${n} to go)`,
    hint: "For the whole household – no ranking. Switch off: Settings → Notifications → Milestones.",
    weekTitle: "🥗 The week at a glance",
    perPortion: (k, p) => `Per portion together: ${k} kcal, ${p} g protein`,
    avg: (k, p) => `on average ${k} kcal and ${p} g protein per dish`,
    incomplete: (n, all) => `incomplete: nutrition for ${n} of ${all} dishes`,
    noNutrition: "Larder does not know the nutrition of the planned dishes yet (it comes from the products in stock).",
    veg: (p) => `🥦 Vegetables and fruit: ${p} % of the ingredients`,
    days: (m, f, v) => `🥩 ${m} meat · 🐟 ${f} fish · 🥗 ${v} vegetarian days`,
    note: "For orientation – not a diet tracker.",
  },
  fr: {
    title: "🛟 Taux de sauvetage",
    rate: (month, r) => `${month} : ${r} % consommés au lieu d'être jetés`,
    counts: (e, t) => `${e} mangés, ${t} jetés`,
    none: "Il n'y a encore rien à compter ce mois-ci.",
    streak: (n) => (n ? `🔥 Rien jeté depuis ${n} jour${n === 1 ? "" : "s"}` : "🔥 Quelque chose a été jeté aujourd'hui – la série recommence"),
    best: (n) => `Record : ${n} jours`,
    months: "Les mois précédents",
    milestones: "🏅 Étapes",
    newOne: "nouveau",
    next: (label, n) => `Prochaine : ${label} (encore ${n})`,
    hint: "Pour tout le foyer – sans classement. Désactiver : Paramètres → Notifications → Étapes.",
    weekTitle: "🥗 La semaine en un coup d'œil",
    perPortion: (k, p) => `Par portion au total : ${k} kcal, ${p} g de protéines`,
    avg: (k, p) => `en moyenne ${k} kcal et ${p} g de protéines par plat`,
    incomplete: (n, all) => `incomplet : valeurs pour ${n} plats sur ${all}`,
    noNutrition: "Larder ne connaît pas encore les valeurs nutritionnelles des plats prévus (elles viennent des produits en stock).",
    veg: (p) => `🥦 Légumes et fruits : ${p} % des ingrédients`,
    days: (m, f, v) => `🥩 ${m} jours viande · 🐟 ${f} poisson · 🥗 ${v} végétariens`,
    note: "À titre indicatif – pas un suivi diététique.",
  },
  nl: {
    title: "🛟 Reddingspercentage",
    rate: (month, r) => `${month}: ${r} % opgebruikt in plaats van weggegooid`,
    counts: (e, t) => `${e} opgegeten, ${t} weggegooid`,
    none: "Deze maand is er nog niets te tellen.",
    streak: (n) => (n ? `🔥 Al ${n} dag${n === 1 ? "" : "en"} niets weggegooid` : "🔥 Vandaag is er iets weggegooid – de reeks begint opnieuw"),
    best: (n) => `Record: ${n} dagen`,
    months: "De maanden ervoor",
    milestones: "🏅 Mijlpalen",
    newOne: "nieuw",
    next: (label, n) => `Volgende: ${label} (nog ${n})`,
    hint: "Voor het hele huishouden – geen ranglijst. Uitzetten: Instellingen → Meldingen → Mijlpalen.",
    weekTitle: "🥗 De week in één oogopslag",
    perPortion: (k, p) => `Per portie samen: ${k} kcal, ${p} g eiwit`,
    avg: (k, p) => `gemiddeld ${k} kcal en ${p} g eiwit per gerecht`,
    incomplete: (n, all) => `onvolledig: voedingswaarden voor ${n} van ${all} gerechten`,
    noNutrition: "Larder kent de voedingswaarden van de geplande gerechten nog niet (ze komen van de producten in voorraad).",
    veg: (p) => `🥦 Groente en fruit: ${p} % van de ingrediënten`,
    days: (m, f, v) => `🥩 ${m} vlees- · 🐟 ${f} vis- · 🥗 ${v} vegetarische dagen`,
    note: "Ter oriëntatie – geen voedingstracker.",
  },
};

export function rescueTexts(hass) {
  return pickLang(TEXT, hass);
}

export function installRescue(Dashboard, { el, DOMAIN }) {
  const proto = Dashboard.prototype;
  const monthName = (self, month) => {
    const [y, m] = String(month).split("-").map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString(self._lang ? self._lang() : "de", { month: "long" });
  };
  const num = (self, value) => String(value).replace(".", /^(de|fr|nl)/.test(self._lang ? self._lang() : "de") ? "," : ".");

  /** #383: rate, streak and milestones (from `rescue` of larder/statistics). */
  proto.rescueBox = function rescueBox(rescue) {
    if (!rescue || !rescue.month) return null;
    const t = rescueTexts(this._hass);
    const card = el("section", "stat rescuerate");
    card.dataset.role = "rescue-rate";
    card.append(el("h3", "", t.title));
    const month = rescue.month;
    if (month.rate === null || month.rate === undefined) card.append(el("p", "note", t.none));
    else {
      card.append(el("p", `lead ${month.rate >= 80 ? "eaten" : ""}`, t.rate(monthName(this, month.month), month.rate)));
      card.append(el("p", "sub", t.counts(month.eaten, month.thrown)));
    }
    if (rescue.streak && rescue.streak.ever_thrown) {
      const line = el("p", "streak", t.streak(rescue.streak.days));
      line.dataset.role = "rescue-streak";
      if (rescue.streak.best > rescue.streak.days) line.append(el("span", "sub", ` · ${t.best(rescue.streak.best)}`));
      card.append(line);
    }
    const before = (rescue.months || []).slice(1).filter((m) => m.rate !== null && m.rate !== undefined);
    if (before.length) {
      const list = el("ul", "rescuemonths");
      list.setAttribute("aria-label", t.months);
      for (const m of before) list.append(el("li", "", `${monthName(this, m.month)}: ${m.rate} %`));
      card.append(list);
    }
    if (rescue.milestones && (rescue.milestones.length || rescue.next_milestone)) {
      const fresh = new Set((rescue.new_milestones || []).map((m) => m.id));
      card.append(el("h4", "", t.milestones));
      const list = el("ul", "milestones");
      list.dataset.role = "milestones";
      for (const m of rescue.milestones) {
        const li = el("li", fresh.has(m.id) ? "new" : "", m.label);
        if (fresh.has(m.id)) li.append(el("span", "badge", t.newOne));
        list.append(li);
      }
      card.append(list);
      if (rescue.next_milestone) card.append(el("p", "sub", t.next(rescue.next_milestone.label, rescue.next_milestone.missing)));
      card.append(el("p", "note", t.hint));
    }
    return card;
  };

  /** #384: loaded together with the week plan. */
  proto.loadWeekNutrition = async function loadWeekNutrition() {
    const hass = this._hass;
    if (!hass || !hass.callWS) return;
    try {
      this._weekNutrition = await hass.callWS({ type: `${DOMAIN}/plan_nutrition` });
    } catch {
      this._weekNutrition = null;
    }
    this._sig = "";
    this._update();
  };

  proto.weekNutritionBox = function weekNutritionBox() {
    const w = this._weekNutrition;
    if (!w || !w.dishes) return null;
    const t = rescueTexts(this._hass);
    const box = el("div", "weeknutrition");
    box.dataset.role = "week-nutrition";
    box.append(el("h4", "", t.weekTitle));
    if (w.with_nutrition) {
      box.append(el("p", "", t.perPortion(w.kcal, num(this, w.protein))));
      box.append(el("p", "sub", t.avg(w.kcal_avg, num(this, w.protein_avg))));
      if (!w.complete) box.append(el("p", "sub incomplete", t.incomplete(w.with_nutrition, w.dishes)));
    } else box.append(el("p", "sub", t.noNutrition));
    if (w.veg_share !== null && w.veg_share !== undefined) box.append(el("p", "", t.veg(w.veg_share)));
    box.append(el("p", "", t.days(w.meat_days, w.fish_days, w.veggie_days)));
    if ((w.hints || []).length) {
      const hints = el("ul", "hints");
      hints.dataset.role = "week-nutrition-hints";
      for (const h of w.hints) hints.append(el("li", "", `💡 ${h}`));
      box.append(hints);
    }
    box.append(el("p", "note", t.note));
    return box;
  };
}
