// Dashboard tests, part 4 of 6 (shared setup: dashboard-setup.mjs).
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
} from "./dashboard-setup.mjs";

test.beforeEach(() => {
  document.body.innerHTML = "";
  dom.window.localStorage.clear();
});

test("More → 🛟 Emergency supply: groups, checklist and 🛒; 🏪 store sections for administrators (4.7)", async () => {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/supply`) {
      return {
        enabled: true, persons: 2, days: 10, days_covered: 4,
        groups: [
          { key: "drinks", unit: "l", need: 40, have: 18, unknown: 0, share: 0.45 },
          { key: "grain", unit: "kg", need: 7, have: 7.5, unknown: 1, share: 1 },
        ],
        items: [{ key: "light", present: true, names: ["Kerzen"] }, { key: "radio", present: false, names: [] }],
      };
    }
    if (msg.type === `${D}/supply_shop`) {
      hass.wsCalls.push(msg);
      return { added: true, item: "Mineralwasser", list: "todo.einkaufen" };
    }
    if (msg.type === `${D}/sections`) return { order: ["produce", "bakery", "meat", "fridge", "dry", "breakfast", "drinks", "frozen", "drugstore", "pharmacy", "other"] };
    if (msg.type === `${D}/section_order`) {
      hass.wsCalls.push(msg);
      return { order: msg.order };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await go(el, "more");
  const item = $(el, '[data-role="menu-supply"]');
  assert.equal(item.querySelector(".label").textContent, "🛟 Notvorrat");
  item.click();
  await flush();
  await flush();
  assert.equal($(el, "h1").textContent, "Notvorrat");
  assert.equal($(el, '[data-role="supply-covered"]').textContent, "Der Vorrat reicht für etwa 4 von 10 Tagen.");
  const rows = $$(el, '[data-role="supply-food"] [data-key]');
  assert.match(rows[0].textContent, /⬜ Getränke18 von 40 l/);
  assert.match(rows[1].textContent, /✅ Getreide.*7,5 von 7 kg \+ 1 ohne Mengenangabe/);
  assert.equal(rows[1].querySelector('[data-role="supply-shop"]'), null);
  rows[0].querySelector('[data-role="supply-shop"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/supply_shop`), { type: `${D}/supply_shop`, key: "drinks" });
  const items = $$(el, '[data-role="supply-items"] [data-key]');
  assert.match(items[0].textContent, /✅ Kerzen oder TaschenlampeKerzen/);
  assert.ok(items[1].querySelector('[data-role="supply-shop"]'));
  // store sections: move drinks up once, save
  await go(el, "more");
  $(el, '[data-role="menu-sections"]').click();
  await flush();
  const drinks = () => $(el, 'form.dialog [data-key="drinks"]');
  drinks().querySelector('[data-role="section-up"]').click();
  $(el, '[data-role="sections-save"]').click();
  await flush();
  const saved = hass.wsCalls.find((m) => m.type === `${D}/section_order`);
  assert.deepEqual(saved.order.slice(4, 7), ["dry", "drinks", "breakfast"]);
  // not for others
  const other = mount(makeHass(DOSES, { admin: false }));
  await flush();
  await go(other, "more");
  assert.equal($(other, '[data-role="menu-sections"]'), null);
});

test("Vouchers (4.8): own scope only when there is one, start section, detail with partial redeem, add with code", async () => {
  const hass = makeHass([...DOSES, { id: "v1", name: "Gutschein 1", area: "kitchen", content: "Thalia", days: 20, category: "voucher" }]);
  hass.states["text.v1_inhalt"].attributes = { category: "voucher", kind: "voucher", value: 25, value_initial: 30 };
  hass.states["date.v1_mhd"].attributes = { estimates: false, soon_days: 60 };
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type.startsWith(`${D}/voucher`) || msg.type === `${D}/create_items`) hass.wsCalls.push(msg);
    if (msg.type === `${D}/voucher_stats`) return { count: 1, open_value: 25, lost_value: 12.5, redeemed_value: 0 };
    if (msg.type === `${D}/voucher_code`) return { code: "ABC-123" };
    if (msg.type === `${D}/voucher_redeem`) return { removed: false, value: 15 };
    if (msg.type === `${D}/create_items`) return { items: [{ device_id: "v2", cc: "X", name: "Gutschein 2" }] };
    if (msg.type === `${D}/voucher_update`) return { value: 50 };
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  // start page: section of its own
  assert.ok($(el, '[data-role="urgent"]').textContent.includes("Gutschein") || $$(el, "main h2.section").some((h) => h.textContent === "🎟️ Gutscheine"));
  // larder page: switch with vouchers, tile with value
  await go(el, "containers");
  $(el, '.scope [data-scope="voucher"]').click();
  await flush();
  await flush();
  assert.match($(el, '[data-role="voucher-stats"]').textContent, /1 Gutschein · 25 € offen/);
  assert.match($(el, '[data-role="voucher-stats"]').textContent, /Verfallen \(12 Monate\): 12,50 €$/);
  const tile = $(el, 'main .tile[data-id="v1"]');
  assert.match(tile.textContent, /Thalia.*25 €/);
  tile.click();
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector("h2").textContent, "🎟️ Thalia");
  assert.match(form.textContent, /25 € von 30 € übrig/);
  form.querySelector('[data-role="voucher-show-code"]').click();
  await flush();
  assert.equal(form.querySelector('[data-role="voucher-code"]').textContent, "ABC-123");
  form.querySelector('[data-role="voucher-redeem-part"]').click();
  form.querySelector('[data-f="voucher-amount"]').value = "10";
  form.querySelector('[data-role="voucher-redeem-part-ok"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/voucher_redeem`), { type: `${D}/voucher_redeem`, device_id: "v1", amount: 10 });
  // add: name, value, date, code
  $(el, '[data-role="add"]').click();
  $(el, '[data-role="add-voucher"]').click();
  await flush();
  const add = $(el, "form.dialog");
  add.querySelector('[data-f="voucher-name"]').value = "IKEA";
  add.querySelector('[data-f="voucher-value"]').value = "50";
  add.querySelector('[data-f="voucher-until"]').value = "2027-06-30";
  add.querySelector('[data-f="voucher-code"]').value = "9999";
  add.dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await flush();
  await flush();
  const created = hass.wsCalls.find((m) => m.type === `${D}/create_items`);
  assert.equal(created.kind, "voucher");
  assert.deepEqual(created.items, [{ content: "IKEA", quantity: 1, unit: "pieces", best_before: "2027-06-30", product: { value: 50, value_initial: 50 } }]);
  assert.deepEqual(hass.wsCalls.filter((m) => m.type === `${D}/voucher_update`).pop(), { type: `${D}/voucher_update`, device_id: "v2", code: "9999" });
  // without vouchers no switch button (and the remembered choice goes back to food)
  $(el, '.scope [data-scope="food"]').click();
  const plain = mount(makeHass(DOSES));
  await flush();
  await go(plain, "containers");
  assert.equal($(plain, '.scope [data-scope="voucher"]'), null);
});

