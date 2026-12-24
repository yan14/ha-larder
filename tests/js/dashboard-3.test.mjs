// Dashboard tests, part 3 of 6 (shared setup: dashboard-setup.mjs).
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

test("stocktaking: choose a place, tick off, correct the count, remove, scan, summary", async () => {
  const hass = makeHass([
    ...DOSES,
    { id: "p1", name: "Packung 1", area: "cellar", content: "Tomaten", days: 200, category: "produce" },
  ]);
  hass.states["text.p1_inhalt"].attributes.kind = "pack";
  hass.states["number.p1_portionen"].state = "4";
  hass.states["select.p1_einheit"].state = "pieces";
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/shelf_set`) {
      hass.wsCalls.push(msg);
      return { device_id: msg.device_id, undo_id: "u1" };
    }
    if (msg.type === `${D}/resolve_code`) return { valid: true, cc: msg.code, device_id: msg.code === "QR-D4" ? "d4" : msg.code === "QR-D1" ? "d1" : null };
    return base(msg);
  };
  hass.user.is_admin = false; // stocktaking without administrator rights too
  const el = mount(hass);
  await go(el, "more");
  $(el, '[data-role="menu-stocktake"]').click();
  await flush();
  assert.equal($(el, "h1").textContent, "Inventur");
  $(el, '[data-f="take-area"]').value = "cellar";
  $(el, '[data-role="take-start"]').click();
  await flush();
  const rowsText = () => $$(el, ".takerow .name").map((n) => n.textContent);
  assert.deepEqual(rowsText().sort(), ["Chili", "Reis", "Tomaten"]);
  assert.match($(el, "main p.count").textContent, /0 von 3 geprüft/);
  // container without administrator rights: no "Elsewhere"; a pack has it
  const row = (id) => $(el, `.takerow[data-id="${id}"]`);
  const more = (id) => row(id).querySelector('[data-role="shelf-menu"]').click();
  more("d3");
  assert.equal(row("d3").querySelector('[data-role="take-elsewhere"]'), null);
  more("p1");
  assert.ok(row("p1").querySelector('[data-role="take-elsewhere"]'));
  // Anzahl korrigieren
  const count = row("p1").querySelector('[data-role="take-count"]');
  assert.equal(count.value, "4");
  count.value = "3";
  count.dispatchEvent(new dom.window.Event("change"));
  await flush();
  // 7.25: why less? wrongly counted is not consumption
  row("p1").querySelector('[data-role="take-never"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/shelf_set`), { type: `${D}/shelf_set`, device_id: "p1", amount: 3, outcome: "never" });
  assert.ok(row("p1").classList.contains("changed"));
  // tick off by scanning (container 4 = rice); container 1 does not belong here
  await el.stocktakeScan("QR-D4");
  assert.ok(row("d4").classList.contains("ok"));
  await el.stocktakeScan("QR-D1");
  assert.match($(el, ".notice").textContent, /Lachs gehört nicht in dieses Fach/);
  // austragen
  more("d3");
  row("d3").querySelector('[data-role="take-gone"]').click();
  row("d3").querySelector('[data-role="take-thrown"]').click();
  await flush();
  assert.ok(hass.wsCalls.some((m) => m.type === `${D}/shelf_set` && m.device_id === "d3" && m.amount === 0 && m.outcome === "thrown"));
  assert.ok(row("d3").classList.contains("gone"));
  assert.match($(el, "main p.count").textContent, /3 von 3 geprüft/);
  $(el, '[data-role="take-finish"]').click();
  assert.match($(el, "form.dialog").textContent, /2 bestätigt \(1 korrigiert\), 1 ausgetragen, 0 verschoben, 0 nicht geprüft/);
});

// ---------- Block 15: consumption and costs ----------


test("stock: lasts, suggested minimum stock, price and value; price in the pack dialog", async () => {
  assert.equal(spanText(5, true), "5 Tage");
  assert.equal(spanText(42, true), "6 Wochen");
  assert.equal(spanText(180, true, true), "6 Monaten");
  assert.equal(spanText(30, false), "4 weeks");
  assert.equal(money(1.5, true), "1,50");
  const hass = makeHass(DOSES);
  let products = [
    { key: "ketchup", name: "Ketchup", count: 3, min: 1, low: false, places: [], usage: { per_week: 0.5, lasts_days: 42, takes: 4, days: 180 }, suggested_min: 2, price: { price: 1.99, source: "receipt" }, value: 5.97 },
    { key: "senf", name: "Senf", count: 2, min: 0, low: false, places: [], usage: null, suggested_min: null, price: { price: 2.29, source: "openprices" }, value: 4.58 },
  ];
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/stock`) return { products, shopping_list: true, value: 10.55, valued: 2, lead_days: 7 };
    if (msg.type === `${D}/stock_min`) {
      hass.wsCalls.push(msg);
      products = products.map((p) => (p.name === msg.content ? { ...p, min: msg.min } : p));
      return { products };
    }
    if (msg.type === `${D}/create_items`) {
      hass.wsCalls.push(msg);
      return { items: [{ device_id: "p1", cc: "HA-1", name: "Packung 1" }] };
    }
    return base(msg);
  };
  hass.fetchWithAuth = async () => ({ ok: true, json: async () => ({ items: [{ name: "Ketchup", count: 2, price: 1.99 }] }) });
  const el = mount(hass);
  el.setView("stock");
  await flush();
  await flush();
  assert.match($(el, '[data-role="stock-value"]').textContent, /Vorrat im Wert von ca\. 10,55 € \(2 Produkte mit Preis\)/);
  const [ketchup, senf] = $$(el, ".stockitem");
  assert.equal(ketchup.querySelector('[data-role="stock-usage"]').textContent, "reicht noch ca. 6 Wochen · aus 4 Entnahmen in 6 Monaten");
  assert.match(ketchup.querySelector(".price").textContent, /1,99 € je Packung · Wert ca\. 5,97 €/);
  assert.match(senf.querySelector(".price").textContent, /ca\. 2,29 € je Packung \(Open Prices\)/);
  assert.equal(senf.querySelector('[data-role="stock-usage"]'), null);
  ketchup.querySelector('[data-role="stock-suggest"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/stock_min`), { type: `${D}/stock_min`, content: "Ketchup", min: 2 });

  // the receipt fills the price, which ends up in the product data
  await go(el, "more");
  el.openItemsDialog("pack");
  const form = $(el, "form.dialog");
  const file = form.querySelector('[data-role="receipt-file"]');
  Object.defineProperty(file, "files", { value: [new File(["x"], "bon.jpg", { type: "image/jpeg" })], configurable: true });
  file.dispatchEvent(new dom.window.Event("change"));
  await flush();
  await flush();
  await flush();
  // 6.13 (#280): the list with a place per line; it goes through receipt_add (known products to their place)
  form.querySelector('[data-role="placed-all"]').click();
  await flush();
  await flush();
  const fromReceipt = hass.wsCalls.find((m) => m.type === `${D}/receipt_add`);
  assert.deepEqual(fromReceipt.items[0].product, { price: 1.99, price_source: "receipt" });
  assert.equal(fromReceipt.items[0].receipt, undefined);
  assert.equal(hass.wsCalls.find((m) => m.type === `${D}/create_items`), undefined);
});

