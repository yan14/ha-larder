// Dashboard tests, part 5 of 6 (shared setup: dashboard-setup.mjs).
process.env.TZ = "Europe/Berlin";

import assert from "node:assert/strict";
import test from "node:test";
import {
  $,
  $$,
  $el_cards,
  AREAS,
  CATEGORY_ICONS,
  D,
  DOSES,
  TEXTS,
  buildItems,
  changedRow,
  collectDevices,
  cook,
  describeDevices,
  dom,
  flush,
  go,
  householdHass,
  incomplete,
  isSoon,
  iso,
  itemTexts,
  journalLine,
  journalTexts,
  journalWhen,
  makeHass,
  mod,
  money,
  mount,
  names,
  parsePrice,
  piecesOfPackage,
  shortDay,
  sortRows,
  spanText,
  callLog,
} from "./dashboard-setup.mjs";

test.beforeEach(() => {
  document.body.innerHTML = "";
  dom.window.localStorage.clear();
});

test("6.1: Done after putting away opens the list of what was just put away", async () => {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/put_away`) return { status: "added", content: "Milch", kind: "pack", device_id: "p1", area: "Küche", compartment: "", count: 1, added: 1, new_entry: true, suggest: { best_before: "2026-12-04", days: 9, source: "history" } };
    if (msg.type === `${D}/put_away_recent`) return { rows: [] };
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  let opened = null;
  el.openPutAwayList = (devices) => (opened = devices);
  el.openPutAway();
  const form = $(el, "form.dialog");
  form.querySelector('[data-f="putaway-code"]').value = "4000000000001";
  form.querySelector('[data-role="putaway-add"]').click();
  await flush();
  await flush();
  // inline details: the date is the suggestion
  form.querySelector('.putrow[data-id="p1"] [data-role="putaway-details"]').click();
  assert.equal(form.querySelector('[data-f="shop-date"]').value, ""); // 7.19.2: only by a tap
  form.querySelector('[data-role="date-suggest"]').click();
  assert.equal(form.querySelector('[data-f="shop-date"]').value, "2026-12-04");
  form.querySelector('[data-role="putaway-done"]').click();
  assert.deepEqual(opened, ["p1"]);
  delete el.openPutAwayList;
});

test("6.1: price editable in the product view (#170)", async () => {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/price_set`) {
      hass.wsCalls.push(msg);
      return { packs: 1 };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  let changed = 0;
  const box = el._priceEditor({ name: "Heinz Ketchup", price: { price: 2.49, source: "own" } }, () => changed++);
  assert.equal(box.querySelector('[data-f="product-price"]').value, "2,49");
  box.querySelector('[data-f="product-price"]').value = "2,79";
  box.querySelector('[data-f="product-store"]').value = "Rewe";
  box.querySelector('[data-role="product-price-save"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.at(-1), { type: `${D}/price_set`, content: "Heinz Ketchup", price: 2.79, store: "Rewe" });
  assert.equal(changed, 1);
  // an estimate from Open Prices is not shown as the own price
  assert.equal(el._priceEditor({ name: "Senf", price: { price: 0.99, source: "openprices" } }).querySelector('[data-f="product-price"]').value, "");
});

// ---------- Block 44 (6.2) ----------

test("6.2: compartment suggestion in the add dialog – filled while untouched, with the reason", async () => {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/place_suggest`) {
      hass.wsCalls.push(msg);
      return { suggestion: msg.content === "Hackfleisch" ? { area_id: "kitchen", compartment: "Schublade 1", reason: "same" } : null };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  el.openItemsDialog("bag");
  const form = $(el, "form.dialog");
  const content = form.querySelector('[data-i="content"]');
  content.value = "Hackfleisch";
  content.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
  await flush();
  await flush();
  assert.equal(form.querySelector('[data-f="compartment"]').value, "Schublade 1");
  assert.match(form.querySelector('[data-role="place-hint"]').textContent, /wo das Gleiche schon liegt/);
  // typed by hand: never replaced
  const comp = form.querySelector('[data-f="compartment"]');
  comp.value = "Oben";
  comp.dispatchEvent(new dom.window.Event("input"));
  content.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
  await flush();
  assert.equal(comp.value, "Oben");
});

// ---------- Block 48 (6.3) ----------

test("6.3: data care – unknown to the table opens the kind dialog, history suggestions lead to Estimates", async () => {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/data_gaps`) return {
      counts: { opened_no_date: 0, no_date: 0, no_price: 0, no_place: 0, no_min: 0, no_table: 1, history: 2 },
      gaps: { opened_no_date: [], no_date: [], no_price: [], no_place: [], no_min: [], no_table: [{ device_id: "p9", content: "Zaubertrank", kind: "pack", place: "" }] },
      products: [{ content: "Zaubertrank", kind: "pack", device_id: "p9", place: "", missing: ["no_table"], ids: { no_table: ["p9"] } }],
    };
    if (msg.type === `${D}/table_rows`) return { rows: [{ id: "dish", name: "Gericht / Reste" }, { id: "juice", name: "Saft / Smoothie" }], current: null, source: null };
    if (msg.type === `${D}/table_row_set`) {
      hass.wsCalls.push(msg);
      return { entry: msg.entry };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await el.openDataCare();
  let form = $(el, "form.dialog");
  assert.deepEqual([...form.querySelectorAll("[data-group]")].map((g) => g.dataset.group), ["products", "history"]);
  assert.match(form.querySelector('[data-group="history"]').textContent, /Vorschläge aus eurem Verlauf \(eure Haltbarkeit\) \(2\)/);
  form.querySelector('[data-role="datacare-product"][data-id="p9"]').click();
  $(el, "form.dialog").querySelector('[data-role="table-row"]').click();
  await flush();
  form = $(el, "form.dialog");
  assert.equal(form.querySelector("h2").textContent, "Art für die Haltbarkeit");
  form.querySelector('[data-f="table-row"]').value = "juice";
  form.querySelector('[data-role="table-row-save"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.at(-1), { type: `${D}/table_row_set`, content: "Zaubertrank", entry: "juice" });
  // history: to Estimates
  await el.openDataCare();
  let view = null;
  el.setView = (v) => (view = v);
  $(el, "form.dialog").querySelector('[data-role="datacare-history"]').click();
  assert.equal(view, "estimates");
  delete el.setView;
});

// ---------- Block 37 (6.4): cooking with the stock ----------

test("6.4: cooked from the recipe book – check the picks, take them, then leftovers into an empty container", async () => {
  const hass = makeHass(DOSES, { recipes: [{ id: "r1", title: "Lachs-Pasta", ingredients: ["Lachs", "Nudeln", "Salz"], steps: ["Kochen"], source: "manual" }] });
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/cook_check`) return { title: "Lachs-Pasta", ingredients: [
      { line: "Lachs", staple: false, matches: [{ device_id: "d1", content: "Lachs", area: "Küche", best_before: "2026-11-28" }], pick: "d1" },
      { line: "Nudeln", staple: false, matches: [], pick: null },
      { line: "Salz", staple: true, matches: [], pick: null },
    ] };
    if (msg.type === `${D}/cook_done`) {
      hass.wsCalls.push(msg);
      return { emptied: 1, taken: 0 };
    }
    if (msg.type === `${D}/cook_ranking`) return { recipes: [{ recipe_id: "r1", title: "Lachs-Pasta", have: 1, total: 2, soon: 1, missing: ["Nudeln"] }] };
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  $(el, "main .recipe h3").click();
  await flush();
  $(el, '.recipe [data-role="cook"]').click();
  await flush();
  let form = $(el, "form.dialog");
  assert.equal(form.querySelector("h2").textContent, "Gekocht: Lachs-Pasta");
  assert.equal(form.querySelectorAll('[data-f="cook-pick"]').length, 1);
  assert.equal(form.querySelector('[data-f="cook-pick"]').value, "d1");
  assert.match(form.textContent, /immer da/);
  let filled = null;
  el._classic.openFillDialog = (id, preset) => (filled = [id, preset]);
  form.querySelector('[data-role="cook-take"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.filter((m) => m.type === `${D}/cook_done`).at(-1), { type: `${D}/cook_done`, device_ids: ["d1"], recipe_id: "r1" });
  form = $(el, "form.dialog");
  assert.equal(form.querySelector("h2").textContent, "🥡 Reste einlagern?");
  const chip = form.querySelector('[data-role="leftover-container"]');
  if (chip) {
    chip.click();
    assert.match(filled[1].content, /^Lachs-Pasta \(Rest vom .+\)$/); // 6.25 (#191)
    assert.match(filled[1].bestBefore, /^\d{4}-\d{2}-\d{2}$/);
  }
  // what fits the stock: sorted and with a line
  el._opts.recipeSort = "fit";
  el._sig = "";
  el._update();
  await flush();
  await flush();
  assert.match($(el, '.recipe [data-role="recipe-fit"]').textContent, /✓ 1\/2 da · 1 läuft bald ab · fehlt: Nudeln/);
});

// ---------- Block 49 (6.5): throw away less ----------

test("6.5: rescue this week – freeze what keeps, plan the rest; stats show what is thrown away most", async () => {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/rescue_list`) return { count: 2, items: [
      { device_id: "d1", content: "Hackfleisch", area: "Kühlschrank", best_before: "2026-11-28", days_left: 1, freezable: true },
      { device_id: "d2", content: "Gulasch", area: "Gefrierschrank", best_before: "2026-12-10", days_left: 13, frozen: true },
    ] };
    if (msg.type === `${D}/freeze`) {
      hass.wsCalls.push(msg);
      return { what: "FREEZE", content: "Hackfleisch", best_before: "2027-02-25" };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await el.openRescue();
  const form = $(el, "form.dialog");
  assert.equal(form.querySelectorAll(".rescuelist .putrow").length, 2);
  assert.equal(form.querySelectorAll('[data-role="rescue-freeze"]').length, 1);
  assert.match(form.textContent, /🧊 Gulasch/);
  form.querySelector('[data-role="rescue-freeze"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.at(-1), { type: `${D}/freeze`, device_id: "d1" });
  assert.match(form.textContent, /Hackfleisch eingefroren, beste Qualität bis/);
  let week = false;
  el.openWeekSuggest = () => (week = true);
  form.querySelector('[data-role="rescue-plan"]').click();
  assert.ok(week);
  delete el.openWeekSuggest;
});

// ---------- Block 47 (6.6): online shopping ----------

test("6.6: prepare the order – list, copy, onto the shopping list, remember the delivery day", async () => {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/order_prepare`) return { date: msg.date || "2026-11-30", saved: null, items: [{ name: "Milch", count: 2, need: 8, reason: "usage", lasts_days: 2 }], text: "8× Milch" };
    if (msg.type === `${D}/order_to_list` || msg.type === `${D}/delivery_set`) {
      hass.wsCalls.push(msg);
      return msg.type === `${D}/delivery_set` ? { date: msg.date } : { added: ["Milch"] };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await el.openOrder();
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector('[data-f="order-date"]').value, "2026-11-30");
  assert.match(form.querySelector(".orderlist").textContent, /8× Milch · reicht noch 2 Tage/);
  form.querySelector('[data-role="order-remember"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.at(-1), { type: `${D}/delivery_set`, date: "2026-11-30" });
  form.querySelector('[data-role="order-list"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.at(-1), { type: `${D}/order_to_list`, names: ["Milch"] });
  assert.match(form.textContent, /1 auf die Einkaufsliste gesetzt/);
});

test("Block 53 (#193, #206): one way to put the shopping away; the receipt reader asks for photo or PDF first", async () => {
  const hass = makeHass(DOSES);
  const posted = [];
  hass.fetchWithAuth = async (url, opts) => {
    posted.push([url, opts.body.get("file").name]);
    return { ok: true, json: async () => ({ store: "REWE", items: [{ name: "Milch", count: 2, price: 1.19 }] }) };
  };
  const el = mount(hass);
  await flush();
  $(el, '[data-role="putaway"]').click();
  const form = $(el, "form.dialog");
  assert.deepEqual([...form.querySelectorAll(".choice")].map((b) => b.dataset.role), ["putaway-scan", "putaway-receipt", "putaway-photo-choice", "putaway-hand"]);
  assert.ok(form.querySelector('[data-role="putaway-recent"]'));
  $(el, '[data-role="putaway-receipt"]').click();
  assert.equal(form.querySelector("h2").textContent, "🧾 Kassenbon oder Rechnung lesen");
  assert.equal(form.querySelector('[data-role="receipt-pdf-file"]').accept, "application/pdf,image/*");
  // a picked PDF opens the pack list with the products read from it – no empty row first
  const file = form.querySelector('[data-role="receipt-pdf-file"]');
  const pdf = new File(["%PDF"], "rewe.pdf", { type: "application/pdf" });
  Object.defineProperty(file, "files", { value: [pdf], configurable: true });
  file.dispatchEvent(new dom.window.Event("change"));
  await flush();
  await flush();
  assert.equal(form.querySelector("h2").textContent, "🧾 Vom Kassenbon / der Rechnung");
  assert.deepEqual(posted, [["/api/larder/receipt_photo", "rewe.pdf"]]);
  await flush();
  const rows = [...form.querySelectorAll('[data-f="placed-name"]')].map((i) => i.value);
  assert.deepEqual(rows, ["Milch"]);
  assert.equal(form.querySelector('[data-f="placed-store"]').value, "REWE");
  // More and the shopping page open the same choice
  el._closeDialog();
  await go(el, "more");
  assert.equal($(el, '[data-role="menu-receipt"]'), null);
  $(el, '[data-role="menu-putaway"]').click();
  assert.equal($(el, "form.dialog h2").textContent, "📥 Einkauf einräumen");
});

test("Block 53 (#195, #205): words on the Larder buttons, 'Grouped by', the compartment heading button", async () => {
  const hass = makeHass(DOSES);
  const el = mount(hass);
  await flush();
  await go(el, "containers");
  assert.equal($(el, ".groupwrap .grouplabel").textContent, "Gruppiert nach:");
  assert.deepEqual($$(el, ".groupbar button").map((b) => b.textContent), ["Nichts", "📍 Bereich", "🗄️ Fach", "🏷️ Kategorie"]);
  assert.equal($(el, '[data-role="add"]').textContent, "＋ Neu");
  assert.equal($(el, '[data-role="select"]').textContent, "☑ Auswählen");
  el._opts.sort = "place";
  el._sig = "";
  el._update();
  assert.equal($(el, '[data-role="group-place"]').textContent, "🏷 Fach öffnen");
});

test("Block 53 (#196): the area dialog shows the recognised storage kind and saves your choice", async () => {
  const hass = makeHass(DOSES);
  const calls = callLog();
  hass.callWS = (base => async (msg) => {
    if (msg.type === `${D}/area_storage`) return { areas: [{ area_id: "kitchen", name: "Küche", recognised: null, own: null }, { area_id: "cellar", name: "Keller", recognised: "pantry", own: null }] };
    if (msg.type === `${D}/area_storage_set`) {
      calls.push(msg);
      return { areas: [] };
    }
    return base(msg);
  })(hass.callWS);
  const el = mount(hass);
  await flush();
  await el.loadAreaStorage();
  const { TEXTS } = await import("../../custom_components/larder/frontend/larder-dashboard-strings.js");
  assert.equal(el._storageText("cellar", TEXTS.de), "🗄️ Vorrat (ungekühlt)");
  assert.equal(el._storageText("kitchen", TEXTS.de), "❓ Lagerart nicht erkannt");
  await el.openAreaDialog("kitchen");
  const form = $(el, "form.dialog");
  const storage = form.querySelector('[data-f="storage"]');
  assert.equal(storage.options[0].textContent, "Automatisch (nicht erkannt)");
  storage.value = "fridge";
  await el._submitArea(hass.areas.kitchen, []);
  assert.deepEqual(calls, [{ type: `${D}/area_storage_set`, area_id: "kitchen", kind: "fridge" }]);
});

test("Block 53 (#200): onto the list on the Shopping page; a tick can be undone", async () => {
  const hass = makeHass(DOSES);
  hass.callWS = (base => async (msg) => {
    if ([`${D}/shopping_add`, `${D}/shopping_undo`, `${D}/shopping_check`].includes(msg.type)) hass.wsCalls.push(msg);
    if (msg.type === `${D}/shopping_mode`) return { order: ["dry"], items: [{ list: "todo.einkaufen", list_name: "Einkaufen", uid: "u1", summary: "Senf", section: "dry", known: true }] };
    if (msg.type === `${D}/shopping_add`) return { list: "todo.einkaufen", created: true };
    if (msg.type === `${D}/shopping_check`) return { status: "added", content: "Senf", area: "Vorrat", compartment: "Schrank", device_id: "p7", added: 1 };
    if (msg.type === `${D}/shopping_undo`) return { removed: 1 };
    return base(msg);
  })(hass.callWS);
  const el = mount(hass);
  await flush();
  el.setView("shopping");
  await flush();
  await flush();
  const input = $(el, '[data-f="shop-add"]');
  input.value = "Milch";
  $(el, "form.shopadd").dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await flush();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/shopping_add`), { type: `${D}/shopping_add`, item: "Milch" });
  $(el, '[data-uid="u1"] [data-role="shop-check"]').click();
  await flush();
  await flush();
  assert.match($(el, ".notice").textContent, /Senf → Vorrat · Schrank/);
  $(el, '[data-role="notice-action"]').click();
  await flush();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/shopping_undo`), { type: `${D}/shopping_undo`, list: "todo.einkaufen", uid: "u1", device_id: "p7", added: 1 });
  assert.equal($(el, '[data-uid="u1"]').classList.contains("done"), false);
});

test("6.8 (#212, #213): first start explains Larder and picks the shopping list in step 2", async () => {
  const hass = makeHass([]);
  hass.states["todo.einkaufen"] = { entity_id: "todo.einkaufen", state: "0", attributes: { friendly_name: "Einkaufsliste" } };
  const base = hass.callWS;
  const calls = callLog();
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/settings`) return { recipe_days: 3, shopping_list: false };
    if (msg.type === `${D}/shopping_list_set`) {
      calls.push(msg);
      return { entity_id: msg.entity_id };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await flush();
  const box = $(el, '[data-role="get-started"]');
  assert.match(box.querySelector(".hint").textContent, /Larder merkt sich/);
  const pick = box.querySelector('[data-role="start-list"]');
  assert.deepEqual([...pick.options].map((o) => o.textContent), ["Liste wählen …", "Einkaufsliste"]);
  assert.equal(box.querySelector('[data-role="start-2"]'), null);
  pick.value = "todo.einkaufen";
  pick.dispatchEvent(new dom.window.Event("change"));
  await flush();
  assert.deepEqual(calls, [{ type: `${D}/shopping_list_set`, entity_id: "todo.einkaufen" }]);
  assert.equal($(el, '[data-role="get-started"] [data-step="2"]').classList.contains("done"), true);
  $(el, '[data-role="start-how"]').click();
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector("h2").textContent, "So funktioniert Larder");
  assert.equal(form.querySelectorAll(".howlist .choice").length, 6);
});

