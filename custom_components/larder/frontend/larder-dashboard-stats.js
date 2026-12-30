/**
 * 7.28 (#481): statistics – split off from larder-dashboard.js, unchanged.
 */
const { addMethods } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);

export function installStats(Dashboard, deps) {
  const { DOMAIN, balanceTexts, el, petTexts, petsOn, seasonTexts } = deps;
  addMethods(Dashboard, class {
  // ----- Statistik -----

  /** Household items: use and spending per month (#82). */
  async loadHouseholdStats(side = this._opts.scope) {
    const hass = this._hass;
    if (!hass || !hass.callWS) return;
    try {
      this._hhStats = await hass.callWS({ type: `${DOMAIN}/household_statistics`, ...(petsOn() ? { pets: side === "pets" } : {}) });
    } catch {
      this._hhStats = { error: true };
    }
    this._sig = "";
    this._update();
  }

  async loadStats() {
    const hass = this._hass;
    if (!hass || !hass.callWS) return;
    if (["household", "pets"].includes(this._opts.scope)) this.loadHouseholdStats();
    const days = this._statsDays === undefined ? 90 : this._statsDays;
    this._statsDays = days;
    if (days === "year") {
      this.loadYear(); // 6.17 (#286)
      return;
    }
    this.loadPriceOverview(); // 7.41 (#495): comes by itself, the rest does not wait
    try {
      this._stats = await hass.callWS({ type: `${DOMAIN}/statistics`, ...(days ? { days } : {}) });
    } catch {
      this._stats = null;
    }
    this._update();
  }

  _renderStats(t) {
    const frag = document.createDocumentFragment();
    frag.append(this._scopeSwitch(t));
    if (["household", "pets"].includes(this._opts.scope)) {
      this._renderHouseholdStats(t, frag);
      return;
    }
    if (this._opts.scope === "pharmacy" || this._opts.scope === "voucher") {
      frag.append(el("p", "note", this._opts.scope === "voucher" ? t.statsVoucherNone : t.statsPharmacyNone));
      this._main.replaceChildren(frag);
      return;
    }
    const bar = el("div", "bar");
    bar.append(
      this._select(
        [...Object.entries(t.statsPeriods).map(([k, v]) => [k, v]), ["year", `📅 ${balanceTexts(this._hass).period}`]],
        String(this._statsDays || "all"),
        (value) => {
          this._statsDays = value === "all" ? null : value === "year" ? "year" : Number(value);
          this.loadStats();
        },
        t.statsPeriod,
      ),
      el("span", "grow"),
    );
    frag.append(bar);
    const money = this.settingsLink("money"); // 7.55 (#509)
    if (money) frag.append(money);
    if (this._statsDays === "year") {
      // 6.17 (#286): the year review instead of a period
      this.renderYear(frag, t);
      this._main.replaceChildren(frag);
      return;
    }
    const report = this._reportBox();
    if (report) frag.append(report);
    const st = this._stats;
    if (!st) {
      this._main.replaceChildren(frag);
      return;
    }
    const box = (title, ...children) => {
      const card = el("section", "stat");
      if (title) card.append(el("h3", "", title));
      card.append(...children);
      return card;
    };
    const figure = (value, label, cls = "") => {
      const f = el("div", `fig ${cls}`.trim());
      f.append(el("span", "num", String(value)), el("span", "lbl", label));
      return f;
    };
    const figs = (...items) => {
      const row = el("div", "figs");
      row.append(...items);
      return row;
    };
    const c = st.containers;
    frag.append(
      box(
        t.statsNow,
        figs(
          figure(c.filled, t.statsFilled),
          figure(c.empty, t.statsEmpty),
          figure(c.soon, t.statsSoon, c.soon ? "soon" : ""),
          figure(c.expired, t.statsExpired, c.expired ? "expired" : ""),
          ...(c.undated ? [figure(c.undated, t.statsUndated)] : []),
        ),
      ),
    );
    const calories = this.caloriesBox(st.calories, this._statsDays); // 7.24 (#43)
    if (calories) frag.append(calories);
    const reasons = this.reasonsBox(st.reasons); // 7.22 (#434)
    if (reasons) frag.append(reasons);
    const spending = this.spendingBox(st.spending); // 7.19 (#336)
    if (spending) frag.append(spending);
    const prices = this.priceBox(); // 7.41 (#495)
    if (prices) frag.append(prices);
    if (!st.emptied) {
      frag.append(el("p", "note", t.statsNone));
      this._main.replaceChildren(frag);
      return;
    }
    const summary = [];
    if (st.waste_percent !== null && st.waste_percent !== undefined) summary.push(el("p", "lead", t.statsWaste(st.waste_percent)));
    if (st.avg_days_stored !== null && st.avg_days_stored !== undefined) summary.push(el("p", "note", t.statsAvg(st.avg_days_stored)));
    if (st.thrown_value) summary.push(el("p", "note", t.statsThrownValue(st.thrown_value, st.thrown_priced)));
    if (st.thrown_co2 && st.thrown_co2.kg) {
      // 7.4 (#355): an estimate, said so
      const co2 = el("p", "note", seasonTexts(this._hass).co2(new Intl.NumberFormat(this._hass.language || "de").format(st.thrown_co2.kg), st.thrown_co2.count, st.thrown_co2.assumed));
      co2.dataset.role = "stats-co2";
      summary.push(co2);
    }
    frag.append(
      box(
        `${t.statsEmptied}: ${st.emptied}`,
        figs(
          figure(st.eaten, t.statsEaten, "eaten"),
          figure(st.thrown, t.statsThrown, st.thrown ? "expired" : ""),
          ...(st.unknown ? [figure(st.unknown, t.statsUnknown)] : []),
        ),
        ...summary,
      ),
    );
    // 6.17 (#288, #287, #289): rescued, the goal of the month, trends per category
    frag.append(...this.balanceBoxes(st, t));
    const ranking = (title, items, key, role) => {
      if (!items || !items.length) return null;
      const list = el("ol", "rank");
      list.dataset.role = role;
      for (const item of items) {
        const li = el("li");
        li.append(el("span", "name", item[key]), el("span", "count", `${item.count}×`));
        list.append(li);
      }
      return box(title, list);
    };
    // 6.5 (#181): what you throw away most – with its value and one tip each
    const wasteTop = () => {
      if (!st.waste_top || !st.waste_top.length) return null;
      const list = el("ol", "rank waste");
      list.dataset.role = "waste-top";
      for (const item of st.waste_top) {
        const li = el("li");
        li.append(el("span", "name", item.content), el("span", "count", `${item.count}×${item.value ? ` · ${t.wasteValue(item.value)}` : ""}`), el("span", "sub tip", t.wasteTip[item.tip] || ""));
        list.append(li);
      }
      return box(t.wasteTitle, list);
    };
    for (const node of [
      st.waste_top && st.waste_top.length ? wasteTop() : ranking(t.statsTopThrown, st.top_thrown, "content", "top-thrown"),
      ranking(t.statsTopEaten, st.top_eaten, "content", "top-eaten"),
      ranking(t.statsByArea, st.thrown_by_area, "area", "by-area"),
    ]) {
      if (node) frag.append(node);
    }
    // months as simple bars (eaten green, thrown away red)
    const max = Math.max(1, ...st.months.map((m) => m.eaten + m.thrown));
    const chart = el("div", "months");
    const lang = this._lang();
    for (const m of st.months) {
      const col = el("div", "month");
      const stack = el("div", "stack");
      const thrown = el("div", "seg thrown");
      thrown.style.height = `${(100 * m.thrown) / max}%`;
      const eaten = el("div", "seg eaten");
      eaten.style.height = `${(100 * m.eaten) / max}%`;
      stack.append(thrown, eaten);
      stack.title = `${m.eaten} ${t.statsEaten}, ${m.thrown} ${t.statsThrown}`;
      const [y, mo] = m.month.split("-").map(Number);
      col.append(stack, el("span", "lbl", new Date(y, mo - 1, 1).toLocaleDateString(lang, { month: "short" })));
      chart.append(col);
    }
    frag.append(box(t.statsMonths, chart), el("p", "note", t.statsHint));
    this._main.replaceChildren(frag);
  }

  _renderHouseholdStats(t, frag) {
    if (this._opts.scope === "pets" && this.petsButton) frag.append(this.petsButton()); // 7.42 (#496)
    const st = this._hhStats;
    if (!st || st.error) {
      if (st) frag.append(el("p", "note", t.statsHhFailed));
      this._main.replaceChildren(frag);
      return;
    }
    const de = this._lang().startsWith("de");
    const euro = (v) => (de ? `${v.toFixed(2).replace(".", ",")} €` : `€${v.toFixed(2)}`);
    if (!st.products.length) {
      frag.append(el("p", "note", this._opts.scope === "pets" ? petTexts(this._hass).statsNone : t.statsHhNone));
      this._main.replaceChildren(frag);
      return;
    }
    const total = el("section", "stat");
    total.dataset.role = "hh-total";
    total.append(el("h3", "", this._opts.scope === "pets" ? t.scopes.pets : t.statsHhTitle));
    const fig = el("div", "fig");
    fig.append(el("span", "num", st.cost_per_month ? euro(st.cost_per_month) : "–"), el("span", "lbl", t.statsHhPerMonth));
    const figs = el("div", "figs");
    figs.append(fig);
    total.append(figs);
    frag.append(total);
    // months as bars: money if every take had a price, else pieces
    const byCost = st.months.some((m) => m.cost > 0);
    const value = (m) => (byCost ? m.cost : m.pieces);
    const max = Math.max(...st.months.map(value), 0) || 1;
    const chart = el("div", "months");
    const lang = this._lang();
    for (const m of st.months) {
      const col = el("div", "month");
      const stack = el("div", "stack");
      const seg = el("div", "seg spent");
      seg.style.height = `${(100 * value(m)) / max}%`;
      stack.append(seg);
      stack.title = byCost ? euro(m.cost) : `${m.pieces}`;
      const [y, mo] = m.month.split("-").map(Number);
      col.append(stack, el("span", "lbl", new Date(y, mo - 1, 1).toLocaleDateString(lang, { month: "short" })));
      chart.append(col);
    }
    const months = el("section", "stat");
    months.append(el("h3", "", byCost ? t.statsHhMonthsCost : t.statsHhMonthsPieces), chart);
    frag.append(months);
    const list = el("section", "stat");
    list.dataset.role = "hh-products";
    list.append(el("h3", "", t.statsHhProducts));
    const ol = el("ol", "rank");
    list.append(ol);
    for (const p of st.products) {
      const row = el("li");
      const used = t.statsHhUsed(String(p.pieces_per_month).replace(".", de ? "," : "."), p.piece);
      row.append(el("span", "name", p.name), el("span", "count", p.cost_per_month ? `${used} · ${euro(p.cost_per_month)}` : used));
      ol.append(row);
    }
    frag.append(list);
    frag.append(el("p", "note", st.complete ? t.statsHhHint : `${t.statsHhHint} ${t.statsHhIncomplete}`));
    this._main.replaceChildren(frag);
  }
  });
}