// ---------- Block 16: running low and recalls ----------

test("start page: running low with shopping list and hiding", async () => {
  const hass = makeHass(DOSES);
  let items = [{ key: "milch", name: "Milch", count: 2, min: 1, lasts_days: 4 }];
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/running_low`) return { items, shopping_list: true };
    if (msg.type === `${D}/running_low_action`) {
      hass.wsCalls.push(msg);
      items = [];
      return { added: msg.action === "shop", items };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await flush();
  const box = $(el, ".stat.low");
  assert.match(box.textContent, /Bald leer/);
  assert.match(box.textContent, /Milch.*noch 2, reicht ca\. 4 Tage/);
  box.querySelector('[data-role="low-shop"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/running_low_action`), { type: `${D}/running_low_action`, content: "Milch", action: "shop" });
  assert.equal($(el, ".stat.low"), null);
  assert.match($(el, ".notice").textContent, /Milch steht auf der Einkaufsliste/);
});

test("start page: recall at the top, with place, match, link and read", async () => {
  const hass = makeHass(DOSES);
  let items = [{
    id: "abc123", title: "Heinz Tomato Ketchup 500 ml", reason: "Glassplitter nicht ausgeschlossen", date: "2026-11-12",
    link: "https://www.lebensmittelwarnung.de/meldung/1",
    items: [{ cc: "P1", device_id: "d1", content: "Ketchup", brand: "Heinz", area: "Küche", compartment: "Tür", via: "brand" }],
  }];
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/recalls`) return { items };
    if (msg.type === `${D}/recall_read`) {
      hass.wsCalls.push(msg);
      items = [];
      return { items };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await flush();
  const box = $(el, ".stat.recall");
  assert.ok(box);
  // right below the greeting, before everything else
  assert.equal(box.previousElementSibling.className, "hello");
  assert.match(box.textContent, /Rückrufwarnung/);
  assert.match(box.textContent, /Glassplitter/);
  assert.match(box.textContent, /Im Vorrat: Ketchup – Küche · Tür/);
  assert.match(box.textContent, /Übereinstimmung: Marke und Name.*12\.11\.2026/);
  assert.equal(box.querySelector('[data-role="recall-open"]').href, "https://www.lebensmittelwarnung.de/meldung/1");
  box.querySelector('[data-role="recall-read"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/recall_read`), { type: `${D}/recall_read`, recall_id: "abc123" });
  assert.equal($(el, ".stat.recall"), null);
});

// ---------- Block 13: compartment tags and labels ----------

test("QR label of a compartment is recognised", () => {
  assert.deepEqual(mod.placeFromCode("homeassistant://navigate/larder?place=cellar&compartment=Regal+oben"), { areaId: "cellar", compartment: "Regal oben" });
  assert.deepEqual(mod.placeFromCode("homeassistant://navigate/larder?place=-&compartment="), { areaId: "", compartment: "" });
  assert.equal(mod.placeFromCode("homeassistant://navigate/larder?cc=HA-1"), null);
  assert.equal(mod.placeFromCode("4000000000017"), null);
});

test("compartment via link (NFC notification): list oldest first, −1, link a tag, stocktaking", async () => {
  document.body.innerHTML = "";
  window.history.replaceState(null, "", "/larder?place=cellar&compartment=");
  const hass = makeHass([...DOSES, { id: "p1", name: "Packung 1", area: "cellar", content: "Tomaten", days: 200, category: "produce" }]);
  hass.states["text.p1_inhalt"].attributes.kind = "pack";
  hass.states["number.p1_portionen"].state = "3";
  hass.states["select.p1_einheit"].state = "pieces";
  let links = [];
  let capture = null;
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/place_tags`) return { links };
    if (msg.type === `${D}/shelf_set`) {
      hass.wsCalls.push(msg);
      return { undo_id: "u1" };
    }
    if (msg.type === `${D}/place_link`) {
      hass.wsCalls.push(msg);
      links = [{ tag_id: msg.tag_id, area_id: msg.area_id, compartment: msg.compartment }];
      return { links };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await flush();
  el._classic.startCapture = (cb) => {
    capture = cb;
  };
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector("h2").textContent, "Keller");
  assert.deepEqual([...form.querySelectorAll(".placelist .name")].map((n) => n.textContent), ["Chili", "Reis", "Tomaten"]);
  // pack: −1
  form.querySelector('.coderow[data-id="p1"] [data-role="shelf-less"]').click();
  // 5.0: used up or thrown away
  assert.ok(form.querySelector('.coderow[data-id="p1"] [data-role="take-thrown"]'));
  form.querySelector('.coderow[data-id="p1"] [data-role="take-eaten"]').click();
  await flush();
  assert.ok(hass.wsCalls.some((m) => m.type === `${D}/shelf_set` && m.device_id === "p1" && m.amount === 2 && m.outcome === "eaten"));
  // everything else is behind the row
  form.querySelector('.coderow[data-id="d3"] [data-role="shelf-menu"]').click();
  assert.ok(form.querySelector('.coderow[data-id="d3"] [data-role="place-open"]'));
  // link a tag: scan an existing tag
  form.querySelector('[data-role="place-tag"]').click();
  assert.match(form.querySelector('[data-role="place-status"]').textContent, /NFC-Tag/);
  await capture("tag-xyz");
  await flush();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/place_link`), { type: `${D}/place_link`, tag_id: "tag-xyz", area_id: "cellar", compartment: "" });
  assert.ok($(el, "form.dialog").textContent.includes("NFC-Tag verknüpft"));
  // stocktaking for exactly this compartment
  $(el, '[data-role="place-stocktake"]').click();
  await flush();
  assert.equal($(el, "h1").textContent, "Inventur");
  assert.deepEqual($$(el, ".takerow .name").map((n) => n.textContent).sort(), ["Chili", "Reis", "Tomaten"]);
  assert.ok($(el, '[data-role="take-place"]'));
  // 7.25: at the end back to the compartment
  $(el, '[data-role="take-finish"]').click();
  $(el, '[data-role="decide-go"]').click(); // 7.26: what was not checked stays open
  await flush();
  $(el, "form.dialog button.submit").click();
  await flush();
  await flush();
  assert.equal($(el, "form.dialog h2").textContent, "Keller");
  assert.ok($(el, '[data-role="place-stocktake"]'));
  window.history.replaceState(null, "", "/");
});

