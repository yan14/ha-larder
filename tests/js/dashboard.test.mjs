// Tests for the Larder dashboard (since 2.0, formerly "Larder experimental"; runs in jsdom, without Home Assistant).
process.env.TZ = "Europe/Berlin";

import assert from "node:assert/strict";
import test from "node:test";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/", pretendToBeVisual: true });
for (const key of ["window", "document", "HTMLElement", "customElements", "Event", "CustomEvent"]) {
  globalThis[key] = dom.window[key];
}
dom.window.confirm = () => true;

const mod = await import("../../custom_components/larder/frontend/larder-dashboard.js");
const { TEXTS, CATEGORY_ICONS, describeDevices, sortContainers, isSoon } = mod;
const { collectDevices } = await import("../../custom_components/larder/frontend/larder-panel.js");

const D = "larder";
const AREAS = {
  kitchen: { area_id: "kitchen", name: "Küche" },
  cellar: { area_id: "cellar", name: "Keller" },
};

function iso(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** doses: { id, name, area, content, days, category } */
function makeHass(doses, { admin = true, language = "de", ai = true, recipes = [], name = "Yan" } = {}) {
  const entities = {};
  const devices = {};
  const states = {};
  for (const d of doses) {
    devices[d.id] = { id: d.id, name: d.name, area_id: d.area || null };
    const ids = {
      text: `text.${d.id}_inhalt`,
      date: `date.${d.id}_mhd`,
      datetime: `datetime.${d.id}_befuellt`,
      button: `button.${d.id}_leeren`,
      image: `image.${d.id}_qr`,
      switch: `switch.${d.id}_vacuum`,
      number: `number.${d.id}_portionen`,
      select: `select.${d.id}_einheit`,
    };
    for (const eid of Object.values(ids)) entities[eid] = { entity_id: eid, device_id: d.id, platform: D, area_id: null };
    states[ids.text] = {
      entity_id: ids.text,
      state: d.content ?? "",
      attributes: { category: d.content ? d.category ?? null : null },
    };
    states[ids.date] = { entity_id: ids.date, state: d.days === undefined || d.days === null ? "unknown" : iso(d.days), attributes: { estimates: false } };
    states[ids.datetime] = { entity_id: ids.datetime, state: "unknown", attributes: {} };
    states[ids.button] = { entity_id: ids.button, state: "unknown", attributes: {} };
    states[ids.image] = { entity_id: ids.image, state: "x", attributes: {} };
    states[ids.switch] = { entity_id: ids.switch, state: "on", attributes: {} };
    states[ids.number] = { entity_id: ids.number, state: "0", attributes: {} };
    states[ids.select] = { entity_id: ids.select, state: "portions", attributes: { options: ["portions"] } };
  }
  const hass = {
    entities,
    devices,
    areas: AREAS,
    states,
    language,
    user: { is_admin: admin, name },
    services: ai ? { ai_task: { generate_data: {} }, [D]: { suggest_recipes: {} } } : {},
    calls: [],
    wsCalls: [],
    recipes: [...recipes],
    suggestions: [],
    callService: (domain, service, data) => hass.calls.push({ domain, service, data }),
    hassUrl: (p) => p,
  };
  hass.callWS = async (msg) => {
    if (msg.type === "config/label_registry/list") return [];
    if (msg.type === `${D}/nfc_tags`) return { by_device: {} };
    if (msg.type === "call_service" && msg.service === "get_monthly_report") return { response: hass.month || null }; // background fetch, do not count
    hass.wsCalls.push(msg);
    if (msg.type === `${D}/recipes`) return { recipes: hass.recipes };
    if (msg.type === `${D}/recipe_save`) {
      const { type, recipe_id, ...rest } = msg;
      const recipe = { id: recipe_id || `r${hass.recipes.length + 1}`, source: "manual", created: "x", ingredients: [], steps: [], minutes: null, ...rest };
      return { recipe };
    }
    if (msg.type === `${D}/recipe_delete`) return { deleted: true };
    if (msg.type === `${D}/settings`) return { recipe_days: hass.recipeDays ?? 3 };
    if (msg.type === "call_service") return { response: { recipes: hass.suggestions, days: msg.service_data.all_containers ? null : (msg.service_data.days ?? hass.recipeDays ?? 3) } };
    return {};
  };
  return hass;
}

const DOSES = [
  { id: "d1", name: "Dose 1", area: "kitchen", content: "Lachs", days: 1, category: "fish" },
  { id: "d2", name: "Dose 2", area: "kitchen", content: "Gouda", days: 20, category: "dairy" },
  { id: "d3", name: "Dose 3", area: "cellar", content: "Chili", days: -1, category: "dish" },
  { id: "d4", name: "Dose 4", area: "cellar", content: "Reis", days: 3, category: "dry" },
  { id: "d5", name: "Dose 5", area: null },
];

const flush = () => new Promise((r) => setTimeout(r, 0));
const $ = (el, sel) => el.shadowRoot.querySelector(sel);
const $$ = (el, sel) => [...el.shadowRoot.querySelectorAll(sel)];
const names = (el) => $$(el, "main .tile .name, main .row .name").map((n) => n.textContent);

function mount(hass) {
  const el = document.createElement("larder-dashboard");
  document.body.appendChild(el);
  el.hass = hass;
  return el;
}

const go = async (el, view) => {
  const nav = $(el, `nav button[data-view="${view}"]`);
  if (nav) nav.click();
  else {
    // 5.0: areas and categories are groupings of the Larder page
    $(el, 'nav button[data-view="containers"]').click();
    await flush();
    $(el, `.groupbar button[data-group="${view}"]`).click();
  }
  await flush();
};

test.beforeEach(() => {
  document.body.innerHTML = "";
  dom.window.localStorage.clear();
});

test("the embedded card is a variant of its own, independent of an already registered <larder-panel>", () => {
  const el = mount(makeHass(DOSES));
  assert.equal(el._classic.tagName.toLowerCase(), "larder-panel-embedded");
  assert.ok(el._classic.hasAttribute("embedded"));
  assert.ok(customElements.get("larder-panel-embedded"));
  assert.ok(customElements.get("larder-panel"));
});

test("texts: German and English have the same keys", () => {
  const shape = (o) => JSON.stringify(Object.keys(o).sort());
  assert.equal(shape(TEXTS.de), shape(TEXTS.en));
  assert.equal(shape(TEXTS.de.views), shape(TEXTS.en.views));
  assert.equal(shape(TEXTS.de.categories), shape(TEXTS.en.categories));
  assert.deepEqual(Object.keys(TEXTS.de.categories).sort(), Object.keys(CATEGORY_ICONS).sort());
});

test("describeDevices: content, days left, category; empty containers count as 'empty'", () => {
  const hass = makeHass(DOSES);
  const rows = describeDevices(hass, collectDevices(hass));
  const by = Object.fromEntries(rows.map((r) => [r.id, r]));
  assert.deepEqual([by.d1.content, by.d1.days, by.d1.category], ["Lachs", 1, "fish"]);
  assert.equal(by.d3.days, -1);
  assert.deepEqual([by.d5.content, by.d5.days, by.d5.category], ["", null, "empty"]);
  assert.deepEqual(rows.filter(isSoon).map((r) => r.id).sort(), ["d1", "d3", "d4"]);
});

test("sortContainers: expiry date, name, area, category", () => {
  const hass = makeHass(DOSES);
  const rows = describeDevices(hass, collectDevices(hass));
  const ids = (sort) => sortContainers(rows, sort, "de").map((r) => r.id);
  assert.deepEqual(ids("date"), ["d3", "d1", "d4", "d2", "d5"]);
  assert.deepEqual(ids("name"), ["d3", "d2", "d1", "d4", "d5"]); // Chili, Gouda, salmon, rice, empty last
  assert.deepEqual(ids("area"), ["d3", "d4", "d1", "d2", "d5"]); // cellar, kitchen, without area
  assert.deepEqual(ids("category"), ["d2", "d3", "d4", "d5", "d1"]); // dairy, dish, dry, empty, fish
});

test("Start: greeting, only containers expiring soon, help buttons", async () => {
  const el = mount(makeHass(DOSES));
  assert.equal($(el, "h1").textContent, "Larder");
  assert.equal($(el, ".hello").textContent, "Hallo Yan");
  assert.match($(el, ".lead").textContent, /bald verbraucht/);
  assert.deepEqual(names(el), ["Chili", "Lachs", "Reis"]); // expired first, then by days left
  // 6.7 (#198): plain words
  assert.deepEqual($$(el, "main .tile .badge").map((b) => b.textContent), ["seit gestern abgelaufen", "morgen", "in 3 Tagen"]);
  assert.ok($(el, '[data-role="recipes"]'));
  assert.equal($$(el, "nav button").length, 5);
  assert.deepEqual($$(el, "nav button").map((b) => b.textContent), ["🏠Start", "🥫Vorrat", "🛒Einkaufen", "📖Rezepte", "⋯Mehr"]);
  // 5.0: quick actions at the top (put away for everyone; recipe idea with AI)
  assert.deepEqual($$(el, "main .quick button").map((b) => b.dataset.role), ["putaway", "recipes"]);
  // areas and categories are groupings of the Larder page
  await go(el, "areas");
  assert.equal($(el, 'nav button[data-view="containers"]').classList.contains("active"), true);
  assert.deepEqual($$(el, ".groupbar button").map((b) => b.dataset.group), ["containers", "areas", "compartments", "categories"]);
  assert.equal($(el, '.groupbar button[data-group="areas"]').classList.contains("active"), true);
});

test("Start: nothing expires, user without AI and without a name", () => {
  const hass = makeHass([{ id: "d2", name: "Dose 2", content: "Gouda", days: 20, category: "dairy" }], { ai: false, name: "" });
  const el = mount(hass);
  assert.equal($(el, ".hello").textContent, "Hallo");
  assert.match($(el, ".lead").textContent, /läuft nichts ab/);
  assert.equal($(el, '[data-role="recipes"]'), null);
  assert.ok($(el, '[data-role="containers"]'));
});

test("Start: 'Show containers' shows the containers expiring soon, with a filter chip", async () => {
  const el = mount(makeHass(DOSES));
  $(el, '[data-role="containers"]').click();
  await flush();
  assert.equal($(el, "h1").textContent, "Vorrat");
  assert.deepEqual(names(el), ["Chili", "Lachs", "Reis"]);
  const state = $(el, '[data-role="state"]');
  assert.equal(state.value, "soon");
  state.value = "all";
  state.dispatchEvent(new Event("change"));
  await flush();
  assert.equal(names(el).length, 5);
});

test("Larder: search, state filter and count as in the old dashboard", async () => {
  document.body.innerHTML = "";
  const el = mount(makeHass(DOSES));
  await go(el, "containers");
  assert.equal($(el, "p.count").textContent, "5 Einträge");
  const search = $(el, '[data-role="search"]');
  search.value = "keller"; // area
  search.dispatchEvent(new Event("input"));
  assert.deepEqual(names(el), ["Chili", "Reis"]);
  assert.equal($(el, "p.count").textContent, "2 von 5 Einträgen");
  assert.equal($(el, '[data-role="search"]'), search); // same field, focus stays
  search.value = "gou";
  search.dispatchEvent(new Event("input"));
  assert.deepEqual(names(el), ["Gouda"]);
  search.value = "";
  search.dispatchEvent(new Event("input"));
  const state = () => $(el, '[data-role="state"]');
  for (const [value, expected] of [["expired", ["Chili"]], ["empty", ["Leer"]], ["filled", ["Chili", "Lachs", "Reis", "Gouda"]]]) {
    state().value = value;
    state().dispatchEvent(new Event("change"));
    await flush();
    assert.deepEqual(names(el), expected);
  }
});

test("Larder: tiles with symbol, name, container and days left; an empty container is called 'Empty'", async () => {
  const el = mount(makeHass(DOSES));
  await go(el, "containers");
  assert.deepEqual(names(el), ["Chili", "Lachs", "Reis", "Gouda", "Leer"]);
  const lachs = $$(el, "main .tile").find((t) => t.dataset.id === "d1");
  assert.equal(lachs.querySelector(".ico").textContent, "🐟");
  assert.equal(lachs.querySelector(".sub").textContent, "Dose 1");
  assert.ok(lachs.querySelector(".badge").textContent === "morgen");
  const empty = $$(el, "main .tile").find((t) => t.dataset.id === "d5");
  assert.ok(empty.classList.contains("empty"));
  assert.equal(empty.querySelector(".badge"), null);
  assert.equal($$(el, "main .tile.empty").length, 1);
});

test("Larder: sort order is remembered, groups by area and category", async () => {
  const el = mount(makeHass(DOSES));
  await go(el, "containers");
  const pick = async (value) => {
    const select = $(el, ".bar select");
    select.value = value;
    select.dispatchEvent(new dom.window.Event("change"));
    await flush();
  };
  assert.deepEqual([...$(el, ".bar select").options].map((o) => o.textContent), ["Ablaufdatum / MHD", "Bereich", "Bereich und Fach", "Alphabetisch", "Kategorie"]);
  await pick("area");
  assert.deepEqual($$(el, "main h2").map((h) => h.textContent), ["Keller", "Küche", "Ohne Bereich"]);
  await pick("category");
  assert.deepEqual($$(el, "main h2").map((h) => h.textContent), ["Milchprodukte", "Gerichte & Reste", "Trockenware", "Leer", "Fisch"]);
  await pick("name");
  assert.deepEqual(names(el), ["Chili", "Gouda", "Lachs", "Reis", "Leer"]);
  assert.equal(JSON.parse(dom.window.localStorage.getItem("larder.dashboard")).sort, "name");

  // new session: the sort order is still there
  document.body.innerHTML = "";
  const again = mount(makeHass(DOSES));
  await go(again, "containers");
  assert.equal($(again, ".bar select").value, "name");
});

test("Larder: groups by area and compartment", async () => {
  const hass = makeHass(DOSES);
  for (const [id, comp] of [["d1", "Fach 2"], ["d2", "Fach 1"], ["d3", ""]]) {
    const eid = `text.${id}_fach`;
    hass.entities[eid] = { entity_id: eid, device_id: id, platform: D, translation_key: "compartment" };
    hass.states[eid] = { entity_id: eid, state: comp, attributes: {} };
  }
  const el = mount(hass);
  await go(el, "containers");
  const select = $(el, ".bar select");
  select.value = "place";
  select.dispatchEvent(new dom.window.Event("change"));
  await flush();
  assert.deepEqual($$(el, "main h2").map((h) => h.firstChild.textContent), ["Keller", "Küche · Fach 1", "Küche · Fach 2", "Ohne Bereich"]);
  // 5.3: 🏷 next to every heading opens the compartment view
  assert.equal($$(el, 'main h2 [data-role="group-place"]').length, 4);
});

test("Larder: switch between tiles and list", async () => {
  const el = mount(makeHass(DOSES));
  await go(el, "containers");
  // 6.8 (#215): the empty container in a row of its own at the end
  assert.equal($$(el, "main .tiles").length, 2);
  assert.equal($(el, '[data-role="empty-head"]').textContent, "🫙 Leer (1)");
  assert.equal($$(el, "main .tiles").at(-1).querySelector(".tile").dataset.id, "d5");
  $(el, '[data-role="mode"]').click();
  await flush();
  assert.equal($$(el, "main .tiles").length, 0);
  assert.equal($$(el, "main .row").length, 5);
  assert.equal($$(el, "main .row .sub")[0].textContent, "Dose 3 · 📍 Keller");
  assert.equal(JSON.parse(dom.window.localStorage.getItem("larder.dashboard")).mode, "list");
});

test("Larder: a filled container opens the detail view, an empty one the fill dialog, Back closes", async () => {
  const el = mount(makeHass(DOSES));
  const filled = [];
  el._classic.openFillDialog = (id) => filled.push(id);
  await go(el, "containers");

  $$(el, "main .tile").find((t) => t.dataset.id === "d5").click();
  assert.deepEqual(filled, ["d5"]);
  assert.equal(el._classic.hasAttribute("only"), false);

  $$(el, "main .tile").find((t) => t.dataset.id === "d1").click();
  assert.equal(el._classic.getAttribute("only"), "d1");
  assert.equal($(el, "header").hidden, true);
  assert.equal($(el, "nav").hidden, true);
  assert.equal($(el, "main").hidden, true);
  // the embedded card shows exactly this container
  assert.equal($(el._classic, "h1").textContent, "Lachs"); // 6.7 (#202): titled by its contents
  assert.equal($(el._classic, ".card .name").textContent, "Lachs");
  assert.equal($(el._classic, ".card .devname").textContent, "Dose 1");
  assert.equal($el_cards(el._classic).length, 1);

  $(el._classic, "#back").click();
  await flush();
  assert.equal(el._classic.hasAttribute("only"), false);
  assert.equal($(el, "header").hidden, false);
  assert.equal($(el, "nav").hidden, false);
  assert.equal($(el, "main").hidden, false);
});

function $el_cards(classic) {
  return [...classic.shadowRoot.querySelectorAll(".card")];
}

test("non-administrator: an empty container opens the detail view, adding only for bags and packs", async () => {
  const el = mount(makeHass(DOSES, { admin: false }));
  await go(el, "containers");
  $(el, '[data-role="add"]').click();
  assert.equal($(el, '[data-role="add-container"]'), null);
  assert.ok($(el, '[data-role="add-bag"]') && $(el, '[data-role="add-pack"]'));
  $(el, ".overlay").click();
  // 5.0: More without the section "Setup" for users
  await go(el, "more");
  assert.equal($(el, '[data-role="menu-settings"]'), null);
  // the setup is for administrators, only "Compartments & tags" is for everyone
  assert.deepEqual($$(el, 'section.more[data-section="setup"] button').map((b) => b.dataset.role), ["menu-places"]);
  await go(el, "containers");
  $$(el, "main .tile").find((t) => t.dataset.id === "d5").click();
  assert.equal(el._classic.getAttribute("only"), "d5");
});

test("Add opens the dialog of the normal dashboard", async () => {
  const el = mount(makeHass(DOSES));
  let opened = 0;
  el._classic.openAddDialog = () => opened++;
  await go(el, "containers");
  $(el, '[data-role="add"]').click();
  $(el, '[data-role="add-container"]').click();
  assert.equal(opened, 1);
  assert.equal($(el, ".overlay").hidden, true);
  assert.equal($(el, "#search").hidden, false);
});

test("manage areas: create with storage type, empty storage places, edit", async () => {
  const hass = makeHass(DOSES);
  hass.areas = {
    kitchen: { area_id: "kitchen", name: "Küche", labels: ["larder_fridge", "other"] },
    cellar: { area_id: "cellar", name: "Keller", labels: [] },
    garage: { area_id: "garage", name: "Garage", labels: [] },
    freezer: { area_id: "freezer", name: "Gefriertruhe", labels: ["larder_freezer"] },
  };
  const LABELS = [
    { label_id: "larder_fridge", name: "Larder: Fridge" },
    { label_id: "larder_freezer", name: "Larder: Freezer" },
    { label_id: "other", name: "Sonstiges" },
  ];
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === "config/label_registry/list") return LABELS;
    if (msg.type === "config/label_registry/create") {
      hass.wsCalls.push(msg);
      LABELS.push({ label_id: "larder_0c", name: msg.name });
      return { label_id: "larder_0c", name: msg.name };
    }
    if (msg.type.startsWith("config/area_registry/")) {
      hass.wsCalls.push(msg);
      return { area_id: msg.area_id || "new" };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await el._classic.loadAreaLabel();
  await go(el, "areas");
  // empty storage place with Larder label appears, garage (without label) does not
  assert.deepEqual(names(el), ["Gefriertruhe", "Keller", "Küche", "Ohne Bereich"]);

  // create: first Larder label is suggested, new label possible
  $(el, '[data-role="area-add"]').click();
  await flush();
  const form = $(el, "form.dialog");
  assert.equal($(el, ".overlay").hidden, false);
  assert.equal(form.querySelector('[data-f="kind"]').value, "larder_fridge");
  form.querySelector('[data-f="name"]').value = "0-Grad-Fach";
  const kind = form.querySelector('[data-f="kind"]');
  kind.value = "__new";
  kind.dispatchEvent(new Event("change"));
  assert.equal(form.querySelector('[data-w="newkind"]').hidden, false);
  form.querySelector('[data-f="newkind"]').value = "0 °C";
  form.querySelector("button.submit").click();
  await flush();
  await flush();
  assert.deepEqual(hass.wsCalls.filter((m) => m.type.startsWith("config/")).map((m) => [m.type, m.name, m.labels]), [
    ["config/label_registry/create", "Larder: 0 °C", undefined],
    ["config/area_registry/create", "0-Grad-Fach", ["larder_0c"]],
  ]);
  assert.equal($(el, ".overlay").hidden, true);

  // edit: all areas, storage type as subtitle, foreign labels stay
  $(el, '[data-role="area-edit"]').click();
  await flush();
  await flush();
  assert.deepEqual(names(el), ["Garage", "Gefriertruhe", "Keller", "Küche"]);
  const kueche = $$(el, "main [data-area]").find((n) => n.dataset.area === "kitchen");
  assert.match(kueche.textContent, /Fridge/);
  kueche.click();
  await flush();
  assert.equal(form.querySelector('[data-f="kind"]').value, "larder_fridge");
  assert.ok(form.querySelector('[data-role="area-open-ha"]'));
  form.querySelector('[data-f="name"]').value = "Kühlschrank";
  form.querySelector('[data-f="kind"]').value = "larder_freezer";
  form.querySelector("button.submit").click();
  await flush();
  await flush();
  const update = hass.wsCalls.find((m) => m.type === "config/area_registry/update");
  assert.deepEqual(update, { type: "config/area_registry/update", area_id: "kitchen", name: "Kühlschrank", labels: ["other", "larder_freezer"] });

  // empty name is rejected
  $$(el, "main [data-area]").find((n) => n.dataset.area === "garage").click();
  await flush();
  form.querySelector('[data-f="name"]').value = " ";
  form.querySelector("button.submit").click();
  await flush();
  assert.equal(form.querySelector(".error").textContent, "Bitte einen Namen eingeben.");
  $(el, ".overlay").click();

  // Done ends edit mode, non-admins see neither ＋ nor ✏️
  $(el, '[data-role="area-edit"]').click();
  await flush();
  assert.ok($(el, '[data-role="area-edit"]').textContent.includes("✏️"));
});

test("manage areas: administrators only", async () => {
  const el = mount(makeHass(DOSES, { admin: false }));
  await go(el, "areas");
  assert.equal($(el, '[data-role="area-add"]'), null);
  assert.equal($(el, '[data-role="area-edit"]'), null);
});

test("areas: tiles with count, tapping filters the larder", async () => {
  const el = mount(makeHass(DOSES));
  await go(el, "areas");
  assert.equal($(el, "h1").textContent, "Bereiche");
  assert.deepEqual(names(el), ["Keller", "Küche", "Ohne Bereich"]);
  assert.deepEqual($$(el, "main .tile .sub").map((s) => s.textContent), ["2 Einträge", "2 Einträge", "1 Eintrag"]);
  assert.deepEqual($$(el, "main .tile .badge").map((s) => s.textContent), ["2 bald", "1 bald"]);

  $$(el, "main .tile")[1].click(); // kitchen
  await flush();
  assert.equal($(el, "h1").textContent, "Vorrat");
  assert.equal($(el, ".chip span").textContent, "Bereich: Küche");
  assert.deepEqual(names(el), ["Lachs", "Gouda"]);
});

test("areas: sort by count, 'Without area' filters containers without area", async () => {
  const el = mount(makeHass([...DOSES, { id: "d6", name: "Dose 6", area: "cellar", content: "Brot", days: 5, category: "bread" }]));
  await go(el, "areas");
  const sort = $(el, ".bar select");
  sort.value = "count";
  sort.dispatchEvent(new dom.window.Event("change"));
  await flush();
  assert.deepEqual(names(el)[0], "Keller");
  $$(el, "main .tile").find((t) => t.querySelector(".name").textContent === "Ohne Bereich").click();
  await flush();
  assert.equal($(el, ".chip span").textContent, "Bereich: Ohne Bereich");
  assert.deepEqual(names(el), ["Leer"]);
});

test("categories: tiles per category including 'Empty', tapping filters", async () => {
  const el = mount(makeHass(DOSES));
  await go(el, "categories");
  assert.equal($(el, "h1").textContent, "Kategorien");
  assert.deepEqual(names(el), ["Fisch", "Milchprodukte", "Gerichte & Reste", "Trockenware", "Leer"]);
  $$(el, "main .tile").find((t) => t.querySelector(".name").textContent === "Fisch").click();
  await flush();
  assert.equal($(el, ".chip span").textContent, "Kategorie: Fisch");
  assert.deepEqual(names(el), ["Lachs"]);
});

test("categories: mixed containers are listed under 'Mixed'", async () => {
  const el = mount(makeHass([...DOSES, { id: "d6", name: "Dose 6", area: "kitchen", content: "Gouda, Lachs", days: 2, category: "mixed" }]));
  await go(el, "categories");
  assert.deepEqual(names(el), ["Fisch", "Milchprodukte", "Gerichte & Reste", "Trockenware", "Gemischt", "Leer"]);
  const tile = $$(el, "main .tile").find((t) => t.querySelector(".name").textContent === "Gemischt");
  assert.equal(tile.querySelector(".ico").textContent, "🍱");
});

test("navigation resets filters", async () => {
  const el = mount(makeHass(DOSES));
  await go(el, "areas");
  $$(el, "main .tile")[0].click();
  await flush();
  assert.ok($(el, ".chip"));
  await go(el, "containers");
  assert.equal($(el, ".chip"), null);
  assert.equal(names(el).length, 5);
});

test("English interface", async () => {
  const el = mount(makeHass(DOSES, { language: "en" }));
  assert.equal($(el, ".hello").textContent, "Hello Yan");
  assert.deepEqual($$(el, "nav button").map((b) => b.textContent), ["🏠Start", "🥫Larder", "🛒Shopping", "📖Recipes", "⋯More"]);
  await go(el, "containers");
  assert.equal($$(el, "main .tile .name").pop().textContent, "Empty");
});

test("hamburger menu only in narrow mode and triggers the Home Assistant menu", () => {
  const el = mount(makeHass(DOSES));
  let toggled = 0;
  el.addEventListener("hass-toggle-menu", () => toggled++);
  el.narrow = true;
  assert.ok(el.hasAttribute("narrow"));
  $(el, "#menu").click();
  assert.equal(toggled, 1);
  el.narrow = false;
  assert.ok(!el.hasAttribute("narrow"));
});

test("Rezepte: gespeicherte Rezepte laden, aufklappen, sortieren", async () => {
  const hass = makeHass(DOSES, {
    recipes: [
      { id: "r1", title: "Mac'n Cheese", minutes: 30, ingredients: ["Nudeln", "Käse"], steps: ["Kochen", "Überbacken"], source: "manual" },
      { id: "r2", title: "Lasagne", minutes: null, ingredients: [], steps: [], source: "ai" },
    ],
  });
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  assert.deepEqual($$(el, "main .recipe h3").map((h) => h.firstChild.textContent), ["Mac'n Cheese", "Lasagne"]);
  assert.equal($$(el, "main .recipe .tag")[0].textContent, "Von der KI");
  assert.equal($(el, ".recipe .body"), null);

  $$(el, "main .recipe h3")[0].click();
  await flush();
  assert.deepEqual($$(el, ".recipe .body li").map((l) => l.textContent), ["Nudeln", "Käse", "Kochen", "Überbacken"]);
  assert.ok($(el, '.recipe [data-role="edit"]'));

  const sort = $(el, ".bar select");
  sort.value = "name";
  sort.dispatchEvent(new dom.window.Event("change"));
  await flush();
  assert.deepEqual($$(el, "main .recipe h3").map((h) => h.firstChild.textContent), ["Lasagne", "Mac'n Cheese"]);
});

test("recipes: create a new recipe by hand", async () => {
  const hass = makeHass(DOSES);
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  assert.match($(el, ".note").textContent, /Noch keine Rezepte/);
  $(el, '[data-role="add-recipe"]').click();
  assert.equal($(el, ".overlay").hidden, false);

  const form = $(el, "form.dialog");
  form.dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await flush();
  assert.match($(el, "form.dialog .error").textContent, /Namen/);
  assert.equal(hass.wsCalls.filter((m) => m.type === `${D}/recipe_save`).length, 0);

  $(el, '[data-f="title"]').value = " Pizza ";
  $(el, '[data-f="minutes"]').value = "25";
  $(el, '[data-f="ingredients"]').value = "Teig\n\n Tomaten \nKäse";
  $(el, '[data-f="steps"]').value = "Belegen\nBacken";
  form.dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await flush();
  const save = hass.wsCalls.find((m) => m.type === `${D}/recipe_save`);
  assert.deepEqual(save, {
    type: `${D}/recipe_save`,
    title: "Pizza",
    ingredients: ["Teig", "Tomaten", "Käse"],
    steps: ["Belegen", "Backen"],
    minutes: 25,
  });
  assert.equal($(el, ".overlay").hidden, true);
  assert.deepEqual($$(el, "main .recipe h3").map((h) => h.firstChild.textContent), ["Pizza"]);
});

test("recipes: edit and delete", async () => {
  const hass = makeHass(DOSES, { recipes: [{ id: "r1", title: "Lasagne", minutes: 45, ingredients: ["Nudeln"], steps: ["Backen"], source: "manual" }] });
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  $(el, "main .recipe h3").click();
  await flush();
  $(el, '.recipe [data-role="edit"]').click();
  assert.equal($(el, '[data-f="title"]').value, "Lasagne");
  assert.equal($(el, '[data-f="minutes"]').value, "45");
  $(el, '[data-f="title"]').value = "Lasagne al forno";
  $(el, "form.dialog").dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await flush();
  const save = hass.wsCalls.find((m) => m.type === `${D}/recipe_save`);
  assert.equal(save.recipe_id, "r1");
  assert.equal(save.title, "Lasagne al forno");
  assert.deepEqual($$(el, "main .recipe h3").map((h) => h.firstChild.textContent), ["Lasagne al forno"]);

  $(el, '.recipe [data-role="delete"]').click(); // stays expanded
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/recipe_delete`), { type: `${D}/recipe_delete`, recipe_id: "r1" });
  assert.equal($$(el, "main .recipe").length, 0);
});

test("recipes: generate suggestions from leftovers and save them one by one", async () => {
  const hass = makeHass(DOSES);
  hass.suggestions = [
    { title: "Lachs-Pasta", minutes: 20, uses: ["Lachs (1 Portion)"], extra_ingredients: ["Sahne"], steps: ["Kochen"] },
    { title: "Chili-Wrap", uses: ["Chili"], steps: [] },
  ];
  const el = mount(hass);
  await flush();
  $(el, '[data-role="recipes"]').click(); // start → recipe suggestions
  await flush();
  await flush();
  assert.equal($(el, "h1").textContent, "Rezepte");
  const call = hass.wsCalls.find((m) => m.type === "call_service");
  assert.deepEqual(call, { type: "call_service", domain: D, service: "suggest_recipes", service_data: {}, return_response: true }); // without a value the setting applies
  assert.deepEqual($$(el, "main .recipe h3").map((h) => h.firstChild.textContent), ["Lachs-Pasta", "Chili-Wrap"]);
  assert.deepEqual($$(el, "main .recipe")[0].querySelectorAll("li").length, 3); // 2 Zutaten + 1 Schritt
  assert.deepEqual([...$$(el, "main .recipe")[0].querySelectorAll("ul li")].map((l) => l.textContent), ["Lachs (1 Portion)", "Sahne"]);

  $$(el, '[data-role="save-suggestion"]')[0].click();
  await flush();
  const save = hass.wsCalls.find((m) => m.type === `${D}/recipe_save`);
  assert.deepEqual(save, {
    type: `${D}/recipe_save`,
    title: "Lachs-Pasta",
    ingredients: ["Lachs (1 Portion)", "Sahne"],
    steps: ["Kochen"],
    minutes: 20,
    source: "ai",
  });
  assert.equal($$(el, '[data-role="save-suggestion"]')[0].disabled, true);
  assert.equal($$(el, '[data-role="save-suggestion"]')[0].textContent, "Gespeichert");
  assert.ok($$(el, "main h2").length >= 2);
});

test("recipes: AI errors and no matches, users without rights see no buttons", async () => {
  const hass = makeHass(DOSES);
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/recipes`) return { recipes: [] };
    if (msg.type === "call_service") throw new Error("Kein Guthaben");
    return {};
  };
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  $(el, '[data-role="generate"]').click();
  await flush();
  // 6.16.2: what failed in words, the technical detail below, and a notice
  assert.equal($(el, "main .error").textContent, "Die Rezeptideen konnten nicht erstellt werden.");
  assert.equal($(el, '[data-role="recipes-error"] .errordetail').textContent, "Details: Kein Guthaben");
  assert.match($(el, ".notice").textContent, /Die Rezeptideen konnten nicht erstellt werden/);

  document.body.innerHTML = "";
  const none = makeHass(DOSES);
  const el2 = mount(none);
  await flush();
  await go(el2, "recipes");
  $(el2, '[data-role="generate"]').click();
  await flush();
  assert.match($(el2, "main .note").textContent, /läuft nichts ab/);

  document.body.innerHTML = "";
  const user = makeHass(DOSES, { admin: false, recipes: [{ id: "r1", title: "Lasagne", ingredients: [], steps: [], source: "manual" }] });
  const el3 = mount(user);
  await flush();
  await go(el3, "recipes");
  assert.equal($(el3, '[data-role="generate"]'), null);
  assert.equal($(el3, '[data-role="add-recipe"]'), null);
  $(el3, "main .recipe h3").click();
  await flush();
  assert.equal($(el3, '.recipe [data-role="edit"]'), null);
  assert.equal($(el3, '.recipe [data-role="delete"]'), null);
});

