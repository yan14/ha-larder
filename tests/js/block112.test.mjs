// Block 112 (7.27): helpers that were copied into several files
import assert from "node:assert/strict";
import { test } from "node:test";

const { isAdmin, norm, parsePrice } = await import("../../custom_components/larder/frontend/larder-tools.js");

test("prices as people type them", () => {
  assert.equal(parsePrice("1,49"), 1.49);
  assert.equal(parsePrice("1.49 €"), 1.49);
  assert.equal(parsePrice("1.234,50"), 1234.5); // was 1.23 when putting away
  assert.equal(parsePrice("1,234.50"), 1234.5);
  for (const empty of ["", "0", "abc", null, undefined]) assert.equal(parsePrice(empty), null);
});

test("names and rights", () => {
  assert.equal(norm("  Rote   LINSEN "), "rote linsen");
  assert.equal(isAdmin({ user: { is_admin: true } }), true);
  assert.equal(isAdmin(null), false);
});