test("compartment label and look options in the PDF link", async () => {
  document.body.innerHTML = "";
  dom.window.localStorage.clear();
  const hass = makeHass(DOSES);
  const signed = [];
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/place_tags`) return { links: [] };
    if (msg.type === "auth/sign_path") {
      signed.push(msg.path);
      return { path: msg.path };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await el.openPlace("kitchen", "Tür");
  $(el, '[data-role="place-label"]').click();
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector("h2").textContent, "Fach-Etikett");
  assert.match(form.textContent, /Küche · Tür/);
  assert.equal(form.querySelector('[data-role="label-parts"]').hidden, true);
  form.querySelector('[data-f="logo"]').checked = true;
  form.querySelector('[data-f="color"]').value = "green";
  form.querySelector("button.submit").click();
  await flush();
  await flush();
  assert.equal(signed[0], "/api/larder/labels.pdf?place=kitchen%7CT%C3%BCr&layout=3x8&skip=0&color=green&logo=1");
  // inverted: hint, colour locked, no color parameter
  const inv = form.querySelector('[data-f="inverted"]');
  inv.checked = true;
  inv.dispatchEvent(new Event("change"));
  assert.equal(form.querySelector('[data-role="inverted-hint"]').hidden, false);
  assert.equal(form.querySelector('[data-f="color"]').disabled, true);
  form.querySelector("button.submit").click();
  await flush();
  await flush();
  assert.equal(signed[1], "/api/larder/labels.pdf?place=kitchen%7CT%C3%BCr&layout=3x8&skip=0&inverted=1&logo=1");
  dom.window.localStorage.clear();
});

test("compartment: writing a sticker links the tag right away", async () => {
  document.body.innerHTML = "";
  const hass = makeHass(DOSES);
  const messages = [];
  hass.auth = { external: { config: { canWriteTag: true }, fireMessage: (m) => messages.push(m) } };
  let links = [];
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/place_tags`) return { links };
    if (msg.type === `${D}/place_link`) {
      hass.wsCalls.push(msg);
      links = [{ tag_id: msg.tag_id, area_id: msg.area_id, compartment: msg.compartment }];
      return { links };
    }
    if (msg.type === "tag/create") {
      hass.wsCalls.push(msg);
      return {};
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await el.openPlace("cellar", "Regal oben");
  // beide Wege sofort sichtbar
  assert.ok($(el, '[data-role="place-tag"]'));
  $(el, '[data-role="place-write"]').click();
  await flush();
  await flush();
  await flush();
  const link = hass.wsCalls.find((m) => m.type === `${D}/place_link`);
  assert.equal(link.area_id, "cellar");
  assert.equal(link.compartment, "Regal oben");
  assert.equal(hass.wsCalls.find((m) => m.type === "tag/create").tag_id, link.tag_id);
  // 5.3.1: a step of its own – the app's writer opens with a tap, again if it did not open
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector("h2").textContent, "✍ Sticker beschreiben");
  assert.equal(messages.length, 0);
  form.querySelector('[data-role="write-now"]').click();
  assert.deepEqual(messages[0], { type: "tag/write", payload: { name: "Keller · Regal oben", tag: link.tag_id } });
  assert.equal(form.querySelector('[data-role="write-now"]').textContent, "📡 Nochmal beschreiben");
  form.querySelector('[data-role="write-now"]').click();
  assert.equal(messages.length, 2);
  form.querySelector('[data-role="write-done"]').click();
  await flush();
  await flush();
  assert.match(form.textContent, /NFC-Tag verknüpft/);
  assert.equal(form.querySelector('[data-role="place-write"]'), null);
});

// ---------- Block 10: batch cooking and planning ----------


test("split and suggest matching containers", () => {
  assert.equal(cook.litres("500 ml"), 0.5);
  assert.equal(cook.litres("1,5 l"), 1.5);
  assert.equal(cook.litres("groß"), null);
  assert.deepEqual(cook.splitAmount(3000, "milliliters", ["1 l", "1 l", "1,5 l"]), [1000, 1000, 1000]);
  assert.deepEqual(cook.splitAmount(1500, "milliliters", ["1 l"]), [1000]); // the rest does not fit
  assert.deepEqual(cook.splitAmount(7, "portions", [null, null, null]), [3, 2, 2]);
  assert.deepEqual(cook.splitAmount(0, "portions", [null]), [0]);
  const options = [{ size: "0,5 l" }, { size: "1 l" }, { size: "2 l" }, { size: "1 l" }];
  assert.deepEqual(cook.suggestContainers(3000, options).map((o) => o.size), ["2 l", "1 l"]);
  assert.deepEqual(cook.suggestContainers(2400, options).map((o) => o.size), ["2 l", "0,5 l"]);
});

