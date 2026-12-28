// Dashboard tests, part 6 of 6 (shared setup: dashboard-setup.mjs).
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

test("6.17: statistics – rescued, goal, trends and the year review", async () => {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  const STATS = {
    emptied: 3, eaten: 2, thrown: 1, unknown: 0, waste_percent: 33, avg_days_stored: null, top_thrown: [], top_eaten: [], thrown_by_area: [],
    months: [{ month: "2026-11", eaten: 2, thrown: 1 }], containers: { total: 5, filled: 4, empty: 1, expired: 0, soon: 0, undated: 0 },
    rescued: 2, rescued_value: 4.89, rescued_priced: 2,
    goal: { goal: 5, month: "2026-11", percent: 33, eaten: 2, thrown: 1, reached: false },
    trends: [{ category: "bread", thrown: 4, before: 1, trend: "up", share: 50, tip: "Kleiner kaufen" }],
  };
  const YEAR = { year: 2026, eaten: 40, rescued: 6, rescued_value: 12.5, thrown: 4, thrown_value: 7, waste_percent: 9, top_eaten: [{ content: "Lachs", count: 5 }], top_thrown: [{ content: "Brot", count: 3 }], previous: { year: 2025, eaten: 30, thrown: 6, waste_percent: 17 }, empty: false };
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/statistics`) return STATS;
    if (msg.type === `${D}/year_review`) {
      hass.wsCalls.push(msg);
      return { ...YEAR, year: msg.year || 2026 };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await el.setView("stats");
  await flush();
  await flush();
  assert.match($(el, '[data-role="rescued"]').textContent, /🛟 2 gerettet.*4,89 €/);
  assert.match($(el, '[data-role="goal"]').textContent, /33 % weggeworfen – Ziel: unter 5 %/);
  const trend = $(el, '[data-role="trends"] li');
  assert.equal(trend.querySelector(".name").textContent, "Brot & Gebäck");
  assert.match(trend.textContent, /↑ mehr.*4× weggeworfen \(vorher 1×\) · 50 %.*Kleiner kaufen/);
  // period "Year": the year review
  const period = $(el, "main .bar select");
  period.value = "year";
  period.dispatchEvent(new Event("change"));
  await flush();
  await flush();
  const year = $(el, '[data-role="year"]');
  assert.equal(year.querySelector("h3").textContent, "📅 Jahresrückblick 2026");
  assert.match(year.textContent, /40gegessen.*6gerettet.*4weggeworfen/);
  assert.match(year.textContent, /Weggeworfen: 9 % \(Vorjahr 17 %\)/);
  assert.equal($(el, '[data-role="year-top-eaten"] li .name').textContent, "Lachs");
  const pick = $(el, '[data-role="year-pick"]');
  pick.value = String(new Date().getFullYear() - 1);
  pick.dispatchEvent(new Event("change"));
  await flush();
  assert.equal(hass.wsCalls.filter((m) => m.type === `${D}/year_review`).at(-1).year, new Date().getFullYear() - 1);
});

test("6.17: the start page shows the month against the goal", async () => {
  const hass = makeHass(DOSES);
  hass.month = { label: "Dezember 2026", empty: false, eaten: 3, thrown: 0, waste_percent: 0, goal: 5, goal_reached: true };
  const el = mount(hass);
  await flush();
  await flush();
  assert.equal($(el, '[data-role="goal-line"]').textContent, "🎯 Dezember: 0 % weggeworfen – Ziel erreicht");
});

test("6.17: recipe from photo or PDF – two ways", async () => {
  const hass = makeHass(DOSES);
  hass.fetchWithAuth = async () => ({ ok: false, json: async () => ({}) });
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  $(el, '[data-role="photo"]').click();
  const form = $(el, "form.dialog");
  assert.deepEqual([...form.querySelectorAll(".choice")].map((b) => b.dataset.role), ["recipe-photo", "recipe-pdf"]);
  let clicked = null;
  el._photoInput.click = () => (clicked = el._photoInput.accept);
  form.querySelector('[data-role="recipe-pdf"]').click();
  assert.equal(clicked, "application/pdf");
  assert.equal(el._photoInput.multiple, false);
  $(el, '[data-role="photo"]').click();
  $(el, "form.dialog").querySelector('[data-role="recipe-photo"]').click();
  assert.equal(clicked, "image/*");
  assert.equal(el._photoInput.multiple, true);
});

test("6.17: print the meal plan – a signed link, with or without the shopping list", async () => {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === "auth/sign_path") {
      hass.wsCalls.push(msg);
      return { path: `${msg.path}&authSig=x` };
    }
    if (msg.type === `${D}/plan_list`) return { plans: [], thaw: [], meals: [] };
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  $(el, '[data-role="recipe-tabs"] [data-tab="week"]').click();
  await flush();
  $(el, '[data-role="plan-print"]').click();
  await flush();
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector('[data-role="print-open"]').getAttribute("href"), "/api/larder/week_plan.html?days=7&authSig=x");
  const box = form.querySelector('[data-f="print-shopping"]');
  box.checked = true;
  box.dispatchEvent(new Event("change"));
  await flush();
  assert.equal(form.querySelector('[data-role="print-open"]').getAttribute("href"), "/api/larder/week_plan.html?days=7&shopping=1&authSig=x");
});

// ---------- Block 68 (6.18): quick put-away ----------

test("6.18: the one list – new products with name and kind, saved with the other changes", async () => {
  const hass = makeHass(DOSES);
  const rows = [
    { device_id: "n1", content: "Develey Senf mittelscharf 250ml", kind: "pack", day: "2026-12-03", added: 1, count: 1, area_id: "kitchen", area: "Küche", compartment: "", best_before: null, price: null },
    { device_id: "p1", content: "Milch", kind: "pack", day: "2026-12-03", added: 2, count: 2, area_id: "kitchen", area: "Küche", compartment: "", best_before: null, price: null },
  ];
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/put_away_recent`) return { rows };
    if (msg.type === `${D}/put_away_save`) {
      hass.wsCalls.push(msg);
      return { saved: msg.rows.length };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await el.openPutAwayList(["n1", "p1"], { newIds: ["n1"] });
  const form = $(el, "form.dialog");
  // right after putting away everything shows (not only the incomplete ones)
  assert.deepEqual([...form.querySelectorAll(".putedit")].map((r) => r.dataset.id), ["n1", "p1"]);
  const fresh = form.querySelector('.putedit[data-id="n1"]');
  assert.equal(fresh.querySelector('[data-f="pa-name"]').value, "Develey Senf mittelscharf 250ml");
  assert.equal(form.querySelector('.putedit[data-id="p1"] [data-f="pa-name"]'), null);
  fresh.querySelector('[data-f="pa-name"]').value = "Senf mittelscharf";
  fresh.querySelector('[data-f="pa-kind"]').value = "household";
  fresh.querySelector('[data-f="pa-date"]').value = "2027-06-30";
  form.querySelector('[data-role="putaway-save"]').click();
  await flush();
  await flush();
  const saved = hass.wsCalls.find((m) => m.type === `${D}/put_away_save`);
  assert.deepEqual(saved.rows, [{ device_id: "n1", added: 1, best_before: "2027-06-30", content: "Senf mittelscharf", kind: "household" }]);
  assert.match(form.querySelector(".hint").textContent, /„Später“/);
});

