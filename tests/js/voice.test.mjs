// 7.0 (#348–#350): More → 🗣 By voice – examples, blueprints, try a sentence.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DOSES, makeHass, mount, go, flush, $ } from "./dashboard-setup.mjs";

function voiceHass({ admin = true, answer } = {}) {
  const hass = makeHass(DOSES, { admin });
  const base = hass.callWS;
  hass.asked = [];
  hass.callWS = async (msg) => {
    if (msg.type === "conversation/process") {
      hass.asked.push(msg);
      if (answer instanceof Error) throw answer;
      return answer;
    }
    return base(msg);
  };
  return hass;
}

async function open(hass) {
  const el = mount(hass);
  await flush();
  await go(el, "more");
  $(el, 'main button[data-role="menu-voice"]').click();
  await flush();
  return el;
}

test("the voice dialog: examples, Assist, AI agents and speakers", async () => {
  const el = await open(voiceHass());
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector("h2").textContent, "🗣 Larder per Sprache");
  assert.ok(form.textContent.includes("„Haben wir noch Milch?“"));
  assert.ok(form.textContent.includes("„Fülle Behälter 3 mit Chili.“"));
  const assist = form.querySelector('[data-role="voice-import-assist"]');
  assert.match(decodeURIComponent(assist.href), /blueprints\/automation\/larder\/voice\.yaml$/);
  const speaker = form.querySelector('[data-role="voice-import-speaker"]');
  assert.match(decodeURIComponent(speaker.href), /blueprints\/script\/larder\/speaker_answer\.yaml$/);
  assert.ok(form.querySelector('[data-role="voice-ai"]').textContent.includes("ohne Einrichtung"));
  el.remove();
});

test("household members see the dialog without import links", async () => {
  const el = await open(voiceHass({ admin: false }));
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector('[data-role^="voice-import"]'), null);
  assert.ok(form.textContent.includes("Den Blueprint importiert ein Administrator."));
  el.remove();
});

test("try a sentence: through Home Assistant's conversation agent", async () => {
  const hass = voiceHass({ answer: { response: { response_type: "action_done", speech: { plain: { speech: "Ja, Milch: 2 – in Küche." } } } } });
  const el = await open(hass);
  const form = $(el, "form.dialog");
  form.querySelector('[data-f="voice-try"]').value = "Haben wir noch Milch?";
  form.querySelector('[data-role="voice-ask"]').click();
  await flush();
  assert.deepEqual(hass.asked[0], { type: "conversation/process", text: "Haben wir noch Milch?", language: hass.language });
  assert.equal(form.querySelector('[data-role="voice-answer"]').textContent, "Ja, Milch: 2 – in Küche.");
  el.remove();
});

test("try a sentence: not understood and no connection", async () => {
  let hass = voiceHass({ answer: { response: { response_type: "error", data: { code: "no_intent_match" }, speech: { plain: { speech: "Sorry" } } } } });
  let el = await open(hass);
  let form = $(el, "form.dialog");
  form.querySelector('[data-f="voice-try"]').value = "Blabla";
  form.querySelector('[data-role="voice-ask"]').click();
  await flush();
  assert.match(form.querySelector('[data-role="voice-answer"]').textContent, /Blueprint importiert/);
  el.remove();
  hass = voiceHass({ answer: new Error("offline") });
  el = await open(hass);
  form = $(el, "form.dialog");
  form.querySelector('[data-f="voice-try"]').value = "Was läuft bald ab?";
  form.querySelector('[data-role="voice-ask"]').click();
  await flush();
  assert.equal(form.querySelector('[data-role="voice-answer"]').textContent, "Assist ist gerade nicht erreichbar.");
  el.remove();
});

test("the journal says by voice", async () => {
  const { journalLine, journalTexts } = await import("../../custom_components/larder/frontend/larder-dashboard-journal.js");
  const t = journalTexts({ language: "de" });
  const line = journalLine({ kind: "eaten", content: "Joghurt", n: 1, user: "Yan", via: "voice", ts: new Date().toISOString() }, t, "de");
  assert.match(line.sub, /Yan · 🗣 per Sprache/);
  const noUser = journalLine({ kind: "eaten", content: "Joghurt", n: 1, via: "voice", ts: new Date().toISOString() }, t, "de");
  assert.ok(!noUser.sub.includes("Automatik"));
});
