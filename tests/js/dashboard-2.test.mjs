// Dashboard tests, part 2 of 6 (shared setup: dashboard-setup.mjs).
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

test("kcal on the tile and in the list (per portion before per 100 g)", async () => {
  document.body.innerHTML = "";
  const hass = makeHass(DOSES);
  hass.states["text.d1_inhalt"].attributes = { category: "fish", kcal_100g: 208, kcal_portion: 260 };
  hass.states["text.d2_inhalt"].attributes = { category: "dairy", kcal_100g: 356.5 };
  const el = mount(hass);
  await flush();
  await go(el, "containers");
  assert.equal($(el, 'main .tile[data-id="d1"] .kcal').textContent, "260 kcal/Portion");
  assert.equal($(el, 'main .tile[data-id="d2"] .kcal').textContent, "356,5 kcal/100 g");
  assert.equal($(el, 'main .tile[data-id="d3"] .kcal'), null);
});

test("household allergens: warning on the tile and in the list", async () => {
  document.body.innerHTML = "";
  const hass = makeHass(DOSES);
  hass.states["text.d1_inhalt"].attributes = { category: "fish", allergen_warning: ["Fisch"] };
  const el = mount(hass);
  await flush();
  await go(el, "containers");
  assert.equal($(el, 'main .tile[data-id="d1"] .allergen').textContent, "⚠ Fisch");
  assert.equal($(el, 'main .tile[data-id="d2"] .allergen'), null);
});

test("QR labels: dialog from menu and selection, signed link to the PDF", async () => {
  const hass = makeHass(DOSES);
  const signed = [];
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === "auth/sign_path") {
      signed.push(msg);
      return { path: `${msg.path}&authSig=x` };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  // menu: all containers
  await go(el, "more");
  $(el, '[data-role="menu-labels"]').click();
  const form = $(el, "form.dialog");
  assert.equal($(el, ".overlay").hidden, false);
  assert.match(form.textContent, /Alle Dosen/);
  assert.equal(form.querySelector('[data-f="layout"]').value, "3x8");
  form.querySelector('[data-f="layout"]').value = "2x4";
  form.querySelector('[data-f="layout"]').dispatchEvent(new Event("change"));
  form.querySelector('[data-f="skip"]').value = "20"; // more than a 2×4 sheet holds: capped
  form.querySelector('[data-f="border"]').checked = true;
  form.querySelector("button.submit").click();
  await flush();
  await flush();
  assert.equal(signed[0].path, "/api/larder/labels.pdf?layout=2x4&skip=7&border=1");
  assert.equal(signed[0].expires, 300);
  const link = form.querySelector("a.pdf");
  assert.equal(link.getAttribute("href"), "/api/larder/labels.pdf?layout=2x4&skip=7&border=1&authSig=x");
  assert.equal(link.target, "_blank");
  // changing an option discards the link
  form.querySelector('[data-f="content"]').checked = true;
  form.querySelector('[data-f="content"]').dispatchEvent(new Event("change"));
  assert.equal(form.querySelector("a.pdf"), null);
  $(el, ".overlay").click();

  // selection: only the chosen containers, the format is remembered
  await go(el, "containers");
  $(el, '[data-role="select"]').click();
  await flush();
  $(el, 'main .tile[data-id="d1"]').click();
  $(el, 'main .tile[data-id="d3"]').click();
  await flush();
  $(el, '[data-role="labels-selected"]').click();
  assert.match(form.textContent, /2 ausgewählte Dosen/);
  assert.equal(form.querySelector('[data-f="layout"]').value, "2x4");
  form.querySelector("button.submit").click();
  await flush();
  await flush();
  assert.equal(signed[1].path, "/api/larder/labels.pdf?device=d1%2Cd3&layout=2x4&skip=0");

  // content and best-before separately: content only (permanently in the container)
  $(el, '[data-role="labels-selected"]').click();
  assert.equal(form.querySelector('[data-f="bestBefore"]').checked, false);
  form.querySelector('[data-f="content"]').checked = true;
  form.querySelector("button.submit").click();
  await flush();
  await flush();
  assert.equal(signed[2].path, "/api/larder/labels.pdf?device=d1%2Cd3&layout=2x4&skip=0&content=1&bestbefore=0");
  // best-before only
  form.querySelector('[data-f="content"]').checked = false;
  form.querySelector('[data-f="bestBefore"]').checked = true;
  form.querySelector("button.submit").click();
  await flush();
  await flush();
  assert.equal(signed[3].path, "/api/larder/labels.pdf?device=d1%2Cd3&layout=2x4&skip=0&bestbefore=1");
});