test("6.18: start page – reminder of what was put away without a best-before date", async () => {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/put_away_recent`) {
      return { rows: [
        { device_id: "a", content: "Erbsen", kind: "pack", best_before: null, price: 1 },
        { device_id: "b", content: "Klopapier", kind: "household", best_before: null, price: null },
        { device_id: "c", content: "Nudeln", kind: "pack", best_before: "2028-01-01", price: null },
        // 7.12.1 (#423): "Genuss / Hobby" needs no best-before date
        { device_id: "d", content: "Rotwein", kind: "pack", best_before: null, price: 9, leisure: true },
      ] };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await flush();
  const reminder = $(el, '[data-role="putaway-reminder"]');
  assert.equal(reminder.textContent, "📝 1 eingeräumt ohne MHD – jetzt ergänzen");
  reminder.click();
  await flush();
  assert.equal($(el, "form.dialog h2").textContent, "Zuletzt eingeräumt");
});

// ---------- Block 65 (6.19): back to the community ----------

test("6.19: product view – send to Open Food Facts only with account, barcode and as administrator", async () => {
  globalThis.File = dom.window.File;
  globalThis.FormData = dom.window.FormData;
  const hass = makeHass(DOSES);
  const posts = [];
  const base = hass.callWS;
  let account = true;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/community_status`) return { account, user: "yan", test: true, shops: {} };
    if (msg.type === `${D}/product_history`) {
      return { name: "Senf", records: [], summary: { count: 0 }, product: { key: "senf", name: "Senf mittelscharf", count: 1, places: [], brand: "Develey", package: "250 ml", ean: "4006300000017", kind: "pack" } };
    }
    return base(msg);
  };
  hass.fetchWithAuth = async (url, init) => {
    posts.push({ url, fields: Object.fromEntries([...init.body.entries()].filter(([, v]) => typeof v === "string")) });
    return { ok: true, json: async () => ({ code: "4006300000017", test: true }) };
  };
  const el = mount(hass);
  await flush();
  await el.openProduct("Senf");
  const form = $(el, "form.dialog");
  form.querySelector('[data-role="off-send"]').click();
  assert.equal(form.querySelector('[data-f="off-code"]').value, "4006300000017");
  assert.equal(form.querySelector('[data-f="off-brand"]').value, "Develey");
  assert.match(form.textContent, /Testserver/);
  form.querySelector('[data-f="off-category"]').value = "Senf";
  form.querySelector('[data-role="off-submit"]').click();
  await flush();
  await flush();
  assert.equal(posts[0].url, "/api/larder/community/product");
  assert.deepEqual(posts[0].fields, { code: "4006300000017", name: "Senf mittelscharf", brand: "Develey", quantity: "250 ml", category: "Senf", product_type: "food" });
  assert.match($(el, ".notice").textContent, /Open Food Facts gesendet/);
  // without an account (or not admin) no button
  account = false;
  el._community = null;
  await el.openProduct("Senf");
  assert.equal($(el, '[data-role="off-send"]'), null);
  account = true;
  el._community = null;
  hass.user.is_admin = false;
  await el.openProduct("Senf");
  assert.equal($(el, '[data-role="off-send"]'), null);
});

test("6.19: share prices – receipt photo shown, sent only after the check, shop remembered; never for a PDF", async () => {
  globalThis.File = dom.window.File;
  globalThis.FormData = dom.window.FormData;
  globalThis.URL.createObjectURL = () => "blob:proof";
  const hass = makeHass(DOSES);
  const posts = [];
  const rows = [
    { device_id: "a", content: "Milch", kind: "pack", ean: "4000000000001", price: 1.19, best_before: null },
    { device_id: "b", content: "Brötchen", kind: "pack", ean: null, price: 0.5, best_before: null },
    { device_id: "c", content: "Alt", kind: "pack", ean: "4000000000002", price: 2, best_before: null },
  ];
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/community_status`) return { account: true, user: "yan", test: true, shops: {} };
    if (msg.type === `${D}/put_away_recent`) return { rows };
    if (msg.type === `${D}/shop_search`) return { places: [{ osm_id: 123, osm_type: "NODE", name: "REWE", address: "REWE, Haunstetter Str., Augsburg" }] };
    if (msg.type === `${D}/shop_location`) {
      hass.wsCalls.push(msg);
      return { shops: { rewe: { osm_id: 123, osm_type: "NODE", name: "REWE" } } };
    }
    return base(msg);
  };
  hass.fetchWithAuth = async (url, init) => {
    posts.push({ url, fields: Object.fromEntries([...init.body.entries()].filter(([, v]) => typeof v === "string")), file: init.body.get("photo") });
    return { ok: true, json: async () => ({ sent: 1 }) };
  };
  const el = mount(hass);
  await flush();
  // a PDF invoice: no button
  el._receiptProof = { file: new File(["%PDF"], "rechnung.pdf", { type: "application/pdf" }), store: "REWE" };
  await el.openPutAwayList(["a", "b"]);
  assert.equal($(el, '[data-role="prices-share"]'), null);
  el._receiptProof = { file: new File(["jpg"], "bon.jpg", { type: "image/jpeg" }), store: "REWE" };
  await el.openPutAwayList(["a", "b"]);
  $(el, '[data-role="prices-share"]').click();
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector(".proofimg").getAttribute("src"), "blob:proof");
  assert.equal(form.querySelectorAll(".pricelist li").length, 1); // only the product of this receipt with a barcode
  assert.match(form.textContent, /1 ohne Strichcode/);
  form.querySelector('[data-role="prices-submit"]').click();
  await flush();
  assert.equal(posts.length, 0); // photo not checked yet
  assert.match(form.textContent, /persönliche Daten/);
  form.querySelector('[data-f="proof-ok"]').checked = true;
  form.querySelector('[data-role="prices-submit"]').click();
  await flush();
  assert.equal(posts.length, 0); // no shop yet
  form.querySelector('[data-role="shop-find"]').click();
  await flush();
  form.querySelector('[data-role="shop-pick"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/shop_location`), { type: `${D}/shop_location`, store: "REWE", osm_id: 123, osm_type: "NODE", name: "REWE" });
  form.querySelector('[data-role="prices-submit"]').click();
  await flush();
  await flush();
  assert.equal(posts[0].url, "/api/larder/community/prices");
  assert.deepEqual(JSON.parse(posts[0].fields.prices), [{ product_code: "4000000000001", price: 1.19 }]);
  assert.deepEqual(JSON.parse(posts[0].fields.location), { osm_id: 123, osm_type: "NODE", name: "REWE" });
  assert.equal(posts[0].file.name, "bon.jpg");
  assert.equal(el._receiptProof, null);
});