test("Voucher from a photo (4.9): the AI fills shop, value, date and code; vouchers never as classic cards", async () => {
  const hass = makeHass([...DOSES, { id: "v1", name: "Gutschein 1", area: "kitchen", content: "Thalia", days: 20, category: "voucher" }]);
  hass.states["text.v1_inhalt"].attributes = { category: "voucher", kind: "voucher", value: 25 };
  const uploads = [];
  hass.fetchWithAuth = async (url, init) => {
    uploads.push(url);
    return { ok: true, json: async () => ({ shop: "IKEA", value: 50.5, valid_until: "2027-06-30", code: "4711" }) };
  };
  const el = mount(hass);
  await flush();
  await go(el, "containers");
  $(el, '[data-role="add"]').click();
  $(el, '[data-role="add-voucher"]').click();
  await flush();
  const form = $(el, "form.dialog");
  const file = form.querySelector('[data-role="voucher-photo-file"]');
  Object.defineProperty(file, "files", { value: [new File(["x"], "g.jpg", { type: "image/jpeg" })], configurable: true });
  Object.defineProperty(file, "value", { value: "", writable: true, configurable: true });
  file.dispatchEvent(new Event("change"));
  await flush();
  await flush();
  assert.deepEqual(uploads, ["/api/larder/voucher_photo"]);
  assert.equal(form.querySelector('[data-f="voucher-name"]').value, "IKEA");
  assert.equal(form.querySelector('[data-f="voucher-value"]').value, "50,5");
  assert.equal(form.querySelector('[data-f="voucher-until"]').value, "2027-06-30");
  assert.equal(form.querySelector('[data-f="voucher-code"]').value, "4711");
  assert.equal(form.querySelector('[data-role="voucher-photo-status"]').textContent, "Übernommen – bitte prüfen.");
  $(el, "form.dialog button.cancel").click();
  // cards view: vouchers stay rows of their own
  $(el, '.scope [data-scope="voucher"]').click();
  el._opts.mode = "cards";
  el._sig = "";
  el._update();
  assert.ok($(el, 'main [data-id="v1"]'));
  assert.equal(el._classicShow === "cards" && el._classicIds !== null, false);
  $(el, '.scope [data-scope="food"]').click();
});

test("Shopping mode (4.10): by store section, tick off into stock, unknown at the end; recurring purchases", async () => {
  const hass = makeHass(DOSES);
  let recurring = [];
  hass.callWS = (base => async (msg) => {
    if (msg.type.startsWith(`${D}/shopping`) || msg.type.startsWith(`${D}/recurring`)) hass.wsCalls.push(msg);
    if (msg.type === `${D}/shopping_mode`) return { order: ["produce", "dry"], items: [
      { list: "todo.einkaufen", list_name: "Einkaufen", uid: "u1", summary: "Bananen", section: "produce", known: false },
      { list: "todo.einkaufen", list_name: "Einkaufen", uid: "u2", summary: "Senf (Develey)", section: "dry", known: true },
    ] };
    if (msg.type === `${D}/shopping_check`) return msg.uid === "u2" ? { status: "added", area: "Vorrat", compartment: "Schrank", added: 2 } : { status: "unknown", name: "Bananen" };
    if (msg.type === `${D}/recurring`) return { items: recurring };
    if (msg.type === `${D}/recurring_set`) {
      recurring = [{ key: "wasserkiste", name: msg.name, weekdays: msg.weekdays }];
      return { items: recurring };
    }
    return base(msg);
  })(hass.callWS);
  const el = mount(hass);
  await flush();
  await go(el, "shopping");
  await flush();
  await flush();
  assert.equal($(el, "h1").textContent, "Einkaufen");
  const sections = $$(el, "main section.shop").map((s) => s.querySelector("h3").textContent);
  assert.deepEqual(sections, ["🥦 Obst & Gemüse", "🫙 Öl, Soßen & Trockenware"]);
  $(el, '[data-uid="u2"] [data-role="shop-check"]').click();
  await flush();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/shopping_check`), { type: `${D}/shopping_check`, list: "todo.einkaufen", uid: "u2", summary: "Senf (Develey)" });
  assert.match($(el, '[data-uid="u2"]').textContent, /→ Vorrat · Schrank \(\+2\)/);
  assert.equal($(el, '[data-uid="u2"]').classList.contains("done"), true);
  $(el, '[data-uid="u1"] [data-role="shop-check"]').click();
  await flush();
  await flush();
  const add = $(el, '[data-role="shop-add-unknown"]');
  assert.equal(add.textContent, "＋ 1 neuen Artikel anlegen");
  add.click();
  await flush();
  await flush();
  assert.equal($(el, "form.dialog").querySelector('[data-f="placed-name"]').value, "Bananen"); // 6.13 (#272)
  $(el, "form.dialog button.cancel").click();
  // recurring: Friday
  $(el, '[data-role="shop-more"]').click(); // 6.9 (#224): under ⋯
  $(el, '[data-role="shop-recurring"]').click();
  await flush();
  const form = $(el, "form.dialog");
  form.querySelector('[data-f="recurring-name"]').value = "Wasserkiste";
  form.querySelector('[data-day="4"]').click();
  form.querySelector('[data-role="recurring-add"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/recurring_set`), { type: `${D}/recurring_set`, name: "Wasserkiste", weekdays: [4] });
  assert.match(form.querySelector('[data-key="wasserkiste"]').textContent, /WasserkisteFr/);
});

test("How long something has been expired (4.10.2): days, months, years", async () => {
  const { TEXTS } = await import("../../custom_components/larder/frontend/larder-dashboard-strings.js");
  assert.deepEqual([3, 59, 90, 800].map((n) => TEXTS.de.expiredSince(n)), ["3 T", "59 T", "3 Mon.", "2 J."]);
  assert.deepEqual([3, 90, 800].map((n) => TEXTS.en.expiredSince(n)), ["3 d", "3 mo", "2 y"]);
  assert.deepEqual([12, 59, 60, 400, 1556].map((n) => TEXTS.de.daysShort(n)), ["12 T", "59 T", "2 Mon.", "13 Mon.", "4 J."]);
  // 6.7 (#198): the dashboard in plain words
  assert.deepEqual([1, 3, 20, 45, 400, 800].map((n) => TEXTS.de.daysLong(n)), ["morgen", "in 3 Tagen", "in 2 Wochen", "in 6 Wochen", "in 13 Monaten", "in 2 Jahren"]);
  assert.deepEqual([1, 5, 35].map((n) => TEXTS.de.expiredLong(TEXTS.de.sinceLong(n))), ["seit gestern abgelaufen", "seit 5 Tagen abgelaufen", "seit 5 Wochen abgelaufen"]);
  assert.deepEqual([1, 5].map((n) => TEXTS.en.expiredLong(TEXTS.en.sinceLong(n))), ["expired yesterday", "expired 5 days ago"]);
  assert.equal(TEXTS.en.daysLong(30), "in 4 weeks");
  const panelStrings = await import("../../custom_components/larder/frontend/larder-panel-strings.js");
  const de = panelStrings.STRINGS.de;
  assert.deepEqual([1, 5, 90].map((n) => de.expiredSince(n)), ["seit gestern abgelaufen", "seit 5 Tagen abgelaufen", "seit 3 Monaten abgelaufen"]);
});