test("stocktaking after the series scan: filled containers not scanned, select and empty", async () => {
  document.body.innerHTML = "";
  const hass = makeHass(DOSES);
  let eventCb = null;
  hass.connection = { subscribeMessage: async (cb) => ((eventCb = cb), () => {}) };
  const base = hass.callWS;
  const emptied = callLog();
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/empty`) {
      emptied.push(msg);
      return {};
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await go(el, "containers");
  $(el, '[data-role="select"]').click();
  await flush();
  $(el, '[data-role="scan"]').click(); // NFC (no QR scanner)
  await flush();
  await flush();
  eventCb({ device_id: "d1" });
  eventCb({ device_id: "d2" });
  await flush();
  $(el, '[data-role="scan"]').click(); // beenden
  await flush();
  const panel = $(el, ".inventory");
  assert.ok(panel);
  assert.match(panel.textContent, /Inventur: 2 gescannt/);
  assert.match(panel.textContent, /2 gefüllte Dosen wurden nicht gescannt/);
  assert.deepEqual([...panel.querySelectorAll("li")].map((li) => li.textContent), ["Chili (Dose 3)", "Reis (Dose 4)"]);
  $(el, '[data-role="inventory-select"]').click();
  await flush();
  assert.equal($(el, ".selbar .count").textContent, "2 ausgewählt");
  $(el, '[data-role="empty-selected"]').click();
  assert.equal($(el, "form.dialog h2").textContent, "2 Dosen leeren");
  $(el, '[data-role="empty-thrown"]').click();
  await flush();
  await flush();
  assert.deepEqual(emptied, [
    { type: `${D}/empty`, device_id: "d3", outcome: "thrown" },
    { type: `${D}/empty`, device_id: "d4", outcome: "thrown" },
  ]);
  assert.equal($(el, ".overlay").hidden, true);
  assert.match($(el, ".inventory").textContent, /Alle gefüllten Dosen wurden gescannt/);
  $(el, '[data-role="inventory-close"]').click();
  await flush();
  assert.equal($(el, ".inventory"), null);
});

test("links from the repair hints: ?problem filters the larder", async () => {
  document.body.innerHTML = "";
  window.history.replaceState(null, "", "/larder?problem=noarea");
  const el = mount(makeHass([...DOSES, { id: "d6", name: "Dose 6", area: "kitchen", content: "Alt", days: -10, category: "dish" }]));
  await flush();
  assert.equal($(el, "h1").textContent, "Vorrat");
  assert.deepEqual(names(el), ["Leer"]);
  assert.equal($(el, ".chip span").textContent, "Ohne Bereich");
  el.setView("containers", { problem: "longexpired" });
  await flush();
  assert.deepEqual(names(el), ["Alt"]);
  $(el, ".chip button").click();
  await flush();
  assert.equal(names(el).length, 6);
  window.history.replaceState(null, "", "/");
});

test("QR labels: what goes on the label, design and label printer", async () => {
  const hass = makeHass(DOSES);
  const signed = [];
  const base = hass.callWS;
  hass.callWS = async (msg) => (msg.type === "auth/sign_path" ? (signed.push(msg), { path: msg.path }) : base(msg));
  const el = mount(hass);
  await flush();
  el.openLabelDialog();
  const form = $(el, "form.dialog");
  const box = (f) => form.querySelector(`[data-f="${f}"]`);
  const change = (f) => box(f).dispatchEvent(new Event("change"));
  assert.equal(box("qr").checked, true);
  assert.equal(box("name").checked, true);
  assert.equal(box("content").checked, false);
  box("qr").checked = false;
  change("qr");
  box("name").checked = false;
  change("name");
  assert.equal(form.querySelector("button.submit").disabled, true); // nothing chosen
  box("content").checked = true;
  change("content");
  assert.equal(form.querySelector("button.submit").disabled, false);
  box("design").value = "handwritten";
  change("design");
  box("layout").value = "62x29";
  change("layout");
  assert.equal(box("skip").closest("label").hidden, true);
  form.querySelector("button.submit").click();
  await flush();
  await flush();
  assert.equal(signed[0].path, "/api/larder/labels.pdf?layout=62x29&skip=0&content=1&bestbefore=0&qr=0&name=0&design=handwritten");
  // is remembered
  $(el, ".overlay").click();
  el.openLabelDialog();
  assert.equal(box("design").value, "handwritten");
  assert.equal(box("qr").checked, false);
  assert.equal(box("content").checked, true);
});

test("series scan: NFC events and the app's QR scanner select containers", async () => {
  document.body.innerHTML = "";
  const hass = makeHass(DOSES);
  let eventCb = null;
  let unsubscribed = false;
  hass.connection = {
    subscribeMessage: async (cb, msg) => {
      assert.deepEqual(msg, { type: "larder/scan_session" });
      eventCb = cb;
      return () => (unsubscribed = true);
    },
  };
  const sent = callLog();
  const original = () => true;
  const external = {
    config: { hasBarCodeScanner: 1 },
    _commandHandler: original,
    addCommandHandler(h) {
      this._commandHandler = h;
    },
    fireMessage: (m) => sent.push(m),
  };
  hass.auth = { external };
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/resolve_code`) {
      if (msg.code === "cc=d2") return { valid: true, cc: "d2", device_id: "d2", name: "Dose 2" };
      if (msg.code === "cc=NEU") return { valid: true, cc: "NEU", device_id: null };
      return { valid: false };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await go(el, "containers");
  $(el, '[data-role="select"]').click();
  await flush();
  $(el, '[data-role="scan"]').click();
  await flush();
  await flush();
  assert.match($(el, "main .note").textContent, /Serien-Scan läuft/);
  assert.equal($(el, '[data-role="scan-qr"]'), null); // QR scanner is open
  assert.equal(sent[0].type, "bar_code/scan");
  assert.notEqual(external._commandHandler, original);

  eventCb({ device_id: "d1", name: "Dose 1" }); // NFC
  assert.ok(external._commandHandler({ command: "bar_code/scan_result", payload: { rawValue: "cc=d2", format: "qr_code" } }));
  external._commandHandler({ command: "bar_code/scan_result", payload: { rawValue: "cc=NEU", format: "qr_code" } });
  external._commandHandler({ command: "bar_code/scan_result", payload: { rawValue: "Hallo", format: "qr_code" } });
  await flush();
  await flush();
  assert.equal($(el, ".selbar .count").textContent, "2 ausgewählt");
  assert.deepEqual(
    sent.filter((m) => m.type === "bar_code/notify").map((m) => m.payload.message),
    ["✓ Dose 2 (2 ausgewählt)", "Diese Dose ist noch nicht angelegt.", "Kein Larder-Code."],
  );

  $(el, '[data-role="scan"]').click(); // beenden
  await flush();
  assert.equal(unsubscribed, true);
  assert.equal(external._commandHandler, original);
  assert.equal(sent[sent.length - 1].type, "bar_code/close");

  // switch: NFC closes the QR scanner, the series scan keeps running
  unsubscribed = false;
  $(el, '[data-role="scan"]').click();
  await flush();
  await flush();
  assert.equal($(el, '[data-role="scan-mode-qr"]').classList.contains("on"), true);
  $(el, '[data-role="scan-mode-nfc"]').click();
  await flush();
  assert.equal(sent[sent.length - 1].type, "bar_code/close");
  assert.equal(external._commandHandler, original);
  assert.equal(unsubscribed, false);
  assert.equal($(el, '[data-role="scan-mode-nfc"]').classList.contains("on"), true);
  assert.match($(el, ".scanpanel").textContent, /In Home Assistant öffnen/);
  eventCb({ device_id: "d3" });
  await flush();
  assert.ok($(el, 'main .tile[data-id="d3"]').classList.contains("selected"));

  // back to QR opens the scanner again; "Switch to NFC" in the scanner switches to NFC
  $(el, '[data-role="scan-mode-qr"]').click();
  await flush();
  assert.equal(sent[sent.length - 1].type, "bar_code/scan");
  assert.equal(sent[sent.length - 1].payload.alternative_option_label, "Zu NFC wechseln");
  external._commandHandler({ command: "bar_code/aborted", payload: { reason: "alternative_options" } });
  await flush();
  assert.equal($(el, '[data-role="scan-mode-nfc"]').classList.contains("on"), true);
  assert.equal(external._commandHandler, original);

  // swiping on the switch
  const seg = $(el, ".segment");
  const touch = (type, x) => {
    const ev = new Event(type);
    ev.touches = [{ clientX: x }];
    ev.changedTouches = [{ clientX: x }];
    seg.dispatchEvent(ev);
  };
  touch("touchstart", 200);
  touch("touchend", 100); // to the left: QR
  await flush();
  assert.equal($(el, '[data-role="scan-mode-qr"]').classList.contains("on"), true);
  assert.notEqual(external._commandHandler, original);

  $(el, '[data-role="scan"]').click(); // Scan beenden
  await flush();
  assert.equal(unsubscribed, true);
  assert.equal(external._commandHandler, original);
});

