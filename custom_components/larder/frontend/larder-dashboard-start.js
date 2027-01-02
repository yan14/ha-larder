/**
 * 7.28 (#481): the start page with its boxes, categories, what is frozen and opened, and the import from Grocy – split off from larder-dashboard.js, unchanged.
 */
const { addMethods, button } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);

export function installStart(Dashboard, deps) {
  const { viewTexts, CATEGORY_ICONS, DOMAIN, SOON_DAYS, START_OPEN_BOXES, dayClass, daysLabel, el, fmtShort, isAdmin, isSoon, kitchenTexts, listAreas, money, navigate, putAwayTexts, saveOptions, sideOf, sortRows, texts, todoLists } = deps;
  addMethods(Dashboard, class {
  // ----- Start page -----

  _renderCategories(t, rows) {
    const groups = new Map();
    for (const row of rows) {
      const g = groups.get(row.category) || { key: row.category, count: 0, soon: 0 };
      g.count += 1;
      if (isSoon(row)) g.soon += 1;
      groups.set(row.category, g);
    }
    const order = Object.keys(CATEGORY_ICONS);
    const list = [...groups.values()].sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
    const bar = el("div", "bar");
    bar.append(el("span", "grow"));
    const add = this._addButton(t);
    if (add) bar.append(add);
    bar.append(this._modeButton(t));
    const frag = document.createDocumentFragment();
    frag.append(this._scopeSwitch(t), bar);
    if (!list.length) {
      frag.append(el("p", "note", t.noneYet));
    } else {
      const box = el("div", this._opts.mode === "grid" ? "tiles" : "list");
      for (const g of list) {
        const name = t.categories[g.key] || g.key;
        const icon = CATEGORY_ICONS[g.key] || CATEGORY_ICONS.other;
        const open = () => this.setView("containers", { category: g.key });
        if (this._opts.mode === "grid") {
          box.append(this._groupTile(icon, name, (this._opts.scope === "food" ? t.containersCount : t.itemsCount)(g.count), g.soon ? t.soonCount(g.soon) : "", open));
        } else {
          const btn = el("button", "row");
          btn.type = "button";
          const text = el("span", "text");
          text.append(el("span", "name", name), el("span", "sub", (this._opts.scope === "food" ? t.containersCount : t.itemsCount)(g.count)));
          btn.append(el("span", "ico", icon), text);
          if (g.soon) btn.append(el("span", "badge soon", t.soonCount(g.soon)));
          btn.addEventListener("click", open);
          box.append(btn);
        }
      }
      frag.append(box);
    }
    this._main.replaceChildren(frag);
  }

  /** "Get started" (empty Larder): areas, shopping list, first item; done steps are ticked. */
  _startBox(t) {
    const admin = isAdmin(this._hass);
    const ids = this._larderLabelIds() || [];
    const taggedAreas = Object.values(this._hass.areas || {}).filter((a) => (a.labels || []).some((l) => ids.includes(l)));
    const tagged = taggedAreas.length > 0;
    const done = [tagged, !!this._listChosen, false];
    const actions = [
      () => {
        this.setView("areas");
        this.setAreaEdit(true);
      },
      () => navigate(`/config/integrations/integration/${DOMAIN}`),
      () => this.openAddMenu(),
    ];
    const box = el("section", "stat start");
    box.dataset.role = "get-started";
    box.append(el("h3", "", t.startTitle));
    // 6.8 (#212): what Larder is, and what container, bag and pack mean
    const intro = el("p", "hint", t.startIntro);
    const how = el("button", "link", t.startHow);
    how.type = "button";
    how.dataset.role = "start-how";
    how.addEventListener("click", () => this.openHowItWorks());
    intro.append(" ", how);
    box.append(intro);
    t.startSteps.forEach(([title, hint, label], i) => {
      const row = el("div", "boughtrow");
      row.dataset.step = String(i + 1);
      if (done[i]) row.classList.add("done");
      const text = el("span", "name");
      // 6.9 (#230): a step done without doing anything says why
      text.append(el("span", "", `${done[i] ? "✅" : `${i + 1}.`} ${title}`), el("span", "sub", i === 0 && done[0] ? t.startAreasFound(taggedAreas.length) : hint));
      row.append(text);
      // 6.8 (#213): the shopping list is chosen right in the step
      const lists = i === 1 && admin && !done[i] ? todoLists(this._hass) : null;
      if (lists && lists.length) {
        const pick = el("select");
        pick.dataset.role = "start-list";
        pick.setAttribute("aria-label", title);
        const first = el("option", "", t.startListPick);
        first.value = "";
        pick.append(first, ...lists.map((l) => {
          const o = el("option", "", l.name);
          o.value = l.id;
          return o;
        }));
        pick.addEventListener("change", async () => {
          if (!pick.value) return;
          pick.disabled = true;
          try {
            await this._hass.callWS({ type: `${DOMAIN}/shopping_list_set`, entity_id: pick.value });
            this.showNotice(t.startListSaved(pick.selectedOptions[0].textContent));
            this._listChosen = true;
            this._sig = "";
            this._update();
          } catch (err) {
            this.showNotice((err && err.message) || String(err));
            pick.disabled = false;
          }
        });
        row.append(pick);
      } else if (lists) {
        text.append(el("span", "sub", t.startListNone), this.newListHint()); // 7.61 (#515)
      }
      if ((admin || i === 2) && !(lists && lists.length)) {
        const btn = el("button", done[i] ? "" : "primary", label);
        btn.type = "button";
        btn.dataset.role = `start-${i + 1}`;
        btn.addEventListener("click", actions[i]);
        // 6.27 (newbie test): most start with the shopping – "Put away" first, "By hand" next to it
        if (i === 2 && this.openPutAwayChoice) {
          const put = el("button", done[i] ? "" : "primary", putAwayTexts(this._hass).choiceTitle);
          put.type = "button";
          put.dataset.role = "start-putaway";
          put.addEventListener("click", () => this.openPutAwayChoice());
          btn.className = "";
          const pair = el("span", "startpair");
          pair.append(put, btn);
          row.append(pair);
        } else {
          row.append(btn);
        }
      }
      box.append(row);
    });
    // 6.28 (#320, #321): containers yes/no before "add the first item", a reminder on the phone at the end
    if (this.startExtraRows) {
      const extra = this.startExtraRows(t);
      const third = box.querySelector('.boughtrow[data-step="3"]');
      for (const row of extra.before) box.insertBefore(row, third);
      box.append(...extra.after);
    }
    // 7.58 (#512): one count over all rows, with the question about containers
    [...box.querySelectorAll(".boughtrow")].forEach((row, i) => {
      const head = row.querySelector(".name > span");
      if (head && !head.textContent.startsWith("✅")) head.textContent = `${i + 1}. ${head.textContent.replace(/^\d+\. /, "")}`;
    });
    return box;
  }

  _renderStart(t, rows) {
    const hass = this._hass;
    const frag = document.createDocumentFragment();
    frag.append(el("div", "hello", t.hello(hass.user && hass.user.name)));
    // 7.1 (#351): a cooking mode runs (maybe started on the tablet or by voice) – back into it
    const resume = this.cookResume(kitchenTexts(hass).resume);
    if (resume) frag.append(resume);
    if (rows.length) frag.append(this._quickActions(t));
    if (!rows.length) {
      // 4.7: nothing in Larder yet – three steps instead of empty boxes
      frag.append(this._startBox(t));
      this._main.replaceChildren(frag);
      return;
    }
    rows = rows.filter((r) => !r.lent); // eslint-disable-line no-param-reassign -- 7.60 (#514): what is at home
    const scopeOf = sideOf;
    const isHh = (item) => scopeOf(item) !== "food";
    // household and pharmacy: expiring soon (with their longer warning), running low, bought
    const others = ["household", "pets", "pharmacy", "voucher"].filter((scope) => this.scopesInUse().includes(scope)).map((scope) => ({
      scope,
      soon: rows.some((r) => scopeOf(r) === scope && isSoon(r)),
      low: scope === "voucher" ? null : this._lowBox((item) => scopeOf(item) === scope),
      replace: scope === "household" ? this._replaceBox() : null,
      bought: scope === "voucher" ? null : this._boughtBox((item) => scopeOf(item) === scope),
      used: rows.some((r) => scopeOf(r) === scope),
    })).filter((s) => s.used || s.low || s.bought || s.replace);
    const draft = this.draftReminder(); // 7.47.1: scanned or typed before the page was reloaded
    if (draft) frag.append(draft);
    // 7.54 (#508): everything that has to go soon in one list – food, household, pharmacy, vouchers and what is thawed
    const urgent = this.urgentBox(rows, t);
    if (urgent) {
      frag.append(urgent);
      if (this._freezable === undefined) this.loadFreezable();
    } else {
      frag.append(el("p", "lead", t.soonNone(rows.length ? rows[0].soon : SOON_DAYS)));
    }
    // 6.29 (#327): the hint lines in one box "To do" instead of one under the other
    // 7.53 (#507): goal and budget lead to the statistics
    const toStats = (line) => {
      if (!line) return null;
      const b = el("button", "link", line.textContent);
      b.type = "button";
      b.addEventListener("click", () => this.setView("stats"));
      line.replaceChildren(b);
      return line;
    };
    const budget = toStats(this.budgetLine()); // 7.19 (#114)
    const over = !!budget && budget.classList.contains("miss"); // used up: that is something to act on
    const todo = this.todoBox(t.todoTitle, [
      this.holidayLine(), // 7.64 (#518)
      this.warrantyLine(), // 7.34 (Block 119)
      this.claimLine(), // 7.43 (#497)
      this.lentLine(), // 7.60 (#514)
      this.batteryReminder && this.batteryReminder(), // 6.22 (Block 70)
      over ? budget : null,
      this.openTakeLine(), // 7.26 (#462)
      this.stocktakeReminder && this.stocktakeReminder(), // 6.26 (#182)
      this.mixLine(), // 7.22 (#436)
      this.rotateLine(), // 7.24 (#109)
      this.putAwayReminder && this.putAwayReminder(), // 6.18 (#298): details left for later
      this.notifyReminder && this.notifyReminder(), // 6.28 (#321)
    ].filter(Boolean));
    const thawPlan = this.feature("meal_plan") ? this._thawBox(t) : null;
    const early = this.feature("meal_plan") ? this.startInTimeBox() : null; // 7.50 (#504)
    const recall = this._recallBox();
    if (recall) frag.insertBefore(recall, frag.childNodes[1] || null);
    const warm = this.temperatureBox(); // 7.40 (#188): the most urgent of all
    if (warm) frag.insertBefore(warm, frag.childNodes[1] || null);
    // 6.8 (#209): the two most urgent boxes stay open, everything else folds into one line with counters
    const food = [
      ["thaw", thawPlan],
      ["low", this._lowBox((item) => !isHh(item))],
      ["bought", this._boughtBox((item) => !isHh(item))],
      ["planned", this.feature("meal_plan") ? this._plannedBox(t, false) : null],
      ["opened", this._openedBox(t, rows.filter((r) => !isHh(r)))],
      ["again", this._againBox()],
    ].filter(([, node]) => node).map(([key, node], i) => [key, [node], i < START_OPEN_BOXES]);
    const boxes = [...(todo ? [["todo", [todo], true]] : []), ...(early ? [["early", [early], true]] : []), ...food];
    for (const other of others) {
      const parts = [];
      const head = el("h2", "section", `${{ pharmacy: "💊", voucher: "🎟️", pets: "🐾" }[other.scope] || "🧻"} ${t.scopes[other.scope]}`);
      head.dataset.role = `${other.scope}-section`;
      parts.push(head);
      if (other.replace) parts.push(other.replace);
      if (other.low) parts.push(other.low);
      if (other.bought) parts.push(other.bought);
      if (parts.length === 1) {
        if (other.soon) continue; // it is in the list at the top
        parts.push(el("p", "lead", { pharmacy: t.pharmacyFine, voucher: t.voucherFine, pets: t.petsFine }[other.scope] || t.householdFine));
      }
      // something running low in the household stays open; a quiet section folds
      boxes.push([other.scope, parts, !!(other.low || other.replace)]);
    }
    const month = [toStats(this.goalLine()), over ? null : budget, this._monthTile(t)].filter(Boolean); // 6.17 (#287)
    if (month.length) boxes.push(["month", month, false]);
    const care = this._dataCareBox();
    if (care) boxes.push(["datacare", [care], false]);
    // 7.54 (#508): in the order and state chosen on this device
    const { open, folded } = this.arrangeStart(boxes);
    frag.append(...open);
    if (folded.length) frag.append(this._startMore(t, folded));
    const help = el("div", "help");
    const show = el("button", "", t.helpContainers);
    show.type = "button";
    show.dataset.role = "containers";
    show.addEventListener("click", () => this.setView("containers", { soon: !!urgent }));
    const setup = el("button", "link", viewTexts(hass).startSetup);
    setup.type = "button";
    setup.dataset.role = "start-setup";
    setup.addEventListener("click", () => this.openStartSetup());
    help.append(show, setup);
    frag.append(help);
    this._main.replaceChildren(frag);
  }

  /** 6.8 (#209): the rest of the start page in one folded block; the summary names what is inside. */
  _startMore(t, folded) {
    const details = el("details", "startmore");
    details.dataset.role = "start-more";
    details.open = !!this._opts.startMoreOpen;
    const names = folded.map(([key]) => this.startBoxName(key, t));
    const summary = el("summary", "");
    summary.append(el("span", "", t.startMore(folded.length)), el("span", "sub", names.join(" · ")));
    details.append(summary);
    for (const [, nodes] of folded) details.append(...nodes);
    details.addEventListener("toggle", () => {
      if (!!this._opts.startMoreOpen === details.open) return;
      this._opts.startMoreOpen = details.open;
      saveOptions(this._opts);
    });
    return details;
  }

  /** 6.8 (#210): which entries can go into the freezer right now (for 🧊 on the start tiles). */
  async loadFreezable() {
    this._freezable = null;
    try {
      const res = await this._hass.callWS({ type: `${DOMAIN}/freezable` });
      this._freezable = new Set((res && res.device_ids) || []);
    } catch {
      this._freezable = new Set();
    }
    this._sig = "";
    this._update();
  }

  /** A start page tile with 😋 Eaten (and 🧊 Freeze when it keeps in the freezer) below it. */
  _soonTile(row, t) {
    const wrap = el("div", "soontile");
    wrap.dataset.id = row.id;
    const tile = this._tile(row, t, { showArea: true });
    if (row.thawed && !row.frozen) tile.append(el("span", "kcal thawed", this.thawedText(row))); // 7.54 (#508)
    wrap.append(tile);
    if (row.kind === "voucher") return wrap;
    const acts = el("div", "tileacts");
    const act = (role, label, title, run) => {
      const b = el("button", "", label);
      b.type = "button";
      b.dataset.role = role;
      b.title = title;
      b.setAttribute("aria-label", `${title}: ${row.content}`);
      b.addEventListener("click", async (ev) => {
        ev.stopPropagation();
        b.disabled = true;
        try {
          await run();
        } catch {
          this.showNotice(t.tileActionFailed);
          b.disabled = false;
        }
      });
      acts.append(b);
    };
    const pack = ["pack", "household", "medicine"].includes(row.kind);
    // expired: thrown away is the likelier answer
    const outcome = row.days !== null && row.days < 0 && !row.frozen ? "thrown" : "eaten";
    const usedUp = ["household", "medicine"].includes(row.kind); // 6.13 (#282)
    const label = outcome === "thrown" ? t.tileThrown : usedUp ? t.tileUsedUp : t.tileEaten;
    act(`tile-${outcome}`, `${outcome === "thrown" ? "🗑" : usedUp ? "✅" : "😋"} ${label}`, label, async () => {
      await this._hass.callWS(pack ? { type: `${DOMAIN}/pack_take`, device_id: row.id, outcome } : { type: `${DOMAIN}/empty`, device_id: row.id, outcome });
      this.showNotice((outcome === "thrown" ? t.tileThrownDone : usedUp ? t.tileUsedUpDone : t.tileEatenDone)(row.content), [...this.undoAction({ deviceId: row.id, content: row.content }), ...(this.whyActions(row.content, outcome, row.id) || [])]); // 7.22 (#434); 7.58 (#512): undo
    });
    if (this._freezable && this._freezable.has(row.id)) {
      act("tile-freeze", `🧊 ${t.tileFreeze}`, t.tileFreeze, async () => {
        if (this.confirmRefreeze && !this.confirmRefreeze(row)) return; // 6.25 (#190)
        await this._hass.callWS({ type: `${DOMAIN}/freeze`, device_id: row.id });
        this._freezable.delete(row.id);
        this.showNotice(t.tileFrozen(row.content), this.undoAction ? this.undoAction() : null); // 6.29 (#324)
      });
    }
    wrap.append(acts);
    return wrap;
  }

  /** 📥 Import from Grocy (6.0, #163): address + API key → preview with the places → import. */
  openGrocyImport() {
    const hass = this._hass;
    const t = texts(hass);
    const input = (type, f, placeholder) => {
      const i = el("input");
      i.type = type;
      i.dataset.f = f;
      i.placeholder = placeholder;
      return i;
    };
    const url = input("text", "grocy-url", "http://grocy.local:9283");
    const key = input("password", "grocy-key", t.grocyKey);
    const out = el("div", "grocypreview");
    out.dataset.role = "grocy-preview";
    const status = el("p", "hint");
    status.setAttribute("role", "status");
    let preview = null;
    const selects = {};
    const go = button("submit", t.grocyImport(0), null);
    go.dataset.role = "grocy-import";
    go.disabled = true;
    const check = button("", t.grocyCheck, async () => {
      check.disabled = true;
      status.textContent = t.grocyBusy;
      try {
        preview = await hass.callWS({ type: `${DOMAIN}/grocy_preview`, url: url.value.trim(), api_key: key.value.trim() });
      } catch (err) {
        status.textContent = t.grocyFailed((err && err.message) || "");
        check.disabled = false;
        return;
      }
      check.disabled = false;
      status.textContent = t.grocyFound(preview.total, Object.keys(preview.after_open || {}).length);
      out.replaceChildren();
      const areas = listAreas(hass, null);
      for (const loc of preview.locations) {
        const select = el("select");
        select.dataset.location = loc.id;
        for (const a of [{ id: "", name: t.noArea }, ...areas]) {
          const o = el("option", "", a.name);
          o.value = a.id;
          select.append(o);
        }
        select.value = loc.area_id || "";
        selects[loc.id] = select;
        const row = el("label", "field");
        row.append(el("span", "", `${loc.freezer ? "🧊 " : ""}${loc.name} (${loc.count}) →`), select);
        out.append(row);
      }
      go.textContent = t.grocyImport(preview.total);
      go.disabled = !preview.total;
    });
    check.dataset.role = "grocy-check";
    this._submit = async () => {
      if (!preview) return;
      go.disabled = true;
      status.textContent = t.grocyBusy;
      const areasByLocation = Object.fromEntries(Object.entries(selects).map(([id, sel]) => [id, sel.value || null]));
      try {
        const res = await hass.callWS({ type: `${DOMAIN}/grocy_import`, url: url.value.trim(), api_key: key.value.trim(), areas: areasByLocation });
        this._closeDialog();
        this.showNotice(t.grocyDone(res.created));
      } catch (err) {
        status.textContent = t.grocyFailed((err && err.message) || "");
        go.disabled = false;
      }
    };
    const field = (label, control) => {
      const f = el("label", "field");
      f.append(el("span", "", label), control);
      return f;
    };
    const cancel = button("cancel", t.cancel || "✕", () => this._closeDialog());
    const buttons = el("div", "buttons");
    buttons.append(cancel, check, go);
    go.type = "submit";
    this._form.replaceChildren(el("h2", "", `🔄 ${t.grocyMenu}`), el("p", "hint", t.grocyIntro), field(t.grocyUrl, url), field(t.grocyKey, key), status, out, buttons);
    this._overlay.hidden = false;
  }

  /** 🧊 Freezer (5.8, #156): what is frozen, longest first, with since when and until when the quality lasts. */
  openFreezer() {
    const t = texts(this._hass);
    const lang = this._lang();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const daysSince = (iso) => {
      const [y, m, d] = String(iso || "").split("-").map(Number);
      return y ? Math.max(0, Math.round((today - new Date(y, m - 1, d)) / 86400000)) : null;
    };
    const rows = this._homeRows()
      .filter((r) => r.frozen && r.content)
      .sort((a, b) => (a.filledAt || "9999").localeCompare(b.filledAt || "9999") || (a.days ?? 99999) - (b.days ?? 99999));
    const parts = [el("h2", "", t.freezerTitle), el("p", "hint", t.freezerIntro)];
    if (!rows.length) parts.push(el("p", "note", t.freezerNone));
    const list = el("div", "list");
    list.dataset.role = "freezer-list";
    for (const row of rows) {
      const line = el("button", "row");
      line.type = "button";
      line.dataset.id = row.id;
      const text = el("span", "text");
      const date = (states) => states[row.dev.entities.date];
      const best = date(this._hass.states || {});
      const sub = [
        row.filledAt ? t.freezerSince(fmtShort(row.filledAt, lang), daysSince(row.filledAt)) : null,
        best && /^\d{4}-/.test(best.state) && row.days >= 0 ? t.freezerQualityUntil(fmtShort(best.state, lang)) : null,
        row.areaName,
        row.compartment,
      ].filter(Boolean).join(" · ");
      text.append(el("span", "name", row.content), el("span", "sub", sub));
      line.append(el("span", "ico", "🧊"), text);
      if (row.days !== null) line.append(el("span", `badge ${dayClass(row)}`, daysLabel(t, row.days, true)));
      line.addEventListener("click", () => {
        this._closeDialog();
        this.openContainer(row);
      });
      list.append(line);
    }
    if (rows.length) parts.push(list);
    const close = el("button", "cancel", t.close || "OK");
    close.type = "button";
    close.addEventListener("click", () => this._closeDialog());
    const buttons = el("div", "buttons");
    buttons.append(close);
    parts.push(buttons);
    this._form.replaceChildren(...parts);
    this._submit = null;
    this._overlay.hidden = false;
  }

  /** 🔓 Opened (5.6, #152): what is open, since when and how long it keeps; the shortest first. */
  _openedBox(t, rows) {
    const open = rows.filter((r) => (r.opened || r.openedRest) && r.content);
    if (!open.length) return null;
    const lang = this._lang();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const since = (iso) => {
      const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
      return y ? Math.max(0, Math.round((today - new Date(y, m - 1, d)) / 86400000)) : null;
    };
    open.sort((a, b) => (a.days ?? 99999) - (b.days ?? 99999));
    const box = el("section", "stat openedbox");
    box.dataset.role = "opened-box";
    box.append(el("h3", "", t.openedTitle(open.length)));
    for (const row of open.slice(0, 8)) {
      const line = el("button", "row");
      line.type = "button";
      line.dataset.id = row.id;
      const text = el("span", "text");
      const days = since(row.opened);
      text.append(el("span", "name", row.content), el("span", "sub", [row.opened ? t.openedFor(days, fmtShort(row.opened, lang)) : null, row.areaName, row.compartment].filter(Boolean).join(" · ")));
      line.append(el("span", "ico", "🔓"), text);
      if (row.days !== null) line.append(el("span", `badge ${dayClass(row)}`, daysLabel(t, row.days, row.frozen, row.useBy, row.pastOk)));
      line.addEventListener("click", () => this.openContainer(row));
      box.append(line);
    }
    if (open.length > 8) box.append(el("p", "sub", t.openedMore(open.length - 8)));
    return box;
  }

  /** This month so far, for the small tile on the start page (5.5, #144). */
  async loadMonth() {
    const hass = this._hass;
    if (!hass || !hass.callWS) return;
    const now = new Date();
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    try {
      const res = await hass.callWS({ type: "call_service", domain: DOMAIN, service: "get_monthly_report", service_data: { month }, return_response: true });
      this._month = (res && res.response) || null;
    } catch {
      this._month = null;
    }
    this._sig = "";
    this._update();
  }

  /** "November: 2 thrown away, about €4" → statistics. Only once something happened this month. */
  _monthTile(t) {
    const r = this._month;
    if (!r || r.empty || !r.label || !(r.eaten || r.thrown)) return null;
    const de = this._lang().startsWith("de");
    const name = String(r.label).split(" ")[0];
    const text = r.thrown
      ? t.monthThrown(name, r.thrown, r.thrown_value && this.feature("prices") ? money(r.thrown_value, de) : null)
      : t.monthNoWaste(name, r.eaten);
    const tile = el("button", `monthtile${r.thrown ? " warn" : ""}`, `📊 ${text}`);
    tile.type = "button";
    tile.dataset.role = "month-tile";
    tile.addEventListener("click", () => this.setView("stats"));
    return tile;
  }

  _quickActions(t) {
    const hass = this._hass;
    const box = el("div", "quick");
    const add = (role, label, run) => {
      const btn = el("button", "", label);
      btn.type = "button";
      btn.dataset.role = role;
      btn.addEventListener("click", run);
      box.append(btn);
    };
    // 6.7 (#193): one button, three ways inside (scan, receipt/invoice, by hand)
    add("putaway", putAwayTexts(hass).choiceTitle, () => this.openPutAwayChoice());
    add("take", viewTexts(hass).take, () => this.openTake()); // 7.54 (#508)
    add("leftovers", t.leftStore, () => this.openLeftovers()); // 6.35 (#339)
    if (this._canGenerate()) {
      add("recipes", `🍳 ${t.quickRecipe}`, () => {
        this.setView("recipes");
        this.generateRecipes();
      });
    }
    return box;
  }
  });
}
