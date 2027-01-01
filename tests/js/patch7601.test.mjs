// 7.60.1: "Genuss / Hobby" is no food, and amounts in grams are no pieces
import assert from "node:assert/strict";
import { test } from "node:test";
import { leisureIcon, foodIcon } from "../../custom_components/larder/frontend/larder-icons.js";
import { mod } from "./dashboard-setup.mjs";

test("the name or the place says what it is", () => {
  for (const name of ["040 Hamburg", "ByCandy Blue Mint", "African Queen", "Green Curry"]) assert.equal(leisureIcon(name, "Shisha Keller"), "💨");
  assert.equal(leisureIcon("Merlot", "Hausbar"), "🍷");
  assert.equal(leisureIcon("Rotwein", ""), "🍷");
  assert.equal(leisureIcon("Weißbier", "Keller"), "🍺");
  assert.equal(leisureIcon("Filament PLA schwarz", "Hobbyraum"), "🧵");
  assert.equal(leisureIcon("Rumpelkiste", "Regal"), "📦");
  assert.equal(foodIcon("Pizza", null), "🍕");
});

test("grams stay grams", () => {
  assert.equal(mod.countText([{ count: 185.6, unit: "g" }], "de"), "185,6 g");
  assert.equal(mod.countText([{ count: 200, unit: "g" }, { count: 18.2, unit: "g" }], "en"), "218.2 g");
  assert.equal(mod.countText([{ count: 2 }, { count: 100, unit: "ml" }], "de"), "2× + 100 ml");
  assert.equal(mod.countText([{ count: 3, unit: null }]), "3×");
});