test("link from the notification: ?view=recipes opens the recipe page", async () => {
  document.body.innerHTML = "";
  window.history.replaceState(null, "", "/larder?view=recipes");
  const el = mount(makeHass(DOSES));
  await flush();
  assert.equal($(el, "h1").textContent, "Rezepte");
  assert.equal(window.location.search, "");
  window.history.replaceState(null, "", "/");
});

test(`view "Cards": all details via the classic card, with filter and sorting`, async () => {
  document.body.innerHTML = "";
  window.localStorage.clear();
  const hass = makeHass(DOSES);
  const el = mount(hass);
  await flush();
  await go(el, "containers");
  const mode = () => $(el, '[data-role="mode"]');
  // 6.7 (#195): the button names the current view, the label the next one
  assert.equal(mode().textContent, "▦ Kacheln");
  assert.equal(mode().getAttribute("aria-label"), "Ansicht wechseln: Liste");
  mode().click(); // → list
  await flush();
  assert.equal(mode().textContent, "☰ Liste");
  assert.equal(mode().getAttribute("aria-label"), "Ansicht wechseln: Karten mit allen Details");
  mode().click(); // → cards
  await flush();
  assert.equal(el._classic.getAttribute("show"), "cards");
  assert.equal(el._classic.getAttribute("ids"), "d3,d1,d4,d2,d5"); // by best-before
  assert.ok(el.hasAttribute("classic-view"));
  assert.equal($$(el, "main .tile, main .row").length, 0);
  // the cards of the classic view are visible
  assert.equal(el._classic.shadowRoot.querySelectorAll(".card").length, 5);

  // selection shows tiles, then cards again
  $(el, '[data-role="select"]').click();
  await flush();
  assert.ok(!el._classic.hasAttribute("show"));
  assert.ok($$(el, "main .tile").length > 0);
  $(el, '[data-role="select-done"]').click();
  await flush();
  assert.equal(el._classic.getAttribute("show"), "cards");

  // other page: classic view only for dialogs again
  await go(el, "areas");
  assert.ok(!el._classic.hasAttribute("show") && !el.hasAttribute("classic-view"));
  window.localStorage.clear();
});

test("More (5.0, was ⋮): sections, remembered estimates (administrators only) and settings", async () => {
  document.body.innerHTML = "";
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  hass.callWS = async (msg) => (msg.type === `${D}/estimates` ? { mode: "table", entries: [] } : base(msg));
  const el = mount(hass);
  await flush();
  await go(el, "more");
  assert.equal($(el, "h1").textContent, "Mehr");
  assert.deepEqual($$(el, "section.more h3").map((h) => h.textContent), ["Alltag", "Drucken", "Haushalt", "Überblick", "Einrichtung"]);
  assert.deepEqual($$(el, 'section.more[data-section="overview"] button').map((b) => b.dataset.role), ["menu-stock", "menu-stats", "menu-journal", "menu-rescue", "menu-supply", "menu-datacare"]);
  assert.equal($(el, '[data-role="menu-estimates"] span').textContent, "🧠 Haltbarkeiten (gelernt)"); // 6.7 (#201)
  $(el, '[data-role="menu-estimates"]').click();
  await flush();
  await flush();
  assert.equal($(el, "h1").textContent, "Schätzungen");
  // pages reached through More highlight "More" in the bar
  assert.equal($(el, 'nav button[data-view="more"]').classList.contains("active"), true);
  assert.equal(el._classic.getAttribute("show"), "estimates");
  assert.equal(el._classic.shadowRoot.querySelector("#estimates").hidden, false);
  await go(el, "start");
  assert.ok(!el._classic.hasAttribute("show"));
  assert.equal(el._classic.shadowRoot.querySelector("#estimates").hidden, true);

  document.body.innerHTML = "";
  const user = mount(makeHass(DOSES, { admin: false }));
  await flush();
  // non-admins: statistics and labels, without export, estimates and settings
  await go(user, "more");
  assert.ok($(user, '[data-role="menu-stats"]'));
  assert.ok($(user, '[data-role="menu-labels"]'));
  for (const role of ["menu-data", "menu-estimates", "menu-settings", "menu-areas"]) assert.equal($(user, `[data-role="${role}"]`), null);
  user.setView("estimates");
  await flush();
  assert.equal($(user, "h1").textContent, "Mehr"); // stays where it was
});

test("links from scans: ?open opens the container (empty ones for filling), ?add the dialog with code", async () => {
  document.body.innerHTML = "";
  window.history.replaceState(null, "", "/larder?open=d2");
  let el = mount(makeHass(DOSES));
  await flush();
  assert.equal(el._detail, "d2");
  assert.equal(el._classic.getAttribute("only"), "d2");
  assert.equal(window.location.search, "");

  document.body.innerHTML = "";
  window.history.replaceState(null, "", "/larder?open=d5");
  el = mount(makeHass(DOSES));
  await flush();
  assert.equal(el._classic.shadowRoot.querySelector(".overlay.fill").hidden, false);

  document.body.innerHTML = "";
  window.history.replaceState(null, "", "/larder?add=NEU7");
  el = mount(makeHass(DOSES));
  await flush();
  assert.equal(el._classic.shadowRoot.querySelector(".overlay").hidden, false);
  assert.equal(el._classic.shadowRoot.querySelector('[data-f="code"]').value, "NEU7");
  window.history.replaceState(null, "", "/");
});

