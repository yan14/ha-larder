// Block 136 (7.51, #505): core temperature, baking tins, own substitutes, copies and earlier versions
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, DOSES, dom, flush, go, makeHass, mount } from "./dashboard-setup.mjs";
import { tinFactor } from "../../custom_components/larder/frontend/larder-dashboard-variants.js";

const settle = async (n = 8) => {
  for (let i = 0; i < n; i += 1) await flush();
};
const WHOLE = [{ level: "pink", c: 63, rest: 3, source: "USDA" }, { level: "done", c: 70, hold: 2, source: "BfR" }];
const TABLE = { kinds: [{ kind: "poultry", levels: [{ level: "safe", c: 74, source: "USDA" }] }, { kind: "beef", levels: WHOLE }], sources: [{ name: "BfR", url: "https://www.bfr.bund.de/" }] };
const RECIPES = [
  { id: "r1", title: "Käsekuchen", ingredients: ["500 g Quark", "200 ml Sahne"], steps: ["Backen"], created: "2", servings: 12, tin: { shape: "round", a: 26 }, versions: 2 },
  { id: "r2", title: "Roastbeef", ingredients: ["1 kg Roastbeef"], steps: ["Im Ofen bis 56 °C Kerntemperatur garen", "Ruhen"], created: "1" },
  { id: "r3", title: "Salat", ingredients: ["1 Gurke"], steps: ["Schneiden"], created: "0" },
];
const session = (id, over = {}) => {
  const r = RECIPES.find((x) => x.id === id);
  const steps = r.steps.map((text, i) => ({ text, timers: [], ingredients: [], ...(id === "r2" && i === 0 ? { core: { kind: "beef", recipe: 56, below: 63, levels: WHOLE } } : {}) }));
  return { id: `d-${id}`, recipe_id: id, title: r.title, lines: r.ingredients, parts: r.ingredients.map((line) => ({ line })), steps, step: 0, timers: [], started: Date.now() / 1000, ...(id === "r2" ? { core_kind: "beef" } : {}), ...over };
};
const probe = (over = {}) => ({ session: "d-r2", dish: "Roastbeef", entity_id: "sensor.meat", name: "Fleisch", target: 56, now: 50, to_go: 6, ...over });

function kitchen(answers = {}, { admin = true, unit = "°C" } = {}) {
  dom.window.localStorage.clear();
  document.body.innerHTML = "";
  const hass = makeHass(DOSES, { recipes: RECIPES });
  hass.user = { ...hass.user, is_admin: admin };
  hass.config = { ...(hass.config || {}), unit_system: { temperature: unit } };
  hass.states = {
    ...hass.states,
    "sensor.aussen": { entity_id: "sensor.aussen", state: "8", attributes: { friendly_name: "Außen", unit_of_measurement: "°C" } },
    "sensor.meat": { entity_id: "sensor.meat", state: "50", attributes: { friendly_name: "Fleisch", unit_of_measurement: "°C" } },
    "sensor.hum": { entity_id: "sensor.hum", state: "50", attributes: { friendly_name: "Feuchte", unit_of_measurement: "%" } },
  };
  const base = hass.callWS;
  const sent = [];
  hass.callWS = async (msg) => {
    const what = msg.type.replace("larder/", "");
    if (/^cooking_|^recipe_(info|copy|versions|restore)|^substitute|^cook_/.test(what)) sent.push(msg);
    if (what in answers) return answers[what](msg);
    if (what === "recipes") return { recipes: RECIPES, cookbooks: [], substitutes: [{ id: "s1", for: "Sahne", use: ["Hafersahne"] }, { id: "s2", for: "Ei", use: ["Apfelmus"], recipe_id: "r3" }] };
    if (what === "core_temperatures") return TABLE;
    if (what === "cooking_start") return session(msg.recipe_id, msg.scale ? { scale: msg.scale, tin: msg.tin } : {});
    if (what === "recipe_info") return { servings: 12, for: msg.servings || 12, factor: msg.scale || 1, lines: [`Faktor ${msg.scale || 1}`], parts: [{ line: `Faktor ${msg.scale || 1}` }], steps: [] };
    return base(msg);
  };
  return { hass, sent };
}
async function open(el, id) {
  await go(el, "recipes");
  await settle();
  if (!$(el, `main .recipe[data-id="${id}"] [data-role="cook-mode"]`)) $(el, `main .recipe[data-id="${id}"] h3`).click();
  await settle();
  return (role) => $(el, `main .recipe[data-id="${id}"] [data-role="${role}"]`);
}
const submit = async (el) => {
  $(el, "form.dialog").dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await settle();
};

