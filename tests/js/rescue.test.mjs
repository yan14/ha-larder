// 7.12 (Block 97, #383, #384): rescue rate in the statistics, nutrition below the week plan.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DOSES, D, makeHass, mount, go, flush, $ } from "./dashboard-setup.mjs";

const mod = await import("../../custom_components/larder/frontend/larder-dashboard-rescue.js");

const RESCUE = {
  month: { month: "2026-12", rate: 93, eaten: 13, thrown: 1, rescued: 12 },
  months: [{ month: "2026-12", rate: 93 }, { month: "2026-11", rate: 88 }, { month: "2026-10", rate: null }],
  streak: { days: 12, best: 30, ever_thrown: true },
  milestones: [{ id: "rescued_10", label: "10 Sachen gerettet" }, { id: "streak_7", label: "7 Tage nichts weggeworfen" }],
  new_milestones: [{ id: "rescued_10", label: "10 Sachen gerettet" }],
  next_milestone: { id: "streak_14", label: "14 Tage nichts weggeworfen", missing: 2 },
};

test("#383 statistics: rate, streak, months and milestones", async () => {
  const hass = makeHass(DOSES, {});
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/statistics`) {
      return { months: [], containers: { filled: 0, empty: 0, soon: 0, expired: 0 }, eaten: 13, thrown: 1, emptied: 14, top_thrown: [], top_eaten: [], thrown_by_area: [], rescue: RESCUE };
    }
    return base(msg);
  };
  const el = mount(hass);
  el.setView("stats");
  await flush();
  await flush();
  const card = $(el, '[data-role="rescue-rate"]');
  assert.ok(card, "rescue box");
  assert.match(card.textContent, /Dezember: 93 % verbraucht statt weggeworfen.*13 gegessen, 1 weggeworfen/);
  assert.match($(el, '[data-role="rescue-streak"]').textContent, /🔥 Seit 12 Tagen nichts weggeworfen · Rekord: 30 Tage/);
  assert.match(card.textContent, /November: 88 %/);
  const stones = $(el, '[data-role="milestones"]');
  assert.equal(stones.querySelector("li.new").textContent, "10 Sachen gerettetneu");
  assert.match(card.textContent, /Als Nächstes: 14 Tage nichts weggeworfen \(noch 2\)/);
  el.remove();
});

test("#383 without milestones and without anything this month", () => {
  const box = mod.rescueTexts({ language: "en" });
  assert.equal(box.streak(1), "🔥 Nothing thrown away for 1 day");
  assert.equal(box.streak(0), "🔥 Something was thrown away today – the streak starts again");
});

test("#384 week plan: nutrition and hints below the planned dishes", async () => {
  const hass = makeHass(DOSES, { recipes: [] });
  const base = hass.callWS;
  const today = new Date();
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/plan_list`) return { plans: [{ id: "p1", date: iso, title: "Lasagne", kind: "dish", missing: [], containers: [] }], thaw: [], meals: ["Abend"] };
    if (msg.type === `${D}/plan_nutrition`) {
      return { days: 7, dishes: 4, with_nutrition: 2, complete: false, kcal: 700, protein: 50.5, kcal_avg: 350, protein_avg: 25.3, veg_share: 50, meat_days: 4, fish_days: 0, veggie_days: 0, hints: ["4× Fleisch diese Woche", "noch kein Fisch diese Woche"] };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  await flush();
  $(el, '[data-role="recipe-tabs"] [data-tab="week"]').click();
  await flush();
  await flush();
  await flush();
  const box = $(el, '[data-role="week-nutrition"]');
  assert.ok(box, "nutrition box");
  assert.match(box.textContent, /Pro Portion zusammen: 700 kcal, 50,5 g Eiweiß/);
  assert.match(box.textContent, /unvollständig: Nährwerte für 2 von 4 Gerichten/);
  assert.match(box.textContent, /🥦 Gemüse und Obst: 50 %/);
  assert.match(box.textContent, /🥩 4 Fleisch- · 🐟 0 Fisch- · 🥗 0 vegetarische Tage/);
  assert.match($(el, '[data-role="week-nutrition-hints"]').textContent, /💡 4× Fleisch diese Woche.*💡 noch kein Fisch/);
  el.remove();
});

test("#422 put away by photo: a printed date read on the photo goes along", async () => {
  const { dom } = await import("./dashboard-setup.mjs");
  globalThis.File = dom.window.File;
  globalThis.FormData = dom.window.FormData;
  const hass = makeHass(DOSES);
  hass.services.ai_task = { generate_data: {} };
  hass.fetchWithAuth = async () => ({ ok: true, json: async () => ({ items: [{ name: "Joghurt", count: 2, best_before: "2027-01-03" }, { name: "Brot", count: 1 }, { name: "Etwas", count: 1, check: true, best_before: "2027-02-01" }] }) });
  const sent = [];
  hass.callWS = ((base) => async (msg) => {
    if (msg.type === `${D}/put_away`) {
      sent.push(msg);
      if (msg.content === "Joghurt") return { status: "added", device_id: "j1", content: "Joghurt", kind: "pack", area: "Kühlschrank", count: 2, suggest: { best_before: msg.best_before_read, days: 12, source: "photo" } };
      return { status: "unknown", name: msg.content };
    }
    return base(msg);
  })(hass.callWS);
  const el = mount(hass);
  await flush();
  el.openPutAway({ noScan: true });
  await el._putAwayPhotos([new File(["x"], "einkauf.jpg", { type: "image/jpeg" })]);
  await flush();
  assert.deepEqual(sent.map((m) => [m.content, m.best_before_read]), [["Joghurt", "2027-01-03"], ["Joghurt", "2027-01-03"], ["Brot", undefined]]);
  assert.ok(sent.every((m) => !m.best_before)); // 7.19.2: offered to compare, not entered
  el.remove();
});