test("NFC scan with the dashboard open opens the container; number of persons goes to the recipe ideas; hint for non-admins", async () => {
  document.body.innerHTML = "";
  const hass = makeHass(DOSES);
  const handlers = [];
  hass.connection = { subscribeEvents: async (f, type) => (type === "larder_dose_scanned" && handlers.push(f), () => {}) };
  const cb = (ev) => handlers.forEach((f) => f(ev));
  const el = mount(hass);
  await flush();
  cb({ data: { device_id: "d2" } });
  await flush();
  assert.equal(el._detail, "d2");
  el._closeDetail();
  cb({ data: { device_id: "d5" } }); // empty: fill dialog
  await flush();
  assert.equal(el._classic.shadowRoot.querySelector(".overlay.fill").hidden, false);

  await go(el, "recipes");
  const servings = $(el, '[data-role="servings"]');
  servings.value = "4";
  servings.dispatchEvent(new Event("change"));
  $(el, '[data-role="generate"]').click();
  await flush();
  const call = hass.wsCalls.filter((m) => m.type === "call_service").pop();
  assert.equal(call.service_data.servings, 4);
  window.localStorage.clear();

  document.body.innerHTML = "";
  window.history.replaceState(null, "", "/larder?add=NEU9");
  const user = mount(makeHass(DOSES, { admin: false }));
  await flush();
  assert.equal($(user, ".notice").hidden, false);
  assert.match($(user, ".notice").textContent, /NEU9/);
  window.history.replaceState(null, "", "/");
});

test("own QR code (?cc=): open the container like with NFC, report the scan, unknown codes for adding", async () => {
  const run = async (cc, { admin = true } = {}) => {
    document.body.innerHTML = "";
    const hass = makeHass(DOSES, { admin });
    const base = hass.callWS;
    hass.callWS = async (msg) => {
      if (msg.type === `${D}/resolve_code`) return { valid: true, cc: msg.code, device_id: { AAA: "d2", EEE: "d5" }[msg.code] || null };
      if (msg.type === `${D}/report_scan`) return hass.wsCalls.push(msg) && { device_id: "x" };
      return base(msg);
    };
    window.history.replaceState(null, "", `/larder?cc=${cc}`);
    const el = mount(hass);
    await flush();
    await flush();
    return { el, hass };
  };
  let { el, hass } = await run("AAA");
  assert.equal(el._detail, "d2");
  assert.ok(hass.wsCalls.some((m) => m.type === `${D}/report_scan` && m.cc === "AAA"));
  ({ el } = await run("EEE"));
  assert.equal(el._classic.shadowRoot.querySelector(".overlay.fill").hidden, false);
  ({ el, hass } = await run("NEU"));
  assert.equal(el._classic.shadowRoot.querySelector('[data-f="code"]').value, "NEU");
  assert.ok(!hass.wsCalls.some((m) => m.type === `${D}/report_scan`));
  ({ el } = await run("NEU", { admin: false }));
  assert.match($(el, ".notice").textContent, /NEU/);
  window.history.replaceState(null, "", "/");
});

// ---------- Block 9: bags and packs ----------


test("buildItems: one bag per count, empty rows are dropped, packs keep the amount", () => {
  const bags = buildItems("bag", [{ content: " Hack ", count: "3", quantity: "500", unit: "grams" }, { content: "" }, { content: "Reh", date: "2027-01-31" }], true);
  assert.equal(bags.length, 4);
  assert.deepEqual(bags[0], { content: "Hack", quantity: 500, unit: "grams", vacuum: true });
  assert.deepEqual(bags[3], { content: "Reh", best_before: "2027-01-31", vacuum: true });
  const packs = buildItems("pack", [{ content: "Tomaten", quantity: "3", unit: "pieces", count: "5", product: { brand: "Mutti" } }]);
  assert.deepEqual(packs, [{ content: "Tomaten", quantity: 3, unit: "pieces", product: { brand: "Mutti" } }]);
  const shape = (o) => JSON.stringify(Object.keys(o).sort());
  assert.equal(shape(itemTexts({ language: "de" })), shape(itemTexts({ language: "en" })));
});