test("Shopping mode (4.11): scan ticks off, price and date, scanned extras, receipt button", async () => {
  const hass = makeHass(DOSES);
  hass.fetchWithAuth = async () => ({ ok: true, json: async () => ({ items: [] }) });
  hass.callWS = (base => async (msg) => {
    if (msg.type.startsWith(`${D}/shopping`)) hass.wsCalls.push(msg);
    if (msg.type === `${D}/shopping_mode`) return { order: ["dry"], items: [{ list: "todo.einkaufen", list_name: "Einkaufen", uid: "u2", summary: "Senf (Develey)", section: "dry", known: true }] };
    if (msg.type === `${D}/shopping_scan`) {
      if (msg.code === "1") return { status: "added", matched: true, uid: "u2", summary: "Senf (Develey)", content: "Senf", area: "Vorrat", compartment: "Schrank", device_id: "p1", added: 1 };
      if (msg.code === "2") return { status: "added", matched: false, content: "Ketchup", area: "Küche", compartment: "", device_id: "p2", added: 1 };
      return { status: "unknown", name: "Hafermilch", code: "7394376616501", product: { brand: "Oatly" } };
    }
    if (msg.type === `${D}/shopping_details`) return { device_id: "p9" };
    return base(msg);
  })(hass.callWS);
  const el = mount(hass);
  await flush();
  // 6.7 (#193): receipt inside the one put-away button on the start page and the shopping page
  $(el, '[data-role="putaway"]').click();
  assert.ok($(el, '[data-role="putaway-receipt"]'));
  el._closeDialog();
  await go(el, "start");
  el.setView("shopping");
  await flush();
  await flush();
  assert.ok($(el, '[data-role="shop-putaway"]'));
  assert.equal($(el, '[data-role="shop-receipt"]'), null);
  assert.equal(await el._shopScan("1"), "Senf → Vorrat · Schrank");
  assert.equal($(el, '[data-uid="u2"]').classList.contains("done"), true);
  assert.equal(await el._shopScan("2"), "Ketchup → Küche");
  assert.match($(el, '[data-role="shop-extra"]').textContent, /Ketchup/);
  assert.equal(await el._shopScan("7394376616501"), "Hafermilch: unbekannt – zu Hause beim Einräumen anlegen");
  // price and date for the mustard
  $(el, '[data-uid="u2"] [data-role="shop-details"]').click();
  $(el, '[data-f="shop-price"]').value = "1,99";
  $(el, '[data-f="shop-date"]').value = "2027-06-30";
  $(el, '[data-role="shop-details-save"]').click();
  await flush();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/shopping_details`), { type: `${D}/shopping_details`, device_id: "p1", added: 1, price: 1.99, best_before: "2027-06-30" });
  assert.match($(el, '[data-uid="u2"]').textContent, /1,99 € · MHD 30\.06\.2027/);
  // unknown: the pack dialog with name and barcode
  $(el, '[data-role="shop-add-unknown"]').click();
  await flush();
  await flush();
  const row = $(el, "form.dialog").querySelector('[data-f="placed-name"]');
  assert.equal(row.value, "Hafermilch");
});

test("Data care (4.12): monthly box on the start page, ⋮ dialog, opened since …", async () => {
  const hass = makeHass([...DOSES, { id: "p1", name: "Packung 1", area: "kitchen", content: "Ketchup", days: 2, category: "condiment" }]);
  hass.states["text.p1_inhalt"].attributes = { category: "condiment", kind: "pack", opened: "2026-11-12" };
  hass.callWS = (base => async (msg) => {
    if (msg.type === `${D}/data_gaps`) return {
      counts: { opened_no_date: 0, no_date: 1, no_price: 2, no_place: 0, no_min: 0 },
      gaps: { opened_no_date: [], no_date: [{ device_id: "p1", content: "Ketchup", place: "Küche" }], no_price: [{ device_id: "p1", content: "Ketchup", place: "" }, { device_id: "d1", content: "Lachs", place: "" }], no_place: [], no_min: [] },
      products: [
        { content: "Ketchup", kind: "pack", device_id: "p1", place: "Küche", area_id: "kitchen", compartment: "", missing: ["no_date", "no_price"], ids: { no_date: ["p1"], no_price: ["p1"] } },
        { content: "Lachs", kind: "container", device_id: "d1", place: "", missing: ["no_price"], ids: { no_price: ["d1"] } },
      ],
    };
    if ([`${D}/price_set`, `${D}/put_away_save`, `${D}/stock_min`].includes(msg.type)) {
      hass.wsCalls.push(msg);
      return {};
    }
    return base(msg);
  })(hass.callWS);
  dom.window.localStorage.clear();
  const el = mount(hass);
  await flush();
  await flush();
  const box = $(el, '[data-role="datacare"]');
  assert.ok(box);
  assert.match(box.textContent, /3 Angaben fehlen/);
  // opened since on the tile of the soon-expiring pack
  assert.match($(el, 'main .tile[data-id="p1"]').textContent, /🫙 angebrochen seit 12\.11\./);
  box.querySelector('[data-role="datacare-show"]').click();
  await flush();
  let form = $(el, "form.dialog");
  // 6.7 (#197): one line per product with everything that is missing, one dialog to fill it in
  assert.deepEqual([...form.querySelectorAll('[data-role="datacare-product"] .sub')].map((n) => n.textContent), ["fehlt: MHD · Preis", "fehlt: Preis"]);
  form.querySelector('[data-role="datacare-product"][data-id="p1"]').click();
  form = $(el, "form.dialog");
  assert.equal(form.querySelector("h2").textContent, "Ketchup");
  assert.ok(form.querySelector('[data-f="gap-price"]'));
  assert.ok(form.querySelector('[data-f="gap-date"]'));
  assert.equal(form.querySelector('[data-f="gap-area"]'), null);
  form.querySelector('[data-f="gap-price"]').value = "2,49";
  form.querySelector('[data-f="gap-date"]').value = "2027-01-31";
  form.querySelector('[data-role="gap-save"]').click();
  await flush();
  await flush();
  assert.deepEqual(hass.wsCalls.filter((m) => [`${D}/price_set`, `${D}/put_away_save`].includes(m.type)), [
    { type: `${D}/price_set`, content: "Ketchup", price: 2.49 },
    { type: `${D}/put_away_save`, rows: [{ device_id: "p1", added: 999, best_before: "2027-01-31" }] },
  ]);
  // back in the list; the card is one tap away
  $(el, "form.dialog").querySelector('[data-role="datacare-product"][data-id="d1"]').click();
  $(el, "form.dialog").querySelector('[data-role="gap-card"]').click();
  assert.equal(el._detail, "d1");
  el._closeDetail && el._closeDetail();
  // not again this month
  const again = mount(hass);
  await flush();
  await flush();
  $(again, '[data-role="datacare-later"]').click();
  assert.equal($(again, '[data-role="datacare"]'), null);
  const third = mount(hass);
  await flush();
  await flush();
  assert.equal($(third, '[data-role="datacare"]'), null);
});

// ---------- 5.0: navigation, search, quick actions ----------

test("5.0: search in the header – packs by product, containers to their card, barcode digits", async () => {
  const hass = makeHass(DOSES);
  hass.states["text.d4_inhalt"].attributes.kind = "pack";
  hass.states["number.d4_portionen"].state = "2";
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/stock_code`) {
      hass.wsCalls.push(msg);
      return { code: "", name: "Reis", entries: [{ device_id: "d4", area: "Keller", compartment: "", count: 2, best_before: null, kind: "pack" }], known: { content: "Reis", kind: "pack", product: {} } };
    }
    if (msg.type === `${D}/shopping_lists`) return { lists: ["todo.einkaufen"] };
    return base(msg);
  };
  hass.states["todo.einkaufen"] = { entity_id: "todo.einkaufen", state: "3", attributes: {} };
  const el = mount(hass);
  await flush();
  await flush();
  // badge with the open items on "Shopping"
  assert.equal($(el, '[data-role="shop-badge"]').textContent, "3");
  $(el, "#search").click();
  const form = $(el, "form.dialog");
  const input = form.querySelector('[data-f="search-input"]');
  assert.match(form.querySelector('[data-role="search-results"]').textContent, /zwei Buchstaben/);
  input.value = "rei";
  input.dispatchEvent(new dom.window.Event("input"));
  const items = [...form.querySelectorAll('[data-role="search-item"]')];
  assert.equal(items.length, 1);
  assert.match(items[0].textContent, /Reis2× · Keller/);
  items[0].click();
  await flush();
  assert.deepEqual(hass.wsCalls.filter((m) => m.type === `${D}/stock_code`).at(-1), { type: `${D}/stock_code`, content: "Reis" });
  assert.ok(form.querySelector('[data-role="code-take"]'));
  // a container opens its card
  el.openSearch("lach");
  form.querySelector('[data-role="search-item"]').click();
  assert.equal(el._detail, "d1");
  // barcode digits: look up like a scan
  el.openSearch("4000000000001");
  assert.ok(form.querySelector('[data-role="search-barcode"]'));
  el.openSearch("xyz");
  assert.match(form.textContent, /Nichts gefunden/);
});