test("6.8 (#209, #210): start page – two boxes open, the rest folded; eaten / freeze on the tiles", async () => {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/freezable`) return { device_ids: ["d1"] };
    if ([`${D}/empty`, `${D}/freeze`].includes(msg.type)) {
      hass.wsCalls.push(msg);
      return {};
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await flush();
  const lachs = $(el, '.soontile[data-id="d1"]');
  assert.deepEqual([...lachs.querySelectorAll(".tileacts button")].map((b) => b.textContent), ["😋 Gegessen", "🧊 Einfrieren"]);
  // expired: thrown away is offered instead
  assert.equal($(el, '.soontile[data-id="d3"] .tileacts button').textContent, "🗑 Weggeworfen");
  lachs.querySelector('[data-role="tile-freeze"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.at(-1), { type: `${D}/freeze`, device_id: "d1" });
  $(el, '.soontile[data-id="d3"] [data-role="tile-thrown"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.at(-1), { type: `${D}/empty`, device_id: "d3", outcome: "thrown" });
  const more = $(el, '[data-role="start-more"]');
  if (more) assert.match(more.querySelector("summary").textContent, /weitere/);
});

test("6.8 (#216, #223): link to the areas for loose entries; put away by name", async () => {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/put_away`) {
      hass.wsCalls.push(msg);
      return { status: "unknown", code: null, name: null };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  el.openPutAway();
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector('[data-role="putaway-add"]').textContent, "Hinzufügen");
  form.querySelector('[data-f="putaway-name"]').value = "Bauernbrot";
  form.querySelector('[data-role="putaway-add-name"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.at(-1), { type: `${D}/put_away`, content: "Bauernbrot" });
  assert.match(form.querySelector(".putrow.unknown").textContent, /Bauernbrot/);
  el._closeDialog();
  await go(el, "compartments");
  const link = $(el, '[data-role="loose-areas"]');
  assert.ok(link);
  link.click();
  await flush();
  assert.equal(el._view, "areas");
});

