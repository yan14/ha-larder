// 7.63.1: the compartments of the place as chips in "Just put away"
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, DOSES, flush, makeHass, mount } from "./dashboard-setup.mjs";

const start = async (compartment) => {
  document.body.innerHTML = "";
  window.localStorage.clear();
  window.localStorage.setItem("larder-compartments", "{}");
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  const asked = [];
  const row = { device_id: "p1", content: "Erdnussöl", kind: "pack", day: "2027-01-02", added: 1, count: 1, area_id: "kitchen", area: "Küche", compartment, best_before: null, price: null };
  hass.callWS = async (msg) => {
    if (msg.type === "larder/put_away_recent") return { rows: [row] };
    if (msg.type === "larder/place_suggest") {
      asked.push(msg);
      return { suggestion: msg.area_id === "kitchen" ? { area_id: "kitchen", compartment: "Über Ofen", reason: "same" } : null };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await el.openPutAwayList(["p1"]);
  for (let i = 0; i < 4; i += 1) await flush();
  const box = $(el, ".putedit");
  const field = box.querySelector('[data-f="pa-compartment"]');
  return { el, asked, box, field, chips: box.querySelector(".compchips"), names: () => [...box.querySelectorAll(".compchip:not(.clear)")].map((c) => c.textContent) };
};

test("an empty compartment offers those of the place, the one of the product first", async () => {
  const { asked, field, chips, names } = await start("");
  assert.equal(chips.hidden, false);
  assert.equal(names()[0], "Über Ofen");
  assert.equal(field.value, "", "offered, not filled in");
  assert.equal(asked[0].content, "Erdnussöl");
  chips.querySelector(".compchip").click();
  assert.equal(field.value, "Über Ofen");
});

test("a row with its compartment stays small until the field is used; another place clears it", async () => {
  const { asked, box, field, chips, names } = await start("Über Ofen");
  assert.equal(chips.hidden, true);
  assert.equal(asked.length, 0);
  field.dispatchEvent(new Event("focus"));
  for (let i = 0; i < 4; i += 1) await flush();
  assert.equal(chips.hidden, false);
  chips.querySelector(".clear").click();
  assert.equal(field.value, "");
  assert.equal(names()[0], "Über Ofen");
  field.value = "Über Ofen";
  const area = box.querySelector('[data-f="pa-area"]');
  area.value = "cellar";
  area.dispatchEvent(new Event("change"));
  for (let i = 0; i < 4; i += 1) await flush();
  assert.equal(field.value, "");
  assert.ok(!names().includes("Über Ofen"));
});