test("larder: free containers per size; the container sizes dialog saves loose containers", async () => {
  document.body.innerHTML = "";
  const hass = makeHass(DOSES);
  let sizes = { overview: [{ size: "0,5 l", total: 1, filled: 1, free: 0 }, { size: "1 l", total: 4, filled: 1, free: 3 }], loose: { "1 l": 2 }, known: ["1 l"] };
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/sizes`) return sizes;
    if (msg.type === `${D}/loose_set`) {
      hass.wsCalls.push(msg);
      sizes = { ...sizes, loose: msg.loose };
      return sizes;
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await go(el, "containers");
  await flush();
  assert.equal($(el, '[data-role="free-sizes"]').textContent, "Leere Dosen: 3 × 1 l"); // 6.8 (#214)
  $(el, '[data-role="free-sizes"]').click();
  await flush();
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector("h2").textContent, "Behältergrößen");
  assert.equal(form.querySelector('[data-f="loose-size"]').value, "1 l");
  form.querySelector('[data-role="loose-add"]').click();
  const rows = form.querySelectorAll(".looserow");
  rows[1].querySelector('[data-f="loose-size"]').value = "2 l";
  rows[1].querySelector('[data-f="loose-count"]').value = "3";
  form.querySelector('[data-role="loose-save"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.at(-1), { type: `${D}/loose_set`, loose: { "1 l": 2, "2 l": 3 } });
});

test("batch cooking: dish, amount, suggest containers, on to filling with amount per container", async () => {
  document.body.innerHTML = "";
  const hass = makeHass([...DOSES, { id: "d6", name: "Dose 6", area: "kitchen" }, { id: "d7", name: "Dose 7", area: "kitchen" }]);
  hass.states["text.d5_inhalt"].attributes = { kind: "container", size_fixed: "1 l" };
  hass.states["text.d6_inhalt"].attributes = { kind: "container", size_fixed: "2 l" };
  hass.states["text.d7_inhalt"].attributes = { kind: "container", size_fixed: "0,5 l" };
  const base = hass.callWS;
  hass.callWS = async (msg) => (msg.type === `${D}/sizes` ? { overview: [], loose: {}, known: [] } : base(msg));
  const el = mount(hass);
  await flush();
  let opened = null;
  el._classic.openFillDialog = (ids, preset) => {
    opened = { ids, preset };
    return true;
  };
  await go(el, "more");
  $(el, '[data-role="menu-batch"]').click();
  await flush();
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector("h2").textContent, "Vorkochen");
  assert.equal(form.querySelectorAll(".batchrow").length, 3);
  form.querySelector('[data-f="batch-dish"]').value = "Chili";
  form.querySelector('[data-f="batch-total"]').value = "2500";
  form.querySelector('[data-f="batch-unit"]').value = "milliliters";
  form.querySelector('[data-f="batch-unit"]').dispatchEvent(new Event("change"));
  form.querySelector('[data-role="batch-suggest"]').click();
  assert.match(form.querySelector('[data-role="batch-preview"]').textContent, /2 Dosen: 2000 ml, 500 ml/);
  form.querySelector('[data-role="batch-next"]').click();
  assert.deepEqual(opened.ids, ["d6", "d7"]);
  assert.deepEqual(opened.preset, { content: "Chili", quantities: { d6: 2000, d7: 500 }, unit: "milliliters", sizes: {} });
});

test("suggest a weekly plan: show days, remove, apply", async () => {
  document.body.innerHTML = "";
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  const added = [];
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/plan_suggest`) {
      return {
        source: "book_ai",
        error: null,
        days: [
          { date: "2026-11-15", title: "Bolognese", source: "book", recipe_id: "r1", ingredients: ["Nudeln"], uses: [{ device_id: "d3", content: "Chili" }] },
          { date: "2026-11-16", title: "Omelett", source: "ai", ingredients: ["Butter"], uses: [{ device_id: "d4", content: "Reis" }] },
          { date: "2026-11-17", title: "Suppe", source: "ai", ingredients: [], uses: [{ device_id: "d1", content: "Lachs" }] },
        ],
        others: [],
      };
    }
    if (msg.type === `${D}/plan_add`) {
      added.push(msg);
      return { plan: {} };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  $(el, '[data-role="recipe-tabs"] [data-tab="week"]').click();
  await flush();
  assert.match($(el, "main").textContent, /noch nichts geplant/);
  $(el, '[data-role="week-suggest"]').click();
  await flush();
  await flush();
  const form = $(el, "form.dialog");
  assert.equal(form.querySelectorAll(".weekday").length, 3);
  assert.match(form.textContent, /Bolognese.*📖 Rezeptbuch.*Verbraucht: Chili/);
  form.querySelectorAll('[data-role="week-remove"]')[2].click();
  assert.equal(form.querySelectorAll(".weekday").length, 2);
  form.querySelector('[data-role="week-accept"]').click();
  await flush();
  await flush();
  assert.deepEqual(added, [
    { type: `${D}/plan_add`, date: "2026-11-15", title: "Bolognese", device_ids: ["d3"], recipe_id: "r1", ingredients: ["Nudeln"] },
    { type: `${D}/plan_add`, date: "2026-11-16", title: "Omelett", device_ids: ["d4"], ingredients: ["Butter"] },
  ]);
  assert.match($(el, ".notice").textContent, /2 Gerichte im Wochenplan/);
});

// ---------- Block 20: Bugfixes ----------

test("barcode: a renamed pack keeps the EAN; not in stock → link with a product", async () => {
  document.body.innerHTML = "";
  const hass = makeHass(DOSES);
  let linked = false;
  const created = [];
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/stock_code`) {
      return linked
        ? { code: msg.code, name: "Curryketchup", product: null, entries: [{ device_id: "d1", area: "Küche", compartment: "", count: 1, best_before: null }] }
        : { code: msg.code, name: "Hela Curry Gewürz Ketchup", product: { ean: msg.code, brand: "Hela" }, entries: [] };
    }
    if (msg.type === `${D}/stock`) return { products: [{ key: "curryketchup", name: "Curryketchup", brand: "Hela", count: 2 }, { key: "x", name: "Leer", count: 0 }] };
    if (msg.type === `${D}/stock_code_link`) {
      hass.wsCalls.push(msg);
      linked = true;
      return { linked: 1 };
    }
    if (msg.type === `${D}/create_items`) {
      created.push(msg);
      return { items: [] };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  // create as a pack and rename: product data (EAN) stays
  await el.takeByCode("4000000000017");
  const form = $(el, "form.dialog");
  form.querySelector('[data-role="code-add"]').click();
  const content = form.querySelector('[data-i="content"]');
  content.value = "Curryketchup";
  content.dispatchEvent(new Event("input"));
  form.dispatchEvent(new Event("submit", { cancelable: true }));
  await flush();
  await flush();
  assert.equal(created[0].items[0].content, "Curryketchup");
  assert.equal(created[0].items[0].product.ean, "4000000000017");
  // not in stock → link
  await el.takeByCode("4000000000017");
  form.querySelector('[data-role="code-link"]').click();
  await flush();
  await flush();
  assert.equal(form.querySelector("h2").textContent, "Strichcode zuordnen");
  assert.deepEqual([...form.querySelectorAll('[data-f="code-product"] option')].map((o) => o.value), ["Curryketchup"]);
  form.querySelector('[data-role="code-link-save"]').click();
  await flush();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/stock_code_link`), { type: `${D}/stock_code_link`, code: "4000000000017", content: "Curryketchup" });
  assert.equal(form.querySelector("h2").textContent, "Curryketchup");
  assert.match($(el, ".notice").textContent, /Strichcode mit Curryketchup verknüpft/);
});

