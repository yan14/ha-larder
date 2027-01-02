// Dashboard tests, part 1 of 6 (shared setup: dashboard-setup.mjs).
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

test("sortRows: expiry date, name, area, category", () => {
  const hass = makeHass(DOSES);
  const rows = describeDevices(hass, collectDevices(hass));
  const ids = (sort) => sortRows(rows, sort, "de").map((r) => r.id);
  assert.deepEqual(ids("date"), ["d3", "d1", "d4", "d2", "d5"]);
  assert.deepEqual(ids("name"), ["d3", "d2", "d1", "d4", "d5"]); // Chili, Gouda, salmon, rice, empty last
  assert.deepEqual(ids("area"), ["d3", "d4", "d1", "d2", "d5"]); // cellar, kitchen, without area
  assert.deepEqual(ids("category"), ["d2", "d3", "d4", "d5", "d1"]); // dairy, dish, dry, empty, fish
});

test("Start: greeting, only containers expiring soon, help buttons", async () => {
  const el = mount(makeHass(DOSES));
  assert.equal($(el, "h1").textContent, "Larder");
  assert.equal($(el, ".hello").textContent, "Hallo Yan");
  assert.match($(el, ".lead").textContent, /bald weg/);
  assert.deepEqual(names(el), ["Chili", "Lachs", "Reis"]); // expired first, then by days left
  // 6.7 (#198): plain words
  assert.deepEqual($$(el, "main .tile .badge").map((b) => b.textContent), ["seit gestern abgelaufen", "morgen", "in 3 Tagen"]);
  assert.ok($(el, '[data-role="recipes"]'));
  assert.equal($$(el, "nav button").length, 5);
  assert.deepEqual($$(el, "nav button").map((b) => b.textContent), ["🏠Start", "🥫Vorrat", "🛒Einkaufen", "📖Rezepte", "⋯Mehr"]);
  // 5.0: quick actions at the top (put away for everyone; recipe idea with AI)
  assert.deepEqual($$(el, "main .quick button").map((b) => b.dataset.role), ["putaway", "take", "leftovers", "recipes"]);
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
  assert.deepEqual([...$(el, ".bar select").options].map((o) => o.textContent), ["Ablaufdatum / MHD", "Ort", "Ort und Fach", "Alphabetisch", "Kategorie"]);
  await pick("area");
  assert.deepEqual($$(el, "main h2").map((h) => h.textContent), ["Keller", "Küche", "Ohne Ort"]);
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
  assert.deepEqual($$(el, "main h2").map((h) => h.firstChild.textContent), ["Keller", "Küche · Fach 1", "Küche · Fach 2", "Ohne Ort"]);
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
  assert.deepEqual($$(el, 'section.more[data-section="setup"] button.moreitem').map((b) => b.dataset.role), ["menu-how", "menu-start-setup", "menu-quick", "menu-notify", "menu-voice", "menu-kitchen", "menu-places"]);
  await go(el, "containers");
  $$(el, "main .tile").find((t) => t.dataset.id === "d5").click();
  assert.equal(el._classic.getAttribute("only"), "d5");
});

test("Add opens the dialog of the normal dashboard", async () => {
  const el = mount(makeHass(DOSES));
  await go(el, "containers");
  $(el, '[data-role="add"]').click();
  $(el, '[data-role="add-container"]').click();
  assert.equal($(el, "form.dialog h2").textContent, "Neuer Behälter"); // 7.48 (#502): one dialog that also fills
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
  assert.deepEqual(names(el), ["Gefriertruhe", "Keller", "Küche", "Ohne Ort"]);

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
  assert.equal($(el, "h1").textContent, "Orte");
  assert.deepEqual(names(el), ["Keller", "Küche", "Ohne Ort"]);
  assert.deepEqual($$(el, "main .tile .sub").map((s) => s.textContent), ["2 Einträge", "2 Einträge", "1 Eintrag"]);
  assert.deepEqual($$(el, "main .tile .badge").map((s) => s.textContent), ["2 bald", "1 bald"]);

  $$(el, "main .tile")[1].click(); // kitchen
  await flush();
  assert.equal($(el, "h1").textContent, "Vorrat");
  assert.equal($(el, ".chip span").textContent, "Ort: Küche");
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
  $$(el, "main .tile").find((t) => t.querySelector(".name").textContent === "Ohne Ort").click();
  await flush();
  assert.equal($(el, ".chip span").textContent, "Ort: Ohne Ort");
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
  assert.equal($(el, "main .note").textContent, "Kein befüllter Behälter gefunden.");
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
  assert.equal($(el, ".selbar .count").textContent, "Tippe Behälter an, um sie auszuwählen.");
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
  assert.equal($$(el, "main h2")[0].textContent, "Vorschläge aus 2 gewählten Behältern");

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
  const sent = callLog();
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
  el.openVessel = ({ code }) => added.push(code);
  el._classic.openFillDialog = (id) => filled.push(id);

  // 5.0: one scan button in the header on every page (6.7, #193: no second one on the start page)
  assert.equal($(el, '.quick [data-role="quick-scan"]'), null);
  assert.equal($(el, "#scan").hidden, false);
  $(el, '[data-role="scan-one"]').click();
  assert.equal(sent[0].type, "bar_code/scan");
  assert.equal(sent[0].payload.title, "Behälter scannen");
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
  assert.equal(form.querySelector(".error").textContent, "Das ist keine Datei mit Haltbarkeiten aus Larder.");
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
  const sent = callLog();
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
