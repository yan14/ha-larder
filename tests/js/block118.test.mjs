// Block 118 (7.33, #485/#486): a best-before date is no throw-away date – closed cans, dry goods and drinks
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, DOSES, flush, go, makeHass, mount } from "./dashboard-setup.mjs";

const panel = await import("../../custom_components/larder/frontend/larder-panel.js");

function world(pastOk, language = "de") {
  const hass = makeHass([{ id: "p1", name: "Packung 1", area: "cellar", content: "Mais Dose", days: -40, category: "produce" }, ...DOSES], { language });
  if (pastOk) hass.states["date.p1_mhd"].attributes.past_ok = pastOk;
  return hass;
}

test("the badge says that the best-before date has passed, not that it expired", async () => {
  const el = mount(world("can"));
  await flush();
  await go(el, "containers");
  const badge = (id) => $(el, `main [data-id="${id}"] .badge`);
  assert.equal(badge("p1").textContent, "MHD seit 5 Wochen vorbei");
  assert.ok(badge("p1").classList.contains("soon") && !badge("p1").classList.contains("expired"));
  assert.match(badge("d3").textContent, /abgelaufen/); // chili from a container
  assert.ok(badge("d3").classList.contains("expired"));
});

test("the dialog says what to look at and names the source – in all languages", async () => {
  for (const language of ["de", "en", "fr", "nl"]) {
    for (const kind of ["can", "dry", "drink"]) {
      const el = document.createElement("larder-panel");
      document.body.appendChild(el);
      el.hass = world(kind, language);
      await flush();
      const cards = [...el.shadowRoot.querySelectorAll(".card")];
      const notes = cards.map((c) => (c.shadowRoot || c).querySelector(".pastnote")).filter((n) => n && !n.hidden);
      assert.equal(notes.length, 1, `${language} ${kind}`);
      const t = panel.STRINGS[language].pastNote;
      assert.equal(notes[0].textContent, `${t.head} ${t[kind]} ${t.source[kind]}`);
      assert.match(t.source.can, /Verbraucherzentrale/);
      el.remove();
    }
  }
});

test("without the attribute (opened, use-by, container) nothing is said", async () => {
  const el = document.createElement("larder-panel");
  document.body.appendChild(el);
  el.hass = world(null);
  await flush();
  assert.ok([...el.shadowRoot.querySelectorAll(".card")].every((c) => (c.shadowRoot || c).querySelector(".pastnote").hidden));
  assert.ok([...el.shadowRoot.querySelectorAll(".card .badge.expired")].length >= 1);
  el.remove();
});
