// 6.38 (#344): a household member without admin rights never meets a button that only administrators may use.
// The dashboard is opened as a non-admin; every view, every entry under More and every button in the dialogs
// they open is tapped once. Home Assistant refuses the admin-only commands – none of them may be sent.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DOSES, makeHass, mount, go, flush, $, $$ } from "./dashboard-setup.mjs";

// websocket commands with @require_admin in the backend (tests/test_non_admin.py keeps this list complete)
export const ADMIN_ONLY = new Set(
  "page_settings page_settings_save people_set label_print_info label_print_set field_save field_move field_remove fields_import barcodes barcodes_take_over barcode_set barcode_remove barcodes_preview barcodes_import area_scope_set area_scopes_auto area_storage_set cookbook_delete cookbook_save diagnosis equipment_save estimate_add estimate_delete estimate_set estimate_suggestion estimate_suggestions estimates estimates_import feature_set grocy_import grocy_preview group_suggestion groups_change groups_declined groups_suggest_ai groups_undo history_outcome journal_undo leisure_set mealie_take mix_delete mix_save nfc_unlink photo_direct place_picture product_group recipe_check_only recipe_copy recipe_delete recipe_export recipe_from_text recipe_from_url recipe_import recipe_original recipe_picture recipe_restore recipe_save recipe_tags recipe_translate scan_session section_order section_own shop_location shop_search shopping_list_set substitute_save vacuum_answer voucher_code"
    .split(" ")
    .map((t) => `larder/${t}`),
);

/** An answer that is empty whatever the view reads from it (lists are empty, numbers 0, texts ""). */
function empty() {
  return new Proxy(() => {}, {
    get(_, key) {
      if (key === Symbol.iterator) return function* none() {};
      if (key === Symbol.toPrimitive) return (hint) => (hint === "number" ? 0 : "");
      if (key === "then" || key === "toJSON") return undefined;
      if (key === "length" || key === "size") return 0;
      if (["filter", "map", "slice", "sort", "concat", "flatMap", "flat", "reverse", "entries", "keys", "values"].includes(key)) return () => [];
      if (["some", "every", "includes", "has"].includes(key)) return () => false;
      if (["find", "get", "at"].includes(key)) return () => undefined;
      if (key === "forEach") return () => {};
      if (key === "reduce") return (_f, init) => init;
      if (key === "join") return () => "";
      return empty();
    },
    apply: () => empty(),
    ownKeys: () => [],
    has: () => false,
  });
}

function guestHass(extra = {}) {
  const hass = makeHass(DOSES, { admin: false, ...extra });
  const base = hass.callWS;
  hass.refused = [];
  hass.callWS = async (msg) => {
    if (ADMIN_ONLY.has(msg.type)) {
      hass.refused.push(msg.type);
      throw Object.assign(new Error("Unauthorized"), { code: "unauthorized" });
    }
    const answer = await base(msg);
    return answer && typeof answer === "object" && !Object.keys(answer).length ? empty() : answer;
  };
  return hass;
}

// the fake answers {} to most reads, so some views stumble while drawing – that is not what this test is about
globalThis.window.addEventListener("error", (e) => e.preventDefault());
function tolerant(el) {
  const draw = el._update.bind(el);
  el._update = (...args) => {
    try {
      return draw(...args);
    } catch {
      return undefined;
    }
  };
}

const SKIP = /cancel|close|schließen|abbrechen|✕/i;

async function tapAll(el, root) {
  const buttons = [...root.querySelectorAll("button")].filter((b) => !b.disabled && !b.hidden && !SKIP.test(b.className + " " + b.textContent));
  for (const b of buttons) {
    if (!b.isConnected) continue;
    try {
      b.click();
    } catch {
      /* a button may need data the fake does not have */
    }
    await flush();
    await flush();
  }
}