test("6.9 (#237, #238): new and own store sections in the order dialog", async () => {
  const hass = makeHass(DOSES);
  let own = { own_bio: "Bio-Ecke" };
  const calls = callLog();
  hass.callWS = (base => async (msg) => {
    if (msg.type === `${D}/sections`) return { order: ["produce", "own_bio", "pasta", "other"], own };
    if (msg.type === `${D}/section_own`) {
      calls.push(msg);
      own = msg.delete ? {} : { ...own, own_asia: msg.name };
      return { key: "own_asia", order: ["produce", ...Object.keys(own), "pasta", "other"], own };
    }
    return base(msg);
  })(hass.callWS);
  const el = mount(hass);
  await flush();
  await el.openSectionsDialog();
  const form = $(el, "form.dialog");
  assert.deepEqual([...form.querySelectorAll(".sectionlist .name")].map((n) => n.textContent), ["1. 🥦 Obst & Gemüse", "2. 🏷️ Bio-Ecke", "3. 🍝 Nudeln & Reis", "4. 🛒 Sonstiges"]);
  assert.ok(form.querySelector('[data-key="own_bio"] [data-role="section-delete"]'));
  assert.equal(form.querySelector('[data-key="pasta"] [data-role="section-delete"]'), null);
  form.querySelector('[data-f="section-new"]').value = "Asia";
  form.querySelector('[data-role="section-add"]').click();
  await flush();
  assert.deepEqual(calls[0], { type: `${D}/section_own`, name: "Asia" });
  assert.ok(form.querySelector('[data-key="own_asia"]'));
  form.querySelector('[data-key="own_bio"] [data-role="section-delete"]').click();
  await flush();
  assert.deepEqual(calls[1], { type: `${D}/section_own`, key: "own_bio", delete: true });
});

