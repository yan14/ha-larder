// Larder – calls to Home Assistant that survive a lost connection (6.34, #333).
//
// - Bookings (eaten, put away, ticked off …) carry a request id. If the connection drops before the answer, the
//   same tap again sends the same id: Larder answers it once and does not book twice.
// - A booking without an answer after a while counts as "no connection" – the dialog stays open and says so.
// - Offline and error codes become plain messages in the user's language.

const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);
const { measured } = await import(`./larder-tools.js${new URL(import.meta.url).search}`); // 7.30 (#475)

/** WebSocket commands that book something – the backend marks them @idempotent. */
export const BOOKINGS = new Set(
  [
    "pack_take", "take_step", "empty", "create_items", "vessel_create", "put_away_save", "receipt_add", "cook_done", "plan_cooked", "change_done",
    "replaced", "rechargeable_charged", "rechargeable_empty", "battery_replaced", "shopping_add", "shopping_add_many",
    "shopping_check", "shopping_trolley", "shopping_undo", "shopping_done", "put_away_remove", "put_away_rename", "groups_change", "groups_undo", "take_why", "mix_make", "mix_undo", "bought_add", "transfer", "transfer_amount", "temperature_discard", "pet_animal_save", "appliance_claim_save", "label_print_now", "freeze", "thawed", "pack_open", "journal_undo", "undo_recent", "voucher_redeem",
    "stocktake_done", "supply_shop", "order_to_list", "plan_shopping", "plan_week_shopping", "shopping_template_apply",
    "recent_add", "running_low_action", "cook_again_action", "stock_shop", "pack_move", "shelf_set", "shelf_take", "shelf_add", "shelf_move", "shelf_undo",
    "stocktake_start", "stocktake_mark", "stocktake_finish", "stocktake_undo", "stocktake_discard", "appliance_save", "lend", "lend_back",
  ].map((t) => `larder/${t}`),
);
export const ANSWER_MS = 20000;
// 7.32 (#484): a tick is kept and made up for – no need to wait long in the store
const ANSWER_BY = { "larder/shopping_check": 8000 };
const KEEP_MS = 10 * 60 * 1000;

export const REQUEST_TEXTS = {
  de: {
    offline: "Dein Gerät ist offline – nichts gebucht. Bitte erneut tippen, wenn du wieder Netz hast.",
    noConnection: "Keine Verbindung zu Home Assistant – bitte gleich erneut tippen. Es wird nicht doppelt gebucht.",
    adminOnly: "Das dürfen nur Administratoren.",
    invalid: "Eine Eingabe passt nicht – bitte prüfen.",
    failed: "Das hat nicht geklappt – Details stehen im Home-Assistant-Protokoll.",
  },
  en: {
    offline: "Your device is offline – nothing was booked. Please tap again when you are back online.",
    noConnection: "No connection to Home Assistant – please tap again in a moment. Nothing will be booked twice.",
    adminOnly: "Only administrators can do this.",
    invalid: "An entry does not fit – please check.",
    failed: "That did not work – the details are in the Home Assistant log.",
  },
  fr: {
    offline: "Ton appareil est hors ligne – rien n'a été enregistré. Touche à nouveau quand tu as du réseau.",
    noConnection: "Pas de connexion à Home Assistant – touche à nouveau dans un instant. Rien ne sera enregistré deux fois.",
    adminOnly: "Seuls les administrateurs peuvent faire cela.",
    invalid: "Une saisie ne convient pas – merci de vérifier.",
    failed: "Cela n'a pas marché – les détails sont dans le journal de Home Assistant.",
  },
  nl: {
    offline: "Je apparaat is offline – er is niets geboekt. Tik opnieuw zodra je weer netwerk hebt.",
    noConnection: "Geen verbinding met Home Assistant – tik zo meteen opnieuw. Er wordt niets dubbel geboekt.",
    adminOnly: "Alleen beheerders mogen dit.",
    invalid: "Een invoer klopt niet – controleer dit.",
    failed: "Dat lukte niet – de details staan in het logboek van Home Assistant.",
  },
};