test("recipes: period from the settings, changeable and can be switched off", async () => {
  assert.deepEqual(mod.recipeServiceData("default"), {});
  assert.deepEqual(mod.recipeServiceData("7"), { days: 7 });
  assert.deepEqual(mod.recipeServiceData("all"), { all_containers: true });
  assert.deepEqual(mod.recipeServiceData("quatsch"), {});

  document.body.innerHTML = "";
  window.localStorage.clear();
  const hass = makeHass(DOSES);
  hass.recipeDays = 5;
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  const period = () => $(el, '[data-role="period"]');
  assert.equal(period().value, "default");
  assert.equal(period().options[0].textContent, "Standard: 5 Tage"); // 6.7 (#207)
  assert.equal(period().options[period().options.length - 1].textContent, "Alles, egal wann es abläuft");

  const calls = () => hass.wsCalls.filter((m) => m.type === "call_service").map((m) => m.service_data);
  $(el, '[data-role="generate"]').click();
  await flush();
  assert.match($(el, "main .note").textContent, /nächsten 5 Tagen/);

  period().value = "14";
  period().dispatchEvent(new Event("change"));
  $(el, '[data-role="generate"]').click();
  await flush();
  assert.match($(el, "main .note").textContent, /nächsten 14 Tagen/);

  period().value = "all";
  period().dispatchEvent(new Event("change"));
  $(el, '[data-role="generate"]').click();
  await flush();
  assert.equal($(el, "main .note").textContent, "Keine befüllte Dose gefunden.");
  assert.deepEqual(calls(), [{}, { days: 14 }, { all_containers: true }]);

  // the choice survives a reload
  document.body.innerHTML = "";
  const el2 = mount(makeHass(DOSES));
  await flush();
  await go(el2, "recipes");
  assert.equal($(el2, '[data-role="period"]').value, "all");
  window.localStorage.clear();
});