// ---------- 5.1: faster entry and product history ----------

test("5.1: product history, recently used in ＋, several packs and the date from a photo", async () => {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/product_history`) {
      hass.wsCalls.push(msg);
      return {
        name: "Schinken",
        summary: { count: 4, per_year: 3, avg_days: 6, eaten: 2, thrown: 2, thrown_value: 4.98 },
        hint: { key: "thrown_often", thrown: 2, of: 4 },
        price_history: [{ price: 2.29 }, { price: 2.49 }],
        records: [{ emptied: "2026-11-01T10:00:00+01:00", outcome: "thrown", name: "Dose 3", area: "Küche", days_stored: 9 }],
      };
    }
    if (msg.type === `${D}/recent_products`) return { items: [{ content: "Senf", area: "Keller", compartment: "Regal", count: 1 }] };
    if (msg.type === `${D}/recent_add` || msg.type === `${D}/put_away`) {
      hass.wsCalls.push(msg);
      added += 1;
      return { status: "added", content: "Senf", kind: "pack", device_id: "p1", area: "Keller", compartment: "Regal", count: added, added: 1 };
    }
    if (msg.type === `${D}/shopping_details`) {
      hass.wsCalls.push(msg);
      return { device_id: "p9" };
    }
    return base(msg);
  };
  let added = 0;
  hass.fetchWithAuth = async (url) => {
    hass.fetched = url;
    return { ok: true, json: async () => ({ date: "2027-03-12" }) };
  };
  const el = mount(hass);
  await flush();
  // product history
  await el.openProductHistory("schinken");
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector("h2").textContent, "Schinken");
  assert.equal(form.querySelector('[data-role="product-stock"]'), null); // nothing in stock: history only
  assert.match(form.querySelector('[data-role="history-facts"]').textContent, /3× im letzten Jahr.*hält im Schnitt 6 Tage.*2 von 4 weggeworfen.*4,98/);
  assert.match(form.querySelector('[data-role="history-hint"]').textContent, /kleinere Mengen/);
  assert.match(form.querySelector('[data-role="history-prices"]').textContent, /2,29 € → 2,49 €/);
  assert.match(form.querySelector('[data-role="history-records"]').textContent, /weggeworfen.*Dose 3 · Küche · 9 Tage gelagert/);
  // the card asks the dashboard for it
  el._classic.dispatchEvent(new dom.window.CustomEvent("larder-product-history", { detail: { content: "Chili" } }));
  await flush();
  assert.deepEqual(hass.wsCalls.filter((m) => m.type === `${D}/product_history`).at(-1), { type: `${D}/product_history`, content: "Chili" });
  // ＋: recently used, one tap → one pack at its usual place, then ＋1, price and date (📷 reads it)
  await go(el, "containers");
  $(el, '[data-role="add"]').click();
  await flush();
  const chip = form.querySelector('[data-role="recent-chip"]');
  assert.equal(chip.textContent, "＋ Senf");
  chip.click();
  await flush();
  assert.deepEqual(hass.wsCalls.filter((m) => m.type === `${D}/recent_add`).at(-1), { type: `${D}/recent_add`, content: "Senf" });
  form.querySelector('[data-role="code-added-plus"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.at(-1), { type: `${D}/put_away`, content: "Senf" });
  assert.match(form.querySelector(".putrow .name").textContent, /Senf \+2/);
  const file = form.querySelector('[data-role="date-photo-file"]');
  Object.defineProperty(file, "files", { value: [new File(["x"], "mhd.jpg", { type: "image/jpeg" })], configurable: true });
  file.dispatchEvent(new dom.window.Event("change"));
  await flush();
  await flush();
  assert.equal(hass.fetched, `/api/${D}/date_photo`);
  assert.equal(form.querySelector('[data-f="shop-date"]').value, "2027-03-12");
  form.querySelector('[data-role="shop-details-save"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.at(-1), { type: `${D}/shopping_details`, device_id: "p1", added: 2, best_before: "2027-03-12" });
});

// ---------- 5.3: compartments and tags ----------

test("5.3: new tag → compartment, container or ignore; compartments & tags; 🏷 at the groups", async () => {
  const hass = makeHass(DOSES);
  for (const [id, comp] of [["d1", "Fach 2"], ["d2", "Fach 1"]]) {
    const eid = `text.${id}_fach`;
    hass.entities[eid] = { entity_id: eid, device_id: id, platform: D, translation_key: "compartment" };
    hass.states[eid] = { entity_id: eid, state: comp, attributes: {} };
  }
  const handlers = {};
  hass.connection = { subscribeEvents: async (f, type) => ((handlers[type] = f), () => {}) };
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/place_tags`) return { links: [{ tag_id: "t9", area_id: "kitchen", compartment: "Fach 1" }] };
    if ([`${D}/place_link`, `${D}/tag_ignore`, `${D}/nfc_link`].includes(msg.type)) {
      hass.wsCalls.push(msg);
      return { links: [] };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await flush();
  // the event of an unknown tag opens the question
  handlers.larder_unknown_tag({ data: { tag_id: "neu-1" } });
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector("h2").textContent, "📡 Neuer NFC-Tag");
  form.querySelector('[data-f="assign-area"]').value = "cellar";
  form.querySelector('[data-f="assign-compartment"]').value = "Schublade 2";
  form.querySelector('[data-role="assign-place"]').click();
  await flush();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/place_link`), { type: `${D}/place_link`, tag_id: "neu-1", area_id: "cellar", compartment: "Schublade 2" });
  assert.equal(form.querySelector("h2").textContent, "Keller · Schublade 2"); // the compartment view
  // a container instead (administrators)
  el.openAssignTag("neu-2");
  form.querySelector('[data-f="assign-container"]').value = "d5";
  form.querySelector('[data-role="assign-container"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/nfc_link`), { type: `${D}/nfc_link`, tag_id: "neu-2", device_id: "d5" });
  // ignore
  el.openAssignTag("fremd");
  form.querySelector('[data-role="assign-ignore"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/tag_ignore`), { type: `${D}/tag_ignore`, tag_id: "fremd" });
  // More → 🏷 Compartments & tags
  await go(el, "more");
  $(el, '[data-role="menu-places"]').click();
  await flush();
  await flush();
  const rows = [...form.querySelectorAll('[data-role="places-open"]')].map((b) => b.textContent);
  assert.deepEqual(rows, ["Küche · Fach 11 Eintrag · 📡 NFC-Tag ✓", "Küche · Fach 21 Eintrag · kein Tag"]);
  const print = form.querySelector('[data-role="places-print"]');
  assert.equal(print.disabled, true);
  const check = form.querySelector('.placerow input[type="checkbox"]');
  check.checked = true;
  check.dispatchEvent(new dom.window.Event("change"));
  assert.equal(print.textContent, "🖨 1 Etikett drucken");
  form.querySelectorAll('[data-role="places-open"]')[1].click();
  await flush();
  assert.equal(form.querySelector("h2").textContent, "Küche · Fach 2");
  // the card's 🏷 asks the dashboard for the compartment view
  el._classic.dispatchEvent(new dom.window.CustomEvent("larder-open-place", { detail: { areaId: "kitchen", compartment: "Fach 1" } }));
  await flush();
  await flush();
  assert.equal(form.querySelector("h2").textContent, "Küche · Fach 1");
  assert.match(form.textContent, /NFC-Tag verknüpft/);
});