// ----- 4.0: household items, area scopes -----

test("buildItems: household items count pieces (packs × pieces per pack), optional date (4.4)", () => {
  const items = buildItems("household", [
    { content: "Klopapier", quantity: "2", packSize: "8", piece: " Rollen ", date: "2030-01-01", price: "3,99", product: { ean: "4" } },
    { content: "Spülmittel", quantity: "", packSize: "" },
  ]);
  assert.deepEqual(items, [
    { content: "Klopapier", quantity: 16, unit: "pieces", best_before: "2030-01-01", product: { ean: "4", pack_size: 8, piece: "Rollen", price: 3.99, price_source: "own" } },
    { content: "Spülmittel", quantity: 1, unit: "pieces" },
  ]);
});


test("Switch Lebensmittel | Haushalt: filters storage, areas and categories and is remembered", async () => {
  const hass = householdHass();
  const el = mount(hass);
  el._classic.larderLabel = ["l", "l_hh", "l_food"];
  await flush();
  await flush();
  await go(el, "containers");
  assert.equal($(el, "h1").textContent, "Vorrat");
  assert.deepEqual($$(el, ".scope button").map((b) => [b.textContent, b.classList.contains("on")]), [["🍎 Lebensmittel", true], ["🧻 Haushalt", false], ["💊 Apotheke", false]]);
  assert.ok(!names(el).includes("Klopapier"));
  $(el, '.scope [data-scope="household"]').click();
  await flush();
  assert.deepEqual(names(el), ["Klopapier"]);
  assert.equal($(el, 'main .tile[data-id="h1"] .ico').textContent, "🧻");
  assert.equal($(el, 'main .tile[data-id="h1"] .kindmark'), null);
  await go(el, "areas");
  assert.deepEqual($$(el, "main .tile .name").map((n) => n.textContent).sort(), ["Bad", "Keller", "Küche"]);
  await go(el, "categories");
  assert.deepEqual($$(el, "main .tile .name").map((n) => n.textContent), ["Papier & Hygiene"]);
  assert.equal($(el, "main .tile .sub").textContent, "1 Artikel");
  // remembered on this device
  const again = mount(hass);
  await flush();
  await go(again, "areas");
  assert.equal($(again, '.scope [data-scope="household"]').classList.contains("on"), true);
  $(again, '.scope [data-scope="food"]').click();
  await flush();
  assert.ok(!$$(again, "main .tile .name").map((n) => n.textContent).includes("Bad"));
});

test("Haushaltsartikel anlegen: own dialog, only household areas, pieces and packs", async () => {
  const hass = householdHass();
  const el = mount(hass);
  el._classic.larderLabel = ["l", "l_hh", "l_food"];
  await flush();
  await flush();
  await go(el, "containers");
  $(el, '[data-role="add"]').click();
  $(el, '[data-role="add-household"]').click();
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector("h2").textContent, "Haushaltsartikel anlegen");
  assert.equal(form.querySelector(".datelabel").firstChild.textContent, "Ablaufdatum (optional)"); // 4.4
  assert.equal(form.querySelector('[data-i="unit"]'), null);
  assert.equal(form.querySelector('[data-role="item-receipt"]'), null);
  const areas = [...form.querySelector('[data-f="area"]').options].map((o) => o.textContent);
  assert.ok(areas.includes("Bad") && !areas.includes("Kühlschrank"));
  form.querySelector('[data-i="content"]').value = "Küchenrolle";
  form.querySelector('[data-i="quantity"]').value = "2";
  form.querySelector('[data-i="packSize"]').value = "4";
  form.querySelector('[data-i="piece"]').value = "Rollen";
  form.querySelector("button.submit").click();
  await flush();
  await flush();
  const created = hass.wsCalls.find((m) => m.type === `${D}/create_items`);
  assert.equal(created.kind, "household");
  assert.deepEqual(created.items, [{ content: "Küchenrolle", quantity: 8, unit: "pieces", product: { pack_size: 4, piece: "Rollen" } }]);
  // afterwards the storage shows the household side
  assert.equal($(el, '.scope [data-scope="household"]').classList.contains("on"), true);
  // the pack dialog offers the food areas
  $(el, '[data-role="add"]').click();
  $(el, '[data-role="add-pack"]').click();
  const foodAreas = [...$(el, "form.dialog").querySelector('[data-f="area"]').options].map((o) => o.textContent);
  assert.ok(foodAreas.includes("Kühlschrank") && !foodAreas.includes("Bad"));
});