test(`"Expiring soon" follows the setting in the new dashboard too`, () => {
  assert.equal(isSoon({ content: "Suppe", days: 5, soon: 3 }), false);
  assert.equal(isSoon({ content: "Suppe", days: 5, soon: 7 }), true);
  assert.equal(isSoon({ content: "Suppe", days: 5 }), false); // without a value: 3 days
  assert.equal(isSoon({ content: "", days: 1, soon: 7 }), false);
});

test("reload: properties HA sets before the module is loaded are taken over", async () => {
  document.body.innerHTML = "";
  // element exists before the class is registered (like on a reload in HA)
  const el = document.createElement("larder-exp-late");
  el.narrow = true;
  el.hass = makeHass(DOSES);
  document.body.appendChild(el);
  customElements.define("larder-exp-late", class extends customElements.get("larder-dashboard") {});
  await flush();
  assert.equal(el.hasAttribute("narrow"), true);
  assert.match($(el, "main").textContent, /Hallo Yan/);
  assert.ok($(el, 'nav button[data-view="containers"]'));
});

test("recipe from a photo: upload, check the draft and save as a photo recipe", async () => {
  globalThis.File = dom.window.File;
  globalThis.FormData = dom.window.FormData;
  document.body.innerHTML = "";
  const hass = makeHass(DOSES);
  const uploads = [];
  let answer = {
    ok: true,
    body: { recipe: { title: "Omas Apfelkuchen", minutes: 75, ingredients: ["500 g Äpfel"], steps: ["Backen."], source: "photo" } },
  };
  hass.fetchWithAuth = async (url, init) => {
    uploads.push({ url, files: init.body.getAll("file").map((f) => f.type) });
    return { ok: answer.ok, json: async () => answer.body };
  };
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  assert.ok($(el, '[data-role="photo"]'));

  const file = new File(["%PDF"], "rezept.pdf", { type: "application/pdf" });
  await el.readRecipePhotos([file]);
  await flush();
  assert.deepEqual(uploads, [{ url: "/api/larder/recipe_photo", files: ["application/pdf"] }]);
  assert.equal($(el, ".overlay").hidden, false);
  assert.equal($(el, "form.dialog h2").textContent, "Rezept aus Foto prüfen");
  assert.equal($(el, '[data-f="title"]').value, "Omas Apfelkuchen");
  assert.equal($(el, '[data-f="ingredients"]').value, "500 g Äpfel");
  $(el, "form.dialog").dispatchEvent(new Event("submit", { cancelable: true }));
  await flush();
  const save = hass.wsCalls.find((m) => m.type === `${D}/recipe_save`);
  assert.equal(save.source, "photo");
  assert.equal(save.recipe_id, undefined);
  assert.equal(save.minutes, 75);

  // AI errors appear on the page
  answer = { ok: false, body: { error: "recipe_photo_none", message: "Auf dem Foto wurde kein Rezept gefunden." } };
  await el.readRecipePhotos([file]);
  await flush();
  assert.equal($(el, "main .error").textContent, "Auf dem Foto wurde kein Rezept gefunden.");

  // too many photos
  await el.readRecipePhotos([file, file, file, file, file]);
  await flush();
  assert.equal($(el, "main .error").textContent, "Höchstens 4 Fotos auf einmal.");

  // without AI no button
  document.body.innerHTML = "";
  const noAi = makeHass(DOSES, { ai: false });
  noAi.fetchWithAuth = hass.fetchWithAuth;
  const el2 = mount(noAi);
  await flush();
  await go(el2, "recipes");
  assert.equal($(el2, '[data-role="photo"]'), null);
});