test("core temperature at the step: recipe first, safe values, a warning below them", async () => {
  const { hass } = kitchen();
  const el = mount(hass);
  await settle();
  (await open(el, "r2"))("cook-mode").click();
  await settle();
  const box = $(el, '[data-role="cook-core-box"]');
  assert.match(box.textContent, /Rind, Kalb/);
  assert.match(box.textContent, /Laut Rezept: 56 °C/);
  assert.match(box.textContent, /rosa 63 °C, dann 3 Min\. ruhen \(USDA\)/);
  assert.match(box.textContent, /durch 70 °C, 2 Min\. halten \(BfR\)/);
  assert.match($(el, '[data-role="cook-core-below"]').textContent, /63 °C/);
  assert.match(box.textContent, /keine Garantie/);
  el.hideCooking();
  // a salad has the button, too (7.62, #516), but as a quiet line below the own timer
  el._setCooking(session("r3"));
  el.showCooking();
  assert.ok($(el, '[data-role="cook-core"]').classList.contains("link"));
  assert.ok($(el, ".cookown").compareDocumentPosition($(el, '[data-role="cook-core"]')) & 4);
  el.hideCooking();
});

test("a thermometer: chosen, shown with degrees to go, rings once, lost and quiet are said", async () => {
  const { hass, sent } = kitchen({ cooking_probe: (m) => session("r2", m.entity_id ? { probes: [probe({ target: m.target })] } : {}) });
  const el = mount(hass);
  await settle();
  (await open(el, "r2"))("cook-mode").click();
  await settle();
  $(el, '[data-role="cook-core"]').click();
  await settle();
  const select = $(el, '[data-f="core-sensor"]');
  assert.deepEqual([...select.options].map((o) => o.value).slice(0, 2), ["", "sensor.meat"]); // the meat thermometer before the garden
  assert.equal([...select.options].some((o) => o.value === "sensor.hum"), false);
  assert.equal($(el, '[data-f="core-target"]').value, "56");
  assert.equal($(el, '[data-role="core-table"] .active .name').textContent, "Rind, Kalb (am Stück)");
  $$(el, '[data-role="core-table"] .active [data-role="core-level"]')[1].click();
  assert.equal($(el, '[data-f="core-target"]').value, "70");
  select.value = "sensor.meat";
  $(el, '[data-f="core-target"]').value = "20";
  await submit(el);
  assert.match($(el, "form.dialog .error").textContent, /30 und 100/);
  $(el, '[data-f="core-target"]').value = "56";
  await submit(el);
  assert.deepEqual(sent.at(-1), { type: "larder/cooking_probe", entity_id: "sensor.meat", target: 56, session: "d-r2" });
  const chips = () => $(el, '[data-role="cook-probes"]').textContent;
  assert.match(chips(), /50 °C → 56 °C · noch 6 °C/);
  let rings = 0;
  el._ring = () => (rings += 1);
  const next = $(el, '[data-role="cook-core-box"]');
  el._setCooking(session("r2", { started: el._cooking.started, probes: [probe({ now: 55, to_go: 1, quiet: 20 })] }));
  assert.match(chips(), /noch 1 °C.*seit 20 Min\./);
  assert.equal($(el, '[data-role="cook-core-box"]'), next); // the rest of the page was not drawn again
  for (const now of [56, 57]) el._setCooking(session("r2", { started: el._cooking.started, probes: [probe({ now, to_go: 0, reached: true })] }));
  assert.match(chips(), /57 °C · erreicht/);
  assert.equal(rings, 1);
  el._setCooking(session("r2", { started: el._cooking.started, probes: [probe({ now: undefined, lost: true })] }));
  assert.match(chips(), /meldet sich nicht/);
  $(el, '[data-role="cook-probe-remove"]').click();
  await settle();
  assert.deepEqual(sent.at(-1), { type: "larder/cooking_probe", entity_id: null, session: "d-r2" });
  assert.equal(chips(), "");
  el.hideCooking();
});

