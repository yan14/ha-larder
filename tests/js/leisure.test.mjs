// 7.8.1 (#419): use "Genuss / Hobby" – hidden by default, its own tab for those allowed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DOSES, D, makeHass, mount, go, flush, $, $$, names } from "./dashboard-setup.mjs";

const card = await import("../../custom_components/larder/frontend/larder-card.js");

function leisureHass(opts = {}, info = { areas: ["cellar"], allowed: true, everyone: false }) {
  const hass = makeHass(DOSES, { scopes: { kitchen: "both", cellar: "leisure" }, ...opts });
  const base = hass.callWS;
  hass.callWS = async (msg) => (msg.type === `${D}/leisure` ? info : base(msg));
  return hass;
}

test("administrator: hidden until the 🍷 tab, then only Genuss", async () => {
  const hass = leisureHass();
  const el = mount(hass);
  await flush();
  await el.loadLeisureInfo(true);
  await go(el, "containers");
  await flush();
  assert.ok(!names(el).some((n) => /Chili|Reis|Dose 3|Dose 4/.test(n)));
  const tab = $(el, '.scope [data-scope="leisure"]');
  assert.ok(tab, "tab for Genuss");
  assert.match(tab.textContent, /Genuss/);
  tab.click();
  await flush();
  const shown = names(el).join(" ");
  assert.match(shown, /Chili|Dose 3/);
  assert.doesNotMatch(shown, /Lachs|Dose 1/);
  // the card never shows it
  assert.ok(!card.expiringRows(hass, { days: 30 }).some((r) => r.area === "cellar" || r.areaId === "cellar"));
});

test("household member: no tab, nothing of it", async () => {
  const hass = leisureHass({ admin: false }, { areas: ["cellar"], allowed: false, everyone: false });
  const el = mount(hass);
  await flush();
  await el.loadLeisureInfo(true);
  await go(el, "containers");
  await flush();
  assert.equal($(el, '.scope [data-scope="leisure"]'), null);
  assert.ok(!names(el).some((n) => /Chili|Reis|Dose 3|Dose 4/.test(n)));
  el.setScope("leisure");
  assert.equal(el._opts.scope, "food");
});

test("area editor: Genuss / Hobby with who may see it", async () => {
  const hass = leisureHass();
  const el = mount(hass);
  await flush();
  await el.loadLeisureInfo(true);
  await go(el, "areas");
  await flush();
  await el.openAreaDialog("cellar");
  const form = $(el, "form.dialog");
  const scope = form.querySelector('[data-f="scope"]');
  assert.ok([...scope.options].some((o) => o.value === "leisure" && /Genuss/.test(o.textContent)));
  const who = form.querySelector('[data-f="leisure-who"]');
  assert.ok(who);
  assert.deepEqual($$(el, '[data-f="leisure-who"] option').map((o) => o.value), ["admins", "everyone"]);
});