test("create bags: dialog, create_items, then NFC stickers one after another or labels", async () => {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/create_items`) {
      hass.wsCalls.push(msg);
      return { items: msg.items.map((_, i) => ({ device_id: `b${i + 1}`, cc: `HA-${i}`, name: `Beutel ${i + 1}` })) };
    }
    if (msg.type === `${D}/nfc_link`) {
      hass.wsCalls.push(msg);
      return { by_device: { [msg.device_id]: msg.tag_id } };
    }
    return base(msg);
  };
  const el = mount(hass);
  await go(el, "containers");
  $(el, '[data-role="add"]').click();
  $(el, '[data-role="add-bag"]').click();
  const form = $(el, "form.dialog");
  assert.match(form.querySelector("h2").textContent, /Beutel anlegen/);
  form.querySelector('[data-f="area"]').value = "cellar";
  form.querySelector("button.submit").click();
  await flush();
  assert.match(form.querySelector(".error").textContent, /mindestens einen Inhalt/);
  form.querySelector('[data-i="content"]').value = "Hackfleisch";
  form.querySelector('[data-i="count"]').value = "2";
  form.querySelector('[data-role="item-more"]').click();
  const rows = form.querySelectorAll(".itemrow");
  assert.equal(rows.length, 2);
  rows[1].querySelector('[data-i="content"]').value = "Rehgulasch";
  form.querySelector("button.submit").click();
  await flush();
  await flush();
  const created = hass.wsCalls.find((m) => m.type === `${D}/create_items`);
  assert.equal(created.kind, "bag");
  assert.equal(created.area_id, "cellar");
  assert.deepEqual(created.items.map((i) => i.content), ["Hackfleisch", "Hackfleisch", "Rehgulasch"]);
  assert.match(form.querySelector("h2").textContent, /3 Beutel angelegt/);
  assert.equal(form.querySelectorAll("ul.created li").length, 3);
  assert.equal(JSON.parse(dom.window.localStorage.getItem("larder.dashboard")).itemArea.bag, "cellar");

  // NFC series: the scanned sticker is linked with the current bag, then the next
  form.querySelector('[data-role="items-nfc"]').click();
  assert.match(form.querySelector("h2").textContent, /NFC-Sticker 1 von 3/);
  assert.match(form.querySelector(".nfcitem").textContent, /Beutel 1 · Hackfleisch/);
  assert.equal(form.querySelector('[data-role="nfc-write"]'), null); // browser cannot write stickers
  await el._classic._tagScanned("tag-a");
  await flush();
  assert.deepEqual(hass.wsCalls.filter((m) => m.type === `${D}/nfc_link`).map((m) => [m.tag_id, m.device_id]), [["tag-a", "b1"]]);
  assert.match(form.querySelector("h2").textContent, /NFC-Sticker 2 von 3/);
  await el._classic._tagScanned("tag-a"); // already taken
  await flush();
  assert.match(form.querySelector('[data-role="nfc-status"]').textContent, /gehört schon/);
  form.querySelector('[data-role="nfc-skip"]').click();
  form.querySelector('[data-role="nfc-skip"]').click();
  assert.equal($(el, ".overlay").hidden, true);
  assert.match($(el, ".notice").textContent, /1 Sticker verknüpft/);
});

test("packs: create, filter, mark on the tile and transfer into an empty container", async () => {
  const hass = makeHass([...DOSES, { id: "p1", name: "Packung 1", area: "cellar", content: "Tomaten", days: 200, category: "produce" }]);
  hass.states["text.p1_inhalt"].attributes.kind = "pack";
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/create_items`) {
      hass.wsCalls.push(msg);
      return { items: [{ device_id: "p9", cc: "HA-9", name: "Packung 9" }] };
    }
    if (msg.type === `${D}/transfer`) {
      hass.wsCalls.push(msg);
      return { left: 2, best_before: null };
    }
    return base(msg);
  };
  const el = mount(hass);
  await go(el, "containers");
  assert.equal($(el, 'main .tile[data-id="p1"] .kindmark').textContent, "📦");
  assert.equal($(el, 'main .tile[data-id="d1"] .kindmark'), null);
  const state = $(el, '[data-role="state"]');
  state.value = "packs";
  state.dispatchEvent(new Event("change"));
  await flush();
  assert.deepEqual(names(el), ["Tomaten"]);

  $(el, '[data-role="add"]').click();
  $(el, '[data-role="add-pack"]').click();
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector('[data-i="count"]'), null);
  assert.equal(form.querySelector('[data-i="quantity"]').value, "1");
  form.querySelector('[data-f="compartment"]').value = " Regal oben ";
  form.querySelector('[data-i="content"]').value = "Kichererbsen";
  form.querySelector('[data-i="quantity"]').value = "4";
  form.querySelector('[data-i="date"]').value = "2028-05-01";
  form.querySelector("button.submit").click();
  await flush();
  await flush();
  const created = hass.wsCalls.find((m) => m.type === `${D}/create_items`);
  assert.deepEqual(created.items, [{ content: "Kichererbsen", quantity: 4, unit: "pieces", best_before: "2028-05-01" }]);
  assert.equal(created.compartment, "Regal oben");
  assert.equal($(el, ".overlay").hidden, true);
  assert.match($(el, ".notice").textContent, /1 Packung angelegt/);

  // transfer: the card reports the wish, the dashboard asks for the empty container
  el._classic.dispatchEvent(new dom.window.CustomEvent("larder-transfer", { detail: { deviceId: "p1" } }));
  assert.deepEqual([...form.querySelectorAll('[data-f="target"] option')].map((o) => o.value), ["d5"]);
  form.querySelector("button.submit").click();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/transfer`), { type: `${D}/transfer`, device_id: "p1", target: "d5" });
  assert.match($(el, ".notice").textContent, /Umgefüllt in Dose 5\. Noch 2 im Vorrat/);
});

test("after filling: hint with label button; an old bag code reports as emptied", async () => {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/resolve_code`) return { valid: true, cc: "HA-OLD", device_id: null, retired: "Beutel 3 (Reh) wurde am 12.11.2026 geleert." };
    return base(msg);
  };
  const el = mount(hass);
  await go(el, "containers");
  let labels = null;
  el.openLabelDialog = (ids) => (labels = ids);
  el._classic.dispatchEvent(new dom.window.CustomEvent("larder-filled", { detail: { deviceIds: ["d5"] } }));
  assert.match($(el, ".notice").textContent, /Befüllt/);
  $(el, '[data-role="notice-action"]').click();
  assert.deepEqual(labels, ["d5"]);
  assert.equal($(el, ".notice").hidden, true);

  let added = 0;
  el._classic.openAddDialog = () => added++;
  await el._openScanned("HA-OLD");
  assert.equal(added, 0);
  assert.match($(el, ".notice").textContent, /wurde am 12\.11\.2026 geleert/);
});

// ---------- Block 11: stock ----------

