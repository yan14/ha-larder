// 7.45.1: named date fields, another place takes the estimate back, errors in the language of the user, icons
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, DOSES, flush, makeHass, mount } from "./dashboard-setup.mjs";

const { wrapHass } = await import("../../custom_components/larder/frontend/larder-requests.js");
const { foodIcon } = await import("../../custom_components/larder/frontend/larder-icons.js");

test("recently put away: the date has a name; another area takes back the estimate", async () => {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  const row = { device_id: "p1", content: "Lachs", kind: "pack", day: "2026-12-28", added: 1, count: 1, area_id: "kitchen", area: "Küche", compartment: "", best_before: null, price: null,
    suggest: { best_before: "2026-12-31", days: 3, source: "table" } };
  hass.callWS = async (msg) => (msg.type === "larder/put_away_recent" ? { rows: [row] } : base(msg));
  const el = mount(hass);
  await flush();
  await el.openPutAwayList();
  await flush();
  const box = $(el, ".putedit");
  const date = box.querySelector('[data-f="pa-date"]');
  const field = date.closest("label.datefield");
  assert.equal(field.querySelector("span").textContent, "MHD");
  assert.equal(field.classList.contains("filled"), false); // 7.46.1: the name stands inside while it is empty
  box.querySelector('[data-role="date-suggest"]').click();
  assert.equal(date.value, "2026-12-31");
  assert.ok(field.classList.contains("filled")); // also when the page fills it in
  const area = box.querySelector('[data-f="pa-area"]');
  area.value = "cellar";
  area.dispatchEvent(new Event("change"));
  assert.match(box.querySelector(".text .sub").textContent, /^Küche → Keller · eingeräumt/);
  assert.equal(date.value, "");
  assert.equal(field.classList.contains("filled"), false);
  assert.ok(box.querySelector(".suggestbox").classList.contains("otherplace"));
  area.value = "kitchen";
  area.dispatchEvent(new Event("change"));
  assert.match(box.querySelector(".text .sub").textContent, /^Küche · eingeräumt/);
});

test("errors of Larder come in the language of the user", async () => {
  const english = { code: "home_assistant_error", message: "Choose an area", translation_domain: "larder", translation_key: "no_area", translation_placeholders: null };
  let error = english;
  const hass = wrapHass({
    language: "de",
    callWS: async () => { throw error; },
    callService: () => Promise.reject(error),
    loadBackendTranslation: async () => (key) => (key === "component.larder.exceptions.no_area.message" ? "Wähle zuerst einen Bereich" : ""),
  });
  await assert.rejects(hass.callWS({ type: "call_service" }), (err) => err.message === "Wähle zuerst einen Bereich" && err.code === "home_assistant_error");
  await assert.rejects(hass.callWS({ type: "larder/pack_take" }), (err) => err.message === "Wähle zuerst einen Bereich"); // a booking
  await assert.rejects(hass.callService("larder", "x"), (err) => err.message === "Wähle zuerst einen Bereich");
  error = { ...english, translation_key: "new_one" }; // not translated yet: better English than nothing
  await assert.rejects(hass.callWS({ type: "call_service" }), (err) => err.message === "Choose an area");
  error = { ...english, translation_domain: "light" };
  await assert.rejects(hass.callWS({ type: "call_service" }), (err) => err === error);
});

test("icons by the dough, not by the filling", () => {
  for (const name of ["Rindfleisch Tortelini", "4-Käse Tortelloni", "Käsetortellini", "Lachs-Ravioli"]) assert.equal(foodIcon(name, "meat"), "🥟", name);
  assert.equal(foodIcon("Weizen Tortillas", "bread"), "🫓");
  assert.equal(foodIcon("Tortilla Chips", "chips"), "🌮");
  assert.equal(foodIcon("Torteletts", "cake"), "🍰");
});