test("6.9 (#224, #227, #230, #231): shopping ⋯ menu, AI box, reason for step 1, size on tiles", async () => {
  const hass = makeHass(DOSES);
  const el = mount(hass);
  await flush();
  el.setView("shopping");
  await flush();
  await flush();
  assert.equal($(el, '[data-role="shop-reload"]'), null);
  $(el, '[data-role="shop-more"]').click();
  assert.deepEqual([...$(el, "form.dialog").querySelectorAll(".moreitem")].map((b) => b.dataset.role), ["shop-order", "shop-recurring", "shop-templates", "shop-share", "shop-cards", "shop-reload", "shop-settings"]);
  el._closeDialog();
  const { TEXTS } = await import("../../custom_components/larder/frontend/larder-dashboard-strings.js");
  assert.equal(TEXTS.de.startAreasFound(8), "8 Bereiche gefunden – fertig, ändern geht jederzeit.");
  assert.equal(TEXTS.de.aiBoxTitle, "✨ KI-Ideen aus deinen Resten");
});

test("6.9.1 (#240): move entries without filling – selection and the fill dialog", async () => {
  const hass = makeHass(DOSES);
  hass.entities["text.d1_fach"] = { entity_id: "text.d1_fach", device_id: "d1", platform: D, translation_key: "compartment" };
  hass.states["text.d1_fach"] = { entity_id: "text.d1_fach", state: "Schublade 2", attributes: {} };
  const calls = callLog();
  hass.callWS = (base => async (msg) => {
    if (msg.type === "config/device_registry/update") {
      calls.push(msg);
      return {};
    }
    return base(msg);
  })(hass.callWS);
  const el = mount(hass);
  await flush();
  await go(el, "containers");
  el.startSelecting();
  el._selected = new Set(["d5"]);
  el._sig = "";
  el._update();
  assert.ok($(el, '[data-role="move-selected"]'));
  el.openMovePlaces(["d5"]);
  const form = el._form;
  assert.equal(form.querySelector("h2").textContent, "Umräumen");
  form.querySelector('[data-f="move-area"]').value = "kitchen";
  form.querySelector('[data-f="move-area"]').dispatchEvent(new dom.window.Event("change"));
  // 6.9.2 (#241): the used compartments of the area as chips
  assert.deepEqual([...form.querySelectorAll('[data-role="compartment-chips"] .compchip')].map((c) => c.textContent), ["Schublade 2"]);
  await el._submit();
  assert.deepEqual(calls, [{ type: "config/device_registry/update", device_id: "d5", area_id: "kitchen" }]);
  // the fill dialog of an empty container offers "only move"
  el._classic.openFillDialog("d5");
  const only = el._classic.shadowRoot.querySelector("form.fillform button.onlymove");
  assert.equal(only.hidden, false);
  let moved = null;
  el.openMovePlaces = (ids) => (moved = ids);
  only.click();
  assert.deepEqual(moved, ["d5"]);
});

test("6.9.1 (#239): by hand opens the kinds, so a bag can get its NFC tag", async () => {
  const hass = makeHass(DOSES);
  const el = mount(hass);
  await flush();
  el.openPutAwayChoice();
  $(el, '[data-role="putaway-hand"]').click();
  assert.ok($(el, '[data-role="add-bag"]'));
  assert.ok($(el, '[data-role="add-pack"]'));
});