// ---------- 5.3.1: barcode dialog and writing stickers ----------

test("5.3.1: barcode dialog opens the card and transfers; transfer into a new container; write step", async () => {
  const hass = makeHass(DOSES);
  hass.states["text.d2_inhalt"].attributes.kind = "pack";
  const messages = [];
  hass.auth = { external: { config: { canWriteTag: true }, fireMessage: (m) => messages.push(m) } };
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/stock_code`) {
      return { code: "4000000000001", name: "Gouda", entries: [{ device_id: "d2", area: "Küche", compartment: "", count: 1, best_before: null, kind: "pack" }], known: null };
    }
    if (msg.type === `${D}/transfer`) {
      hass.wsCalls.push(msg);
      return { left: 0 };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await el.takeByCode("4000000000001");
  const form = $(el, "form.dialog");
  assert.ok(form.querySelector('[data-role="code-transfer"]'));
  form.querySelector('[data-role="code-detail"]').click();
  assert.equal(el._classic.getAttribute("only"), "d2");
  // transfer into a container right from the barcode dialog (the only empty one is d5)
  await el.takeByCode("4000000000001");
  form.querySelector('[data-role="code-transfer"]').click();
  assert.equal(form.querySelector("h2").textContent, "In Behälter umfüllen");
  assert.ok(form.querySelector('[data-role="transfer-new"]'));
  // a new container: created through the add dialog, then the pack goes into it
  let opened = null;
  el._classic.openAddDialog = (code, opts) => (opened = opts);
  form.querySelector('[data-role="transfer-new"]').click();
  await opened.onCreated("d5");
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/transfer`), { type: `${D}/transfer`, device_id: "d2", target: "d5" });
  // the card asks the dashboard for the write step
  let done = 0;
  const detail = { tagId: "t-1", name: "Dose 9", done: () => done++, handled: false };
  el._classic.dispatchEvent(new dom.window.CustomEvent("larder-write-tag", { detail }));
  assert.equal(detail.handled, true);
  form.querySelector('[data-role="write-now"]').click();
  assert.deepEqual(messages.at(-1), { type: "tag/write", payload: { name: "Dose 9", tag: "t-1" } });
  form.querySelector('[data-role="write-done"]').click();
  assert.equal(done, 1);
});

test("5.3.2: shopping mode says why it is empty (error, missing list, lists read)", async () => {
  const hass = makeHass(DOSES);
  let answer = null;
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/shopping_mode`) {
      if (answer instanceof Error) throw answer;
      return answer;
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  answer = new Error("timeout");
  await go(el, "shopping");
  await flush();
  assert.match($(el, '[data-role="shop-error"]').textContent, /konnten nicht geladen werden: timeout/);
  answer = { items: [], lists: [], configured: true, missing: "todo.weg" };
  await el.loadShopping();
  assert.match($(el, '[data-role="shop-missing"]').textContent, /todo\.weg/);
  answer = { items: [], lists: [{ entity_id: "todo.a", name: "Einkaufsliste", open: 0 }, { entity_id: "todo.b", name: "Drogerie", open: 0, error: "kaputt" }], configured: true };
  await el.loadShopping();
  assert.deepEqual($$(el, '[data-role="shop-lists"] p').map((p) => p.textContent), ["Einkaufsliste: 0 offen", "Drogerie: nicht lesbar (kaputt)"]);
});

test("5.5: product view – places with −1, minimum stock, buy again and history in one place", async () => {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  let count = 3;
  const product = () => ({
    key: "ketchup", name: "Ketchup", count, packs: count, kind: "pack", pack_size: 1, min: 2, auto: false, low: false,
    brand: "Heinz", package: null, places: [{ device_id: "p1", area: "Keller", compartment: "Regal", count, best_before: "2027-05-01", opened: 0 }],
    price: { price: 2.49, source: "own" }, value: 7.47, usage: null,
  });
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/product_history`) {
      hass.wsCalls.push(msg);
      return { name: "Ketchup", summary: { count: 0 }, records: [], price_history: [], product: product() };
    }
    if (msg.type === `${D}/pack_take` || msg.type === `${D}/stock_min` || msg.type === `${D}/auto_reorder`) {
      hass.wsCalls.push(msg);
      if (msg.type === `${D}/pack_take`) count -= 1;
      return { products: [product()] };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await el.openProduct("ketchup");
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector("h2").textContent, "Ketchup");
  const box = form.querySelector('[data-role="product-stock"]');
  assert.match(box.textContent, /Heinz/);
  assert.equal(box.querySelector('[data-role="stock-min"]').value, "2");
  assert.ok(box.querySelector('[data-role="stock-auto"]'));
  assert.equal(box.querySelector('[data-role="stock-history"]'), null);
  form.querySelector('[data-role="product-take"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/pack_take`), { type: `${D}/pack_take`, device_id: "p1", outcome: "eaten" });
  assert.match(form.querySelector('[data-role="product-stock"] .count').textContent, /^2$/);
  // the stock view: tapping the name opens the product view
  el._stock = { products: [product()], shopping_list: true };
  await go(el, "more");
  el._view = "stock";
  el._sig = "";
  el._update();
  el._closeDialog();
  $(el, '[data-role="stock-product"]').click();
  await flush();
  assert.equal($(el, "form.dialog h2").textContent, "Ketchup");
});

