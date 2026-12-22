// 7.19.3: searching stays on the chosen tab, ✕ empties the field.
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, DOSES, dom, flush, go, makeHass, mount, names } from "./dashboard-setup.mjs";

test("search on Household: only household items, also after emptying it with ✕", async () => {
  const hass = makeHass([...DOSES, { id: "h1", name: "Artikel 1", area: "cellar", content: "Klopapier", days: null, category: "hh_paper" }, { id: "h2", name: "Artikel 2", area: "cellar", content: "Seife", days: null, category: "hh_care" }]);
  for (const id of ["h1", "h2"]) hass.states[`text.${id}_inhalt`].attributes.kind = "household";
  const el = mount(hass);
  await flush();
  await go(el, "containers");
  el.setScope("household");
  await flush();
  assert.deepEqual(names(el).sort(), ["Klopapier", "Seife"]);
  const count = $(el, "main .count").textContent;
  const input = $(el, '[data-role="search"]');
  const clear = $(el, 'main [data-role="search-clear"]');
  assert.equal(clear.hidden, true);
  const type = (text) => {
    input.value = text;
    input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  };
  type("e"); // also in Lachs … Gouda, Reis
  assert.deepEqual(names(el).sort(), ["Klopapier", "Seife"]);
  type("klo");
  assert.deepEqual(names(el), ["Klopapier"]);
  assert.equal(clear.hidden, false);
  assert.equal(clear.getAttribute("aria-label"), "Suche löschen");
  clear.click();
  assert.equal(input.value, "");
  assert.equal(clear.hidden, true);
  assert.deepEqual(names(el).sort(), ["Klopapier", "Seife"]);
  assert.equal($(el, "main .count").textContent, count);
  el.remove();
});