// ---------- Block 59 (6.20): shopping together, quick access ----------

test("6.20: templates and 'I am going shopping' on the Shopping page", async () => {
  const hass = makeHass(DOSES);
  let templates = [{ key: "grillen", name: "Grillen", items: ["Würstchen", "Senf"] }];
  hass.callWS = (base => async (msg) => {
    if (msg.type.startsWith(`${D}/shopping_`)) hass.wsCalls.push(msg);
    if (msg.type === `${D}/shopping_mode`) return { order: ["dry"], store: "Rewe", stores: [{ name: "Rewe" }], items: [{ list: "todo.einkaufen", list_name: "Einkaufen", uid: "u1", summary: "Milch (2×)", section: "dry", known: true }] };
    if (msg.type === `${D}/shopping_templates`) return { templates };
    if (msg.type === `${D}/shopping_template_apply`) return { name: "Grillen", added: ["Würstchen"], already: ["Senf"], failed: [] };
    if (msg.type === `${D}/shopping_template_save`) {
      templates = [...templates, { key: "pizza", name: msg.name, items: msg.items }];
      return { key: "pizza", templates };
    }
    if (msg.type === `${D}/shopping_started`) return { message: "…", store: msg.store };
    return base(msg);
  })(hass.callWS);
  const el = mount(hass);
  await flush();
  await go(el, "shopping");
  await flush();
  await flush();
  // one tap: the template onto the list
  const chip = $(el, '[data-role="shop-template"]');
  assert.equal(chip.textContent, "📋 Grillen");
  chip.click();
  await flush();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/shopping_template_apply`), { type: `${D}/shopping_template_apply`, key: "grillen" });
  assert.match($(el, ".notice").textContent, /Grillen: 1 auf die Liste, 1 standen schon drauf/);
  // I am going shopping – with the chosen store
  $(el, '[data-role="shop-going"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/shopping_started`), { type: `${D}/shopping_started`, store: "Rewe" });
  assert.match($(el, ".notice").textContent, /Dem Haushalt gesagt \(Rewe\)/);
  // a new template from the open items, under ⋯
  $(el, '[data-role="shop-more"]').click();
  $(el, '[data-role="shop-templates"]').click();
  await flush();
  await flush();
  const form = $(el, "form.dialog");
  form.querySelector('[data-role="template-new"]').click();
  form.querySelector('[data-f="template-name"]').value = "Pizza-Abend";
  form.querySelector('[data-f="template-items"]').value = "Mehl\nHefe";
  form.querySelector('[data-role="template-from-list"]').click();
  assert.equal(form.querySelector('[data-f="template-items"]').value, "Mehl\nHefe\nMilch");
  form.querySelector('[data-role="template-save"]').click();
  await flush();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/shopping_template_save`), { type: `${D}/shopping_template_save`, name: "Pizza-Abend", items: ["Mehl", "Hefe", "Milch"] });
  assert.equal(form.querySelectorAll(".templaterow").length, 2);
});

test("6.20: quick access – links in More, ?scan=putaway opens put away, a new tag as a shortcut", async () => {
  document.body.innerHTML = "";
  window.history.replaceState(null, "", "/larder?scan=putaway");
  const hass = makeHass(DOSES);
  hass.callWS = (base => async (msg) => {
    if (msg.type === `${D}/tag_shortcuts`) return { shortcuts: { kuehlschrank: "putaway" } };
    if (msg.type === `${D}/tag_shortcut`) {
      hass.wsCalls.push(msg);
      return { shortcuts: {} };
    }
    return base(msg);
  })(hass.callWS);
  const el = mount(hass);
  await flush();
  await flush();
  assert.equal(window.location.search, "");
  const form = $(el, "form.dialog");
  assert.equal(el._overlay.hidden, false);
  el._closeDialog();
  window.history.replaceState(null, "", "/");
  // More → 📲 Quick access
  await go(el, "more");
  $(el, '[data-role="menu-quick"]').click();
  await flush();
  await flush();
  const codes = [...form.querySelectorAll('[data-quick="putaway"] code')].map((c) => c.textContent);
  assert.equal(codes[0], "homeassistant://navigate/larder?scan=putaway");
  assert.match(codes[1], /\/larder\?scan=putaway$/);
  assert.deepEqual([...form.querySelectorAll("[data-quick]")].map((b) => b.dataset.quick), ["putaway", "take", "add", "shopping"]);
  assert.match(form.textContent, /kuehlschrank → 📥 Einräumen/);
  // a new tag: as a shortcut
  el.openAssignTag("neu-3");
  form.querySelector('[data-role="assign-shortcut-take"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/tag_shortcut`), { type: `${D}/tag_shortcut`, tag_id: "neu-3", action: "take" });
  assert.match($(el, ".notice").textContent, /Tag öffnet jetzt: 📷 Scannen und entnehmen/);
});

// ---------- Block 70 (6.22): batteries and rechargeables ----------

