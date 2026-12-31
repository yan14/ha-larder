// 7.13 (Block 98, #386, #387): the tour of the online demo, follow-up questions in the kitchen view.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DOSES, D, dom, makeHass, mount, flush, $, $$ } from "./dashboard-setup.mjs";

const tour = await import("../../docs/demo/tour.js");

function memoryStore() {
  const data = {};
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => (data[k] = String(v)), data };
}

test("#387 kitchen view: an open question with big buttons, a tap answers it", async () => {
  const hass = makeHass(DOSES, {});
  let push = null;
  hass.connection = {
    subscribeMessage: async (cb, msg) => {
      if (msg.type === `${D}/voice_questions_subscribe`) push = cb;
      return () => {};
    },
  };
  const base = hass.callWS;
  const sent = [];
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/voice_question_answer`) {
      sent.push(msg);
      return { speech: "Joghurt steht auf der Einkaufsliste.", booked: true };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  el.setView("kitchen");
  await flush();
  assert.ok(push, "subscribed");
  assert.equal($(el, '[data-role="kitchen-question"]'), null);
  push({ questions: [{ id: "q1", question: "Auf die Einkaufsliste?", kind: "yes_no", options: [], until: Date.now() + 60000 }] });
  await flush();
  const tile = $(el, '[data-role="kitchen-question"]');
  assert.match(tile.textContent, /🎙 Rückfrage.*Auf die Einkaufsliste\?/);
  assert.deepEqual($$(el, '[data-role="kitchen-answer"]').map((b) => b.textContent), ["Ja", "Nein"]);
  $(el, '[data-answer="yes"]').click();
  await flush();
  assert.equal(sent[0].question_id, "q1");
  assert.equal(sent[0].answer, "yes");
  assert.match($(el, '[data-role="kitchen-question"]').textContent, /Joghurt steht auf der Einkaufsliste\./);
  // a choice: one button per option
  push({ questions: [{ id: "q2", question: "Heinz oder Curry?", kind: "choice", options: ["Heinz Ketchup", "Curry Ketchup"], until: Date.now() + 60000 }] });
  await flush();
  assert.deepEqual($$(el, '[data-role="kitchen-answer"]').map((b) => [b.dataset.answer, b.textContent]), [["0", "Heinz Ketchup"], ["1", "Curry Ketchup"]]);
  el.remove();
});

test("#386 tour: offered once, five steps, remembered", async () => {
  const hass = makeHass(DOSES, { recipes: [] });
  const el = mount(hass);
  await flush();
  const doc = dom.window.document;
  const store = memoryStore();
  const bar = doc.createElement("div");
  doc.body.appendChild(bar);
  tour.setupTour({ el, lang: "de", doc, store, bar });
  const card = doc.getElementById("demotour");
  assert.match(card.textContent, /Neu hier\?/);
  card.querySelector('[data-role="tour-start"]').click();
  await new Promise((r) => setTimeout(r, 120));
  assert.match(card.textContent, /Schritt 1 von 5.*Behälter befüllen/);
  assert.ok(el.shadowRoot.querySelector("form.dialog[data-tour-hl], [data-tour-hl]"), "something is marked");
  const filling = () => [...el._classic.shadowRoot.querySelectorAll(".overlay")].some((o) => !o.hidden);
  assert.ok(filling(), "step 1 opens the fill dialog");
  for (let i = 2; i <= 5; i += 1) {
    card.querySelector('[data-role="tour-next"]').click();
    await new Promise((r) => setTimeout(r, 120));
    assert.equal(filling(), false, `step ${i}: the fill dialog is closed`);
    assert.match(card.textContent, new RegExp(`Schritt ${i} von 5`));
  }
  assert.equal(el._view, "shopping"); // the last step opens the voice dialog over the shopping page
  assert.ok(el.shadowRoot.querySelector('[data-f="voice-try"]').value.length > 0);
  card.querySelector('[data-role="tour-done"]').click();
  assert.equal(doc.getElementById("demotour"), null);
  assert.equal(el._overlay.hidden, true); // the end closes what the last step opened
  assert.equal(store.data[tour.TOUR_KEY], "done");
  // next visit: no offer, but the 🧭 button stays
  tour.setupTour({ el, lang: "de", doc, store, bar });
  assert.equal(doc.getElementById("demotour"), null);
  assert.equal(bar.querySelectorAll('[data-role="tour-open"]').length, 2);
  el.remove();
});

test("#386 tour texts in four languages with five steps", () => {
  for (const lang of ["de", "en", "fr", "nl"]) assert.equal(tour.TOUR_TEXT[lang].steps.length, 5, lang);
});
