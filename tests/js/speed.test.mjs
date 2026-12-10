// 6.34 (#335): speed guard for the dashboard – 150 containers, every main view, a state change of Home Assistant.
// Generous limits (CI machines vary); they catch a return of the slow paths of 6.29 (#312: hidden cards updated
// on every change, the to-do lists searched per card).
process.env.TZ = "Europe/Berlin";

import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import test from "node:test";
import { flush, go, makeHass, mount } from "./dashboard-setup.mjs";

const MANY = 150;
const FOODS = ["Lachs", "Gouda", "Chili", "Reis", "Milch", "Butter", "Nudeln", "Schinken", "Joghurt", "Spinat"];
const LIMITS = { mount: 2500, views: 1500, change: 150 };

test("6.34: the dashboard stays fast with a big stock", async () => {
  const doses = Array.from({ length: MANY }, (_, i) => ({
    id: `m${i}`, name: `Dose ${i + 1}`, area: i % 2 ? "kitchen" : "cellar", content: `${FOODS[i % FOODS.length]} ${i}`, days: (i % 30) - 3, category: "dry",
  }));
  const hass = makeHass(doses);
  let start = performance.now();
  const el = mount(hass);
  await flush();
  const mountMs = performance.now() - start;
  start = performance.now();
  for (const view of ["containers", "shopping", "recipes", "more", "start"]) await go(el, view);
  const viewsMs = performance.now() - start;
  // a state change in Home Assistant (happens all the time): a new states object
  start = performance.now();
  for (let i = 0; i < 5; i += 1) {
    hass.states = { ...hass.states };
    el.hass = hass;
    await flush();
  }
  const changeMs = (performance.now() - start) / 5;
  const took = { mount: mountMs, views: viewsMs, change: changeMs };
  console.log("SPEED", Object.fromEntries(Object.entries(took).map(([k, v]) => [k, Math.round(v)])));
  for (const [name, ms] of Object.entries(took)) {
    assert.ok(ms <= LIMITS[name], `Larder got slower: ${name} took ${Math.round(ms)} ms (limit ${LIMITS[name]} ms with ${MANY} containers) – see #312`);
  }
});