test("6.9.3 (#242): strike an item off the shopping list, undo puts it back", async () => {
  const hass = makeHass(DOSES);
  hass.callWS = (base => async (msg) => {
    if ([`${D}/shopping_remove`, `${D}/shopping_add`].includes(msg.type)) hass.wsCalls.push(msg);
    if (msg.type === `${D}/shopping_mode`) return { order: ["dry"], items: [{ list: "todo.einkaufen", list_name: "Einkaufen", uid: "u1", summary: "Senf", section: "dry", known: true }] };
    if (msg.type === `${D}/shopping_remove`) return { removed: true, minimum: true };
    if (msg.type === `${D}/shopping_add`) return { list: "todo.einkaufen", created: true };
    return base(msg);
  })(hass.callWS);
  const el = mount(hass);
  await flush();
  el.setView("shopping");
  await flush();
  await flush();
  $(el, '[data-uid="u1"] [data-role="shop-remove"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/shopping_remove`), { type: `${D}/shopping_remove`, list: "todo.einkaufen", uid: "u1", summary: "Senf" });
  assert.equal($(el, '[data-uid="u1"]'), null);
  assert.match($(el, ".notice").textContent, /Senf gestrichen\. Er hat einen Mindestbestand/);
  $(el, '[data-role="notice-action"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/shopping_add`), { type: `${D}/shopping_add`, item: "Senf", list: "todo.einkaufen" });
});

test("Block 58 (#243–#246): chips, amount and note, running total, pasting lines", async () => {
  const shop = await import("../../custom_components/larder/frontend/larder-dashboard-shopping.js");
  assert.deepEqual(shop.splitLines("- Milch\n2. Brot\n\n• Milch\nFettarme Milch"), ["Milch", "Brot", "Fettarme Milch"]);
  assert.equal(shop.packsOf({ description: "3× · groß" }), 3);
  assert.equal(shop.packsOf({ description: "500 g" }), 1);
  assert.equal(shop.packsOf({ summary: "Senf (2× · scharf)", description: "" }), 2);
  const hass = makeHass(DOSES);
  hass.callWS = (base => async (msg) => {
    if ([`${D}/shopping_note`, `${D}/shopping_add_many`, `${D}/shopping_add`].includes(msg.type)) hass.wsCalls.push(msg);
    if (msg.type === `${D}/shopping_suggest`) return { chips: ["Senf", "Butter"], known: ["Butter", "Senf"] };
    if (msg.type === `${D}/shopping_mode`) return { order: ["dry"], items: [{ list: "todo.einkaufen", list_name: "Einkaufen", uid: "u1", summary: "Senf", section: "dry", known: true, price: 1.5, description: "2×" }, { list: "todo.einkaufen", list_name: "Einkaufen", uid: "u2", summary: "Salz", section: "dry", known: false, price: null }] };
    if (msg.type === `${D}/shopping_note`) return { description: "3× · scharf", summary: msg.summary };
    if (msg.type === `${D}/shopping_add_many`) return { added: msg.items, already: [], failed: [] };
    if (msg.type === `${D}/shopping_add`) return { list: "todo.einkaufen", created: true };
    return base(msg);
  })(hass.callWS);
  const el = mount(hass);
  await flush();
  el.setView("shopping");
  await flush();
  await flush();
  // chips without what is on the list already
  assert.deepEqual([...$$(el, '[data-role="shop-chips"] .chip[data-name]')].map((c) => c.dataset.name), ["Butter"]);
  // total: 2 × 1.50, one item without a price
  assert.match($(el, '[data-role="shop-total"]').textContent, /3,00\s€ offen · 1 ohne Preis/);
  assert.match($(el, '[data-uid="u1"]').textContent, /📝 2×/);
  // amount and note
  $(el, '[data-uid="u1"] [data-role="shop-note"]').click();
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector('[data-f="shop-amount"]').value, "2×");
  form.querySelector('[data-f="shop-amount"]').value = "3×";
  form.querySelector('[data-f="shop-note"]').value = "scharf";
  form.querySelector('[data-role="shop-note-save"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/shopping_note`), { type: `${D}/shopping_note`, list: "todo.einkaufen", uid: "u1", summary: "Senf", amount: "3×", note: "scharf" });
  // pasting several lines
  el.openShopPaste(["Milch", "Brot"]);
  $(el, "form.dialog").querySelectorAll("input[type=checkbox]")[1].checked = false;
  $(el, '[data-role="shop-paste-add"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/shopping_add_many`), { type: `${D}/shopping_add_many`, items: ["Milch"] });
});

test("6.11 (Block 60): groups in the stock view, unit price, contents per piece, amount per tap", async () => {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  let groups = [{ key: "milch", name: "Milch", count: 2, min: 0, low: false, members: [{ name: "Fettarme Milch", count: 1 }, { name: "Vollmilch", count: 1 }] }];
  const products = [
    { key: "vollmilch", name: "Vollmilch", count: 1, packs: 1, kind: "pack", pack_size: 1, min: 0, group: "Milch", places: [] },
    { key: "fettarme milch", name: "Fettarme Milch", count: 1, packs: 1, kind: "pack", pack_size: 1, min: 0, group: "Milch", places: [] },
    { key: "nudeln", name: "Nudeln", count: 2, packs: 2, kind: "pack", pack_size: 1, min: 0, places: [{ device_id: "n1", area: "Vorrat", compartment: "", count: 2 }],
      size: { amount: 500, unit: "g", source: "package" }, amount: 1000, step: 2, price: { price: 1.99, source: "own" }, unit_price: { price: 3.98, per: "kg" },
      store_prices: [{ store: "Aldi", price: 1.79, unit_price: { price: 3.58, per: "kg" } }] },
  ];
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/stock`) return { products, groups, shopping_list: true };
    if (msg.type === `${D}/group_min`) {
      hass.wsCalls.push(msg);
      groups = groups.map((g) => ({ ...g, min: msg.min, low: g.count < msg.min }));
      return { products, groups };
    }
    if (msg.type === `${D}/product_history`) return { name: "Nudeln", summary: { count: 0 }, records: [], price_history: [], product: products[2] };
    if ([`${D}/product_size`, `${D}/take_step`, `${D}/product_group`, `${D}/pack_take`].includes(msg.type)) {
      hass.wsCalls.push(msg);
      return { products, groups };
    }
    return base(msg);
  };
  const el = mount(hass);
  await go(el, "more");
  $(el, '[data-role="menu-stock"]').click();
  await flush();
  await flush();
  const group = $(el, ".stockgroup");
  assert.equal(group.querySelector(".name").textContent, "📦 Milch");
  assert.equal(group.querySelector(".sub").textContent, "Gruppe · 2 Produkte");
  // 6.12 (#271): sorted in by name, members right below it
  assert.deepEqual($$(el, ".stocklist .stockitem").map((i) => i.dataset.group || i.dataset.key), ["milch", "fettarme milch", "vollmilch", "nudeln"]);
  assert.ok($(el, '.stockgroupbox[data-group="milch"] .stockitem.member[data-key="vollmilch"]'));
  // 6.14.1: list or columns; the group stays one box with its members
  $(el, '[data-role="stock-layout"]').click();
  await flush();
  assert.ok($(el, ".stocklist.columns .stockgroupbox .groupmembers"));
  assert.equal($(el, '[data-role="stock-layout"]').textContent, "☰ Liste");
  $(el, '[data-role="stock-layout"]').click();
  await flush();
  assert.equal($(el, ".stocklist.columns"), null);
  // 6.12 (#270): search – a member hit shows its group; the brand-free product disappears
  const search = $(el, '[data-role="stock-search"]');
  search.value = "voll";
  search.dispatchEvent(new dom.window.Event("input"));
  assert.deepEqual($$(el, ".stocklist .stockitem").map((i) => i.dataset.group || i.dataset.key), ["milch", "vollmilch"]);
  search.value = "milch";
  search.dispatchEvent(new dom.window.Event("input"));
  assert.deepEqual($$(el, ".stocklist .stockitem").map((i) => i.dataset.group || i.dataset.key), ["milch", "fettarme milch", "vollmilch"]);
  search.value = "xyz";
  search.dispatchEvent(new dom.window.Event("input"));
  assert.match($(el, ".stocklist").textContent, /Nichts gefunden/);
  search.value = "";
  search.dispatchEvent(new dom.window.Event("input"));
  const min = group.querySelector('[data-role="group-min"]');
  min.value = "3";
  min.dispatchEvent(new dom.window.Event("change"));
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/group_min`), { type: `${D}/group_min`, group: "Milch", min: 3 });
  assert.equal($(el, ".stockgroup .badge").textContent, "zu wenig");
  assert.equal($(el, '[data-role="stock-search"]').value, "");
  const noodles = $$(el, ".stocklist .stockitem").find((i) => i.dataset.key === "nudeln");
  assert.match(noodles.textContent, /≈ 1 kg/);
  assert.match(noodles.querySelector(".price").textContent, /3,98 €\/kg/);
  assert.match(noodles.querySelector('[data-role="stock-store-prices"]').textContent, /Aldi 1,79 = 3,58 €\/kg/);
  assert.doesNotMatch($$(el, ".stocklist .stockitem").find((i) => i.dataset.key === "vollmilch").querySelector(".sub")?.textContent || "", /📦 Milch/);
  // product view: contents per piece, amount per tap, group (administrator); −2 takes the amount per tap
  await el.openProduct("nudeln");
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector('[data-role="product-size"]').placeholder, "500");
  assert.equal(form.querySelector('[data-role="take-step"]').value, "2");
  assert.equal(form.querySelector('[data-role="product-take"]').textContent, "−2");
  const size = form.querySelector('[data-role="product-size"]');
  size.value = "250";
  size.dispatchEvent(new dom.window.Event("change"));
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/product_size`), { type: `${D}/product_size`, content: "Nudeln", amount: 250, unit: "g" });
  const grp = form.querySelector('[data-role="product-group"]');
  grp.value = "Pasta";
  grp.dispatchEvent(new dom.window.Event("change"));
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/product_group`), { type: `${D}/product_group`, content: "Nudeln", group: "Pasta" });
});