test("6.22: batteries – start page line, devices, stock by type, rechargeables", async () => {
  let data = {
    threshold: 20,
    options: ["AA", "AAA", "CR2032"],
    devices: [
      { device_id: "d1", name: "Bewegungsmelder Flur", area: "Flur", level: 12, low: true, type: "CR2032", count: 1, source: "own", in_stock: 3, enough: true, replaced: null },
      { device_id: "d2", name: "Thermostat Bad", area: null, level: 80, low: false, type: "AA", count: 2, source: "auto", in_stock: 0, enough: false, replaced: "2026-11-01" },
    ],
    types: [
      { type: "AA", count: 0, minimum: 0, products: [], devices: 1, listed: false },
      { type: "CR2032", count: 3, minimum: 0, products: [{ name: "Varta CR2032", count: 3 }], devices: 1, listed: false },
    ],
    rechargeables: [{ id: "k1", name: "Kamera-Akku", interval: 30, last: "2026-10-01", cycles: 4, due: true, due_on: "2026-10-31", overdue_days: 3 }],
  };
  const hass = makeHass(DOSES);
  hass.callWS = (base => async (msg) => {
    if (msg.type.includes("batter") || msg.type.includes("rechargeable")) hass.wsCalls.push(msg);
    if (msg.type === `${D}/batteries`) return data;
    if (msg.type === `${D}/battery_replaced`) return { name: "Bewegungsmelder Flur", type: "CR2032", taken: 1, missing: 0, overview: data };
    if (msg.type === `${D}/battery_minimum` || msg.type === `${D}/battery_device_set`) return data;
    if (msg.type === `${D}/rechargeable_charged`) {
      data = { ...data, rechargeables: [{ ...data.rechargeables[0], due: false, cycles: 5 }] };
      return { charged: data.rechargeables[0], ...data };
    }
    return base(msg);
  })(hass.callWS);
  const el = mount(hass);
  await flush();
  await flush();
  const line = $(el, '[data-role="battery-reminder"]');
  assert.equal(line.textContent, "🔋 1 Gerät braucht Batterien · 🔌 1 Akku laden");
  line.click();
  await flush();
  await flush();
  const form = $(el, "form.dialog");
  const rows = [...form.querySelectorAll("[data-device]")];
  assert.deepEqual(rows.map((r) => r.dataset.device), ["d1", "d2"]);
  assert.match(rows[1].textContent, /keine im Vorrat · erkannt/);
  rows[0].querySelector('[data-role="battery-replaced"]').click();
  await flush();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/battery_replaced`), { type: `${D}/battery_replaced`, device_id: "d1" });
  assert.match($(el, ".notice").textContent, /1 CR2032 aus dem Vorrat genommen/);
  // a minimum per type
  const min = $(el, 'form.dialog [data-battery="AA"] [data-f="battery-minimum"]');
  min.value = "4";
  min.dispatchEvent(new window.Event("change"));
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/battery_minimum`), { type: `${D}/battery_minimum`, battery: "AA", min: 4 });
  // charged
  $(el, 'form.dialog [data-role="rechargeable-charged"]').click();
  await flush();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/rechargeable_charged`), { type: `${D}/rechargeable_charged`, key: "k1" });
  assert.match($(el, "form.dialog").textContent, /5 Zyklen/);
});

test("6.23: rechargeables – a box with type and number, empty, a new tag as a rechargeable", async () => {
  let data = {
    threshold: 20,
    options: ["AA", "AAA"],
    devices: [],
    types: [{ type: "AA", count: 0, minimum: 0, products: [], devices: 0, listed: false, rechargeable: { count: 12, charged: 12 } }],
    rechargeables: [{ id: "k1", name: "Eneloop Box 1", interval: 0, last: null, cycles: 0, due: false, battery: "AA", count: 12, state: "charged", tag: true }],
  };
  const hass = makeHass(DOSES);
  hass.callWS = (base => async (msg) => {
    if (msg.type.includes("rechargeable")) hass.wsCalls.push(msg);
    if (msg.type === `${D}/batteries`) return data;
    if (msg.type === `${D}/rechargeable_empty`) {
      data = { ...data, rechargeables: [{ ...data.rechargeables[0], state: "empty" }] };
      return { empty: data.rechargeables[0], ...data };
    }
    if (msg.type === `${D}/rechargeable_save`) return { saved: "k2", ...data };
    return base(msg);
  })(hass.callWS);
  const el = mount(hass);
  await flush();
  await flush();
  await el.openBatteries();
  const form = $(el, "form.dialog");
  assert.match(form.textContent, /Eneloop Box 1 · 12 × AA/);
  assert.match(form.textContent, /12 Akkus \(12 geladen\)/);
  assert.match(form.textContent, /🏷 Tag/);
  form.querySelector('[data-role="rechargeable-empty"]').click();
  await flush();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/rechargeable_empty`), { type: `${D}/rechargeable_empty`, key: "k1" });
  assert.match($(el, "form.dialog").textContent, /🪫 leer/);
  // a new tag: as a new rechargeable
  el.openAssignTag("tag-9");
  await flush();
  const f = $(el, "form.dialog");
  const select = f.querySelector('[data-f="assign-rechargeable"]');
  select.value = "";
  select.dispatchEvent(new window.Event("change"));
  f.querySelector('[data-f="assign-rechargeable-name"]').value = "Akkuschrauber";
  f.querySelector('[data-role="assign-rechargeable-save"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/rechargeable_save`), { type: `${D}/rechargeable_save`, interval: 0, name: "Akkuschrauber", tag_id: "tag-9" });
  assert.match($(el, ".notice").textContent, /Tag gehört jetzt zu Akkuschrauber/);
});

// ---------- Block 66 (6.24): photos and pictures ----------

test("6.24: put away by photo – sure products are put away, unsure ones marked, together with scans", async () => {
  globalThis.File = dom.window.File;
  globalThis.FormData = dom.window.FormData;
  const hass = makeHass(DOSES);
  hass.services.ai_task = { generate_data: {} };
  hass.fetchWithAuth = async (url, opts) => {
    assert.equal(url, "/api/larder/shopping_photo");
    // 7.6.1: the server reads the field "file" (it was "photo": every photo failed)
    assert.ok(opts.body.get("file"), "photo sent as file");
    return { ok: true, json: async () => ({ items: [{ name: "Milch", count: 2 }, { name: "Äpfel", count: 1 }, { name: "Etwas Blaues", count: 1, check: true }] }) };
  };
  hass.callWS = (base => async (msg) => {
    if (msg.type === `${D}/put_away`) {
      hass.wsCalls.push(msg);
      if (msg.content === "Milch") return { status: "added", device_id: "m1", content: "Milch", kind: "pack", area: "Kühlschrank", count: 3 };
      return { status: "unknown", name: msg.content };
    }
    return base(msg);
  })(hass.callWS);
  const el = mount(hass);
  await flush();
  el.openPutAway({ noScan: true });
  const form = $(el, "form.dialog");
  assert.ok(form.querySelector('[data-role="putaway-photo"]'));
  await el._putAwayPhotos([new File(["x"], "einkauf.jpg", { type: "image/jpeg" })]);
  await flush();
  assert.deepEqual(hass.wsCalls.filter((m) => m.type === `${D}/put_away`).map((m) => m.content), ["Milch", "Milch", "Äpfel"]);
  assert.match(form.textContent, /Milch \+2/);
  assert.match(form.textContent, /Etwas Blaues · ⚠️ bitte prüfen/);
  assert.match(form.querySelector('[data-role="putaway-status"]').textContent, /3 Produkte erkannt, 1 bitte prüfen · 4 gescannt/);
});