test("Fahrenheit: shown and entered in the unit of the household, sent in °C", async () => {
  const { hass, sent } = kitchen({ cooking_probe: (m) => session("r2", { probes: [probe({ target: m.target })] }) }, { unit: "°F" });
  const el = mount(hass);
  await settle();
  (await open(el, "r2"))("cook-mode").click();
  await settle();
  assert.match($(el, '[data-role="cook-core-box"]').textContent, /145 °F/);
  $(el, '[data-role="cook-core"]').click();
  await settle();
  assert.equal($(el, '[data-f="core-target"]').value, "133");
  $(el, '[data-f="core-sensor"]').value = "sensor.meat";
  await submit(el);
  assert.equal(sent.at(-1).target, 56.1);
  assert.match($(el, '[data-role="cook-probes"]').textContent, /122 °F → 133 °F · noch 11 °F/);
  el.hideCooking();
});

test("another baking tin: factor by area or volume, used everywhere", async () => {
  assert.equal(tinFactor({ shape: "round", a: 26 }, { shape: "round", a: 18 }), 0.48);
  assert.equal(tinFactor({ shape: "square", a: 20 }, { shape: "rect", a: 40, b: 20 }), 2);
  assert.equal(tinFactor({ shape: "round", a: 20, h: 5 }, { shape: "round", a: 20, h: 10 }), 2);
  assert.equal(tinFactor({ shape: "round", a: 20, h: 5 }, { shape: "round", a: 20 }), 1); // one height says nothing
  const { hass, sent } = kitchen({ cook_check: () => ({ ingredients: [], for: 6 }) });
  const el = mount(hass);
  await settle();
  const role = await open(el, "r1");
  role("recipe-tin-open").click();
  assert.equal($(el, '[data-f="tin-from-a"]').value, "26");
  $(el, '[data-f="tin-to-a"]').value = "2";
  await submit(el);
  assert.match($(el, "form.dialog .error").textContent, /5 und 60/);
  $(el, '[data-f="tin-to-a"]').value = "18";
  $(el, '[data-f="tin-to-a"]').dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  assert.equal($(el, '[data-role="tin-result"]').textContent, "Zutaten × 0,48");
  assert.match($(el, "form.dialog").textContent, /Backzeit ändert sich/);
  await submit(el);
  assert.deepEqual(sent.filter((m) => m.type === "larder/recipe_info").at(-1), { type: "larder/recipe_info", recipe_id: "r1", scale: 0.48 });
  assert.match(role("recipe-tin").textContent, /⌀ 18 cm \(× 0,48\)/);
  assert.match($(el, 'main .recipe[data-id="r1"]').textContent, /Faktor 0\.48/);
  role("cook").click();
  await settle();
  assert.equal(sent.find((m) => m.type === "larder/cook_check").scale, 0.48);
  el._closeDialog();
  role("cook-mode").click();
  await settle();
  assert.deepEqual(sent.at(-1), { type: "larder/cooking_start", recipe_id: "r1", scale: 0.48, tin: "⌀ 18 cm" });
  assert.match($(el, '[data-role="cook-tin"]').textContent, /Backzeit/);
  el.hideCooking();
  await settle();
  role("tin-reset").click();
  await settle();
  assert.equal(role("recipe-tin"), null);
  // a salad has no tin
  assert.equal((await open(el, "r3"))("recipe-tin-open"), null);
});