test("6.11.2: every dialog has a ✕ in the top right corner that closes it", async () => {
  const el = mount(makeHass(DOSES));
  await flush();
  el.openHowItWorks();
  await flush();
  await flush();
  const form = $(el, "form.dialog");
  const close = form.firstElementChild;
  assert.equal(close.dataset.role, "dialog-close");
  assert.equal(close.getAttribute("aria-label"), "Schließen");
  assert.equal(form.querySelectorAll(":scope > .dialogclose").length, 1);
  close.click();
  assert.equal($(el, ".overlay").hidden, true);
  el.remove();
});

test("6.12 (#269): group suggestions in data care – into the group or no", async () => {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  let suggestions = [{ key: "milch", group: "Milch", members: ["Fettarme Milch", "Vollmilch"], exists: false }, { key: "ketchup", group: "Ketchup", members: ["Ketchup", "Ketchup Zero"], exists: false }];
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/data_gaps`) return { counts: { products: 0, group_suggestions: suggestions.length }, gaps: {}, products: [], group_suggestions: suggestions };
    if (msg.type === `${D}/group_suggestion`) {
      hass.wsCalls.push(msg);
      suggestions = suggestions.filter((sg) => sg.key !== msg.key);
      return { suggestions, groups: [] };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await el.openDataCare();
  const rows = () => $$(el, ".groupsuggest");
  assert.deepEqual(rows().map((r) => r.querySelector(".name").textContent), ["Milch: Fettarme Milch · Vollmilch", "Ketchup: Ketchup · Ketchup Zero"]);
  rows()[1].querySelector('[data-role="group-suggest-no"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/group_suggestion`), { type: `${D}/group_suggestion`, key: "ketchup", accept: false, group: "Ketchup", members: ["Ketchup", "Ketchup Zero"] });
  rows()[0].querySelector('[data-role="group-suggest-yes"]').click();
  await flush();
  assert.equal(hass.wsCalls.filter((m) => m.type === `${D}/group_suggestion`)[1].accept, true);
  assert.equal(rows().length, 0);
});