test("non-admin: no view, More entry or dialog button sends an admin-only command", async () => {
  for (const ai of [false, true]) {
    const hass = guestHass({ ai });
    const el = mount(hass);
    tolerant(el);
    await flush();
    for (const view of ["start", "containers", "shopping", "recipes"]) {
      await go(el, view);
      await tapAll(el, $(el, "main"));
      if (!$(el, ".overlay").hidden) await tapAll(el, $(el, ".overlay"));
      el._closeDialog && el._closeDialog();
    }
    await go(el, "more");
    const roles = $$(el, "main button.moreitem").map((b) => b.dataset.role);
    assert.ok(roles.length > 10);
    for (const role of roles) {
      await go(el, "more");
      const item = $(el, `main button[data-role="${role}"]`);
      if (!item) continue;
      item.click();
      await flush();
      await flush();
      if (!$(el, ".overlay").hidden) await tapAll(el, $(el, ".overlay"));
      else await tapAll(el, $(el, "main"));
      el._closeDialog && el._closeDialog();
    }
    assert.deepEqual([...new Set(hass.refused)], [], `ai=${ai}`);
    el.remove();
  }
});

// 6.38 (#343): AI for everyone in the household
function aiHass({ admin, everyone }) {
  const hass = makeHass(DOSES, { admin, ai: true });
  hass.fetchWithAuth = async () => ({ ok: true, json: async () => ({}) });
  const base = hass.callWS;
  hass.callWS = async (msg) => (msg.type === "larder/settings" ? { recipe_days: 3, ai_everyone: everyone } : base(msg));
  return hass;
}

test("AI buttons: administrators always, household members only with “AI for everyone”", async () => {
  for (const [admin, everyone, expected] of [
    [true, false, true],
    [false, false, false],
    [false, true, true],
  ]) {
    const el = mount(aiHass({ admin, everyone }));
    await flush();
    await flush();
    await go(el, "recipes");
    assert.equal(!!$(el, 'main [data-role="generate"]'), expected, `ideas admin=${admin} everyone=${everyone}`);
    assert.equal(!!$(el, 'main [data-role="pick"]'), expected);
    // a recipe from a photo lands in the recipe book – administrators only
    assert.equal(!!$(el, 'main [data-role="photo"]'), admin);
    assert.equal(el.canReadReceipt(), expected);
    el.remove();
  }
});

test("notifications for household members: what they can do, and a ready message for an administrator (#344)", async () => {
  const hass = makeHass(DOSES, { admin: false });
  hass.services = { ...hass.services, notify: { mobile_app_annas_phone: {} } };
  const el = mount(hass);
  await flush();
  el.openNotifySetup();
  const form = $(el, "form.dialog");
  assert.equal(form.querySelectorAll('[data-role="notify-import"]').length, 0);
  assert.ok(form.querySelector('[data-role="notify-self"]'));
  assert.ok(form.querySelector('[data-role="notify-test"]'));
  const asks = [...form.querySelectorAll('[data-role="notify-ask"]')];
  assert.equal(asks.length, form.querySelectorAll("[data-blueprint]").length);
  assert.equal(asks[0].getAttribute("aria-label"), "Tägliche Zusammenfassung: einen Administrator bitten");
  let copied = null;
  Object.defineProperty(globalThis, "navigator", { value: { clipboard: { writeText: async (text) => (copied = text) } }, configurable: true });
  asks[0].click();
  await flush();
  assert.match(copied, /„Tägliche Zusammenfassung“/);
  assert.match(copied, /notify\.mobile_app_annas_phone/);
  assert.match(copied, /blueprint_import\/\?blueprint_url=.*expiry_notification\.yaml/);
  assert.equal(form.querySelector('[data-role="notify-status"]').textContent, "Nachricht kopiert – schick sie einem Administrator.");
  // the phone's share sheet when there is one
  let shared = null;
  Object.defineProperty(globalThis, "navigator", { value: { share: async (data) => (shared = data) }, configurable: true });
  asks[1].click();
  await flush();
  assert.match(shared.text, /„Meldungen“/);
  form.querySelector('[data-role="notify-watch"]').click();
  await flush();
  assert.ok($(el, '[data-f="watch-name"]'));
  el.remove();
});

test("administrators import, they are not asked to ask", async () => {
  const el = mount(makeHass(DOSES, { admin: true }));
  await flush();
  el.openNotifySetup();
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector('[data-role="notify-ask"]'), null);
  assert.equal(form.querySelector('[data-role="notify-self"]'), null);
  assert.ok(form.querySelector('[data-role="notify-import"]'));
  el.remove();
});