test("selection: tap containers, fill empty ones together, filled ones for recipe ideas", async () => {
  document.body.innerHTML = "";
  const hass = makeHass([...DOSES, { id: "d6", name: "Dose 6", area: "cellar" }]);
  hass.suggestions = [{ title: "Lachs-Risotto", uses: ["Lachs", "Reis"], steps: [] }];
  const el = mount(hass);
  await flush();
  await go(el, "containers");
  $(el, '[data-role="select"]').click();
  await flush();
  assert.equal($(el, ".selbar .count").textContent, "Tippe Dosen an, um sie auszuwählen.");
  const tile = (id) => $(el, `main .tile[data-id="${id}"]`);
  for (const id of ["d1", "d4", "d5", "d6"]) tile(id).click();
  await flush();
  assert.equal($(el, ".selbar .count").textContent, "4 ausgewählt");
  assert.ok(tile("d1").classList.contains("selected"));
  assert.equal($(el, ".overlay").hidden, true); // tapping opens nothing in selection mode

  // fill: only the empty ones (d5, d6) in the dialog of the classic view
  let opened = null;
  el._classic.openFillDialog = (ids) => (opened = ids);
  assert.equal($(el, '[data-role="fill-selected"]').textContent, "Befüllen (2)");
  $(el, '[data-role="fill-selected"]').click();
  assert.deepEqual([...opened].sort(), ["d5", "d6"]);

  // recipe ideas from the filled ones (d1, d4)
  $(el, '[data-role="recipes-selected"]').click();
  await flush();
  await flush();
  assert.equal($(el, "h1").textContent, "Rezepte");
  const call = hass.wsCalls.find((m) => m.type === "call_service");
  assert.deepEqual([...call.service_data.containers].sort(), ["d1", "d4"]);
  assert.equal($$(el, "main h2")[0].textContent, "Vorschläge aus 2 gewählten Dosen");

  // selection mode ends after filling
  await go(el, "containers");
  $(el, '[data-role="select"]').click();
  tile("d6").click();
  await flush();
  el._classic.dispatchEvent(new CustomEvent("larder-filled", { detail: { deviceIds: ["d6"] } }));
  await flush();
  assert.equal($(el, ".selbar"), null);
});