test("7.6.1: put away by photo – barcodes read from the photo, the reason when it fails", async () => {
  globalThis.File = dom.window.File;
  globalThis.FormData = dom.window.FormData;
  const hass = makeHass(DOSES, { admin: false });
  hass.services.ai_task = { generate_data: {} };
  let answer = { ok: true, status: 200, json: async () => ({ items: [{ name: "Milch", count: 2, barcode: "4006381333931" }] }) };
  hass.fetchWithAuth = async () => answer;
  hass.callWS = (base => async (msg) => {
    if (msg.type === `${D}/put_away`) {
      hass.wsCalls.push(msg);
      return { status: "added", device_id: "m1", content: "Milch", kind: "pack", area: "Kühlschrank", count: 3 };
    }
    return base(msg);
  })(hass.callWS);
  const el = mount(hass);
  await flush();
  el.openPutAway({ noScan: true });
  const form = $(el, "form.dialog");
  await el._putAwayPhotos([new File(["x"], "einkauf.jpg", { type: "image/jpeg" })]);
  await flush();
  assert.deepEqual(hass.wsCalls.filter((m) => m.type === `${D}/put_away`).map((m) => m.code), ["4006381333931", "4006381333931"]);
  // refused: the reason, not "nothing recognised"
  answer = { ok: false, status: 403, json: async () => ({ error: "ai_admin_only" }) };
  await el._putAwayPhotos([new File(["x"], "einkauf.jpg", { type: "image/jpeg" })]);
  assert.match(form.querySelector('[data-role="putaway-status"]').textContent, /nur Administratoren/);
  answer = { ok: false, status: 422, json: async () => ({ error: "recipe_photo_failed", message: "timeout" }) };
  await el._putAwayPhotos([new File(["x"], "einkauf.jpg", { type: "image/jpeg" })]);
  assert.equal(form.querySelector('[data-role="putaway-status"]').textContent, "Die KI konnte das Foto nicht lesen: timeout.");
  answer = { ok: false, status: 422, json: async () => ({ error: "shopping_photo_none" }) };
  await el._putAwayPhotos([new File(["x"], "einkauf.jpg", { type: "image/jpeg" })]);
  assert.equal(form.querySelector('[data-role="putaway-status"]').textContent, "Auf dem Foto war nichts zu erkennen.");
});

test("6.24: product pictures – thumbnail in the stock and the product view, own photo; nothing while switched off", async () => {
  const hass = makeHass(DOSES);
  const product = { key: "senf", name: "Senf", count: 2, places: [], brand: null, package: null, kind: "pack", image: "https://images.openfoodfacts.org/senf.jpg", own_image: false };
  hass.callWS = (base => async (msg) => {
    if (msg.type === `${D}/product_history`) return { name: "Senf", records: [], summary: { count: 0 }, product };
    if (msg.type === `${D}/product_picture`) {
      hass.wsCalls.push(msg);
      return { image: null };
    }
    return base(msg);
  })(hass.callWS);
  const el = mount(hass);
  await flush();
  await el.openProduct("Senf");
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector("img.productpic").getAttribute("src"), product.image);
  assert.equal(form.querySelector('[data-role="picture-take"]').textContent, "📷 Eigenes Foto");
  assert.equal(form.querySelector('[data-role="picture-remove"]'), null);
  // own photo: remove offered
  product.own_image = true;
  await el.openProduct("Senf");
  $(el, 'form.dialog [data-role="picture-remove"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/product_picture`), { type: `${D}/product_picture`, content: "Senf", data: null });
  // the stock row has the thumbnail
  const row = el._stockItem(product, () => {});
  assert.ok(row.querySelector("img.thumb"));
  // switched off: nothing
  el.feature = (name) => name !== "pictures";
  assert.equal(el._stockItem(product, () => {}).querySelector("img.thumb"), null);
  assert.equal(el._pictureBox(product), null);
});

// ---------- Block 52 (6.25): storing safely ----------

test("6.25: use-by date, thawed at a glance, refreeze warning, use-by per product", async () => {
  const hass = makeHass([
    { id: "h1", name: "Dose 1", area: "kitchen", content: "Hackfleisch", days: -1, category: "meat" },
    { id: "h2", name: "Dose 2", area: "kitchen", content: "Hähnchenbrust", days: 1, category: "meat" },
    { id: "h3", name: "Dose 3", area: "kitchen", content: "Bolognese", days: 1, category: "dish" },
  ]);
  hass.states["date.h1_mhd"].attributes = { use_by: true };
  hass.states["date.h2_mhd"].attributes = { use_by: true, thawed: "2026-12-04" };
  hass.states["date.h3_mhd"].attributes = { thawed: "2026-12-04" };
  const el = mount(hass);
  await flush();
  const rows = el._rows();
  assert.equal(rows.find((r) => r.id === "h1").useBy, true);
  // the start page: "do not eat any more" and "use by: tomorrow"
  const text = el.shadowRoot ? el.shadowRoot.textContent : el.textContent;
  assert.match(text, /⛔ nicht mehr essen/);
  assert.match(text, /verbrauchen: morgen/);
  const box = $(el, '[data-role="thawed-box"]');
  assert.ok(box);
  assert.match(box.textContent, /Hähnchenbrust/);
  assert.match(box.textContent, /Bolognese/);
  // refreeze: raw and thawed asks, cooked does not
  const asked = [];
  window.confirm = (msg) => (asked.push(msg), false);
  assert.equal(el.confirmRefreeze(rows.find((r) => r.id === "h2")), false);
  assert.match(asked[0], /Rohes nicht wieder einfrieren/);
  assert.equal(el.confirmRefreeze(rows.find((r) => r.id === "h3")), true);
  assert.equal(asked.length, 1);
  // leftovers preset
  const preset = el.leftoverPreset("Lasagne", new Date(2026, 11, 5));
  assert.equal(preset.bestBefore, "2026-12-08");
  assert.match(preset.content, /^Lasagne \(Rest vom .+\)$/);
  // use-by per product
  const calls = callLog();
  hass.callWS = (base => async (msg) => {
    if (msg.type === `${D}/product_use_by`) calls.push(msg);
    return base(msg);
  })(hass.callWS);
  const sel = el._useByBox({ name: "Hackfleisch", use_by_table: true }, null).querySelector("select");
  assert.equal(sel.value, "auto");
  sel.value = "off";
  sel.dispatchEvent(new window.Event("change"));
  await flush();
  assert.deepEqual(calls[0], { type: `${D}/product_use_by`, content: "Hackfleisch", use_by: false });
  assert.equal(el._useByBox({ name: "Klopapier" }), null);
});