test("stock: view from the menu, change minimum stock, a place opens the pack", async () => {
  const hass = makeHass(DOSES);
  let products = [
    { key: "ketchup", name: "Ketchup", count: 4, min: 5, low: true, brand: "Heinz", package: "500 ml", places: [
      { device_id: "d1", area: "Vorrat", compartment: "Keller", count: 3 }, { device_id: "d2", area: "Kühlschrank", compartment: "", count: 1 }] },
    { key: "senf", name: "Senf", count: 0, min: 1, low: true, places: [] },
  ];
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/stock`) return { products, shopping_list: false };
    if (msg.type === `${D}/stock_min`) {
      hass.wsCalls.push(msg);
      products = products.map((p) => (p.name === msg.content ? { ...p, min: msg.min, low: p.count < msg.min } : p));
      return { products };
    }
    if (msg.type === `${D}/auto_reorder`) {
      hass.wsCalls.push(msg);
      products = products.map((p) => (p.name === msg.content ? { ...p, auto: msg.enabled } : p));
      return { products, added: ["Senf"] };
    }
    return base(msg);
  };
  const el = mount(hass);
  await go(el, "more");
  $(el, '[data-role="menu-stock"]').click();
  await flush();
  await flush();
  assert.equal($(el, "h1").textContent, "Bestand");
  const items = $$(el, ".stockitem");
  assert.deepEqual(items.map((i) => i.querySelector(".name").textContent), ["Ketchup", "Senf"]);
  assert.equal(items[0].querySelector(".count").textContent, "4");
  assert.equal(items[0].querySelector(".badge").textContent, "zu wenig");
  assert.equal(items[1].querySelector(".badge").textContent, "keine mehr da");
  assert.deepEqual([...items[0].querySelectorAll("button.place")].map((b) => b.textContent), ["Vorrat · Keller: 3", "Kühlschrank: 1"]);
  assert.match($(el, "main").textContent, /fehlt noch eine Einkaufsliste/);
  const min = items[0].querySelector('[data-role="stock-min"]');
  min.value = "3";
  min.dispatchEvent(new dom.window.Event("change"));
  await flush();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/stock_min`), { type: `${D}/stock_min`, content: "Ketchup", min: 3 });
  assert.equal($$(el, ".stockitem")[0].querySelector(".badge"), null);
  // 5.2: buy again by consumption
  const auto = $$(el, ".stockitem")[1].querySelector('[data-role="stock-auto"]');
  assert.equal(auto.checked, false);
  auto.checked = true;
  auto.dispatchEvent(new dom.window.Event("change"));
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/auto_reorder`), { type: `${D}/auto_reorder`, content: "Senf", enabled: true });
  assert.equal($$(el, ".stockitem")[1].querySelector('[data-role="stock-auto"]').checked, true);
  assert.match($(el, ".notice").textContent, /Auf die Einkaufsliste: Senf/);
  $$(el, ".stockitem")[0].querySelector("button.place").click();
  assert.equal(el._classic.getAttribute("only"), "d1");
});

test("move/split a pack and receipt in the pack dialog", async () => {
  const hass = makeHass(DOSES);
  hass.states["text.d1_inhalt"].attributes.kind = "pack";
  hass.states["number.d1_portionen"].state = "5";
  hass.states["select.d1_einheit"].state = "pieces";
  hass.fetchWithAuth = async (url, init) => {
    hass.fetched = { url, file: init.body.get("file") };
    return { ok: true, json: async () => ({ items: [{ name: "Gehackte Tomaten", count: 3 }, { name: "Milch", count: 1 }, { name: "Spülmittel", count: 1, household: true }] }) };
  };
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/pack_move`) {
      hass.wsCalls.push(msg);
      return { moved: msg.count, merged: false };
    }
    return base(msg);
  };
  const el = mount(hass);
  await go(el, "containers");
  el._classic.dispatchEvent(new dom.window.CustomEvent("larder-move", { detail: { deviceId: "d1" } }));
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector('[data-f="count"]').value, "5");
  assert.equal(form.querySelector('[data-f="area"]').value, "kitchen");
  form.querySelector('[data-f="count"]').value = "2";
  form.querySelector('[data-f="area"]').value = "cellar";
  form.querySelector('[data-f="compartment"]').value = "Regal";
  form.querySelector("button.submit").click();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/pack_move`), { type: `${D}/pack_move`, device_id: "d1", count: 2, compartment: "Regal", area_id: "cellar" });
  assert.match($(el, ".notice").textContent, /2 nach Keller · Regal verschoben/);

  // receipt: suggestions end up in the rows
  $(el, '[data-role="add"]').click();
  $(el, '[data-role="add-pack"]').click();
  const file = form.querySelector('[data-role="receipt-file"]');
  assert.ok(form.querySelector('[data-role="item-receipt"]'));
  Object.defineProperty(file, "files", { value: [new File(["x"], "bon.jpg", { type: "image/jpeg" })], configurable: true });
  file.dispatchEvent(new dom.window.Event("change"));
  await flush();
  await flush();
  assert.equal(hass.fetched.url, `/api/${D}/receipt_photo`);
  // 6.13 (#280): every line with its own place (household goods as household items)
  await flush();
  const rows = [...form.querySelectorAll('[data-role="placed-row"]')].map((r) => [r.querySelector('[data-f="placed-name"]').value, r.querySelector('[data-f="placed-count"]').value, r.querySelector('[data-f="placed-kind"]').value]);
  assert.deepEqual(rows, [["Gehackte Tomaten", "3", "pack"], ["Milch", "1", "pack"], ["Spülmittel", "1", "household"]]);
  assert.ok(form.querySelector('[data-f="placed-store"]'));
});

// ---------- Block 12: stock in everyday use ----------

test("barcode: shows all places, oldest best-before first, −1 at the chosen place; unknown → create as a pack", async () => {
  const hass = makeHass(DOSES);
  hass.states["number.d2_portionen"].state = "3";
  const answers = {
    "4000000000001": { code: "4000000000001", name: "Ketchup", product: null, entries: [
      { device_id: "d1", area: "Küche", compartment: "Tür", count: 1, best_before: "2026-12-01" },
      { device_id: "d2", area: "Keller", compartment: "Regal", count: 3, best_before: "2027-06-01" }],
      known: { content: "Ketchup", kind: "pack", product: { brand: "Heinz", ean: "4000000000001", price: 1.99 }, area_id: "cellar", compartment: "Regal" } },
    "6000000000003": { code: "6000000000003", name: "Senf", product: { brand: "Develey" }, entries: [] },
  };
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/stock_code`) return answers[msg.code];
    // formally an EAN is also a valid container ID for Larder (just unknown)
    if (msg.type === `${D}/resolve_code`) return { valid: true, cc: msg.code, device_id: null, name: null, retired: null };
    if (msg.type === `${D}/empty`) {
      hass.wsCalls.push(msg);
      return {};
    }
    if (msg.type === `${D}/put_away` || msg.type === `${D}/shopping_details`) {
      hass.wsCalls.push(msg);
      if (msg.type === `${D}/shopping_details`) return { device_id: "d4" };
      return putAway;
    }
    return base(msg);
  };
  let putAway = { status: "added", content: "Ketchup", kind: "pack", device_id: "d2", area: "Keller", compartment: "Regal", count: 4, added: 1, new_entry: false };
  const el = mount(hass);
  await go(el, "containers");
  let added = 0;
  el._classic.openAddDialog = () => added++;
  // EAN via the normal 📷 scan: stock instead of "Add container"
  assert.equal(await el._resolveSingle("4000000000001"), true);
  assert.equal(added, 0);
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector("h2").textContent, "Ketchup");
  assert.match(form.querySelector("p.lead").textContent, /Ältestes zuerst: Küche · Tür/);
  const rows = [...form.querySelectorAll(".coderow")];
  assert.deepEqual(rows.map((r) => r.querySelector(".name").textContent), ["Küche · Tür: 1", "Keller · Regal: 3"]);
  assert.equal(rows[1].querySelector(".sub").textContent, "MHD 01.06.2027");
  assert.ok(rows[0].classList.contains("oldest"));
  // 4.2: per place used up, thrown away, open (not when already opened) and move
  assert.deepEqual([...rows[1].querySelectorAll(".codeactions button")].map((b) => b.textContent), ["Verbraucht", "Weggeworfen", "Anbrechen", "Umräumen", "⚖ Gewicht", "Details"]);
  // the newer one in hand: used up there
  rows[1].querySelector('[data-role="code-take"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.at(-1), { type: `${D}/pack_take`, device_id: "d2", outcome: "eaten" });
  assert.match($(el, ".notice").textContent, /aus Keller · Regal verbraucht/);
  // thrown away
  await el.takeByCode("4000000000001");
  form.querySelector('[data-role="code-thrown"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.at(-1), { type: `${D}/pack_take`, device_id: "d1", outcome: "thrown" });
  assert.match($(el, ".notice").textContent, /weggeworfen/);
  // move opens the move dialog, open the open dialog
  await el.takeByCode("4000000000001");
  form.querySelectorAll('[data-role="code-move"]')[1].click();
  assert.match(form.querySelector("h2").textContent, /verschieben|Verschieben/i);
  await el.takeByCode("4000000000001");
  form.querySelectorAll('[data-role="code-open"]')[1].click();
  assert.match(form.querySelector("h2").textContent, /anbrechen/i);
  // 5.0: a new pack of the same product joins the pack at its usual place, then price and date inline
  await el.takeByCode("4000000000001");
  form.querySelector('[data-role="code-new"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.at(-1), { type: `${D}/put_away`, code: "4000000000001" });
  assert.match(form.querySelector("p.lead").textContent, /Eine Packung mehr in Keller · Regal/);
  form.querySelector('[data-f="shop-price"]').value = "2,19";
  form.querySelector('[data-role="shop-details-save"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.at(-1), { type: `${D}/shopping_details`, device_id: "d2", added: 1, price: 2.19 });
  assert.match(form.querySelector(".putrow .sub").textContent, /2,19/);
  // not possible (e.g. no usual place): the dialog, prefilled with product data, price and the usual place
  putAway = { status: "unknown" };
  await el.takeByCode("4000000000001");
  form.querySelector('[data-role="code-new"]').click();
  await flush();
  assert.match(form.querySelector("h2").textContent, /Packungen anlegen/);
  assert.equal(form.querySelector('[data-i="content"]').value, "Ketchup");
  assert.equal(form.querySelector('[data-i="price"]').value, "1,99");
  assert.equal(form.querySelector('[data-f="area"]').value, "cellar");
  assert.equal(form.querySelector('[data-f="compartment"]').value, "Regal");
  // not in stock
  await el.takeByCode("6000000000003");
  assert.match(form.textContent, /Senf ist nicht im Vorrat/);
  form.querySelector('[data-role="code-add"]').click();
  assert.match(form.querySelector("h2").textContent, /Packungen anlegen/);
  assert.equal(form.querySelector('[data-i="content"]').value, "Senf");
});

test("bought: start page offers ticked-off entries, creating takes over place and data", async () => {
  const hass = makeHass(DOSES);
  let bought = [{ id: "b1", summary: "Senf (Develey)", content: "Senf", product: { brand: "Develey" }, area_id: "cellar", compartment: "Regal", count: 2 }];
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/bought`) return { items: bought };
    // not in stock yet: the dialog asks (5.0)
    if (msg.type === `${D}/bought_add`) return { status: "unknown", kind: "pack" };
    if (msg.type === `${D}/bought_dismiss`) {
      hass.wsCalls.push(msg);
      bought = bought.filter((b) => b.id !== msg.item_id);
      return { items: bought };
    }
    if (msg.type === `${D}/create_items`) {
      hass.wsCalls.push(msg);
      return { items: [{ device_id: "p1", cc: "HA-1", name: "Packung 1" }] };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await flush();
  const box = $(el, ".stat.bought");
  assert.match(box.textContent, /Eingekauft/);
  assert.match(box.querySelector(".boughtrow .name").textContent, /Senf \(Develey\)/);
  box.querySelector('[data-role="bought-add"]').click();
  await flush();
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector('[data-f="area"]').value, "cellar");
  assert.equal(form.querySelector('[data-f="compartment"]').value, "Regal");
  assert.equal(form.querySelector('[data-i="quantity"]').value, "2");
  form.querySelector("button.submit").click();
  await flush();
  await flush();
  const created = hass.wsCalls.find((m) => m.type === `${D}/create_items`);
  assert.deepEqual(created.items, [{ content: "Senf", quantity: 2, unit: "pieces", product: { brand: "Develey" } }]);
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/bought_dismiss`), { type: `${D}/bought_dismiss`, item_id: "b1" });
});