test("single scan (📷): opens known containers, adds unknown Zwilling codes", async () => {
  document.body.innerHTML = "";
  const hass = makeHass(DOSES);
  const sent = [];
  const reported = [];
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
  const ZW = "zwilling://zwillingapp/food-storage/in/?tc=42ML30&s=m&cc=NEU1";
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/resolve_code`) {
      if (msg.code === "cc=d2") return { valid: true, cc: "D2", device_id: "d2", name: "Dose 2" };
      if (msg.code === "cc=d5") return { valid: true, cc: "D5", device_id: "d5", name: "Dose 5" };
      if (msg.code === ZW) return { valid: true, cc: "NEU1", device_id: null };
      return { valid: false };
    }
    if (msg.type === `${D}/report_scan`) {
      reported.push(msg.cc);
      return {};
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  const added = [];
  const filled = [];
  el._classic.openAddDialog = (code) => added.push(code);
  el._classic.openFillDialog = (id) => filled.push(id);

  // 5.0: one scan button in the header on every page (6.7, #193: no second one on the start page)
  assert.equal($(el, '.quick [data-role="quick-scan"]'), null);
  assert.equal($(el, "#scan").hidden, false);
  $(el, '[data-role="scan-one"]').click();
  assert.equal(sent[0].type, "bar_code/scan");
  assert.equal(sent[0].payload.title, "Dose scannen");
  assert.notEqual(external._commandHandler, original);

  // no Larder code: scanner stays open
  external._commandHandler({ command: "bar_code/scan_result", payload: { rawValue: "Hallo", format: "qr_code" } });
  await flush();
  await flush();
  assert.equal(sent[sent.length - 1].type, "bar_code/notify");
  assert.notEqual(external._commandHandler, original);

  // known, filled container: detail view
  external._commandHandler({ command: "bar_code/scan_result", payload: { rawValue: "cc=d2", format: "qr_code" } });
  await flush();
  await flush();
  assert.equal(sent[sent.length - 1].type, "bar_code/close");
  assert.equal(external._commandHandler, original);
  assert.equal(el._detail, "d2");
  assert.deepEqual(reported, ["D2"]);

  // empty container: fill dialog
  await go(el, "containers");
  $(el, '[data-role="scan-one"]').click();
  external._commandHandler({ command: "bar_code/scan_result", payload: { rawValue: "cc=d5", format: "qr_code" } });
  await flush();
  await flush();
  assert.deepEqual(filled, ["d5"]);

  // unknown Zwilling code: add with the whole code
  $(el, '[data-role="scan-one"]').click();
  external._commandHandler({ command: "bar_code/scan_result", payload: { rawValue: ZW, format: "qr_code" } });
  await flush();
  await flush();
  assert.deepEqual(added, [ZW]);

  // cancel gives the app's receiver back
  $(el, '[data-role="scan-one"]').click();
  external._commandHandler({ command: "bar_code/aborted", payload: { reason: "canceled" } });
  assert.equal(external._commandHandler, original);
  assert.equal(el._single, null);
});

test("single scan: no button without the app's scanner", async () => {
  document.body.innerHTML = "";
  const el = mount(makeHass(DOSES));
  await flush();
  assert.equal($(el, "#scan").hidden, true);
  assert.equal($(el, '[data-role="quick-scan"]'), null);
  await go(el, "containers");
  assert.equal($(el, "#scan").hidden, true);
});

test("export and import: signed downloads and importing the estimates", async () => {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  const imports = [];
  hass.callWS = async (msg) => {
    if (msg.type === "auth/sign_path") return { path: `${msg.path}?authSig=x` };
    if (msg.type === `${D}/estimates_import`) {
      imports.push(msg);
      if (!msg.data.entries) throw new Error("invalid");
      return { added: 2, updated: 1, kept: 1, skipped: 0, entries: [] };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await go(el, "more");
  $(el, '[data-role="menu-data"]').click();
  await flush();
  await flush();
  const form = $(el, "form.dialog");
  assert.equal($(el, '[data-role="export-inventory"]').getAttribute("href"), "/api/larder/export/containers.csv?authSig=x");
  assert.equal($(el, '[data-role="export-estimates"]').getAttribute("href"), "/api/larder/export/estimates.json?authSig=x");

  const file = form.querySelector('[data-f="file"]');
  const pickFile = (text) => {
    Object.defineProperty(file, "files", { configurable: true, value: [{ text: async () => text }] });
    file.dispatchEvent(new Event("change"));
  };
  form.querySelector('[data-f="replace"]').checked = true;
  pickFile(JSON.stringify({ domain: "larder", entries: [{ content: "Lachs", area: "Küche", days: 2 }] }));
  await flush();
  await flush();
  assert.equal(imports[0].replace, true);
  assert.equal($(el, '[data-role="import-status"]').textContent, "Eingelesen: 2 neu, 1 aktualisiert, 1 eigene behalten.");
  pickFile("kein json");
  await flush();
  await flush();
  assert.equal(form.querySelector(".error").textContent, "Das ist keine Datei mit Larder-Schätzungen.");
});

test("statistics: via the menu, change the period, empty history", async () => {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  const asked = [];
  const STATS = {
    emptied: 3, eaten: 2, thrown: 1, unknown: 0, waste_percent: 33, avg_days_stored: 4.5,
    top_thrown: [{ content: "Käse", count: 1 }], top_eaten: [{ content: "Lachs", count: 2 }], thrown_by_area: [{ area: "Küche", count: 1 }],
    months: [{ month: "2026-10", eaten: 1, thrown: 1 }, { month: "2026-11", eaten: 1, thrown: 0 }],
    containers: { total: 5, filled: 4, empty: 1, expired: 1, soon: 1, undated: 0 },
  };
  let empty = false;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/statistics`) {
      asked.push(msg);
      return empty ? { ...STATS, emptied: 0, eaten: 0, thrown: 0, top_thrown: [], top_eaten: [], thrown_by_area: [] } : STATS;
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await go(el, "more");
  $(el, '[data-role="menu-stats"]').click();
  await flush();
  await flush();
  assert.equal($(el, "h1").textContent, "Statistik");
  assert.deepEqual(asked[0], { type: `${D}/statistics`, days: 90 });
  const text = $(el, "main").textContent;
  assert.match(text, /33 % weggeworfen/);
  assert.match(text, /Ø 4,5 Tage gelagert/);
  assert.equal($(el, '[data-role="top-thrown"] li .name').textContent, "Käse");
  assert.equal($$(el, ".months .month").length, 2);
  // period "All": without days
  const period = $(el, "main .bar select");
  period.value = "all";
  period.dispatchEvent(new Event("change"));
  await flush();
  await flush();
  assert.deepEqual(asked[1], { type: `${D}/statistics` });
  // no history: hint, stock anyway
  empty = true;
  period.value = "30";
  $(el, "main .bar select").dispatchEvent(new Event("change"));
  await flush();
  await flush();
  assert.match($(el, "main").textContent, /Noch kein Verlauf/);
  assert.match($(el, "main").textContent, /Jetzt im Vorrat/);
});