test("Start: sections Lebensmittel and Haushalt; bought household item opens the household dialog", async () => {
  const hass = householdHass();
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/bought`) {
      return { items: [
        { id: "b1", summary: "Senf", content: "Senf", count: 1 },
        { id: "b2", summary: "Klopapier (2 Packungen)", content: "Klopapier", count: 2, kind: "household", product: { pack_size: 8, piece: "Rollen" } },
      ] };
    }
    if (msg.type === `${D}/running_low`) {
      return { shopping_list: true, items: [{ key: "spuelmittel", name: "Spülmittel", count: 1, min: 1, lasts_days: 3, kind: "household" }] };
    }
    if (msg.type === `${D}/bought_add`) {
      hass.wsCalls.push(msg);
      // 5.0: known mustard straight to its place, the toilet paper is new (dialog)
      if (msg.item_id === "b1") return { status: "added", content: "Senf", area: "Keller", compartment: "Regal", items: [] };
      return { status: "unknown", kind: "household" };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await flush();
  const heads = $$(el, "main h2.section").map((h) => h.textContent);
  assert.deepEqual(heads, ["🍎 Lebensmittel", "🧻 Haushalt"]);
  const household = $(el, '[data-role="household-section"]');
  const before = [...$(el, "main").children];
  const idx = before.indexOf(household);
  const boxes = $$(el, "main .stat.bought, main .stat.low");
  // food: bought mustard above the household heading; household: low dish soap and bought toilet paper below
  assert.ok(before.indexOf($$(el, "main .stat.bought")[0]) < idx);
  assert.ok(before.indexOf($(el, "main .stat.low")) > idx);
  assert.equal(boxes.length, 3);
  assert.equal($$(el, "main .stat.bought")[1].querySelector(".name").textContent, "Klopapier (2 Packungen)");
  $$(el, "main .stat.bought")[1].querySelector('[data-role="bought-add"]').click();
  await flush();
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector("h2").textContent, "Haushaltsartikel anlegen");
  assert.deepEqual(
    ["quantity", "packSize", "piece"].map((n) => form.querySelector(`[data-i="${n}"]`).value),
    ["2", "8", "Rollen"],
  );
  $(el, "form.dialog button.cancel").click();
  $$(el, "main .stat.bought")[0].querySelector('[data-role="bought-add"]').click();
  await flush();
  assert.match($(el, ".notice").textContent, /Senf → Keller · Regal/);
  assert.equal($$(el, "main .stat.bought").length, 0);
  // without household items the start page has no sections
  const plain = mount(makeHass(DOSES));
  await flush();
  assert.equal($$(plain, "main h2.section").length, 0);
});

test("stock: household products show pieces and packs, minimum in pieces", async () => {
  const hass = householdHass();
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/stock`) {
      return { shopping_list: true, products: [
        { key: "senf", name: "Senf", count: 2, min: 0, low: false, places: [], kind: "pack", value: 3 },
        { key: "klopapier", name: "Klopapier", count: 12, min: 8, low: false, places: [], kind: "household", pack_size: 8, piece: "Rollen", packs: 1.5, value: 6 },
      ] };
    }
    return base(msg);
  };
  const el = mount(hass);
  await go(el, "more");
  $(el, '[data-role="menu-stock"]').click();
  await flush();
  await flush();
  assert.deepEqual($$(el, ".stockitem .name").map((n) => n.textContent), ["Senf"]);
  $(el, '.scope [data-scope="household"]').click();
  await flush();
  assert.deepEqual($$(el, ".stockitem .name").map((n) => n.textContent), ["Klopapier"]);
  assert.equal($(el, ".stockitem .count").textContent, "12 Rollen");
  assert.equal($(el, ".stockitem .sub").textContent, "1,5 Packungen");
  assert.equal($(el, ".stockitem .stockmin").textContent, "Mindestens");
  assert.match($(el, '[data-role="stock-value"]').textContent, /6,00/);
  await go(el, "containers");
  assert.equal($(el, "main .count").textContent, "1 Artikel");
  assert.equal($(el, '[data-role="state"]').options.length, 3); // all, soon, expired (4.4: household items may have a date)
});

test("Bereiche bearbeiten: use (scope) per area and automatic assignment", async () => {
  const hass = householdHass();
  hass.plan = { bath: "household" };
  hass.scopes = { ...hass.scopes, bath: "both" };
  const el = mount(hass);
  el._classic.larderLabel = ["l", "l_hh", "l_food"];
  await flush();
  await go(el, "areas");
  $(el, '[data-role="area-edit"]').click();
  await flush();
  await flush();
  const auto = $(el, '[data-role="scope-auto"]');
  assert.equal(auto.textContent, "Nutzung automatisch zuordnen (1 Bereich)");
  assert.match($(el, 'main [data-area="fridge"] .sub').textContent, /nur Lebensmittel/);
  $(el, 'main [data-area="kitchen"]').click();
  await flush();
  const form = $(el, "form.dialog");
  // scope labels are not offered as a storage kind
  assert.deepEqual([...form.querySelector('[data-f="kind"]').options].map((o) => o.textContent).slice(0, 2), ["kein Larder-Label", "Larder"]);
  const scope = form.querySelector('[data-f="scope"]');
  assert.equal(scope.value, "both");
  scope.value = "food";
  form.querySelector("button.submit").click();
  await flush();
  await flush();
  await flush();
  assert.deepEqual(hass.wsCalls.filter((m) => m.type === `${D}/area_scope_set`).map((m) => [m.area_id, m.scope]), [["kitchen", "food"]]);
  $(el, '[data-role="scope-auto"]').click();
  await flush();
  await flush();
  await flush();
  assert.equal(hass.wsCalls.filter((m) => m.type === `${D}/area_scopes_auto`).length, 1);
  assert.equal($(el, '[data-role="scope-auto"]'), null);
});

test("Minimum height: the dashboard fills at least the space below its top edge, the page scrolls (4.0.1, 6.11.2)", async () => {
  const el = mount(makeHass(DOSES));
  el.getBoundingClientRect = () => ({ top: 47, left: 0, right: 390, bottom: 0, width: 390, height: 0 });
  window.dispatchEvent(new window.Event("resize"));
  assert.equal(el.style.minHeight, `${window.innerHeight - 47}px`);
  assert.equal(el.style.height, "");
  // a scrolled Home Assistant container (negative top) keeps the last good value
  el.getBoundingClientRect = () => ({ top: -200, left: 0, right: 390, bottom: 0, width: 390, height: 0 });
  window.dispatchEvent(new window.Event("resize"));
  assert.equal(el.style.minHeight, `${window.innerHeight - 47}px`);
  el.remove();
});

test("Add dialog: shopping list for the new products (4.1), only with several to-do lists", async () => {
  const hass = householdHass();
  hass.states["todo.einkaufen"] = { entity_id: "todo.einkaufen", state: "0", attributes: { friendly_name: "Einkaufsliste" } };
  const el = mount(hass);
  await flush();
  await go(el, "containers");
  $(el, '[data-role="add"]').click();
  $(el, '[data-role="add-pack"]').click();
  assert.equal($(el, 'form.dialog [data-f="shopping_list"]'), null); // one list: nothing to choose
  // Home Assistant hands over a new states object on every change (the to-do lists are remembered per object)
  hass.states = { ...hass.states, "todo.drogerie": { entity_id: "todo.drogerie", state: "0", attributes: { friendly_name: "Drogerie" } } };
  $(el, '[data-role="add"]').click();
  $(el, '[data-role="add-household"]').click();
  const form = $(el, "form.dialog");
  const select = form.querySelector('[data-f="shopping_list"]');
  assert.deepEqual([...select.options].map((o) => o.textContent), ["Standardliste", "Drogerie", "Einkaufsliste"]);
  select.value = "todo.drogerie";
  form.querySelector('[data-i="content"]').value = "Zahnpasta";
  form.querySelector("button.submit").click();
  await flush();
  await flush();
  assert.equal(hass.wsCalls.find((m) => m.type === `${D}/create_items`).shopping_list, "todo.drogerie");
});