// ---------- Block 50 (6.26): order in the stock ----------

test("6.26: stocktake of the week – start page line, finishing remembers the day, ?stocktake=1, not this week", async () => {
  document.body.innerHTML = "";
  dom.window.localStorage.clear();
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  let due = { area_id: "cellar", compartment: "", place: "Keller", days: 42, count: 2, url: "/larder?place=cellar&compartment=&stocktake=1" };
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/tidy`) return { due, untouched: [], untouched_count: 0 };
    if (msg.type === `${D}/stocktake_done`) {
      hass.wsCalls.push(msg);
      due = null;
      return { due };
    }
    return base(msg);
  };
  let el = mount(hass);
  await flush();
  await flush();
  const line = $(el, '[data-role="stocktake-due-start"]');
  assert.equal(line.textContent, "📋 Inventur der Woche: Keller (vor 42 Tagen geprüft)");
  line.click();
  await flush();
  assert.equal($(el, "h1").textContent, "Inventur");
  assert.deepEqual($$(el, ".takerow .name").map((n) => n.textContent).sort(), ["Chili", "Reis"]);
  $(el, '[data-role="take-finish"]').click();
  $(el, '[data-role="decide-go"]').click(); // 7.26 (#461)
  await flush();
  assert.deepEqual(hass.wsCalls.filter((m) => m.type === `${D}/stocktake_done`), [{ type: `${D}/stocktake_done`, area_id: "cellar", compartment: "" }]);
  el.remove();
  // the push link opens the stocktake right away
  due = { area_id: "kitchen", compartment: "", place: "Küche", days: null, count: 2 };
  window.history.replaceState(null, "", "/larder?place=kitchen&compartment=&stocktake=1");
  el = mount(hass);
  await flush();
  await flush();
  assert.equal($(el, "h1").textContent, "Inventur");
  assert.deepEqual($$(el, ".takerow .name").map((n) => n.textContent).sort(), ["Gouda", "Lachs"]);
  await go(el, "start");
  await flush();
  assert.equal($(el, '[data-role="stocktake-due-start"]').textContent, "📋 Inventur der Woche: Küche (noch nie geprüft)");
  $(el, '[data-role="stocktake-due-later"]').click();
  await flush();
  assert.equal($(el, '[data-role="stocktake-due"]'), null);
  el.remove();
  el = mount(hass);
  await flush();
  await flush();
  assert.equal($(el, '[data-role="stocktake-due"]'), null); // hidden for this week
  el.remove();
  window.history.replaceState(null, "", "/");
});

test("6.26: contents list – signed link for a compartment, an area or everything", async () => {
  document.body.innerHTML = "";
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === "auth/sign_path") {
      hass.wsCalls.push(msg);
      return { path: `${msg.path}${msg.path.includes("?") ? "&" : "?"}authSig=x` };
    }
    if (msg.type === `${D}/place_tags`) return { links: [] };
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await el.openPlace("cellar", "");
  await flush();
  $(el, '[data-role="place-print"]').click();
  await flush();
  const form = $(el, "form.dialog");
  const link = () => form.querySelector('[data-role="contents-print-open"]').getAttribute("href");
  assert.equal(link(), "/api/larder/contents.html?area=cellar&authSig=x");
  const select = form.querySelector('[data-f="print-place"]');
  select.value = "";
  select.dispatchEvent(new Event("change"));
  await flush();
  assert.equal(link(), "/api/larder/contents.html?authSig=x");
  el._closeDialog();
  await go(el, "more");
  $(el, '[data-role="menu-contents-print"]').click();
  await flush();
  assert.equal($(el, 'form.dialog [data-f="print-place"]').value, "");
  el.remove();
});

test("6.26: long untouched packs in data care – plan in or take out", async () => {
  document.body.innerHTML = "";
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  let untouched = [{ device_id: "d4", content: "Reis", kind: "pack", count: 2, place: "Keller · Regal", since: "2025-10-01", months: 14 }];
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/data_gaps`) return { counts: { products: 0, group_suggestions: 0, untouched: untouched.length }, gaps: {}, products: [], group_suggestions: [], untouched };
    if (msg.type === `${D}/pack_take`) {
      hass.wsCalls.push(msg);
      untouched = [];
      return {};
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await el.openDataCare();
  const group = $(el, '[data-group="untouched"]');
  assert.equal(group.querySelector("h3").textContent, "💤 Lange unberührt (1)");
  assert.equal(group.querySelector('[data-role="untouched-card"]').textContent, "Reis · Keller · Regal · seit 14 Monaten");
  group.querySelector('[data-role="untouched-take"]').click();
  await flush();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/pack_take`), { type: `${D}/pack_take`, device_id: "d4", outcome: "eaten", amount: 2 });
  assert.equal($(el, '[data-group="untouched"]'), null);
  untouched = [{ device_id: "d4", content: "Reis", kind: "pack", count: 1, place: "", since: "2025-10-01", months: 14 }];
  el._dataGaps = null;
  await el.openDataCare();
  $(el, '[data-role="untouched-plan"]').click();
  await flush();
  assert.equal($(el, 'form.dialog [data-f="title"]').value, "Reis");
  el.remove();
});

// ---------- Block 71 (6.27): newbie test ----------

test("6.27: planning lists only food, nothing past its date preselected", async () => {
  document.body.innerHTML = "";
  const hass = makeHass([...DOSES, { id: "h1", name: "Haushalt 1", area: "cellar", content: "Batterien AA", days: 300, category: "other" }]);
  hass.states["text.h1_inhalt"].attributes.kind = "household";
  const el = mount(hass);
  await flush();
  await el.openPlanDialog({ title: "Chili mit Reis", ingredients: ["chili", "reis"] });
  await flush();
  const boxes = $$(el, '[data-role="plan-containers"] label');
  const names = boxes.map((b) => b.textContent);
  assert.ok(!names.some((n) => n.includes("Batterien")));
  const checked = boxes.filter((b) => b.querySelector("input").checked).map((b) => b.textContent);
  assert.deepEqual(checked, ["Reis (Dose 4)"]); // Chili is past its date: selectable, not preselected
  el.remove();
});

test("6.27: getting started and ＋ offer putting the shopping away first", async () => {
  document.body.innerHTML = "";
  const hass = makeHass([]);
  const el = mount(hass);
  await flush();
  const step = $(el, '.boughtrow[data-step="3"]');
  assert.equal(step.querySelector('[data-role="start-putaway"]').textContent, "📥 Einkauf einräumen");
  assert.equal(step.querySelector('[data-role="start-3"]').textContent, "＋ Von Hand");
  step.querySelector('[data-role="start-putaway"]').click();
  await flush();
  assert.match($(el, "form.dialog h2").textContent, /Einkauf einräumen/);
  el._closeDialog();
  el.openAddMenu();
  await flush();
  const roles = $$(el, "form.dialog .choices button").map((b) => b.dataset.role);
  assert.equal(roles[0], "add-putaway");
  assert.match($(el, '[data-role="add-pack"]').textContent, /mit oder ohne Strichcode/);
  el.remove();
});


test("6.27: days in the user's language instead of ISO", () => {
  assert.equal(shortDay("2026-12-05", { language: "de" }), "5. Dez.");
  assert.equal(shortDay("kaputt", { language: "de" }), "kaputt");
});

// ---------- Block 75 (6.28): simpler I ----------

test("6.28: Let's go asks about containers; 'only packs' hides containers when adding", async () => {
  document.body.innerHTML = "";
  const hass = makeHass([]);
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/feature_set`) {
      hass.wsCalls.push(msg);
      return { features: { containers: msg.on } };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  const steps = $$(el, ".boughtrow[data-step]").map((r) => r.dataset.step);
  assert.deepEqual(steps, ["1", "2", "containers", "3", "4"]);
  const pick = $(el, '[data-role="start-containers"]');
  assert.equal(pick.value, "on");
  pick.value = "off";
  pick.dispatchEvent(new Event("change"));
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/feature_set`), { type: `${D}/feature_set`, name: "containers", on: false });
  assert.equal(el.feature("containers"), false);
  el.openAddMenu();
  await flush();
  assert.equal($(el, '[data-role="add-container"]'), null);
  assert.ok($(el, '[data-role="add-pack"]'));
  el.remove();
});

test("6.28: notifications – phone, test push, blueprints with import; start page reminder until imported", async () => {
  document.body.innerHTML = "";
  dom.window.localStorage.clear();
  const hass = makeHass(DOSES);
  hass.services = { ...(hass.services || {}), notify: { mobile_app_yans_iphone: {}, persistent_notification: {} } };
  const pushed = [];
  hass.callService = async (domain, service, data) => {
    pushed.push({ domain, service, data });
  };
  const el = mount(hass);
  await flush();
  await flush();
  assert.ok($(el, '[data-role="notify-reminder"]'));
  $(el, '[data-role="notify-reminder-open"]').click();
  await flush();
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector('[data-role="notify-action"]').textContent, "notify.mobile_app_yans_iphone");
  form.querySelector('[data-role="notify-test"]').click();
  await flush();
  assert.equal(pushed[0].service, "mobile_app_yans_iphone");
  const links = [...form.querySelectorAll('[data-role="notify-import"]')];
  assert.equal(links[0].getAttribute("href"), "https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fexpiry_notification.yaml");
  assert.ok(links.some((a) => a.getAttribute("href").includes("battery_alerts.yaml")));
  // 6.32 (#330): every blueprint of the repository is in the dialog, the rarer ones behind "More blueprints"
  const { readdirSync } = await import("node:fs");
  const files = readdirSync(new URL("../../blueprints/automation/larder/", import.meta.url)).map((f) => f.replace(".yaml", "")).filter((f) => f !== "voice").sort(); // 7.0: voice is in More → 🗣 By voice
  assert.deepEqual([...form.querySelectorAll("[data-blueprint]")].map((r) => r.dataset.blueprint).sort(), files);
  assert.equal(form.querySelector(".moreblueprints summary").textContent, "Weitere Blueprints (16)");
  // 7.47 (#500): the combined ones first; what is part of them has its own group
  const single = form.querySelector('[data-role="notify-single"]');
  assert.equal(single.querySelector("summary").textContent, "Einzeln statt gemeinsam (10)");
  assert.ok(single.querySelector('[data-blueprint="battery_alerts"]') && !single.querySelector('[data-blueprint="alerts"]'));
  assert.equal(form.querySelectorAll('[data-blueprint]')[1].dataset.blueprint, "alerts");
  links[0].dispatchEvent(new dom.window.MouseEvent("click", { cancelable: true }));
  el._closeDialog();
  el._sig = "";
  el._update();
  await flush();
  assert.equal($(el, '[data-role="notify-reminder"]'), null);
  el.remove();
});

test("6.28: watch a product without stock from the stock view", async () => {
  document.body.innerHTML = "";
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/stock`) return { products: [], shopping_list: "todo.einkauf" };
    if (msg.type === `${D}/stock_min`) {
      hass.wsCalls.push(msg);
      return { products: [{ key: "kaffee", name: "Kaffee", count: 0, min: 2, places: [], kind: "pack" }] };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await go(el, "more");
  $(el, '[data-role="menu-stock"]').click();
  await flush();
  await flush();
  $(el, '[data-role="stock-watch"]').click();
  await flush();
  const form = $(el, "form.dialog");
  form.querySelector('[data-f="watch-name"]').value = "Kaffee";
  form.querySelector('[data-f="watch-min"]').value = "2";
  form.requestSubmit();
  await flush();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/stock_min`), { type: `${D}/stock_min`, content: "Kaffee", min: 2, kind: "pack" });
  assert.match($(el, ".notice").textContent, /Kaffee: mindestens 2/);
  el.remove();
});

// ---------- Block 76 (6.29): simpler II ----------

test("6.29: −1 on a pack card books 'used' – the toast offers undo and 'thrown away'", async () => {
  document.body.innerHTML = "";
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/undo_recent`) {
      hass.wsCalls.push(msg);
      return { record: { kind: "eaten" } };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  el._classic.dispatchEvent(new CustomEvent("larder-taken", { detail: { deviceId: "d4", content: "Reis", outcome: "eaten" } }));
  await flush();
  assert.match($(el, ".notice").textContent, /Reis: 1 verbraucht\./);
  $(el, '[data-role="notice-thrown"]').click();
  await flush();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/undo_recent`), { type: `${D}/undo_recent`, device_id: "d4", redo: "thrown" });
  assert.match($(el, ".notice").textContent, /Als weggeworfen gebucht/);
  el.showNotice("x", el.undoAction());
  $(el, '[data-role="notice-undo"]').click();
  await flush();
  await flush();
  assert.deepEqual(hass.wsCalls.filter((m) => m.type === `${D}/undo_recent`)[1], { type: `${D}/undo_recent` });
  assert.match($(el, ".notice").textContent, /Rückgängig gemacht/);
  el.remove();
});

test("6.29: plan for a weekday – chips set the date; free days in the week tab", async () => {
  document.body.innerHTML = "";
  const hass = makeHass(DOSES);
  const el = mount(hass);
  await flush();
  el._plans = { plans: [], thaw: [], meals: [] };
  el.openPlanDialog({ title: "Lasagne", ingredients: [] });
  await flush();
  const form = $(el, "form.dialog");
  const chips = [...form.querySelectorAll('[data-role="day-chips"] button')];
  assert.equal(chips.length, 7);
  assert.equal(chips[0].textContent, "Heute");
  assert.equal(chips[1].className, "chip on"); // tomorrow is preset
  chips[3].click();
  assert.equal(form.querySelector('[data-f="date"]').value, chips[3].dataset.day);
  assert.equal(chips[3].className, "chip on");
  el._closeDialog();
  const free = el.freeDays();
  assert.equal(free.querySelectorAll('[data-role="free-day"]').length, 7);
  free.querySelectorAll('[data-role="free-day"]')[2].click();
  await flush();
  assert.equal($(el, 'form.dialog [data-f="date"]').value, free.querySelectorAll('[data-role="free-day"]')[2].dataset.day);
  el.remove();
});

test("6.29: shopping – the list first, store and templates folded, explanation only the first times", async () => {
  document.body.innerHTML = "";
  dom.window.localStorage.clear();
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/shopping`) return { items: [{ uid: "1", summary: "Milch", section: "dairy", list: "todo.einkauf" }], lists: [], stores: [], store: null };
    return base(msg);
  };
  let el = null;
  for (let i = 0; i < 4; i += 1) {
    if (el) el.remove();
    el = mount(hass);
    await flush();
    await go(el, "shopping");
    await flush();
    await go(el, "start");
    await go(el, "shopping");
    const lead = $(el, "main p.lead");
    if (i < 3) assert.ok(lead, `opening ${i + 1}: explanation`);
    else assert.equal(lead, null);
  }
  const extras = $(el, '[data-role="shop-extras"]');
  assert.equal(extras.tagName, "DETAILS");
  assert.equal(extras.open, false);
  assert.match(extras.querySelector("summary").textContent, /Laden · gemeinsam einkaufen · Vorlagen/);
  assert.ok(extras.querySelector('[data-role="shop-stores"]'));
  el.remove();
});