test("weekly plan: schedule a recipe, start page shows the plan and thawing", async () => {
  document.body.innerHTML = "";
  const hass = makeHass(DOSES, { recipes: [{ id: "r1", title: "Lachs-Pasta", ingredients: ["Lachs", "Nudeln"], steps: [], source: "manual", created: "1" }] });
  const base = hass.callWS;
  const sent = [];
  const iso = (n) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  let plans = { plans: [], thaw: [] };
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/plan_list`) return plans;
    if ([`${D}/plan_add`, `${D}/plan_delete`, `${D}/thawed`, `${D}/plan_cooked`, `${D}/plan_shopping`].includes(msg.type)) {
      sent.push(msg);
      return {};
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  await flush();
  $(el, '.recipe[data-id="r1"] h3').click();
  await flush();
  $(el, '.recipe[data-id="r1"] [data-role="plan"]').click();
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector('[data-f="title"]').value, "Lachs-Pasta");
  assert.equal(form.querySelector('[data-f="date"]').value, iso(1));
  const checked = [...form.querySelectorAll('[data-role="plan-containers"] input')].filter((b) => b.checked).map((b) => b.value);
  assert.deepEqual(checked, ["d1"]); // salmon from the ingredients
  form.querySelector("button.submit").click();
  await flush();
  await flush();
  assert.deepEqual(sent[0], { type: `${D}/plan_add`, date: iso(1), title: "Lachs-Pasta", device_ids: ["d1"], ingredients: ["Lachs", "Nudeln"], recipe_id: "r1", meal: "Abend" });

  plans = {
    plans: [{ id: "p1", date: iso(1), title: "Lachs-Pasta", missing: ["Nudeln"], containers: [{ device_id: "d1", name: "Dose 1", content: "Lachs", frozen: true, thawed: false }] }],
    thaw: [{ cc: "D1", device_id: "d1", name: "Dose 1", content: "Lachs", plan: "Lachs-Pasta", date: iso(1), days_until: 1 }],
  };
  await go(el, "start");
  await flush();
  await flush();
  assert.match($(el, ".stat.thaw").textContent, /Lachs \(Dose 1\) für Lachs-Pasta/);
  assert.match($(el, ".stat.planned").textContent, /Morgen.*Lachs-Pasta.*Lachs 🧊/);
  $(el, '[data-role="thawed"]').click();
  await flush();
  assert.deepEqual(sent[1], { type: `${D}/thawed`, device_ids: ["d1"] });
  await go(el, "recipes");
  await flush();
  await flush();
  // 5.5: the next days stay in Recipes, the whole plan (with ✕) is under Week
  assert.ok($(el, '[data-role="planned-next"]'));
  assert.equal($(el, '[data-role="plan-delete"]'), null);
  $(el, '[data-role="recipe-tabs"] [data-tab="week"]').click();
  await flush();
  await flush();
  $(el, '[data-role="plan-shopping"]').click();
  await flush();
  assert.deepEqual(sent[2], { type: `${D}/plan_shopping`, plan_id: "p1" });
  $(el, '[data-role="plan-cooked"]').click();
  await flush();
  assert.deepEqual(sent[3], { type: `${D}/plan_cooked`, plan_id: "p1" });
  await flush();
  $(el, '[data-role="plan-delete"]').click();
  await flush();
  assert.deepEqual(sent[4], { type: `${D}/plan_delete`, plan_id: "p1" });
});

test("compartment: in tile and list, searchable, sorted by area", async () => {
  document.body.innerHTML = "";
  const hass = makeHass(DOSES);
  for (const [id, value] of [["d1", "Schublade 2"], ["d2", "Schublade 1"]]) {
    const eid = `text.${id}_fach`;
    hass.entities[eid] = { entity_id: eid, device_id: id, platform: D, translation_key: "compartment" };
    hass.states[eid] = { entity_id: eid, state: value, attributes: {} };
  }
  const el = mount(hass);
  await flush();
  await go(el, "containers");
  const tile = $(el, 'main .tile[data-id="d1"]');
  // 6.7 (#204): the compartment marked on a line of its own
  assert.equal(tile.querySelector(".sub").textContent, "Dose 1");
  assert.equal(tile.querySelector(".sub.place").textContent, "📍 Schublade 2");
  assert.equal(tile.title, "Lachs"); // 6.7 (#203): the full name as tooltip
  const search = $(el, '[data-role="search"]');
  search.value = "schublade 1";
  search.dispatchEvent(new Event("input"));
  await flush();
  assert.deepEqual(names(el), ["Gouda"]);
  search.value = "";
  search.dispatchEvent(new Event("input"));
  el._opts.sort = "area";
  el._opts.mode = "list";
  el._sig = "";
  el._update();
  await flush();
  const subs = $$(el, "main .row .sub").map((n) => n.textContent);
  assert.ok(subs.indexOf("Dose 2 · 📍 Küche · Schublade 1") < subs.indexOf("Dose 1 · 📍 Küche · Schublade 2"));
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
  const emptied = [];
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
  const sent = [];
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

const { buildItems, itemTexts } = await import("../../custom_components/larder/frontend/larder-dashboard-items.js");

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
  assert.deepEqual([...rows[1].querySelectorAll(".codeactions button")].map((b) => b.textContent), ["Verbraucht", "Weggeworfen", "Anbrechen", "Umräumen", "Details"]);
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
    if (msg.type === `${D}/empty`) {
      hass.wsCalls.push(msg);
      return {};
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
  assert.equal(row("d3").querySelector('[data-role="take-elsewhere"]'), null);
  assert.ok(row("p1").querySelector('[data-role="take-elsewhere"]'));
  // Anzahl korrigieren
  const count = row("p1").querySelector('[data-role="take-count"]');
  assert.equal(count.value, "4");
  count.value = "3";
  count.dispatchEvent(new dom.window.Event("change"));
  await flush();
  assert.deepEqual(hass.calls.at(-1), { domain: "number", service: "set_value", data: { entity_id: "number.p1_portionen", value: 3 } });
  assert.ok(row("p1").classList.contains("changed"));
  // tick off by scanning (container 4 = rice); container 1 does not belong here
  await el.stocktakeScan("QR-D4");
  assert.ok(row("d4").classList.contains("ok"));
  await el.stocktakeScan("QR-D1");
  assert.match($(el, ".notice").textContent, /Lachs gehört nicht in dieses Fach/);
  // austragen
  row("d3").querySelector('[data-role="take-gone"]').click();
  row("d3").querySelector('[data-role="take-thrown"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/empty`), { type: `${D}/empty`, device_id: "d3", outcome: "thrown" });
  assert.ok(row("d3").classList.contains("gone"));
  assert.match($(el, "main p.count").textContent, /3 von 3 geprüft/);
  $(el, '[data-role="take-finish"]').click();
  assert.match($(el, "form.dialog").textContent, /2 bestätigt \(1 korrigiert\), 1 ausgetragen, 0 verschoben, 0 nicht geprüft/);
});