export const randomId = () =>
  globalThis.crypto && globalThis.crypto.randomUUID ? globalThis.crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/** 7.45.1: Home Assistant sends the text of an error in English, with its key – put it into the language of the user. */
export async function localizedError(hass, err) {
  if (!err || err.translation_domain !== "larder" || !err.translation_key || !hass.loadBackendTranslation) return err;
  try {
    const localize = await hass.loadBackendTranslation("exceptions", "larder");
    const text = localize(`component.larder.exceptions.${err.translation_key}.message`, err.translation_placeholders || {});
    return text ? { ...err, code: err.code, message: text, translated: true } : err;
  } catch {
    return err;
  }
}

/** A plain message for an error of callWS; `kind` tells whether the booking may have been lost on the way. */
export function friendlyError(err, lang) {
  const t = pickLang(REQUEST_TEXTS, { language: lang });
  const code = err && err.code;
  const message = String((err && err.message) || "");
  if (code === "offline") return { kind: "offline", message: t.offline };
  if (code === 3 || code === 1 || code === "timeout" || /connection lost|not connected|socket/i.test(message)) return { kind: "connection", message: t.noConnection };
  if (code === "unauthorized") return { kind: "other", message: t.adminOnly };
  if (err && err.translated) return { kind: "other", message };
  if (code === "invalid_format") return { kind: "other", message: t.invalid };
  if (code === "unknown_error" || code === "home_assistant_error" || !message) return { kind: "other", message: t.failed };
  return { kind: "other", message }; // Larder's own errors are already readable
}

/** hass with a callWS that adds request ids to bookings, waits a limited time and gives plain errors. */
export function wrapHass(hass, state = { open: new Map() }) {
  if (!hass || hass.__larderWrapped) return hass;
  const callWS = async (msg) => {
    const raw = async (m) => {
      try {
        return await measured((m && m.type) || "", () => hass.callWS(m));
      } catch (err) {
        throw await localizedError(hass, err);
      }
    };
    const lang = String(hass.language || "en");
    if (!msg || !BOOKINGS.has(msg.type)) return raw(msg);
    const key = JSON.stringify(msg);
    const now = Date.now();
    for (const [k, v] of state.open) if (now - v.at > KEEP_MS) state.open.delete(k);
    // the same booking again (after a lost connection): the same id, so it is booked once
    const id = msg.request_id || (state.open.get(key) || {}).id || randomId();
    state.open.set(key, { id, at: now });
    const fail = (err) => {
      const friendly = friendlyError(err, lang);
      if (friendly.kind === "other") state.open.delete(key);
      else if (state.onLost && msg.type !== "larder/shopping_check") state.onLost(friendly.message); // 7.32: ticks wait instead
      const out = new Error(friendly.message);
      out.code = (err && err.code) ?? friendly.kind;
      out.kind = friendly.kind;
      out.original = err;
      out.requestId = id;
      throw out;
    };
    if (globalThis.navigator && globalThis.navigator.onLine === false) fail({ code: "offline" });
    let timer;
    try {
      const answer = await Promise.race([
        raw({ ...msg, request_id: id }),
        new Promise((_resolve, reject) => {
          timer = setTimeout(() => reject({ code: "timeout" }), state.answerMs || ANSWER_BY[msg.type] || ANSWER_MS);
        }),
      ]);
      state.open.delete(key);
      return answer;
    } catch (err) {
      return fail(err);
    } finally {
      clearTimeout(timer);
    }
  };
  const callService = (...args) => {
    const done = hass.callService(...args);
    if (!done || typeof done.catch !== "function") return done;
    return done.catch(async (err) => {
      throw await localizedError(hass, err);
    });
  };
  return new Proxy(hass, {
    get(target, prop) {
      if (prop === "callWS") return callWS;
      if (prop === "callService" && target.callService) return callService;
      if (prop === "__larderWrapped") return true;
      if (prop === "__larderRaw") return target;
      const value = target[prop];
      return typeof value === "function" ? value.bind(target) : value;
    },
    set(target, prop, value) {
      target[prop] = value;
      return true;
    },
  });
}