test("6.29: start page – one 'To do' box; the stock is a view of the pantry; More grouped", async () => {
  document.body.innerHTML = "";
  dom.window.localStorage.clear();
  const hass = makeHass(DOSES);
  hass.services = { ...(hass.services || {}), notify: { mobile_app_x: {} } };
  const base = hass.callWS;
  hass.callWS = async (msg) => (msg.type === `${D}/stock` ? { products: [] } : base(msg));
  const el = mount(hass);
  await flush();
  await flush();
  const todo = $(el, '[data-role="todo"]');
  assert.ok(todo);
  assert.equal(todo.querySelector("h3").textContent, "✅ Zu tun");
  assert.ok(todo.querySelector('[data-role="notify-reminder"]'));
  await go(el, "containers");
  $(el, '[data-role="to-stock"]').click();
  await flush();
  assert.equal($(el, 'nav button[data-view="containers"]').classList.contains("active"), true);
  $(el, '[data-role="stock-entries"]').click();
  await flush();
  assert.ok($(el, '[data-role="to-stock"]'));
  await go(el, "more");
  assert.deepEqual($$(el, 'section.more[data-section="print"] button').map((b) => b.dataset.role), ["menu-labels", "menu-contents-print", "menu-week-print"]);
  el.remove();
});

test("6.29: search by generic terms and no dead end", async () => {
  document.body.innerHTML = "";
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/search_related`) return { related: msg.q === "nudeln" ? [{ content: "Reis", via: "Nudeln" }] : [] };
    if (msg.type === `${D}/shopping_add`) {
      hass.wsCalls.push(msg);
      return {};
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  const input = el.openSearch("Nudeln");
  await flush();
  await flush();
  const hit = $(el, '[data-role="search-item"]');
  assert.match(hit.textContent, /Reis.*passt zu „Nudeln“/);
  input.value = "Milch";
  input.dispatchEvent(new Event("input"));
  await flush();
  await flush();
  assert.match($(el, '[data-role="search-add"]').textContent, /＋ Milch einräumen/);
  $(el, '[data-role="search-list"]').click();
  await flush();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/shopping_add`), { type: `${D}/shopping_add`, item: "Milch" });
  assert.match($(el, ".notice").textContent, /Milch steht auf der Einkaufsliste/);
  el.remove();
});