// ---------- Block 15: consumption and costs ----------

const { spanText, money } = await import("../../custom_components/larder/frontend/larder-dashboard-items.js");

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
  assert.deepEqual([...form.querySelectorAll(".placelist .name")].map((n) => n.textContent.replace(/^\S+ /, "")), ["Chili", "Reis", "Tomaten · 3"]);
  // pack: −1
  form.querySelector('.coderow[data-id="p1"] [data-role="place-take"]').click();
  // 5.0: used up or thrown away
  assert.ok(form.querySelector('.coderow[data-id="p1"] [data-role="place-take-thrown"]'));
  form.querySelector('.coderow[data-id="p1"] [data-role="place-take-used"]').click();
  await flush();
  assert.ok(hass.wsCalls.some((m) => m.type === `${D}/pack_take` && m.device_id === "p1" && m.outcome === "eaten"));
  // container: open instead of −1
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

const cook = await import("../../custom_components/larder/frontend/larder-dashboard-cook.js");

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

function householdHass() {
  const hass = makeHass([
    ...DOSES,
    { id: "h1", name: "Artikel 1", area: "cellar", content: "Klopapier", days: null, category: "hh_paper" },
  ]);
  hass.states["text.h1_inhalt"].attributes.kind = "household";
  hass.areas = {
    ...AREAS,
    bath: { area_id: "bath", name: "Bad", labels: ["l_hh", "l"] },
    fridge: { area_id: "fridge", name: "Kühlschrank", labels: ["l_food", "l"] },
  };
  hass.areas.kitchen = { ...AREAS.kitchen, labels: ["l"] };
  hass.areas.cellar = { ...AREAS.cellar, labels: ["l"] };
  const base = hass.callWS;
  hass.scopes = { bath: "household", fridge: "food", kitchen: "both", cellar: "both" };
  hass.plan = {};
  hass.callWS = async (msg) => {
    if (msg.type === "config/label_registry/list") {
      return [{ label_id: "l", name: "Larder" }, { label_id: "l_hh", name: "Larder: Haushalt" }, { label_id: "l_food", name: "Larder: Lebensmittel" }];
    }
    if (msg.type === `${D}/area_scopes`) return { scopes: hass.scopes, plan: hass.plan };
    if (msg.type === `${D}/area_scope_set`) {
      hass.wsCalls.push(msg);
      hass.scopes = { ...hass.scopes, [msg.area_id]: msg.scope };
      return {};
    }
    if (msg.type === `${D}/area_scopes_auto`) {
      hass.wsCalls.push(msg);
      hass.plan = {};
      return {};
    }
    if (msg.type === `${D}/create_items`) {
      hass.wsCalls.push(msg);
      return { items: msg.items.map((_, i) => ({ device_id: `n${i}`, cc: `HA-${i}`, name: `Artikel ${i + 2}` })) };
    }
    if (msg.type === "config/area_registry/update") {
      hass.wsCalls.push(msg);
      return {};
    }
    return base(msg);
  };
  return hass;
}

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
  hass.states["todo.drogerie"] = { entity_id: "todo.drogerie", state: "0", attributes: { friendly_name: "Drogerie" } };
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
  const sent = [];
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
  assert.deepEqual([...form.querySelectorAll(".putrow.unknown")].map((n) => n.textContent), ["Senf 2×", "Zahnpasta"]);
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
  assert.deepEqual(plan.items, [{ name: "Senf", kind: null, product_type: "food" }, { name: "Zahnpasta", kind: null, product_type: "beauty" }]);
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
  assert.equal(item.textContent, "🛟 Notvorrat");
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
  const heads = $$(el, "main h2.section").map((h) => h.textContent);
  assert.ok(heads.includes("🎟️ Gutscheine"));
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
  assert.match($(el, 'main .tile[data-id="p1"]').textContent, /🫙 offen seit 12\.11\./);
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
  assert.equal(form.querySelector("h2").textContent, "In Dose umfüllen");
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
  assert.match(lines[0].textContent, /seit 2 Tagen offen/);
  assert.match(lines[1].textContent, /seit 7 Wochen offen/);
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
    ["larder-dashboard-care.js", "careTexts"],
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
    ["larder-dashboard-simple.js", "simpleTexts"],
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