test("5.5: compartments tab – every compartment, 🏷 with a tag, opens the compartment view", async () => {
  const hass = makeHass(DOSES);
  for (const [id, comp] of [["d1", "Fach 2"], ["d2", "Fach 1"], ["d4", "Regal"]]) {
    const eid = `text.${id}_fach`;
    hass.entities[eid] = { entity_id: eid, device_id: id, platform: D, translation_key: "compartment" };
    hass.states[eid] = { entity_id: eid, state: comp, attributes: {} };
  }
  const base = hass.callWS;
  hass.callWS = async (msg) => (msg.type === `${D}/place_tags` ? { links: [{ area_id: "kitchen", compartment: "Fach 1", tag_id: "t1" }] } : base(msg));
  const el = mount(hass);
  await go(el, "compartments");
  await flush();
  const nodes = $$(el, '[data-role="compartments"] [data-compartment]');
  assert.deepEqual(nodes.map((n) => n.querySelector(".name").textContent), ["Keller · Regal", "Küche · Fach 1", "Küche · Fach 2"]);
  assert.deepEqual(nodes.map((n) => n.dataset.tag), ["0", "1", "0"]);
  assert.match($(el, "main").textContent, /2 Einträge ohne Fach/);
  let opened = null;
  el.openPlace = (areaId, comp) => (opened = [areaId, comp]);
  nodes[1].click();
  assert.deepEqual(opened, ["kitchen", "Fach 1"]);
});

test("5.5: long press on a tile starts the selection", async () => {
  const el = mount(makeHass(DOSES));
  await go(el, "containers");
  const tile = $(el, 'main .tile[data-id="d2"]');
  tile.dispatchEvent(new dom.window.MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
  await flush();
  assert.equal(el._selecting, true);
  assert.deepEqual([...el._selected], ["d2"]);
  assert.equal($(el, 'main .tile[data-id="d2"]').classList.contains("selected"), true);
});

test("5.5: month tile on the start page leads to the statistics", async () => {
  const hass = makeHass(DOSES);
  hass.month = { label: "November 2026", empty: false, eaten: 5, thrown: 2, thrown_value: 4.2 };
  const el = mount(hass);
  await flush();
  await flush();
  const tile = $(el, '[data-role="month-tile"]');
  assert.equal(tile.textContent, "📊 November: 2 weggeworfen, ca. 4,20 €");
  const views = [];
  const real = el.setView.bind(el);
  el.setView = (v, f) => (v === "stats" ? views.push(v) : real(v, f));
  tile.click();
  assert.deepEqual(views, ["stats"]);
  // nothing thrown away: says so; nothing happened: no tile
  hass.month = { label: "November 2026", empty: false, eaten: 3, thrown: 0 };
  await go(el, "start");
  await flush();
  assert.match($(el, '[data-role="month-tile"]').textContent, /3 gegessen, nichts weggeworfen/);
  hass.month = { label: "November 2026", empty: true, eaten: 0, thrown: 0 };
  await go(el, "start");
  await flush();
  assert.equal($(el, '[data-role="month-tile"]'), null);
});

test("5.6: start page box 🔓 Opened – what is open, since when, shortest first", async () => {
  const hass = makeHass(DOSES);
  const ago = (n) => {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  hass.states["text.d2_inhalt"].attributes.opened = ago(49); // Gouda, 20 days left
  hass.states["text.d4_inhalt"].attributes.opened = ago(2); // Reis, 3 days left
  const el = mount(hass);
  await flush();
  const box = $(el, '[data-role="opened-box"]');
  assert.match(box.querySelector("h3").textContent, /Angebrochen \(2\)/);
  const lines = [...box.querySelectorAll("button.row")];
  assert.deepEqual(lines.map((l) => l.querySelector(".name").textContent), ["Reis", "Gouda"]);
  assert.match(lines[0].textContent, /seit 2 Tagen angebrochen/);
  assert.match(lines[1].textContent, /seit 7 Wochen angebrochen/);
});

test("5.7: product view – 'use within … after opening' of exactly this product", async () => {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  let after = null;
  const product = () => ({
    key: "heinz ketchup zero", name: "Heinz Ketchup Zero", count: 1, packs: 1, kind: "pack", pack_size: 1, min: 0, auto: false, low: false,
    brand: null, package: null, places: [], price: null, value: null, usage: null, ...(after ? { opened_after: after } : {}),
  });
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/product_history`) return { name: "Heinz Ketchup Zero", summary: { count: 0 }, records: [], price_history: [], product: product() };
    if (msg.type === `${D}/opened_after`) {
      hass.wsCalls.push(msg);
      after = msg.days;
      return { products: [product()] };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await el.openProduct("Heinz Ketchup Zero");
  const input = $(el, '[data-role="opened-after"]');
  assert.equal(input.value, "");
  input.value = "56";
  input.dispatchEvent(new dom.window.Event("input"));
  input.dispatchEvent(new dom.window.Event("change"));
  await flush();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/opened_after`), { type: `${D}/opened_after`, content: "Heinz Ketchup Zero", days: 56, source: "manual" });
  assert.equal($(el, '[data-role="opened-after"]').value, "56");
});

test("5.8: frozen – 'quality ↓' instead of expired, the freezer list, own storage time without packs", async () => {
  const hass = makeHass(DOSES);
  hass.states["date.d3_mhd"].attributes.storage = "freezer"; // Chili, expired 1 day
  hass.entities["datetime.d3_eingelagert"] = { entity_id: "datetime.d3_eingelagert", device_id: "d3", platform: D, translation_key: "filled_at" };
  hass.states["datetime.d3_eingelagert"] = { entity_id: "datetime.d3_eingelagert", state: "2026-03-01T10:00:00+00:00", attributes: {} };
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/product_history`) return { name: "Chili", summary: { count: 0 }, records: [], price_history: [], product: null, own: { opened_after: null, storage_days: { freezer: 120 } } };
    if (msg.type === `${D}/storage_days`) {
      hass.wsCalls.push(msg);
      return { products: [] };
    }
    return base(msg);
  };
  const el = mount(hass);
  await go(el, "containers");
  const badge = $(el, 'main .tile[data-id="d3"] .badge');
  assert.match(badge.textContent, /Qualität ↓/);
  assert.equal(badge.classList.contains("expired"), false);
  await go(el, "more");
  $(el, '[data-role="menu-freezer"]').click();
  const list = $(el, '[data-role="freezer-list"]');
  assert.match(list.textContent, /Chili.*eingefroren seit/);
  el._closeDialog();
  await el.openProduct("Chili");
  const own = $(el, '[data-role="product-own"]');
  assert.equal(own.querySelector('[data-place="freezer"]').value, "120");
  const pantry = own.querySelector('[data-place="pantry"]');
  pantry.value = "30";
  pantry.dispatchEvent(new dom.window.Event("change"));
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/storage_days`), { type: `${D}/storage_days`, content: "Chili", pantry: 30 });
});