test("Statistics: household side with spending per month and per product (4.1)", async () => {
  const hass = householdHass();
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/statistics`) return { months: [], containers: { filled: 0, empty: 0, soon: 0, expired: 0 }, eaten: 0, thrown: 0, emptied: 0, top_thrown: [], top_eaten: [], thrown_by_area: [] };
    if (msg.type === `${D}/household_statistics`) {
      hass.wsCalls.push(msg);
      return {
        months: [{ month: "2026-10", pieces: 6, cost: 3, priced: true }, { month: "2026-11", pieces: 12, cost: 5, priced: false }],
        products: [
          { key: "klopapier", name: "Klopapier", piece: "Rollen", pieces: 16, pieces_per_month: 8, cost: 8, cost_per_month: 4, complete: true },
          { key: "batterien", name: "Batterien AA", piece: null, pieces: 2, pieces_per_month: 2, cost: null, cost_per_month: null, complete: false },
        ],
        cost_per_month: 4,
        complete: false,
      };
    }
    return base(msg);
  };
  const el = mount(hass);
  el.setView("stats");
  await flush();
  assert.equal($(el, '[data-role="hh-total"]'), null);
  $(el, '.scope [data-scope="household"]').click();
  await flush();
  await flush();
  assert.equal(hass.wsCalls.filter((m) => m.type === `${D}/household_statistics`).length, 1);
  assert.equal($(el, '[data-role="hh-total"] .num').textContent, "4,00 €");
  assert.deepEqual(
    $$(el, '[data-role="hh-products"] li').map((li) => li.textContent),
    ["Klopapier8 Rollen · 4,00 €", "Batterien AA2 Stück"],
  );
  assert.equal($$(el, "main .month").length, 2);
  assert.match($(el, "main p.note:last-of-type").textContent, /Nicht für alle Produkte/);
});

test("Put away (4.3): scan one product after another, unknown ones are added at the end", async () => {
  const hass = makeHass(DOSES);
  const answers = {
    "4000000000001": { status: "added", content: "Ketchup", kind: "pack", device_id: "p1", area: "Keller", compartment: "Regal", count: 1, added: 1, new_entry: true },
    "4000000000002": { status: "added", content: "Klopapier", kind: "household", device_id: "h1", area: "Bad", compartment: "", count: 13, added: 8, new_entry: false },
    "5000000000002": { status: "unknown", code: "5000000000002", name: "Senf", product: { brand: "Develey" }, product_type: "food" },
    "6000000000003": { status: "unknown", code: "6000000000003", name: "Zahnpasta", product: null, product_type: "beauty" },
  };
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/put_away`) {
      hass.wsCalls.push(msg);
      return answers[msg.code];
    }
    if (msg.type === `${D}/put_away_plan`) {
      hass.wsCalls.push(msg);
      return { items: [
        { name: "Senf", kind: "pack", area_id: "cellar", compartment: "Regal", reason: "table", storage: "pantry" },
        { name: "Zahnpasta", kind: "household", area_id: null, compartment: "" },
      ] };
    }
    if (msg.type === `${D}/create_items`) {
      hass.wsCalls.push(msg);
      return { items: msg.items.map((i, n) => ({ device_id: `new${n}${msg.kind}`, cc: "X", name: i.content })) };
    }
    return base(msg);
  };
  // the app's barcode scanner stays open: every result is put away and confirmed in the scanner
  const sent = callLog();
  let handler = null;
  hass.auth = { external: { config: { hasBarCodeScanner: true }, _commandHandler: () => true, addCommandHandler(h) { handler = h; }, fireMessage: (m) => sent.push(m) } };
  const el = mount(hass);
  await flush();
  $(el, '[data-role="putaway"]').click(); // start page: one button, three ways inside (6.7, #193)
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector("h2").textContent, "📥 Einkauf einräumen");
  $(el, '[data-role="putaway-scan"]').click();
  assert.equal(form.querySelector("h2").textContent, "Einräumen");
  assert.equal(sent.at(-1).type, "bar_code/scan");
  for (const code of ["4000000000001", "4000000000001", "4000000000002", "5000000000002", "6000000000003", "5000000000002"]) {
    handler({ command: "bar_code/scan_result", payload: { rawValue: code } });
    await flush();
    await flush();
  }
  assert.equal(hass.wsCalls.filter((m) => m.type === `${D}/put_away`).length, 6);
  assert.deepEqual(sent.filter((m) => m.type === "bar_code/notify").map((m) => m.payload.message).slice(0, 2), ["✓ Ketchup → Keller · Regal · 1 gescannt", "✓ Ketchup → Keller · Regal (2×) · 2 gescannt"]);
  assert.deepEqual([...form.querySelectorAll(".putrow:not(.unknown) .name")].map((n) => n.textContent), ["Klopapier +1", "Ketchup +2"]);
  // 5.0: price and date inline for every row (household items: price only)
  assert.equal(form.querySelector('.putrow[data-id="p1"] [data-role="putaway-details"]').textContent, "Preis/MHD");
  assert.equal(form.querySelector('.putrow[data-id="h1"] [data-role="putaway-details"]').textContent, "Preis");
  form.querySelector('.putrow[data-id="h1"] [data-role="putaway-details"]').click();
  assert.equal(form.querySelector('[data-f="shop-date"]'), null);
  // 5.1: ＋1 – one more of the same without scanning
  form.querySelector('.putrow[data-id="p1"] [data-role="putaway-plus"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.filter((m) => m.type === `${D}/put_away`).at(-1), { type: `${D}/put_away`, content: "Ketchup" });
  // 6.13 (#274): Senf scanned twice counts as two; every scan is confirmed with a counter
  assert.deepEqual([...form.querySelectorAll(".putrow.unknown .text")].map((n) => n.textContent), ["Senf 2×", "Zahnpasta"]);
  assert.deepEqual(sent.filter((m) => m.type === "bar_code/notify").map((m) => m.payload.message).slice(3), ["✓ Neu: Senf – Ort am Ende · 4 gescannt", "✓ Neu: Zahnpasta – Ort am Ende · 5 gescannt", "✓ Neu: Senf – 2× gescannt · 6 gescannt"]);
  // typing a code works too (browser without a camera)
  form.querySelector('[data-f="putaway-code"]').value = "4000000000002";
  form.querySelector('[data-role="putaway-add"]').click();
  await flush();
  await flush();
  assert.match(form.querySelector('.putrow[data-id="h1"] .name').textContent, /\+2/);
  // 6.13 (#272) / 6.18 (#296, #297): new products go to their suggested place right away – "Done" never
  // drops them – and then the one list shows everything with name and kind for the new ones
  handler({ command: "bar_code/aborted" });
  form.querySelector('[data-role="putaway-done"]').click();
  await flush();
  await flush();
  await flush();
  const plan = hass.wsCalls.find((m) => m.type === `${D}/put_away_plan`);
  assert.deepEqual(plan.items, [{ name: "Senf", kind: null, product_type: "food", brand: "Develey", ean: "5000000000002" }, { name: "Zahnpasta", kind: null, product_type: "beauty", ean: "6000000000003" }]);
  const made = hass.wsCalls.filter((m) => m.type === `${D}/create_items`);
  assert.deepEqual(made.map((m) => [m.kind, m.area_id, m.compartment, m.items.map((i) => i.content)]), [["pack", "cellar", "Regal", ["Senf"]], ["household", null, undefined, ["Zahnpasta"]]]);
  assert.deepEqual(made[0].items[0].product, { brand: "Develey", ean: "5000000000002" });
  assert.equal(form.querySelector("h2").textContent, "Eben eingeräumt");
  assert.equal(form.querySelector('[data-role="putaway-later"]').textContent, "Später");
});

