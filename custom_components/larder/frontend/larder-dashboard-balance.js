/**
 * Larder dashboard (6.17, Block 67): balance and goals.
 *
 * In the statistics: rescued (#288), the goal of the month (#287), trends per category (#289) and the year
 * review (#286, period "Year"); on the start page one line with the month against the goal.
 * `installBalance` attaches the methods to the dashboard class.
 */

/** Texts in the user's language; French and Dutch fall back to English for anything missing. */
const LANG_CACHE = new WeakMap();
function pickLang(table, hass) {
  const lang = String((hass && hass.language) || "en").toLowerCase().slice(0, 2);
  if (lang === "en" || !table[lang]) return table.en;
  if (lang === "de") return table.de;
  let byLang = LANG_CACHE.get(table);
  if (!byLang) LANG_CACHE.set(table, (byLang = {}));
  return byLang[lang] || (byLang[lang] = { ...table.en, ...table[lang] });
}

const TEXT = {
  de: {
    period: "Jahresrückblick",
    rescued: "gerettet",
    rescuedValue: (v) => `ca. ${v} gerettet – rechtzeitig gegessen oder eingefroren`,
    rescuedHint: "Gerettet: in den letzten Tagen vor dem Datum gegessen, gekocht oder eingefroren.",
    goalTitle: "🎯 Ziel",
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

export function installBalance(Dashboard, { el, DOMAIN, money }) {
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