const { changedRow, incomplete, parsePrice } = await import("../../custom_components/larder/frontend/larder-dashboard-putaway.js");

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
  assert.equal(milk.querySelector('[data-f="pa-date"]').value, "2026-12-04");
  assert.ok(milk.querySelector('[data-f="pa-date"]').classList.contains("suggested"));
  assert.match(milk.textContent, /Wie beim letzten Kauf: 9 Tage/);
  assert.equal(form.querySelector('.putedit[data-id="h1"] [data-f="pa-date"]'), null); // household: no date
  milk.querySelector('[data-f="pa-price"]').value = "1,19";
  form.querySelector('.putedit[data-id="h1"] [data-f="pa-compartment"]').value = "Regal";
  form.querySelector('[data-role="putaway-save"]').click();
  await flush();
  await flush();
  assert.deepEqual(hass.wsCalls.at(-1).rows, [
    { device_id: "p1", added: 2, price: 1.19, best_before: "2026-12-04" },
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
  assert.deepEqual(hass.wsCalls.at(-1), { type: `${D}/cook_done`, device_ids: ["d1"], recipe_id: "r1" });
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
  const calls = [];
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
  const calls = [];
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
  const calls = [];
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
  assert.deepEqual([...$(el, "form.dialog").querySelectorAll(".moreitem")].map((b) => b.dataset.role), ["shop-order", "shop-recurring", "shop-templates", "shop-reload"]);
  el._closeDialog();
  const { TEXTS } = await import("../../custom_components/larder/frontend/larder-dashboard-strings.js");
  assert.equal(TEXTS.de.startAreasFound(8), "8 Bereiche gefunden – fertig, ändern geht jederzeit.");
  assert.equal(TEXTS.de.aiBoxTitle, "✨ KI-Ideen aus deinen Resten");
});

test("6.9.1 (#240): move entries without filling – selection and the fill dialog", async () => {
  const hass = makeHass(DOSES);
  hass.entities["text.d1_fach"] = { entity_id: "text.d1_fach", device_id: "d1", platform: D, translation_key: "compartment" };
  hass.states["text.d1_fach"] = { entity_id: "text.d1_fach", state: "Schublade 2", attributes: {} };
  const calls = [];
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
  assert.deepEqual([...$$(el, '[data-role="shop-chips"] .chip')].map((c) => c.dataset.name), ["Butter"]);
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
  const sent = [];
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
  assert.deepEqual([...recipe().querySelectorAll("li")].map((li) => li.textContent.replace("✓ ", "")), ["375 g Hackfleisch", "1.5 Eier"]);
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
  const sent = [];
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

const { journalLine, journalWhen, journalTexts } = await import("../../custom_components/larder/frontend/larder-dashboard-journal.js");
const { piecesOfPackage } = await import("../../custom_components/larder/frontend/larder-dashboard-items.js");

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
  hass.fetchWithAuth = async (url) => {
    assert.equal(url, "/api/larder/shopping_photo");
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
  const calls = [];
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

const { shortDay } = await import("../../custom_components/larder/frontend/larder-dashboard-putaway.js");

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