test("Pharmacy (4.4): third tab, own section on the start page with the longer warning, add medicines", async () => {
  const hass = householdHass();
  // medicine expiring in 40 days: "soon" with the 60 days of the setting; one in 200 days is not
  for (const [id, name, content, days] of [["m1", "Medikament 1", "Ibuprofen 400", 40], ["m2", "Medikament 2", "Nasenspray", 200]]) {
    const extra = makeHass([{ id, name, area: "bath", content, days, category: "md_pain" }]);
    Object.assign(hass.entities, extra.entities);
    Object.assign(hass.devices, extra.devices);
    Object.assign(hass.states, extra.states);
    hass.states[`text.${id}_inhalt`].attributes.kind = "medicine";
    hass.states[`date.${id}_mhd`].attributes.soon_days = 60;
  }
  hass.areas.cabinet = { area_id: "cabinet", name: "Arzneischrank", labels: ["l"] };
  hass.scopes = { ...hass.scopes, cabinet: "pharmacy" };
  const el = mount(hass);
  el._classic.larderLabel = ["l", "l_hh", "l_food"];
  await flush();
  await flush();
  const heads = $$(el, "main h2.section").map((h) => h.textContent);
  // 6.8 (#209): a quiet household section folds into "more" at the end
  assert.deepEqual(heads, ["🍎 Lebensmittel", "💊 Apotheke", "🧻 Haushalt"]);
  assert.ok($(el, '[data-role="start-more"] [data-role="household-section"]'));
  assert.deepEqual([...$(el, '[data-role="pharmacy-soon"]').querySelectorAll(".name")].map((n) => n.textContent), ["Ibuprofen 400"]);
  // the food list does not show medicines
  assert.ok(!$$(el, "main .tiles:not([data-role]) .name").map((n) => n.textContent).includes("Ibuprofen 400"));
  await go(el, "containers");
  $(el, '.scope [data-scope="pharmacy"]').click();
  await flush();
  assert.deepEqual(names(el).sort(), ["Ibuprofen 400", "Nasenspray"]);
  $(el, '[data-role="add"]').click();
  $(el, '[data-role="add-medicine"]').click();
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector("h2").textContent, "Medikamente anlegen");
  assert.equal(form.querySelector(".datelabel").firstChild.textContent, "Verfallsdatum");
  const areas = [...form.querySelector('[data-f="area"]').options].map((o) => o.textContent);
  assert.ok(areas.includes("Arzneischrank") && !areas.includes("Bad") && !areas.includes("Kühlschrank"));
  form.querySelector('[data-i="content"]').value = "Paracetamol";
  form.querySelector('[data-i="date"]').value = "2028-03-01";
  form.querySelector("button.submit").click();
  await flush();
  await flush();
  const created = hass.wsCalls.find((m) => m.type === `${D}/create_items`);
  assert.equal(created.kind, "medicine");
  assert.deepEqual(created.items, [{ content: "Paracetamol", quantity: 1, unit: "pieces", best_before: "2028-03-01" }]);
});

test("Start (household): 'Replace soon' box with 'Replaced' (4.6)", async () => {
  const hass = householdHass();
  const base = hass.callWS;
  let due = [{ key: "wasserfilter", name: "Wasserfilter", weeks: 4, last: "2026-10-20", due: "2026-11-17", days: 0 }];
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/replace_due`) return { items: due };
    if (msg.type === `${D}/replaced`) {
      hass.wsCalls.push(msg);
      due = [];
      return { taken: true, interval: null, due };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await flush();
  const box = $(el, '[data-role="replace-due"]');
  assert.ok(box);
  assert.equal(box.querySelector("h3").textContent, "🔁 Bald wechseln");
  assert.equal(box.querySelector(".sub").textContent, "heute fällig");
  const household = $(el, '[data-role="household-section"]');
  const children = [...$(el, "main").children];
  assert.ok(children.indexOf(box) > children.indexOf(household));
  box.querySelector('[data-role="replace-done"]').click();
  await flush();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/replaced`), { type: `${D}/replaced`, content: "Wasserfilter" });
  assert.equal($(el, '[data-role="replace-due"]'), null);
});

test("Start without anything in Larder: 'Get started' with three steps (4.7)", async () => {
  const hass = makeHass([]);
  const base = hass.callWS;
  hass.callWS = async (msg) => (msg.type === `${D}/settings` ? { recipe_days: 3, shopping_list: true } : base(msg));
  const el = mount(hass);
  await flush();
  await flush();
  const box = $(el, '[data-role="get-started"]');
  assert.ok(box);
  assert.equal(box.querySelector("h3").textContent, "🚀 Los geht's");
  const steps = [...box.querySelectorAll('[data-step="1"], [data-step="2"], [data-step="3"]')];
  assert.equal(steps.length, 3);
  assert.equal(box.querySelectorAll("[data-step]").length, 5); // 6.28: + containers and the reminder on the phone
  // the shopping list is chosen already: ticked
  assert.equal(steps[1].classList.contains("done"), true);
  assert.match(steps[1].textContent, /^✅ Einkaufsliste wählen/);
  assert.equal(steps[0].classList.contains("done"), false);
  // no empty boxes below
  assert.equal($$(el, "main .stat").length, 1);
  box.querySelector('[data-role="start-3"]').click();
  assert.ok($(el, '[data-role="add-pack"]'));
  // step 1 opens the areas in edit mode
  $(el, '[data-role="start-1"]').click();
  await flush();
  assert.equal($(el, "h1").textContent, "Bereiche");
  // with something in Larder the box is gone
  const full = mount(makeHass(DOSES));
  await flush();
  assert.equal($(full, '[data-role="get-started"]'), null);
});
