/**
 * Larder dashboard (6.17, Block 67): balance and goals.
 *
 * In the statistics: rescued (#288), the goal of the month (#287), trends per category (#289) and the year
 * review (#286, period "Year"); on the start page one line with the month against the goal.
 * `installBalance` attaches the methods to the dashboard class.
 */

/** Texts in the user's language; French and Dutch fall back to English for anything missing. */
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    period: "Jahresrückblick",
    rescued: "gerettet",
    rescuedValue: (v) => `ca. ${v} gerettet – rechtzeitig gegessen oder eingefroren`,
    rescuedHint: "Gerettet: in den letzten Tagen vor dem Datum gegessen, gekocht oder eingefroren.",
    goalTitle: "🎯 Ziel",
    budgetLine: (spent, amount, p) => `💶 Budget: ${spent} von ${amount} (${p} %)`,
    spendTitle: (month) => `💶 Eingekauft im ${month}`,
    spendFood: "Lebensmittel",
    spendHousehold: "Haushalt",
    spendTotal: "zusammen",
    spendBefore: (v) => `Vormonat bis zum gleichen Tag: ${v}`,
    spendBeforeAll: (v) => `Vormonat gesamt: ${v}`,
    spendUnpriced: (n) => `${n} ${n === 1 ? "Eintrag" : "Einträge"} ohne Preis nicht mitgezählt.`,
    spendEstimated: "Zum Teil mit Durchschnittspreisen aus Open Prices.",
    spendHint: "Wert dessen, was in den Vorrat kam. Genuss / Hobby, Hausapotheke und Gutscheine zählen nicht mit.",
    spendWas: (v) => `Vormonat ${v}`,
    spendNone: "Diesen Monat kam noch nichts mit Preis in den Vorrat.",
    goalLine: (month, p, g, reached) => `🎯 ${month}: ${p} % weggeworfen – ${reached ? "Ziel erreicht" : `Ziel: unter ${g} %`}`,
    trendsTitle: "📈 Trends pro Kategorie",
    trendsHint: "Weggeworfen in den letzten 3 Monaten, verglichen mit den 3 davor.",
    trend: { up: "↑ mehr", down: "↓ weniger", same: "→ gleich" },
    trendLine: (n, before, share) => `${n}× weggeworfen (vorher ${before}×)${share !== null && share !== undefined ? ` · ${share} %` : ""}`,
    yearTitle: (y) => `📅 Jahresrückblick ${y}`,
    yearPick: "Jahr",
    yearEaten: "gegessen",
    yearThrown: "weggeworfen",
    yearWaste: (w, b) => `Weggeworfen: ${w} %${b !== null && b !== undefined ? ` (Vorjahr ${b} %)` : ""}`,
    yearBefore: (y, e, t) => `${y}: ${e} gegessen, ${t} weggeworfen`,
    yearTopEaten: "Am meisten gegessen",
    yearTopThrown: "Am häufigsten weggeworfen",
    yearNone: "In diesem Jahr wurde noch nichts gegessen oder weggeworfen.",
    yearFailed: "Der Jahresrückblick konnte nicht geladen werden.",
    printShort: "Drucken",
    printTitle: "🖨 Wochenplan drucken",
    printIntro: "Die nächsten 7 Tage als Tabelle zum Ausdrucken (A4 quer). Die Seite öffnet sich im Browser – dort Drucken oder als PDF sichern.",
    printShopping: "Einkaufsliste der Woche mitdrucken",
    printOpen: "📄 Druckansicht öffnen",
    printFailed: "Die Druckansicht konnte nicht erstellt werden.",
    close: "Schließen",
  },
  en: {
    period: "Year review",
    rescued: "rescued",
    rescuedValue: (v) => `about ${v} rescued – eaten or frozen in time`,
    rescuedHint: "Rescued: eaten, cooked or frozen in the last days before the date.",
    goalTitle: "🎯 Goal",
    budgetLine: (spent, amount, p) => `💶 Budget: ${spent} of ${amount} (${p} %)`,
    spendTitle: (month) => `💶 Bought in ${month}`,
    spendFood: "food",
    spendHousehold: "household",
    spendTotal: "together",
    spendBefore: (v) => `Previous month up to the same day: ${v}`,
    spendBeforeAll: (v) => `Whole previous month: ${v}`,
    spendUnpriced: (n) => `${n} ${n === 1 ? "entry" : "entries"} without a price not counted.`,
    spendEstimated: "Partly with average prices from Open Prices.",
    spendHint: "Value of what came into stock. Genuss / Hobby, medicine and vouchers are not counted.",
    spendWas: (v) => `previous month ${v}`,
    spendNone: "Nothing with a price came into stock this month yet.",
    goalLine: (month, p, g, reached) => `🎯 ${month}: ${p} % thrown away – ${reached ? "goal reached" : `goal: below ${g} %`}`,
    trendsTitle: "📈 Trends per category",
    trendsHint: "Thrown away in the last 3 months, compared with the 3 before.",
    trend: { up: "↑ more", down: "↓ less", same: "→ same" },
    trendLine: (n, before, share) => `${n}× thrown away (before ${before}×)${share !== null && share !== undefined ? ` · ${share} %` : ""}`,
    yearTitle: (y) => `📅 Year review ${y}`,
    yearPick: "Year",
    yearEaten: "eaten",
    yearThrown: "thrown away",
    yearWaste: (w, b) => `Thrown away: ${w} %${b !== null && b !== undefined ? ` (year before ${b} %)` : ""}`,
    yearBefore: (y, e, t) => `${y}: ${e} eaten, ${t} thrown away`,
    yearTopEaten: "Eaten most",
    yearTopThrown: "Thrown away most",
    yearNone: "Nothing was eaten or thrown away in this year yet.",
    yearFailed: "The year review could not be loaded.",
    printShort: "Print",
    printTitle: "🖨 Print the meal plan",
    printIntro: "The next 7 days as a table to print (A4 landscape). The page opens in the browser – print it or save it as a PDF there.",
    printShopping: "Also print the shopping list of the week",
    printOpen: "📄 Open the print view",
    printFailed: "The print view could not be created.",
    close: "Close",
  },
  fr: {
    period: "Bilan de l'année",
    rescued: "sauvés",
    rescuedValue: (v) => `environ ${v} sauvés – mangés ou congelés à temps`,
    rescuedHint: "Sauvé : mangé, cuisiné ou congelé dans les derniers jours avant la date.",
    goalTitle: "🎯 Objectif",
    budgetLine: (spent, amount, p) => `💶 Budget : ${spent} sur ${amount} (${p} %)`,
    spendTitle: (month) => `💶 Achats en ${month}`,
    spendFood: "alimentation",
    spendHousehold: "maison",
    spendTotal: "au total",
    spendBefore: (v) => `Mois précédent jusqu'au même jour : ${v}`,
    spendBeforeAll: (v) => `Mois précédent entier : ${v}`,
    spendUnpriced: (n) => `${n} ${n === 1 ? "entrée" : "entrées"} sans prix non comptées.`,
    spendEstimated: "En partie avec des prix moyens d'Open Prices.",
    spendHint: "Valeur de ce qui est entré en stock. Genuss / Hobby, pharmacie et bons ne comptent pas.",
    spendWas: (v) => `mois précédent ${v}`,
    spendNone: "Rien avec un prix n'est encore entré en stock ce mois-ci.",
    goalLine: (month, p, g, reached) => `🎯 ${month} : ${p} % jetés – ${reached ? "objectif atteint" : `objectif : moins de ${g} %`}`,
    trendsTitle: "📈 Tendances par catégorie",
    trendsHint: "Jeté ces 3 derniers mois, comparé aux 3 précédents.",
    trend: { up: "↑ plus", down: "↓ moins", same: "→ pareil" },
    trendLine: (n, before, share) => `${n}× jeté (avant ${before}×)${share !== null && share !== undefined ? ` · ${share} %` : ""}`,
    yearTitle: (y) => `📅 Bilan de l'année ${y}`,
    yearPick: "Année",
    yearEaten: "mangés",
    yearThrown: "jetés",
    yearWaste: (w, b) => `Jeté : ${w} %${b !== null && b !== undefined ? ` (année précédente ${b} %)` : ""}`,
    yearBefore: (y, e, t) => `${y} : ${e} mangés, ${t} jetés`,
    yearTopEaten: "Le plus mangé",
    yearTopThrown: "Le plus jeté",
    yearNone: "Rien n'a encore été mangé ou jeté cette année.",
    yearFailed: "Le bilan de l'année n'a pas pu être chargé.",
    printShort: "Imprimer",
    printTitle: "🖨 Imprimer le menu",
    printIntro: "Les 7 prochains jours en tableau à imprimer (A4 paysage). La page s'ouvre dans le navigateur – imprime-la ou enregistre-la en PDF.",
    printShopping: "Imprimer aussi la liste de courses de la semaine",
    printOpen: "📄 Ouvrir la vue d'impression",
    printFailed: "La vue d'impression n'a pas pu être créée.",
    close: "Fermer",
  },
  nl: {
    period: "Jaaroverzicht",
    rescued: "gered",
    rescuedValue: (v) => `ongeveer ${v} gered – op tijd gegeten of ingevroren`,
    rescuedHint: "Gered: in de laatste dagen voor de datum gegeten, gekookt of ingevroren.",
    goalTitle: "🎯 Doel",
    budgetLine: (spent, amount, p) => `💶 Budget: ${spent} van ${amount} (${p} %)`,
    spendTitle: (month) => `💶 Gekocht in ${month}`,
    spendFood: "eten",
    spendHousehold: "huishouden",
    spendTotal: "samen",
    spendBefore: (v) => `Vorige maand tot dezelfde dag: ${v}`,
    spendBeforeAll: (v) => `Hele vorige maand: ${v}`,
    spendUnpriced: (n) => `${n} ${n === 1 ? "regel" : "regels"} zonder prijs niet meegeteld.`,
    spendEstimated: "Deels met gemiddelde prijzen van Open Prices.",
    spendHint: "Waarde van wat in voorraad kwam. Genuss / Hobby, medicijnen en bonnen tellen niet mee.",
    spendWas: (v) => `vorige maand ${v}`,
    spendNone: "Deze maand kwam nog niets met een prijs in voorraad.",
    goalLine: (month, p, g, reached) => `🎯 ${month}: ${p} % weggegooid – ${reached ? "doel gehaald" : `doel: onder ${g} %`}`,
    trendsTitle: "📈 Trends per categorie",
    trendsHint: "Weggegooid in de laatste 3 maanden, vergeleken met de 3 daarvoor.",
    trend: { up: "↑ meer", down: "↓ minder", same: "→ gelijk" },
    trendLine: (n, before, share) => `${n}× weggegooid (eerder ${before}×)${share !== null && share !== undefined ? ` · ${share} %` : ""}`,
    yearTitle: (y) => `📅 Jaaroverzicht ${y}`,
    yearPick: "Jaar",
    yearEaten: "opgegeten",
    yearThrown: "weggegooid",
    yearWaste: (w, b) => `Weggegooid: ${w} %${b !== null && b !== undefined ? ` (vorig jaar ${b} %)` : ""}`,
    yearBefore: (y, e, t) => `${y}: ${e} opgegeten, ${t} weggegooid`,
    yearTopEaten: "Meest gegeten",
    yearTopThrown: "Meest weggegooid",
    yearNone: "Dit jaar is nog niets opgegeten of weggegooid.",
    yearFailed: "Het jaaroverzicht kon niet worden geladen.",
    printShort: "Afdrukken",
    printTitle: "🖨 Weekmenu afdrukken",
    printIntro: "De komende 7 dagen als tabel om af te drukken (A4 liggend). De pagina opent in de browser – druk haar daar af of bewaar als pdf.",
    printShopping: "Ook de boodschappenlijst van de week afdrukken",
    printOpen: "📄 Afdrukweergave openen",
    printFailed: "De afdrukweergave kon niet worden gemaakt.",
    close: "Sluiten",
  },
};