test("6.29.1: icons by the row of the table – butter, milk, sauces, jam, peanut butter", async () => {
  const { iconOf } = await import("../../custom_components/larder/frontend/larder-dashboard.js");
  assert.equal(iconOf({ content: "Butter", food: "butter", category: "dairy" }), "🧈");
  assert.equal(iconOf({ content: "Milch", food: "milk", category: "dairy" }), "🥛");
  assert.equal(iconOf({ content: "Aioli", food: "mayonnaise", category: "condiment" }), "🫗");
  assert.equal(iconOf({ content: "Paprika", food: "curry_powder", category: "condiment" }), "🧂");
  assert.equal(iconOf({ content: "Preiselbeeren", food: "jam", category: "sweet" }), "🍯");
  assert.equal(iconOf({ content: "Erdnussbutter", food: "nut_butter", category: "dry" }), "🥜");
  assert.equal(iconOf({ content: "Quark, Gouda", food: null, category: "dairy" }), "🧀"); // mixed contents: the category
  assert.equal(iconOf({ content: "Irgendwas", food: "unknown_row", category: "other" }), "📦");
});

test("6.29.2: dishes with an own emoji – pizza, fries, soup – beat the row of the table", async () => {
  const { iconOf } = await import("../../custom_components/larder/frontend/larder-dashboard.js");
  assert.equal(iconOf({ content: "Pizza Margherita", food: "dish", category: "dish" }), "🍕");
  assert.equal(iconOf({ content: "Steinofenpizza", food: "dish", category: "dish" }), "🍕");
  assert.equal(iconOf({ content: "Pommes", food: "dish", category: "dish" }), "🍟");
  assert.equal(iconOf({ content: "Eisbergsalat", food: "leafy", category: "produce" }), "🥬");
  assert.equal(iconOf({ content: "Eis Vanille", food: null, category: "other" }), "🍨");
  assert.equal(iconOf({ content: "Pizza-Gutschein", kind: "voucher", category: "voucher" }), "🎟️"); // not for vouchers
});