test("5.9: shopping at a store – chips, only what is bought there, the rest folded", async () => {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/shopping_mode`) {
      hass.wsCalls.push(msg);
      const at = msg.store || null;
      const items = [
        { list: "todo.e", list_name: "E", uid: "u1", summary: "Senf", section: "dry", known: true, stores: ["Aldi", "Rewe"] },
        { list: "todo.e", list_name: "E", uid: "u2", summary: "Ketchup", section: "dry", known: true, stores: ["Rewe"] },
        { list: "todo.e", list_name: "E", uid: "u3", summary: "Bananen", section: "produce", known: false, stores: [] },
      ].map((i) => (at ? { ...i, here: i.stores.length ? i.stores.includes(at) : null } : i));
      return { order: ["produce", "dry"], items, lists: [], configured: true, store: at, stores: [{ name: "Rewe", products: 2 }, { name: "Aldi", products: 1 }] };
    }
    return base(msg);
  };
  try {
    dom.window.localStorage.removeItem("larder.shop_store");
  } catch {
    /* ignore */
  }
  const el = mount(hass);
  await go(el, "shopping");
  await flush();
  const chips = $$(el, '[data-role="shop-stores"] button[data-store]');
  assert.deepEqual(chips.map((c) => c.textContent), ["Überall", "Rewe", "Aldi"]);
  // everywhere: the cheapest store under each item
  assert.match($(el, '[data-uid="u1"]').textContent, /💶 Aldi/);
  chips[2].click();
  await flush();
  await flush();
  assert.equal(hass.wsCalls.filter((m) => m.type === `${D}/shopping_mode`).at(-1).store, "Aldi");
  assert.equal(dom.window.localStorage.getItem("larder.shop_store"), "Aldi");
  const main = $(el, "main");
  assert.ok(main.querySelector('section [data-uid="u1"]') && main.querySelector('section [data-uid="u3"]'));
  const folded = $(el, '[data-role="shop-elsewhere"]');
  assert.match(folded.textContent, /Woanders gekauft \(1\).*Ketchup.*bisher bei Rewe/);
  assert.ok($(el, '[data-role="shop-store-order"]'));
  dom.window.localStorage.removeItem("larder.shop_store");
});

test("6.0: saved views move from the old storage key once", async () => {
  dom.window.localStorage.removeItem("larder.dashboard");
  dom.window.localStorage.setItem("larder.experimental", JSON.stringify({ mode: "list", sort: "name" }));
  const el = mount(makeHass(DOSES));
  await go(el, "containers");
  assert.equal(JSON.parse(dom.window.localStorage.getItem("larder.dashboard")).mode, "list");
  assert.equal(dom.window.localStorage.getItem("larder.experimental"), null);
  dom.window.localStorage.removeItem("larder.dashboard");
});

test("6.0: import from Grocy – preview with places, then import", async () => {
  const hass = makeHass(DOSES);
  hass.user = { is_admin: true };
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/grocy_preview`) {
      hass.wsCalls.push(msg);
      return { total: 3, after_open: { Ketchup: 56 }, locations: [{ id: "1", name: "Kühlschrank", count: 2, area_id: "kitchen", freezer: false }, { id: "2", name: "Truhe", count: 1, area_id: null, freezer: true }], items: [] };
    }
    if (msg.type === `${D}/grocy_import`) {
      hass.wsCalls.push(msg);
      return { created: 3, after_open: 1 };
    }
    return base(msg);
  };
  const el = mount(hass);
  await go(el, "more");
  $(el, '[data-role="menu-grocy"]').click();
  const form = $(el, "form.dialog");
  form.querySelector('[data-f="grocy-url"]').value = "grocy.local:9283";
  form.querySelector('[data-f="grocy-key"]').value = "abc";
  form.querySelector('[data-role="grocy-check"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/grocy_preview`), { type: `${D}/grocy_preview`, url: "grocy.local:9283", api_key: "abc" });
  assert.match(form.textContent, /3 Einträge gefunden, 1 mit „nach dem Öffnen“/);
  form.querySelector('[data-location="2"]').value = "cellar";
  form.querySelector('[data-role="grocy-import"]').click();
  await flush();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/grocy_import`).areas, { 1: "kitchen", 2: "cellar" });
  assert.match($(el, ".notice").textContent, /3 Packungen aus Grocy übernommen/);
});

test("6.0: recipe from a link – read, check in the dialog, save with its link; ✓ for what is in stock", async () => {
  const hass = makeHass(DOSES);
  hass.user = { is_admin: true };
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/recipe_from_url`) {
      hass.wsCalls.push(msg);
      return { recipe: { title: "Chili", ingredients: ["400 g Kidneybohnen", "Reis"], steps: ["Kochen."], minutes: 30, source: "link", url: "https://koch.example/chili" } };
    }
    return base(msg);
  };
  const el = mount(hass);
  await go(el, "recipes");
  $(el, '[data-role="recipe-link"]').click();
  const form = $(el, "form.dialog");
  form.querySelector('[data-f="recipe-url"]').value = "https://koch.example/chili";
  form.querySelector('[data-role="recipe-link-read"]').click();
  await flush();
  assert.equal(form.querySelector('[data-f="title"]').value, "Chili");
  assert.match(form.textContent, /Rezept vom Link prüfen.*Von https:\/\/koch\.example\/chili/);
  form.querySelector("button.submit").click();
  await flush();
  const saved = hass.wsCalls.find((m) => m.type === `${D}/recipe_save`);
  assert.equal(saved.source, "link");
  assert.equal(saved.url, "https://koch.example/chili");
  // in the book: ✓ next to what is in stock (rice is in container 4)
  hass.recipes = [{ id: "r9", title: "Chili", ingredients: ["400 g Kidneybohnen", "Reis"], steps: [], source: "link", url: "https://koch.example/chili", created: "x" }];
  el._recipes = null;
  await el.loadRecipes();
  el._openRecipe = "r9";
  el._sig = "";
  el._update();
  const items = $$(el, '.recipe[data-id="r9"] li');
  assert.deepEqual(items.map((li) => li.textContent), ["400 g Kidneybohnen", "✓ Reis"]);
});

// ---------- Block 45: French and Dutch (#110) ----------

