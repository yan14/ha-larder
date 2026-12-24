// Block 113 (7.28): the dashboard in several files, fetched at the same time
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { mod, dom } from "./dashboard-setup.mjs";

const FRONTEND = new URL("../../custom_components/larder/frontend/", import.meta.url);
const importsOf = (name) => [...readFileSync(new URL(`${name}.js`, FRONTEND), "utf8").matchAll(/import\(\s*`\.\/(larder-[a-z0-9-]+)\.js/g)].map((m) => m[1]);

test("every part of the dashboard is in the list that is fetched at once", () => {
  const needed = new Set();
  const open = ["larder-dashboard"];
  while (open.length) for (const name of importsOf(open.pop())) if (!needed.has(name)) { needed.add(name); open.push(name); }
  assert.deepEqual([...mod.PARTS].sort(), [...needed].sort());
  assert.ok(!needed.has("larder-dashboard")); // a circle would wait for itself
});

test("the methods of the parts belong to the dashboard, later parts may extend them", async () => {
  const proto = dom.window.customElements.get("larder-dashboard").prototype;
  for (const name of ["_renderAreas", "_renderStart", "_renderRecipes", "openPlanDialog", "_renderStats", "openLabelDialog", "_submitRecipe", "_closeDialog"]) {
    assert.equal(typeof proto[name], "function", name);
  }
  const { addMethods } = await import("../../custom_components/larder/frontend/larder-tools.js");
  class A { x() { return 1; } }
  addMethods(A, class { y() { return this.x() + 1; } get z() { return 3; } });
  assert.equal(new A().y(), 2);
  assert.equal(new A().z, 3);
  assert.deepEqual(Object.keys(new A()), []);
});
