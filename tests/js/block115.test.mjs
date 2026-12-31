// Block 115 (7.30): the page "Diagnosis"
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, D, DOSES, flush, go, makeHass, mount } from "./dashboard-setup.mjs";
import { MEASURE, measured } from "../../custom_components/larder/frontend/larder-tools.js";
import { slowRequests } from "../../custom_components/larder/frontend/larder-dashboard-diagnosis.js";

const ANSWER = {
  version: "7.30.0", home_assistant: "2026.12.3", start: { at: "2026-12-24T22:00:00+01:00", version: "7.30.0", seconds: 7.24, entries: 282, ha_seconds: 7.31 },
  starts: [{ at: "2026-12-24T22:00:00+01:00", version: "7.30.0", seconds: 7.24, entries: 282 }, { at: "2026-12-23T10:00:00+01:00", version: "7.26.0", seconds: 12.68, entries: 280 }],
  entries: { container: 12, pack: 200 }, records: { history: 340, journal: 80, log: 900 },
  files: [{ name: "stock", kb: 2048 }, { name: "journal", kb: 100 }],
  requests: [{ command: "statistics", count: 3, average_ms: 125.4, longest_ms: 200, last_ms: 90 }],
};

async function open(admin = true, answer = ANSWER) {
  const hass = makeHass(DOSES, { admin });
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type !== `${D}/diagnosis`) return base(msg);
    if (!answer) throw new Error("x");
    return answer;
  };
  const el = mount(hass);
  await flush();
  return el;
}

test("Diagnosis: start, earlier starts, requests and data – and the text to copy", async () => {
  const el = await open();
  go(el, "more");
  await flush();
  $(el, '[data-role="menu-diagnosis"]').click();
  await flush();
  const start = $(el, '[data-role="diagnosis-start"]').textContent;
  assert.match(start, /7,2 s für 282 Einträge/);
  assert.match(start, /7\.26\.0 · 12,7 s für 280 Einträge/);
  assert.equal((start.match(/282/g) || []).length, 1); // this start is not listed twice
  assert.match($(el, '[data-role="diagnosis-requests"]').textContent, /statistics.*125 ms/);
  assert.match($(el, '[data-role="diagnosis-data"]').textContent, /12 Behälter · 200 Packungen/);
  assert.match($(el, '[data-role="diagnosis-data"]').textContent, /2,1 MB/);
  let copied = "";
  Object.defineProperty(globalThis.navigator, "clipboard", { configurable: true, value: { writeText: async (text) => (copied = text) } });
  $(el, '[data-role="diagnosis-copy"]').click();
  await flush();
  assert.match(copied, /^Larder 7\.30\.0 · Home Assistant 2026\.12\.3/);
  assert.match(copied, /statistics \| 3 \| 125 ms/);
  for (const dose of DOSES) if (dose.content) assert.ok(!copied.includes(dose.content));
});

test("Diagnosis: only for administrators, a failed answer says so", async () => {
  const guest = await open(false);
  go(guest, "more");
  await flush();
  assert.equal($(guest, '[data-role="menu-diagnosis"]'), null);
  const el = await open(true, null);
  await el.openDiagnosis();
  assert.match($(el, "form.dialog").textContent, /konnte nicht geladen werden/);
});

test("requests are measured without changing the answer", async () => {
  const before = MEASURE.requests.get("larder/x");
  assert.equal(before, undefined);
  assert.equal(await measured("larder/x", async () => 5), 5);
  await assert.rejects(measured("larder/x", async () => { throw new Error("no"); }), /no/);
  assert.equal(MEASURE.requests.get("larder/x").count, 2);
  const rows = slowRequests([{ command: "a", count: 1, average_ms: 10 }], new Map([["larder/a", { count: 2, sum: 100 }], ["larder/b", { count: 1, sum: 70 }], ["config/x", { count: 1, sum: 999 }]]));
  assert.deepEqual(rows.map((r) => [r.command, r.inside, r.here]), [["b", null, 70], ["a", 10, 50]]);
});
