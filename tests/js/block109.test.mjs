// Block 109 (7.24): calories, rotating the emergency supply, pets.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { $, $$, D, DOSES, dom, flush, go, makeHass, mount } from "./dashboard-setup.mjs";

const py = readFileSync(new URL("../../custom_components/larder/pets.py", import.meta.url), "utf8");
const PATTERN = [...py.slice(py.indexOf("PATTERN = ("), py.indexOf("_RE =")).matchAll(/r"([^"]*)"/g)].map((m) => m[1]).join("");
const PETS = [
  { id: "cat", name: "Paket 1", area: "cellar", content: "Katzenfutter", kind: "household", count: 3 },
  { id: "paper", name: "Paket 2", area: "cellar", content: "Klopapier", kind: "household", count: 8 },
];
const role = (el, name) => $(el, `[data-role="${name}"]`);

async function open({ pets = null, answers = {}, doses = [...DOSES, ...PETS] } = {}) {
  const hass = makeHass(doses);
  for (const s of Object.values(hass.states)) if (["Katzenfutter", "Klopapier"].includes(s.state)) s.attributes = { ...s.attributes, kind: "household" };
  const base = hass.callWS;
  const sent = [];
  hass.callWS = async (msg) => {
    const key = msg.type.replace(`${D}/`, "");
    if (key === "settings") return { ...((await base(msg)) || {}), features: { pets: !!pets }, supply_check: true, ...(pets ? { pets } : {}) };
    if (!(key in answers)) return base(msg);
    const { request_id, ...rest } = msg;
    sent.push(rest);
    return JSON.parse(JSON.stringify(answers[key]));
  };
  const el = mount(hass);
  await flush();
  await flush();
  return { el, hass, sent };
}
const scopes = (el) => $$(el, ".scope button").map((b) => b.dataset.scope);

test("pets: hidden by default, everything stays with the household", async () => {
  const { el } = await open();
  await go(el, "containers");
  assert.ok(!scopes(el).includes("pets"));
  el.setScope("household");
  assert.deepEqual(el._scopeRows(el._rows()).map((r) => r.content).sort(), ["Katzenfutter", "Klopapier"]);
});

test("pets: a side of their own, no longer in the household; own words win", async () => {
  const { el } = await open({ pets: { pattern: PATTERN, own: {} } });
  await go(el, "containers");
  assert.ok(scopes(el).includes("pets"));
  const on = (scope) => {
    el.setScope(scope);
    return el._scopeRows(el._rows()).map((r) => r.content);
  };
  assert.deepEqual(on("pets"), ["Katzenfutter"]);
  assert.deepEqual(on("household"), ["Klopapier"]);
  const other = await open({ pets: { pattern: PATTERN, own: { klopapier: true, katzenfutter: false } } });
  other.el.setScope("pets");
  assert.deepEqual(other.el._scopeRows(other.el._rows()).map((r) => r.content), ["Klopapier"]);
});

test("pets: product view toggle and statistics of this side only", async () => {
  const { el, sent } = await open({ pets: { pattern: PATTERN, own: {} }, answers: { pet_set: { pets: { pattern: PATTERN, own: { klopapier: true } } }, household_statistics: { products: [], months: [] } } });
  assert.equal(el.petToggle({ name: "Mehl", kind: "pack" }), null);
  const toggle = el.petToggle({ name: "Klopapier", kind: "household" }).querySelector("input");
  assert.equal(toggle.checked, false);
  toggle.checked = true;
  toggle.dispatchEvent(new dom.window.Event("change"));
  await flush();
  assert.deepEqual(sent, [{ type: `${D}/pet_set`, contents: ["Klopapier"], pet: true }]);
  el.setScope("pets");
  await el.loadHouseholdStats();
  assert.equal(sent.at(-1).pets, true);
  el.setScope("household");
  await el.loadHouseholdStats();
  assert.equal(sent.at(-1).pets, false);
});

test("pets: ＋ adds a household item and says what the name does not", async () => {
  const { el, sent } = await open({ pets: { pattern: PATTERN, own: {} }, answers: { create_items: { items: [{ device_id: "x", name: "Paket" }] }, pet_set: { pets: { pattern: PATTERN, own: { napf: true } } } } });
  await go(el, "containers");
  role(el, "add").click();
  role(el, "add-pets").click();
  $(el, 'form.dialog [data-i="content"]').value = "Napf";
  $(el, "form.dialog").dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true }));
  await flush();
  await flush();
  assert.equal(sent.find((m) => m.type.endsWith("create_items")).kind, "household");
  assert.deepEqual(sent.find((m) => m.type.endsWith("pet_set")).contents, ["Napf"]);
  assert.equal(el._opts.scope, "pets");
});

test("calories: figures, their basis and since when; nothing known is said", async () => {
  const { el } = await open();
  const box = el.caloriesBox({ eaten: 12400, thrown: 900, known: 34, total: 50, stock_known: 10, stock_total: 20, since: new Date().toISOString().slice(0, 10) }, 90);
  assert.match(box.textContent, /12\.400 kcalgegessen900 kcalweggeworfen/);
  assert.match(box.textContent, /34 von 50 Entnahmen.*Aufgezeichnet seit.*10 von 20 Einträgen/);
  const none = el.caloriesBox({ eaten: 0, thrown: 0, known: 0, total: 5, stock_known: 0, stock_total: 0, since: "2020-01-01" }, 30);
  assert.equal(none.querySelector(".figs"), null);
  assert.match(none.textContent, /Bei keiner der 5 Entnahmen/);
  assert.equal(el.caloriesBox({ total: 0, stock_total: 0 }, 30), null);
  el.feature = (f) => f !== "calories";
  assert.equal(el.caloriesBox({ total: 5, known: 5, eaten: 1, thrown: 1 }, 30), null);
});

const SUPPLY = { enabled: true, persons: 2, days: 10, days_covered: 4, groups: [], items: [], rotate: [
  { content: "Thunfisch", best_before: "2027-01-10", days_left: 18, group: "protein", device_id: "d1", area: "Keller", buy: true },
  { content: "Reis", best_before: "2027-03-01", days_left: 68, group: "grain", device_id: "d2", buy: false },
] };

test("emergency supply: what to eat now, onto the list, and one line on the start page", async () => {
  const { el, sent } = await open({ answers: { supply: SUPPLY, stock_shop: { added: true, item: "Thunfisch (200 g)" } } });
  assert.match(role(el, "supply-rotate-line").textContent, /1 Sache läuft bis 10\. Januar ab/);
  role(el, "supply-rotate-line").click();
  await flush();
  await flush();
  const box = role(el, "supply-rotate");
  assert.match(box.textContent, /Thunfisch.*bis 10\. Januar · Keller · fehlt sonst im Notvorrat.*Reis/);
  box.querySelector('[data-role="rotate-shop"]').click();
  await flush();
  assert.deepEqual(sent.at(-1), { type: `${D}/stock_shop`, content: "Thunfisch" });
  assert.match($(el, ".notice").textContent, /Thunfisch \(200 g\)/);
});

test("emergency supply: no line without a supply", async () => {
  const { el } = await open({ answers: { supply: { ...SUPPLY, days_covered: 0 } } });
  assert.equal(role(el, "supply-rotate-line"), null);
});