test("6.14 (Block 51): portions and cost in a recipe, meals, notes, week cost, week shopping, tomorrow", async () => {
  document.body.innerHTML = "";
  const hass = makeHass(DOSES, { recipes: [{ id: "r1", title: "Burger", servings: 4, ingredients: ["500 g Hackfleisch", "2 Eier"], steps: [], source: "manual", created: "1" }] });
  const base = hass.callWS;
  const sent = callLog();
  const today = new Date();
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/recipe_info`) {
      sent.push(msg);
      const n = msg.servings || 4;
      return { servings: 4, for: n, factor: n / 4, lines: [`${125 * n} g Hackfleisch`, `${n / 2} Eier`], cost: { total: 1.4 * n, unpriced: 0, per_serving: 1.4 } };
    }
    if (msg.type === `${D}/plan_list`) return {
      plans: [
        { id: "p1", date: iso, title: "Reste", meal: "Mittag", kind: "note", missing: [], containers: [] },
        { id: "p2", date: iso, title: "Burger", meal: "Abend", kind: "dish", missing: [], containers: [], cost: { total: 5.6, unpriced: 1 } },
      ],
      thaw: [], meals: ["Frühstück", "Mittag", "Abend"], week_cost: { total: 5.6, unpriced: 1 },
    };
    if (msg.type === `${D}/plan_week_shopping`) {
      sent.push(msg);
      return { added: ["Sahne (300 ml)"], already: [] };
    }
    if ([`${D}/plan_move`, `${D}/plan_add`].includes(msg.type)) {
      sent.push(msg);
      return { date: iso, plan: {} };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  await flush();
  $(el, '.recipe[data-id="r1"] h3').click();
  await flush();
  await flush();
  const recipe = () => $(el, '.recipe[data-id="r1"]');
  assert.match(recipe().querySelector('[data-role="recipe-persons"]').textContent, /4 Personen/);
  assert.equal(recipe().querySelector('[data-role="recipe-cost"]').textContent, "💶 ca. 1,40 € pro Portion · 5,60 € gesamt");
  recipe().querySelector('[data-role="persons-minus"]').click();
  await flush();
  await flush();
  assert.deepEqual(sent.at(-1), { type: `${D}/recipe_info`, recipe_id: "r1", servings: 3 });
  assert.deepEqual([...recipe().querySelectorAll("li")].map((li) => li.textContent.replace("✓ ", "")), ["375 g Hackfleisch", "1½ Eier"]); // 7.8 (#397): as a fraction
  assert.match(recipe().querySelector('[data-role="recipe-persons"]').textContent, /3 Personen.*\(Rezept für 4\)/);
  // the week tab: meals, a note, the cost and one shopping list for the week
  $(el, '[data-role="recipe-tabs"] [data-tab="week"]').click();
  await flush();
  const box = $(el, "section.planned");
  assert.deepEqual([...box.querySelectorAll("li .day")].map((d) => d.textContent.split(" · ")[1]), ["Mittag", "Abend"]);
  assert.equal(box.querySelector('li[data-plan="p1"] .title').textContent, "📝 Reste");
  assert.equal(box.querySelector('li[data-plan="p2"] [data-role="plan-cost"]').textContent, "ca. 5,60 € · 1 ohne Preis");
  assert.equal(box.querySelector('[data-role="plan-week-cost"]').textContent, "Diese Woche ca. 5,60 € · 1 ohne Preis");
  box.querySelector('[data-role="plan-week-shopping"]').click();
  await flush();
  assert.equal(sent.at(-1).type, `${D}/plan_week_shopping`);
  assert.match($(el, ".notice").textContent, /Sahne \(300 ml\)/);
  box.querySelector('li[data-plan="p2"] [data-role="plan-tomorrow"]').click();
  await flush();
  assert.deepEqual(sent.at(-1), { type: `${D}/plan_move`, plan_id: "p2", days: 1 });
  // a note entry with its meal
  $(el, '[data-role="plan-entry"]').click();
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector("h2").textContent, "📝 Eintrag im Wochenplan");
  form.querySelector('[data-f="title"]').value = "Auswärts essen";
  form.querySelector('[data-f="meal"]').value = "Mittag";
  form.querySelector("button.submit").click();
  await flush();
  const added = sent.find((m) => m.type === `${D}/plan_add`);
  assert.equal(added.title, "Auswärts essen");
  assert.equal(added.meal, "Mittag");
  assert.equal(added.recipe_id, undefined);
});

test("6.15 (Block 61): recipe in a recipe, only-check ingredients, nutrition per serving", async () => {
  document.body.innerHTML = "";
  const hass = makeHass(DOSES, { recipes: [{ id: "r1", title: "Pizza", servings: 2, ingredients: ["Pizzateig", "200 g Käse"], steps: [], source: "manual", created: "1" }] });
  const base = hass.callWS;
  const sent = callLog();
  let checkOnly = false;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/recipe_info`) return {
      servings: 2, for: 2, factor: 1, lines: ["500 g Mehl", "200 g Käse"],
      parts: [{ line: "500 g Mehl", from: "Pizzateig" }, { line: "200 g Käse", ...(checkOnly ? { check_only: true } : {}) }],
      cost: { total: null, unpriced: 2 }, nutrition: { kcal: 350, protein: 25, fat: 28, carbs: 1, complete: false, missing: 1 },
    };
    if (msg.type === `${D}/cook_check`) return {
      title: "Pizza", ingredients: [
        { line: "500 g Mehl", from: "Pizzateig", staple: false, matches: [{ device_id: "d1", content: "Mehl" }], pick: "d1" },
        { line: "200 g Käse", staple: false, matches: [{ device_id: "d2", content: "Käse" }], pick: checkOnly ? null : "d2", ...(checkOnly ? { check_only: true } : {}) },
      ],
    };
    if (msg.type === `${D}/recipe_check_only`) {
      sent.push(msg);
      checkOnly = msg.check_only;
      return { check_only: ["käse"] };
    }
    if (msg.type === `${D}/cook_done`) {
      sent.push(msg);
      return { emptied: 0, taken: 1 };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  await flush();
  $(el, '.recipe[data-id="r1"] h3').click();
  await flush();
  await flush();
  const recipe = $(el, '.recipe[data-id="r1"]');
  assert.equal(recipe.querySelector('[data-role="recipe-from"]').textContent, "📖 Pizzateig");
  assert.equal(recipe.querySelector('[data-role="recipe-nutrition"]').textContent, "🍎 pro Portion: 350 kcal · Eiweiß 25 g · Fett 28 g · Kohlenhydrate 1 g (unvollständig)");
  await el.openCookDialog({ id: "r1", title: "Pizza" });
  await flush();
  let form = $(el, "form.dialog");
  const boxes = [...form.querySelectorAll('[data-role="cook-check-only"]')];
  assert.equal(boxes.length, 1); // not for lines of the recipe in the recipe
  boxes[0].checked = true;
  boxes[0].dispatchEvent(new dom.window.Event("change"));
  await flush();
  await flush();
  assert.deepEqual(sent[0], { type: `${D}/recipe_check_only`, recipe_id: "r1", line: "200 g Käse", check_only: true });
  form = $(el, "form.dialog");
  assert.match(form.textContent, /🔍 da – wird nicht ausgebucht/);
  form.querySelector('[data-role="cook-take"]').click();
  await flush();
  assert.deepEqual(sent.find((m) => m.type === `${D}/cook_done`).device_ids, ["d1"]);
});

// ---------- Block 62 (6.16): journal, features, pieces per pack ----------


test("6.16: journal line and time", () => {
  const t = journalTexts({ language: "de" });
  const now = new Date(2026, 11, 1, 18, 0);
  assert.equal(journalWhen(new Date(2026, 11, 1, 14, 32).toISOString(), t, "de", now), "heute 14:32");
  assert.equal(journalWhen(new Date(2026, 10, 30, 9, 5).toISOString(), t, "de", now), "gestern 09:05");
  const moved = journalLine({ kind: "moved", content: "Ketchup", n: 2, from: { area: "Keller", compartment: "Regal" }, to: { area: "Küche", compartment: "" }, user: "Yan", ts: new Date(2026, 11, 1, 14, 32).toISOString() }, t, "de");
  assert.equal(moved.icon, "↔️");
  assert.equal(moved.title, "Ketchup 2");
  assert.match(moved.sub, /^Umgeräumt · Keller · Regal → Küche · Yan · /);
  const used = journalLine({ kind: "eaten", item_kind: "household", content: "Klopapier", n: 1, from: { area: null, compartment: "" }, user: null, ts: "x" }, t, "de");
  assert.equal(used.title, "Klopapier −1");
  assert.equal(used.sub, "Verbraucht · ohne Bereich · Automatik");
});