export function balanceTexts(hass) {
  return pickLang(TEXT, hass);
}

export function installBalance(Dashboard, { el, DOMAIN, money, sectionNames }) {
  const proto = Dashboard.prototype;
  const comma = (hass) => /^(de|fr|nl)/.test(String((hass && hass.language) || "").toLowerCase());
  const section = (title, role, ...children) => {
    const card = el("section", "stat");
    card.dataset.role = role;
    if (title) card.append(el("h3", "", title));
    card.append(...children);
    return card;
  };

  /** Rescued, goal and trends for the statistics of a period (`st` from larder/statistics). */
  proto.balanceBoxes = function balanceBoxes(st, t) {
    const bt = balanceTexts(this._hass);
    const prices = !this.feature || this.feature("prices");
    const out = [];
    const rate = this.rescueBox ? this.rescueBox(st.rescue) : null; // 7.12 (#383)
    if (rate) out.push(rate);
    if (st.rescued) {
      const lines = [el("p", "lead", `🛟 ${st.rescued} ${bt.rescued}`)];
      if (prices && st.rescued_value) lines.push(el("p", "note priceinfo", bt.rescuedValue(money(st.rescued_value, comma(this._hass)))));
      lines.push(el("p", "note", bt.rescuedHint));
      out.push(section("", "rescued", ...lines));
    }
    const goal = st.goal;
    if (goal && goal.percent !== null && goal.percent !== undefined) {
      const [y, m] = goal.month.split("-").map(Number);
      const name = new Date(y, m - 1, 1).toLocaleDateString(this._lang(), { month: "long" });
      const line = el("p", `lead ${goal.reached ? "eaten" : "expired"}`, bt.goalLine(name, goal.percent, goal.goal, goal.reached));
      out.push(section(bt.goalTitle, "goal", line));
    }
    if (st.trends && st.trends.length) {
      const list = el("ol", "rank trends");
      for (const c of st.trends) {
        const li = el("li");
        li.dataset.category = c.category;
        li.append(
          el("span", "name", (t.categories && t.categories[c.category]) || c.category),
          el("span", `count trend-${c.trend}`, bt.trend[c.trend] || ""),
          el("span", "sub", bt.trendLine(c.thrown, c.before, c.share)),
          el("span", "sub tip", c.tip || ""),
        );
        list.append(li);
      }
      out.push(section(bt.trendsTitle, "trends", list, el("p", "note", bt.trendsHint)));
    }
    return out;
  };

  // ----- 7.19: spending and the monthly budget (#336, #114) -----

  /** For the line on the start page; the statistics bring their own. */
  proto.loadSpending = async function loadSpending() {
    const hass = this._hass;
    if (!hass || !hass.callWS || (this.feature && !this.feature("prices"))) return;
    try {
      this._spending = await hass.callWS({ type: `${DOMAIN}/spending`, months: 2 });
    } catch {
      this._spending = null;
    }
    this._sig = "";
    this._update();
  };

  proto.budgetLine = function budgetLine(spending = this._spending) {
    const b = spending && spending.budget;
    if (!b || (this.feature && !this.feature("prices"))) return null;
    const line = el("p", `goalline priceinfo ${b.level === "ok" ? "ok" : "miss"}`, balanceTexts(this._hass).budgetLine(this._euro(b.spent), this._euro(b.amount), b.percent) + this.budgetLeftShort(b)); // 7.61 (#515)
    line.dataset.role = "budget-line";
    return line;
  };

  /** "Bought in December": food, household, per section next to the previous month, the months as bars. */
  proto.spendingBox = function spendingBox(sp) {
    if (!sp || !sp.months || (this.feature && !this.feature("prices")) || !sp.months.some((m) => m.total || m.unpriced)) return null;
    const bt = balanceTexts(this._hass);
    const euro = (v) => this._euro(v);
    const lang = this._lang();
    const day = (key) => {
      const [y, m] = key.split("-").map(Number);
      return new Date(y, m - 1, 1);
    };
    const parts = [];
    if (sp.month.total) {
      const figs = el("div", "figs");
      const fig = (value, label) => {
        const f = el("div", "fig");
        f.append(el("span", "num", euro(value)), el("span", "lbl", label));
        figs.append(f);
      };
      fig(sp.month.food, bt.spendFood);
      if (sp.month.household) {
        fig(sp.month.household, bt.spendHousehold);
        fig(sp.month.total, bt.spendTotal);
      }
      parts.push(figs);
    } else parts.push(el("p", "note", bt.spendNone));
    const budget = this.budgetLine(sp);
    if (budget) parts.push(budget);
    if (sp.previous.total) parts.push(el("p", "note", `${bt.spendBefore(euro(sp.previous_same_day))} · ${bt.spendBeforeAll(euro(sp.previous.total))}`));
    if (sp.sections.length) {
      const names = sectionNames(this._hass);
      const list = el("ol", "rank");
      list.dataset.role = "spending-sections";
      for (const s of sp.sections.slice(0, 8)) {
        const li = el("li");
        li.append(el("span", "name", names[s.section] || s.section), el("span", "count", [euro(s.value), s.before ? bt.spendWas(euro(s.before)) : ""].filter(Boolean).join(" · ")));
        list.append(li);
      }
      parts.push(list);
    }
    if (sp.months.filter((m) => m.total).length > 1) {
      const max = Math.max(...sp.months.map((m) => m.total));
      const chart = el("div", "months");
      for (const m of sp.months) {
        const col = el("div", "month");
        const stack = el("div", "stack");
        const seg = el("div", "seg spent");
        seg.style.height = `${(100 * m.total) / max}%`;
        stack.append(seg);
        stack.title = euro(m.total);
        col.append(stack, el("span", "lbl", day(m.month).toLocaleDateString(lang, { month: "short" })));
        chart.append(col);
      }
      parts.push(chart);
    }
    if (sp.month.unpriced) parts.push(el("p", "note", bt.spendUnpriced(sp.month.unpriced)));
    if (sp.estimated) parts.push(el("p", "note", bt.spendEstimated));
    parts.push(el("p", "note", bt.spendHint));
    const box = section(bt.spendTitle(day(sp.month.month).toLocaleDateString(lang, { month: "long" })), "spending", ...parts);
    box.classList.add("priceinfo");
    return box;
  };

  /** One line for the start page: the month so far against the goal (from the monthly report). */
  proto.goalLine = function goalLine() {
    const r = this._month;
    if (!r || !r.goal || r.waste_percent === null || r.waste_percent === undefined) return null;
    const bt = balanceTexts(this._hass);
    const name = String(r.label || "").split(" ")[0];
    const line = el("p", `goalline ${r.goal_reached ? "ok" : "miss"}`, bt.goalLine(name, r.waste_percent, r.goal, !!r.goal_reached));
    line.dataset.role = "goal-line";
    return line;
  };

  /** 6.17 (#295): a signed link to the print view of the week (a real link also works in the app). */
  proto.openWeekPrint = function openWeekPrint() {
    const hass = this._hass;
    const bt = balanceTexts(hass);
    const box = el("label", "check");
    const shopping = el("input");
    shopping.type = "checkbox";
    shopping.dataset.f = "print-shopping";
    shopping.checked = !!(this._opts && this._opts.printShopping);
    box.append(shopping, el("span", "", bt.printShopping));
    const status = el("p", "hint");
    const link = el("a", "pdf", bt.printOpen);
    link.target = "_blank";
    link.rel = "noopener";
    link.dataset.role = "print-open";
    link.hidden = true;
    link.addEventListener("click", () => setTimeout(() => this._closeDialog(), 0));
    const refresh = async () => {
      if (this._opts) this._opts.printShopping = shopping.checked;
      link.hidden = true;
      try {
        const path = `/api/${DOMAIN}/week_plan.html?days=7${shopping.checked ? "&shopping=1" : ""}`;
        const signed = await hass.callWS({ type: "auth/sign_path", path, expires: 300 });
        link.href = hass.hassUrl ? hass.hassUrl(signed.path) : signed.path;
        link.hidden = false;
        status.textContent = "";
      } catch {
        status.textContent = bt.printFailed;
      }
    };
    shopping.addEventListener("change", refresh);
    const close = el("button", "cancel", bt.close);
    close.type = "button";
    close.addEventListener("click", () => this._closeDialog());
    const buttons = el("div", "buttons");
    buttons.append(close);
    this._form.replaceChildren(el("h2", "", bt.printTitle), el("p", "hint", bt.printIntro), box, link, status, buttons);
    this._submit = null;
    this._overlay.hidden = false;
    return refresh();
  };

  proto.loadYear = async function loadYear(year = null) {
    const hass = this._hass;
    try {
      this._year = await hass.callWS({ type: `${DOMAIN}/year_review`, ...(year ? { year } : {}) });
    } catch {
      this._year = { error: true };
    }
    this._sig = "";
    this._update();
  };

  /** The year review in the statistics (period "Year"). */
  proto.renderYear = function renderYear(frag, t) {
    const bt = balanceTexts(this._hass);
    const r = this._year;
    if (!r) return;
    if (r.error) {
      frag.append(el("p", "note", bt.yearFailed));
      return;
    }
    const now = new Date().getFullYear();
    const pick = this._select(
      [now, now - 1, now - 2].map((y) => [String(y), String(y)]),
      String(r.year),
      (value) => this.loadYear(Number(value)),
      bt.yearPick,
    );
    pick.dataset.role = "year-pick";
    const bar = el("div", "bar");
    bar.append(pick);
    frag.append(bar);
    if (r.empty) {
      frag.append(el("p", "note", bt.yearNone));
      return;
    }
    const prices = !this.feature || this.feature("prices");
    const de = comma(this._hass);
    const figure = (value, label, cls, sub) => {
      const f = el("div", `fig ${cls}`.trim());
      f.append(el("span", "num", String(value)), el("span", "lbl", label));
      if (sub && prices) f.append(el("span", "lbl priceinfo", sub));
      return f;
    };
    const figs = el("div", "figs");
    figs.append(
      figure(r.eaten, bt.yearEaten, "eaten"),
      figure(r.rescued, bt.rescued, "", r.rescued_value ? money(r.rescued_value, de) : null),
      figure(r.thrown, bt.yearThrown, r.thrown ? "expired" : "", r.thrown_value ? money(r.thrown_value, de) : null),
    );
    const parts = [figs];
    if (r.waste_percent !== null && r.waste_percent !== undefined) parts.push(el("p", "lead", bt.yearWaste(r.waste_percent, r.previous && r.previous.waste_percent)));
    if (r.previous && (r.previous.eaten || r.previous.thrown)) parts.push(el("p", "note", bt.yearBefore(r.previous.year, r.previous.eaten, r.previous.thrown)));
    frag.append(section(bt.yearTitle(r.year), "year", ...parts));
    for (const [title, items, role] of [[bt.yearTopEaten, r.top_eaten, "year-top-eaten"], [bt.yearTopThrown, r.top_thrown, "year-top-thrown"]]) {
      if (!items || !items.length) continue;
      const list = el("ol", "rank");
      list.dataset.role = role;
      for (const item of items) {
        const li = el("li");
        li.append(el("span", "name", item.content), el("span", "count", `${item.count}×`));
        list.append(li);
      }
      frag.append(section(title, `${role}-box`, list));
    }
  };
}
