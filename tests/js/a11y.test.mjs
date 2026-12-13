// 6.33 (#332): automatic accessibility check (axe-core) of the main views and dialogs in jsdom.
// Colour contrast needs a real browser and is checked by hand with the demo; here: names, labels, ARIA.
process.env.TZ = "Europe/Berlin";

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import { DOSES, dom, flush, go, makeHass, mount } from "./dashboard-setup.mjs";

const require = createRequire(import.meta.url);
dom.window.eval(readFileSync(require.resolve("axe-core/axe.min.js"), "utf8"));
const RULES = ["button-name", "label", "select-name", "input-button-name", "link-name", "image-alt", "aria-allowed-attr", "aria-required-attr",
  "aria-valid-attr-value", "aria-valid-attr", "aria-dialog-name", "aria-roles", "duplicate-id-aria", "nested-interactive"];

async function check(el, what) {
  const result = await dom.window.axe.run(el.shadowRoot.querySelector(".overlay:not([hidden]) form") || el.shadowRoot, { runOnly: RULES, resultTypes: ["violations"] });
  return result.violations.flatMap((v) => v.nodes.map((n) => `${what}: ${v.id} – ${n.html.slice(0, 120)}`));
}

test("6.33: no unnamed buttons, unlabeled fields or broken ARIA in views and dialogs", async () => {
  document.body.innerHTML = "";
  const hass = makeHass(DOSES);
  const el = mount(hass);
  await flush();
  const problems = [];
  for (const view of ["start", "containers", "shopping", "recipes", "more"]) {
    await go(el, view);
    await flush();
    problems.push(...(await check(el, view)));
  }
  for (const [what, open] of [
    ["add pack", () => el.openItemsDialog("pack")],
    ["add household", () => el.openItemsDialog("household")],
    ["search", () => el.openSearch("Milch")],
    ["notifications", () => el.openNotifySetup()],
  ]) {
    await open();
    await flush();
    problems.push(...(await check(el, what)));
    el._closeDialog();
  }
  assert.deepEqual(problems, []);
});

test("6.38 (#344): the notifications dialog of a household member is accessible too", async () => {
  document.body.innerHTML = "";
  const hass = makeHass(DOSES, { admin: false });
  hass.services = { ...hass.services, notify: { mobile_app_annas_phone: {} } };
  const el = mount(hass);
  await flush();
  el.openNotifySetup();
  await flush();
  assert.deepEqual(await check(el, "notifications (household member)"), []);
});

test("7.0 (#348): the voice dialog is accessible", async () => {
  document.body.innerHTML = "";
  const el = mount(makeHass(DOSES, { admin: true }));
  await flush();
  el.openVoiceSetup();
  await flush();
  assert.deepEqual(await check(el, "voice"), []);
});

test("7.1 (#351/#55): the cooking mode and the kitchen view are accessible", async () => {
  document.body.innerHTML = "";
  const hass = makeHass(DOSES, { recipes: [{ id: "r1", title: "Nudeln", ingredients: ["400 g Nudeln"], steps: ["Wasser aufsetzen", "10 Minuten kochen"] }] });
  const base = hass.callWS;
  hass.callWS = async (msg) =>
    msg.type === "larder/cooking_start"
      ? { recipe_id: "r1", title: "Nudeln", servings: 2, lines: ["200 g Nudeln"], parts: [{ line: "200 g Nudeln" }],
          steps: [{ text: "Wasser aufsetzen", timers: [] }, { text: "10 Minuten kochen", timers: [{ seconds: 600, label: "10 Minuten" }] }],
          step: 1, timers: [{ id: "t1", name: "Nudeln", seconds: 600, left: 300 }, { id: "t2", name: "Soße", seconds: 60, left: 0, done: true }] }
      : base(msg);
  const el = mount(hass);
  await flush();
  await el.openCooking({ id: "r1", title: "Nudeln" });
  await flush();
  const view = el.shadowRoot.querySelector(".cookmode");
  const result = await dom.window.axe.run(view, { runOnly: RULES, resultTypes: ["violations"] });
  assert.deepEqual(result.violations.flatMap((v) => v.nodes.map((n) => `${v.id} – ${n.html.slice(0, 120)}`)), []);
  el.hideCooking();
  el.setView("kitchen");
  await flush();
  assert.deepEqual(await check(el, "kitchen"), []);
  el.remove();
});