test("6.16: journal dialog – filters and undo for administrators", async () => {
  const hass = makeHass(DOSES);
  let records = [
    { id: "j2", ts: new Date().toISOString(), kind: "thrown", content: "Senf", item_kind: "pack", n: 1, from: { area_id: "kitchen", area: "Küche", compartment: "" }, to: null, user_id: "u1", user: "Yan", can_undo: true },
    { id: "j1", ts: new Date().toISOString(), kind: "added", content: "Ketchup", item_kind: "pack", n: 3, from: null, to: { area_id: "cellar", area: "Keller", compartment: "" }, user_id: "u2", user: "Anna", can_undo: false, undone: "x" },
  ];
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/journal`) {
      hass.wsCalls.push(msg);
      return { records: msg.kind ? records.filter((r) => r.kind === msg.kind) : records, users: [{ id: "u2", name: "Anna" }, { id: "u1", name: "Yan" }], areas: [{ id: "cellar", name: "Keller" }], days: 30 };
    }
    if (msg.type === `${D}/journal_undo`) {
      hass.wsCalls.push(msg);
      records = records.map((r) => (r.id === msg.record_id ? { ...r, undone: "y", can_undo: false } : r));
      return { record: {} };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await go(el, "more");
  $(el, '[data-role="menu-journal"]').click();
  await flush();
  await flush();
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector("h2").textContent, "📒 Journal");
  assert.deepEqual([...form.querySelectorAll('[data-f="journal-user"] option')].map((o) => o.textContent), ["Alle Personen", "Anna", "Yan"]);
  const rows = [...form.querySelectorAll('[data-role="journal-row"]')];
  assert.deepEqual(rows.map((r) => r.querySelector(".name").textContent), ["Senf −1", "Ketchup +3"]);
  assert.ok(rows[1].classList.contains("undone"));
  assert.equal(rows[1].querySelector('[data-role="journal-undo"]'), null);
  rows[0].querySelector('[data-role="journal-undo"]').click();
  await flush();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/journal_undo`), { type: `${D}/journal_undo`, record_id: "j2" });
  assert.equal(form.querySelector('[data-role="journal-undo"]'), null);
  const kind = form.querySelector('[data-f="journal-kind"]');
  kind.value = "thrown";
  kind.dispatchEvent(new dom.window.Event("change"));
  await flush();
  await flush();
  assert.equal(hass.wsCalls.filter((m) => m.type === `${D}/journal`).at(-1).kind, "thrown");
  assert.equal(form.querySelectorAll('[data-role="journal-row"]').length, 1);

  // users without admin rights only read
  const user = makeHass(DOSES, { admin: false });
  user.callWS = hass.callWS;
  const other = mount(user);
  await flush();
  await other.openJournal();
  assert.equal($(other, '[data-role="journal-undo"]'), null);
});

test("6.16: switched-off features disappear from the dashboard", async () => {
  const hass = makeHass([...DOSES, { id: "h1", name: "Artikel 1", area: "kitchen", content: "Klopapier", days: null }]);
  const base = hass.callWS;
  hass.callWS = async (msg) => (msg.type === `${D}/settings` ? { recipe_days: 3, features: { medicines: false, vouchers: false, prices: false, recipes: false, meal_plan: false } } : base(msg));
  const el = mount(hass);
  await flush();
  await flush();
  assert.ok(el.hasAttribute("no-prices"));
  assert.deepEqual($$(el, "nav button").map((b) => b.dataset.view), ["start", "containers", "shopping", "more"]);
  await go(el, "containers");
  assert.deepEqual($$(el, ".scope button").map((b) => b.dataset.scope), ["food", "household"]);
  el.openAddMenu();
  const roles = [...$(el, "form.dialog").querySelectorAll(".choice")].map((b) => b.dataset.role);
  assert.ok(roles.includes("add-household"));
  assert.ok(!roles.includes("add-medicine") && !roles.includes("add-voucher"));
  // switched on again: everything is back
  el.applyFeatures({});
  assert.ok(!el.hasAttribute("no-prices"));
  assert.ok($$(el, "nav button").some((b) => b.dataset.view === "recipes"));
});

test("6.16: pieces per pack when adding food packs", () => {
  assert.equal(piecesOfPackage({ package: "5 x 21 g" }), 5);
  assert.equal(piecesOfPackage({ package: "6 × 0,33 l" }), 6);
  assert.equal(piecesOfPackage({ package: "500 g" }), 0);
  assert.equal(piecesOfPackage({ pack_size: 8, package: "5 x 21 g" }), 8);
  assert.deepEqual(buildItems("pack", [{ content: "Kinderriegel", quantity: "2", packSize: "5", unit: "pieces" }]), [{ content: "Kinderriegel", quantity: 2, unit: "pieces", pack_size: 5 }]);
  assert.deepEqual(buildItems("pack", [{ content: "Nudeln", quantity: "3", packSize: "", unit: "pieces" }]), [{ content: "Nudeln", quantity: 3, unit: "pieces" }]);
});

test("6.16: the pack dialog takes pieces per pack", async () => {
  const hass = makeHass(DOSES);
  const el = mount(hass);
  await flush();
  el.openItemsDialog("pack");
  const form = $(el, "form.dialog");
  form.querySelector('[data-i="content"]').value = "Kinderriegel";
  form.querySelector('[data-i="quantity"]').value = "2";
  form.querySelector('[data-i="packSize"]').value = "5";
  form.querySelector("button.submit").click();
  await flush();
  await flush();
  const created = hass.wsCalls.find((m) => m.type === `${D}/create_items`);
  assert.deepEqual(created.items, [{ content: "Kinderriegel", quantity: 2, unit: "pieces", pack_size: 5 }]);
});

test("6.16.2: recipe ideas started from the week tab show on the recipe tab, errors with details", async () => {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === "call_service" && msg.service === "suggest_recipes") throw new Error("The AI recipe suggestion failed: not a valid option");
    if (msg.type === `${D}/plan_list`) return { plans: [], thaw: [], meals: [] };
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  $(el, '[data-role="recipe-tabs"] [data-tab="week"]').click();
  await flush();
  await el.generateRecipes();
  await flush();
  assert.equal($(el, '[data-role="recipe-tabs"] .active').dataset.tab, "recipes");
  assert.match($(el, '[data-role="recipes-error"] .errordetail').textContent, /not a valid option/);
});

test("6.16.2: week suggestion – an AI failure is an error with details", async () => {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  hass.callWS = async (msg) => (msg.type === `${D}/plan_suggest` ? { days: [], others: [], error: "Kein Guthaben", expiring: 2 } : base(msg));
  const el = mount(hass);
  await flush();
  await el.openWeekSuggest();
  await flush();
  const box = $(el, '[data-role="week-error"]');
  assert.match(box.querySelector(".error").textContent, /KI konnte keine Gerichte vorschlagen/);
  assert.equal(box.querySelector(".errordetail").textContent, "Details: Kein Guthaben");
});

// ---------- Block 67 (6.17): balance and goals ----------
