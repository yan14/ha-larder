// Block 143 (7.58, #512): what the fourth user test ran into
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, DOSES, D, dom, flush, makeHass, mount } from "./dashboard-setup.mjs";

const settle = async (n = 8) => {
  for (let i = 0; i < n; i += 1) await flush();
};
const role = (el, name) => $(el, `[data-role="${name}"]`);
const start = (options) => {
  document.body.innerHTML = "";
  const hass = makeHass(DOSES, options);
  const base = hass.callWS;
  const sent = [];
  hass.callWS = async (msg) => {
    sent.push(msg);
    if (msg.type === `${D}/undo_recent`) return { record: null };
    if (msg.type === `${D}/empty` || msg.type === `${D}/pack_move`) return { moved: 1 };
    return base(msg);
  };
  return { el: mount(hass), sent };
};

test("every booking in the message can be taken back: taken out, eaten on the start page, moved", async () => {
  const { el, sent } = start();
  await settle();
  const row = el._rows().find((r) => r.kind === "container" && r.content);
  el.openTakeOne(row);
  role(el, "take-used").click();
  await settle();
  role(el, "notice-undo").click();
  await settle();
  assert.equal(sent.find((m) => m.type === `${D}/undo_recent`).device_id, row.id);
  el.openMoveDialog(row.id);
  $(el, "form.dialog").dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await settle();
  assert.ok(role(el, "notice-undo"));
});

test("a tap elsewhere puts an older message away, a new one stays", async () => {
  const { el } = start();
  await settle();
  el.showNotice("Hallo");
  $(el, "nav button").click();
  assert.equal($(el, ".notice").hidden, false);
  el._noticeAt = Date.now() - 5000;
  $(el, "nav button").click();
  assert.equal($(el, ".notice").hidden, true);
});

test("More finds what people call it, and an old search is gone the next time", async () => {
  const { el } = start();
  await settle();
  el.setView("more");
  await settle();
  const search = role(el, "more-search");
  for (const [word, hit] of [["rückgängig", "menu-journal"], ["hilfe", "menu-how"], ["ausblenden", "menu-start-setup"], ["bescheid", "menu-notify"], ["teurer", "menu-stats"]]) {
    search.value = word;
    search.dispatchEvent(new dom.window.Event("input"));
    assert.ok($$(el, "section.more button.moreitem").some((b) => b.dataset.role === hit), word);
  }
  el.setView("start");
  el.setView("more");
  await settle();
  assert.equal(role(el, "more-search").value, "");
  assert.ok($$(el, "section.more button.moreitem").length > 10);
});

test("leftovers for the freezer get no date of three days", async () => {
  const { el } = start();
  await settle();
  let filled = null;
  el._classic.openFillDialog = (id, preset) => (filled = preset);
  const go = async (freezer) => {
    el.isFreezerArea = () => freezer;
    el.openLeftovers("Suppe");
    role(el, "leftover-container").click();
    await settle();
  };
  await go(false);
  assert.ok(filled.bestBefore);
  await go(true);
  assert.equal(filled.bestBefore, undefined);
});

test("the section of the shop is chosen at the entry of the list", async () => {
  const { el, sent } = start();
  await settle();
  const pick = el.sectionPick({ section: "dairy" }, "Milch").querySelector("select");
  assert.match(pick.options[0].textContent, /^Vorschlag/);
  pick.value = [...pick.options][2].value;
  pick.dispatchEvent(new dom.window.Event("change"));
  await settle();
  assert.deepEqual(sent.find((m) => m.type === `${D}/product_section`), { type: `${D}/product_section`, content: "Milch", section: pick.value });
});

test("another dialog starts at its top", async () => {
  const { el } = start();
  await settle();
  el.openAddMenu();
  await settle();
  el._form.scrollTop = 300;
  el.openHowItWorks();
  await settle();
  assert.equal(el._form.scrollTop, 0);
});