test("suggest a compartment: chips per area from existing and recently used compartments", async () => {
  const hass = makeHass(DOSES);
  for (const [id, comp] of [["d1", "Tür"], ["d2", "Tür"], ["d3", "Regal oben"], ["d4", "Regal unten"]]) {
    const eid = `text.${id}_fach`;
    hass.entities[eid] = { entity_id: eid, device_id: id, platform: D, translation_key: "compartment" };
    hass.states[eid] = { entity_id: eid, state: comp, attributes: {} };
  }
  dom.window.localStorage.setItem("larder.compartments", JSON.stringify({ cellar: ["Kiste"] }));
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/create_items`) {
      hass.wsCalls.push(msg);
      return { items: [{ device_id: "p1", cc: "HA-1", name: "Packung 1" }] };
    }
    return base(msg);
  };
  const el = mount(hass);
  await go(el, "containers");
  $(el, '[data-role="add"]').click();
  $(el, '[data-role="add-pack"]').click();
  const form = $(el, "form.dialog");
  const chips = () => [...form.querySelectorAll('[data-role="compartment-chips"] .compchip:not(.clear)')].map((c) => c.textContent);
  const area = form.querySelector('[data-f="area"]');
  area.value = "cellar";
  area.dispatchEvent(new dom.window.Event("change"));
  assert.deepEqual(chips(), ["Regal oben", "Regal unten", "Kiste"]);
  area.value = "kitchen";
  area.dispatchEvent(new dom.window.Event("change"));
  assert.deepEqual(chips(), ["Tür"]);
  area.value = "cellar";
  area.dispatchEvent(new dom.window.Event("change"));
  const input = form.querySelector('[data-f="compartment"]');
  input.value = "unten";
  input.dispatchEvent(new dom.window.Event("input"));
  assert.deepEqual(chips(), ["Regal unten"]);
  form.querySelector('[data-role="compartment-chips"] .compchip:not(.clear)').click();
  assert.equal(input.value, "Regal unten");
  // 6.13 (#278): another area without this compartment empties it; back to one that has it keeps it
  area.value = "kitchen";
  area.dispatchEvent(new dom.window.Event("change"));
  assert.equal(input.value, "");
  area.value = "cellar";
  area.dispatchEvent(new dom.window.Event("change"));
  input.value = "Regal unten";
  input.dispatchEvent(new dom.window.Event("input"));
  // 6.13 (#279): ✕ empties the field and shows all compartments again
  const clear = form.querySelector('[data-role="compartment-clear"]');
  assert.ok(clear);
  clear.click();
  assert.equal(input.value, "");
  assert.deepEqual(chips(), ["Regal oben", "Regal unten", "Kiste"]);
  assert.equal(form.querySelector('[data-role="compartment-clear"]'), null);
  input.value = "Regal unten";
  form.querySelector('[data-i="content"]').value = "Bohnen";
  form.querySelector("button.submit").click();
  await flush();
  await flush();
  assert.equal(hass.wsCalls.find((m) => m.type === `${D}/create_items`).compartment, "Regal unten");
  assert.deepEqual(JSON.parse(dom.window.localStorage.getItem("larder.compartments")).cellar, ["Regal unten", "Kiste"]);
});

// ---------- Block 8: learning and reporting ----------

test("Again …?: start page suggests things often eaten; shopping list and hiding", async () => {
  const hass = makeHass(DOSES);
  let items = [{ key: "bolognese", content: "Bolognese", count: 4, last: "2026-11-01" }];
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/cook_again`) return { items, shopping_list: true };
    if (msg.type === `${D}/cook_again_action`) {
      hass.wsCalls.push(msg);
      items = [];
      return { added: true, items };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await flush();
  const box = $(el, ".stat.again");
  assert.match(box.textContent, /Mal wieder/);
  assert.match(box.textContent, /Bolognese.*4× in den letzten 90 Tagen/);
  box.querySelector('[data-role="again-shop"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/cook_again_action`), { type: `${D}/cook_again_action`, content: "Bolognese", action: "shop" });
  assert.equal($(el, ".stat.again"), null);
  assert.match($(el, ".notice").textContent, /Bolognese steht auf der Einkaufsliste/);
});

test("statistics show the monthly report of the previous month", async () => {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === "call_service" && msg.service === "get_monthly_report") {
      return { response: { label: "Oktober 2026", empty: false, summary: "📦 4 befüllt, 4 geleert\n✅ 2 gegessen, 🗑 2 weggeworfen" } };
    }
    if (msg.type === `${D}/statistics`) return null;
    return base(msg);
  };
  const el = mount(hass);
  await go(el, "more");
  $(el, '[data-role="menu-stats"]').click();
  await flush();
  await flush();
  const box = $(el, ".stat.report");
  assert.equal(box.querySelector("h3").textContent, "📅 Oktober 2026");
  assert.deepEqual([...box.querySelectorAll("p.line")].map((p) => p.textContent), ["📦 4 befüllt, 4 geleert", "✅ 2 gegessen, 🗑 2 weggeworfen"]);
});