test("own substitutes: listed, added, deleted; shown in the cooking mode", async () => {
  const { hass, sent } = kitchen({ substitute_save: (m) => ({ substitutes: m.use.length ? [{ id: "s1", for: "Sahne", use: ["Hafersahne"] }, { id: "s9", for: m.for, use: m.use, note: m.note, recipe_id: m.recipe_id }] : [] }) });
  const el = mount(hass);
  await settle();
  const role = await open(el, "r1");
  role("recipe-swap").click();
  const list = () => $(el, '[data-role="swap-list"]').textContent;
  assert.match(list(), /Sahne → Hafersahne/);
  assert.doesNotMatch(list(), /Apfelmus/); // belongs to another recipe
  $(el, '[data-f="swap-for"]').value = "Quark";
  await submit(el);
  assert.match($(el, "form.dialog .error").textContent, /beides/);
  $(el, '[data-f="swap-use"]').value = "Skyr, Frischkäse ";
  $(el, '[data-f="swap-note"]').value = "abtropfen";
  $(el, '[data-f="swap-only"]').checked = true;
  await submit(el);
  assert.deepEqual(sent.at(-1), { type: "larder/substitute_save", for: "Quark", use: ["Skyr", "Frischkäse"], note: "abtropfen", recipe_id: "r1" });
  assert.match(list(), /Quark → Skyr, Frischkäse \(abtropfen · nur hier\)/);
  $$(el, '[data-role="swap-delete"]')[0].click();
  await settle();
  assert.deepEqual(sent.at(-1), { type: "larder/substitute_save", substitute_id: "s1", for: "Sahne", use: [] });
  assert.match(list(), /Noch kein eigener Ersatz/);
  el._closeDialog();
  el._setCooking(session("r1", { swaps: { "200 ml Sahne": { use: "Hafersahne", there: true, note: "gleiche Menge" } } }));
  el.showCooking();
  assert.equal($(el, '[data-role="cook-swap"]').textContent, " ↔ Hafersahne ist da (gleiche Menge)");
  el.hideCooking();
});

test("copy and earlier versions; without admin rights only the tin", async () => {
  const { hass, sent } = kitchen({
    recipe_copy: (m) => ({ recipe: { ...RECIPES[0], id: "r9", title: m.title } }),
    recipe_versions: () => ({ versions: [{ id: "v1", until: "2026-12-01T10:00:00+01:00", by: "Yan", title: "Käsekuchen alt", ingredients: ["400 g Quark"], steps: ["<b>x</b>"] }] }),
    recipe_restore: () => ({ recipe: RECIPES[0] }),
  });
  const el = mount(hass);
  await settle();
  let role = await open(el, "r1");
  assert.match(role("recipe-versions").textContent, /\(2\)/);
  role("recipe-versions").click();
  await settle();
  const list = $(el, '[data-role="version-list"]');
  assert.match(list.textContent, /Käsekuchen alt – gültig bis .*2026.*Yan/);
  assert.equal(list.querySelector("b"), null); // text, not HTML
  $(el, '[data-role="version-restore"]').click();
  await settle();
  assert.deepEqual(sent.filter((m) => m.type === "larder/recipe_restore"), [{ type: "larder/recipe_restore", recipe_id: "r1", version: "v1" }]);
  role("recipe-copy").click();
  assert.equal($(el, '[data-f="copy-title"]').value, "Käsekuchen (Kopie)");
  await submit(el);
  assert.deepEqual(sent.find((m) => m.type === "larder/recipe_copy"), { type: "larder/recipe_copy", recipe_id: "r1", title: "Käsekuchen (Kopie)" });
  const guest = kitchen({}, { admin: false });
  const el2 = mount(guest.hass);
  await settle();
  role = await open(el2, "r1");
  assert.ok(role("recipe-tin-open"));
  for (const x of ["recipe-swap", "recipe-copy", "recipe-versions"]) assert.equal(role(x), null);
});