test("fr and nl texts are picked and complete in every text table", async () => {
  const dir = "../../custom_components/larder/frontend/";
  const tables = [
    ["larder-dashboard-items.js", "itemTexts"],
    ["larder-dashboard-core.js", "coreTexts"],
    ["larder-dashboard-share.js", "shareTexts"],
    ["larder-dashboard-variants.js", "variantsTexts"],
    ["larder-dashboard-view.js", "viewTexts"],
    ["larder-dashboard-inplace.js", "inplaceTexts"],
    ["larder-dashboard-choices.js", "choicesTexts"],
    ["larder-dashboard-trolley.js", "trolleyTexts"],
    ["larder-dashboard-cookhelp.js", "cookhelpTexts"],
    ["larder-dashboard-daily.js", "dailyTexts"],
    ["larder-dashboard-holiday.js", "holidayTexts"],
    ["larder-dashboard-lending.js", "lendingTexts"],
    ["larder-dashboard-dishes.js", "dishesTexts"],
    ["larder-dashboard-care.js", "careTexts"],
    ["larder-dashboard-shelf.js", "shelfTexts"],
    ["larder-dashboard-stocktake.js", "stocktakeTexts"],
    ["larder-dashboard-shopping.js", "shoppingTexts"],
    ["larder-dashboard-supply.js", "supplyTexts"],
    ["larder-dashboard-vouchers.js", "voucherTexts"],
    ["larder-dashboard-cook.js", "cookTexts"],
    ["larder-dashboard-history.js", "historyTexts"],
    ["larder-dashboard-search.js", "searchTexts"],
    ["larder-dashboard-datacare.js", "dataCareTexts"],
    ["larder-dashboard-putaway.js", "putAwayTexts"],
    ["larder-dashboard-journal.js", "journalTexts"],
    ["larder-dashboard-balance.js", "balanceTexts"],
    ["larder-dashboard-community.js", "communityTexts"],
    ["larder-dashboard-together.js", "togetherTexts"],
    ["larder-dashboard-batteries.js", "batteryTexts"],
    ["larder-dashboard-pictures.js", "pictureTexts"],
    ["larder-dashboard-safety.js", "safetyTexts"],
    ["larder-dashboard-tidy.js", "tidyTexts"],
    ["larder-dashboard-groups.js", "groupTexts"],
    ["larder-dashboard-reasons.js", "reasonTexts"],
    ["larder-dashboard-diagnosis.js", "diagnosisTexts"],
    ["larder-dashboard-appliances.js", "applianceTexts"],
    ["larder-dashboard-barcodes.js", "barcodeTexts"],
    ["larder-dashboard-fields.js", "fieldTexts"],
    ["larder-dashboard-portion.js", "portionTexts"],
    ["larder-dashboard-temperature.js", "temperatureTexts"],
    ["larder-dashboard-prices.js", "priceTexts"],
    ["larder-dashboard-petfood.js", "petFoodTexts"],
    ["larder-dashboard-claims.js", "claimTexts"],
    ["larder-dashboard-labelprint.js", "labelPrintTexts"],
    ["larder-dashboard-people.js", "peopleTexts"],
    ["larder-dashboard-draft.js", "draftTexts"],
    ["larder-dashboard-vessel.js", "vesselTexts"],
    ["larder-dashboard-offline.js", "offlineTexts"],
    ["larder-dashboard-pets.js", "petTexts"],
    ["larder-dashboard-calories.js", "calorieTexts"],
    ["larder-dashboard-mixes.js", "mixTexts"],
    ["larder-dashboard-photocheck.js", "photoCheckTexts"],
    ["larder-dashboard-translate.js", "translateTexts"],
    ["larder-dashboard-simple.js", "simpleTexts"],
    ["larder-dashboard-voice.js", "voiceTexts"],
    ["larder-dashboard-kitchen.js", "kitchenTexts"],
    ["larder-dashboard-checkout.js", "checkoutTexts"],
    ["larder-dashboard-season.js", "seasonTexts"],
    ["larder-dashboard-recipebook.js", "recipeBookTexts"],
    ["larder-dashboard-cooking2.js", "cooking2Texts"],
    ["larder-dashboard-recipes2.js", "recipes2Texts"],
    ["larder-dashboard-mealie.js", "mealieTexts"],
    ["larder-dashboard-offers.js", "offerTexts"],
    ["larder-dashboard-rescue.js", "rescueTexts"],
    ["larder-dashboard-weights.js", "weightTexts"],
    ["larder-more-cards.js", "moreCardTexts"],
    ["larder-more-cards.js", "moreCardLabelTexts"],
  ];
  const shape = (o) => JSON.stringify(Object.keys(o).sort());
  for (const [file, fn] of tables) {
    const mod = await import(dir + file);
    const en = mod[fn]({ language: "en" });
    for (const lang of ["fr", "nl-BE"]) {
      const t = mod[fn]({ language: lang });
      assert.equal(shape(t), shape(en), `${file} ${lang}`);
      assert.notEqual(t, en, `${file} ${lang} falls back to English`);
    }
  }
  const { careTexts } = await import(dir + "larder-dashboard-care.js");
  assert.equal(careTexts({ language: "fr" }).cancel, "Annuler");
  assert.equal(careTexts({ language: "nl" }).cancel, "Annuleren");
  const { spanText } = await import(dir + "larder-dashboard-items.js");
  assert.equal(spanText(21, false, false, "fr"), "3 semaines");
  assert.equal(spanText(1, false, false, "nl"), "1 dag");
});

// ---------- Block 46 (6.1): finishing the shopping ----------


test("6.1: put-away list – only incomplete ones, suggestion prefilled, one save with only the changes", async () => {
  const hass = makeHass(DOSES);
  const rows = [
    { device_id: "p1", content: "Milch", kind: "pack", day: "2026-11-25", added: 2, count: 2, area_id: "kitchen", area: "Küche", compartment: "", best_before: null, price: null, suggest: { best_before: "2026-12-04", days: 9, source: "history" } },
    { device_id: "h1", content: "Klopapier", kind: "household", day: "2026-11-25", added: 8, count: 16, area_id: "kitchen", area: "Küche", compartment: "", best_before: null, price: null },
    { device_id: "p2", content: "Nudeln", kind: "pack", day: "2026-11-24", added: 1, count: 1, area_id: "kitchen", area: "Küche", compartment: "", best_before: "2028-01-01", price: 1.29 },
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
  await el.openPutAwayList(["p1", "h1"]);
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector("h2").textContent, "Eben eingeräumt");
  assert.deepEqual([...form.querySelectorAll(".putedit")].map((r) => r.dataset.id), ["p1", "h1"]);
  const milk = form.querySelector('.putedit[data-id="p1"]');
  // 7.19.2: a suggestion only goes in by a tap
  assert.equal(milk.querySelector('[data-f="pa-date"]').value, "");
  milk.querySelector('[data-role="date-suggest"]').click();
  assert.equal(milk.querySelector('[data-f="pa-date"]').value, "2026-12-04");
  assert.ok(milk.querySelector('[data-f="pa-date"]').classList.contains("suggested"));
  assert.match(milk.textContent, /Wie beim letzten Kauf: 9 Tage/);
  assert.equal(form.querySelector('.putedit[data-id="h1"] [data-f="pa-date"]'), null); // household: no date
  milk.querySelector('[data-f="pa-price"]').value = "1,19";
  form.querySelector('.putedit[data-id="h1"] [data-f="pa-compartment"]').value = "Regal";
  form.querySelector('[data-role="putaway-save"]').click();
  await flush();
  await flush();
  assert.deepEqual(hass.wsCalls.filter((m) => m.type === `${D}/put_away_save`).pop().rows, [
    { device_id: "p1", added: 2, price: 1.19, best_before: "2026-12-04", guessed: true },
    { device_id: "h1", added: 8, area_id: "kitchen", compartment: "Regal" },
  ]);
  // everything of the last 7 days, with complete ones when the filter is off
  form.querySelector('[data-role="putaway-all"]').click();
  form.querySelector('[data-f="pa-only-open"]').click();
  assert.deepEqual([...form.querySelectorAll(".putedit")].map((r) => r.dataset.id), ["p1", "h1", "p2"]);
});

test("6.1: helpers of the put-away list", () => {
  assert.equal(parsePrice("1,49 €"), 1.49);
  assert.equal(parsePrice(""), null);
  assert.equal(incomplete({ kind: "household", price: 2 }), false);
  assert.equal(incomplete({ kind: "pack", price: 2, best_before: null }), true);
  const row = { device_id: "x", added: 1, price: 1.5, best_before: "2027-01-01", area_id: "a", compartment: "" };
  assert.equal(changedRow(row, { price: "1,50", date: "2027-01-01", area_id: "a", compartment: "" }), null);
  assert.deepEqual(changedRow(row, { price: "1,99", date: "2027-01-01", area_id: "a", compartment: "", store: "Rewe" }), { device_id: "x", added: 1, price: 1.99, store: "Rewe" });
});