// ---------- Block 14: stock care ----------

test("open a pack: dialog with place, pack_open, then the opened pack", async () => {
  const hass = makeHass(DOSES);
  hass.states["text.d4_inhalt"].attributes.kind = "pack";
  hass.states["number.d4_portionen"].state = "3";
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/pack_open`) {
      hass.wsCalls.push(msg);
      return { device_id: "d2", best_before: "2026-12-24", split: true };
    }
    return base(msg);
  };
  const el = mount(hass);
  await go(el, "containers");
  el._classic.dispatchEvent(new dom.window.CustomEvent("larder-open-pack", { detail: { deviceId: "d4" } }));
  const form = $(el, "form.dialog");
  assert.match(form.textContent, /Eine von 3 Packungen/);
  assert.equal(form.querySelector('[data-f="area"]').value, "cellar");
  form.querySelector('[data-f="area"]').value = "kitchen";
  form.querySelector('[data-f="compartment"]').value = "Tür";
  form.querySelector("button.submit").click();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/pack_open`), { type: `${D}/pack_open`, device_id: "d4", area_id: "kitchen", compartment: "Tür" });
  // 5.5 (#144): transferring into a container is offered right away
  assert.match(form.textContent, /Angebrochen, MHD jetzt 24\.12\.2026.*In eine Dose umfüllen/);
  let transfer = null;
  el.openTransferDialog = (id) => (transfer = id);
  form.querySelector('[data-role="open-transfer"]').click();
  assert.equal(transfer, "d2");
  // or keep it in the pack: then the opened pack
  el._classic.dispatchEvent(new dom.window.CustomEvent("larder-open-pack", { detail: { deviceId: "d4" } }));
  form.querySelector("button.submit").click();
  await flush();
  form.querySelector('[data-role="open-keep"]').click();
  assert.equal(el._classic.getAttribute("only"), "d2");
});
