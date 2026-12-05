/**
 * Larder dashboard (6.28, Block 75): simpler to get started.
 *
 * #320 "reusable containers?" in Let's go (feature switch), #321 notifications from the dashboard (phone, test push,
 * blueprints with one-tap import), #323 watch a product that is not in stock yet (minimum stock).
 * `installSimple` attaches the methods to the dashboard class.
 */

const LANG_CACHE = new WeakMap();
function pickLang(table, hass) {
  const lang = String((hass && hass.language) || "en").toLowerCase().slice(0, 2);
  if (lang === "en" || !table[lang]) return table.en;
  if (lang === "de") return table.de;
  let byLang = LANG_CACHE.get(table);
  if (!byLang) LANG_CACHE.set(table, (byLang = {}));
  return byLang[lang] || (byLang[lang] = { ...table.en, ...table[lang] });
}

const REPO = "https://github.com/yan14/ha-larder/blob/main/blueprints/automation/larder/";
export const BLUEPRINTS = ["expiry_notification", "battery_alerts", "stocktake_due", "medicine_reminder", "weekly_review", "rescue_list", "meal_today", "stock_alerts"];

/** my.home-assistant.io link that opens the import dialog of a Larder blueprint. */
export function blueprintImportUrl(name) {
  return `https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=${encodeURIComponent(`${REPO}${name}.yaml`)}`;
}

const TEXT = {
  de: {
    containersStep: "Wiederverwendbare Dosen?",
    containersHint: "Boxen mit QR-Code oder NFC-Tag, z. B. Zwilling Fresh & Save. Ohne sie zeigt Larder nur Packungen und Beutel.",
    containersYes: "Ja, mit Dosen",
    containersNo: "Nein, nur Packungen",
    containersSaved: (on) => (on ? "Dosen sind eingeschaltet." : "Nur Packungen – die Dosen sind ausgeblendet (Einstellungen → Funktionen)."),
    notifyStep: "Erinnerung aufs Handy",
    notifyStepHint: "Jeden Tag eine Push mit dem, was bald abläuft.",
    notifyButton: "🔔 Einrichten",
    reminder: "🔔 Erinnerung aufs Handy einrichten",
    reminderLater: "Später",
    menu: "🔔 Benachrichtigungen",
    title: "🔔 Benachrichtigungen",
    intro: "Larder schickt Benachrichtigungen über Blueprints: einmal importieren, dein Handy eintragen, speichern.",
    phone: "Dein Handy",
    noPhone: "Kein Handy gefunden – in der Home Assistant App anmelden, dann erscheint es hier.",
    copyHint: "Beim Import bei „Push notification“ eintragen:",
    copy: "Kopieren",
    copied: "Kopiert.",
    test: "🧪 Testnachricht",
    testTitle: "Larder",
    testMessage: "So sieht eine Erinnerung von Larder aus. 🥫",
    testSent: "Testnachricht geschickt.",
    testFailed: "Die Testnachricht ging nicht raus.",
    import: "Importieren",
    adminOnly: "Blueprints importieren dürfen nur Administratoren.",
    steps: "So geht's: Importieren antippen → Home Assistant öffnet den Import → „Blueprint importieren“ → „Automatisierung erstellen“ → Handy eintragen → Speichern.",
    blueprints: {
      expiry_notification: ["Tägliche Zusammenfassung", "Was bald abläuft, mit Knöpfen Verbraucht, Einfrieren, +2 Tage – der wichtigste."],
      battery_alerts: ["Batterien & Akkus", "Wenn ein Gerät fast leere Batterien hat oder ein Akku geladen werden muss."],
      stocktake_due: ["Inventur der Woche", "Samstags ein Fach zum Durchsehen."],
      medicine_reminder: ["Medikamente & Gutscheine", "Was in der Hausapotheke abläuft und Gutscheine vor dem Verfall."],
      weekly_review: ["Wochenrückblick", "Gegessen und weggeworfen, was nächste Woche abläuft."],
      rescue_list: ["Retten-Liste", "Was diese Woche weg muss, mit „In den Wochenplan“."],
      meal_today: ["Was gibt's heute?", "Das geplante Gericht am Nachmittag."],
      stock_alerts: ["Bald leer, Rückrufe, Wechsel", "Wenn etwas ausgeht, zurückgerufen wird oder gewechselt werden muss."],
    },
    watch: "👁 Produkt beobachten",
    watchTitle: "Produkt beobachten",
    watchIntro: "Für Produkte, die gerade nicht da sind: Larder setzt sie auf die Einkaufsliste, sobald weniger als das Minimum da ist – also jetzt gleich.",
    watchName: "Produkt",
    watchNamePlaceholder: "z. B. Kaffee",
    watchMin: "Immer mindestens",
    watchSave: "Beobachten",
    watchSaved: (name, min) => `${name}: mindestens ${min} – steht auf der Einkaufsliste.`,
    watchFailed: "Konnte nicht gespeichert werden.",
    cancel: "Abbrechen",
    close: "Schließen",
  },
  en: {
    containersStep: "Reusable containers?",
    containersHint: "Boxes with a QR code or NFC tag, e.g. Zwilling Fresh & Save. Without them Larder shows only packs and bags.",
    containersYes: "Yes, with containers",
    containersNo: "No, only packs",
    containersSaved: (on) => (on ? "Containers are switched on." : "Only packs – containers are hidden (Settings → Features)."),
    notifyStep: "A reminder on your phone",
    notifyStepHint: "Every day a push with what expires soon.",
    notifyButton: "🔔 Set up",
    reminder: "🔔 Set up a reminder on your phone",
    reminderLater: "Later",
    menu: "🔔 Notifications",
    title: "🔔 Notifications",
    intro: "Larder sends notifications through blueprints: import once, enter your phone, save.",
    phone: "Your phone",
    noPhone: "No phone found – sign in with the Home Assistant app, then it shows up here.",
    copyHint: "When importing, enter at “Push notification”:",
    copy: "Copy",
    copied: "Copied.",
    test: "🧪 Test message",
    testTitle: "Larder",
    testMessage: "This is what a reminder from Larder looks like. 🥫",
    testSent: "Test message sent.",
    testFailed: "The test message could not be sent.",
    import: "Import",
    adminOnly: "Only administrators can import blueprints.",
    steps: "How: tap Import → Home Assistant opens the import → “Import blueprint” → “Create automation” → enter your phone → Save.",
    blueprints: {
      expiry_notification: ["Daily summary", "What expires soon, with buttons Used, Freeze, +2 days – the most important one."],
      battery_alerts: ["Batteries & rechargeables", "When a device runs low on batteries or a rechargeable needs charging."],
      stocktake_due: ["Stocktake of the week", "On Saturdays one compartment to check."],
      medicine_reminder: ["Medicines & vouchers", "What expires in the medicine cabinet and vouchers before they expire."],
      weekly_review: ["Weekly review", "Eaten and thrown away, what expires next week."],
      rescue_list: ["Rescue list", "What has to go this week, with “Into the meal plan”."],
      meal_today: ["What's for dinner?", "The planned dish in the afternoon."],
      stock_alerts: ["Running low, recalls, changes", "When something runs out, is recalled or needs replacing."],
    },
    watch: "👁 Watch a product",
    watchTitle: "Watch a product",
    watchIntro: "For products that are not there right now: Larder puts them on the shopping list as soon as there is less than the minimum – so right away.",
    watchName: "Product",
    watchNamePlaceholder: "e.g. coffee",
    watchMin: "Always at least",
    watchSave: "Watch",
    watchSaved: (name, min) => `${name}: at least ${min} – on the shopping list.`,
    watchFailed: "Could not be saved.",
    cancel: "Cancel",
    close: "Close",
  },
  fr: {
    containersStep: "Boîtes réutilisables ?",
    containersHint: "Boîtes avec code QR ou tag NFC, p. ex. Zwilling Fresh & Save. Sans elles, Larder n'affiche que paquets et sachets.",
    containersYes: "Oui, avec boîtes",
    containersNo: "Non, seulement des paquets",
    containersSaved: (on) => (on ? "Les boîtes sont activées." : "Seulement des paquets – les boîtes sont masquées (Paramètres → Fonctions)."),
    notifyStep: "Un rappel sur ton téléphone",
    notifyStepHint: "Chaque jour une notification avec ce qui expire bientôt.",
    notifyButton: "🔔 Configurer",
    reminder: "🔔 Configurer un rappel sur le téléphone",
    reminderLater: "Plus tard",
    menu: "🔔 Notifications",
    title: "🔔 Notifications",
    intro: "Larder envoie des notifications via des blueprints : importer une fois, indiquer ton téléphone, enregistrer.",
    phone: "Ton téléphone",
    noPhone: "Aucun téléphone trouvé – connecte-toi avec l'app Home Assistant.",
    copyHint: "À l'import, saisir dans « Push notification » :",
    copy: "Copier",
    copied: "Copié.",
    test: "🧪 Message test",
    testMessage: "Voici à quoi ressemble un rappel de Larder. 🥫",
    testSent: "Message test envoyé.",
    testFailed: "Le message test n'a pas pu être envoyé.",
    import: "Importer",
    adminOnly: "Seuls les administrateurs peuvent importer des blueprints.",
    watch: "👁 Surveiller un produit",
    watchTitle: "Surveiller un produit",
    watchName: "Produit",
    watchNamePlaceholder: "p. ex. café",
    watchMin: "Toujours au moins",
    watchSave: "Surveiller",
    cancel: "Annuler",
    close: "Fermer",
  },
  nl: {
    containersStep: "Herbruikbare dozen?",
    containersHint: "Dozen met QR-code of NFC-tag, bijv. Zwilling Fresh & Save. Zonder toont Larder alleen verpakkingen en zakjes.",
    containersYes: "Ja, met dozen",
    containersNo: "Nee, alleen verpakkingen",
    notifyStep: "Een herinnering op je telefoon",
    notifyStepHint: "Elke dag een melding met wat binnenkort verloopt.",
    notifyButton: "🔔 Instellen",
    reminder: "🔔 Herinnering op je telefoon instellen",
    reminderLater: "Later",
    menu: "🔔 Meldingen",
    title: "🔔 Meldingen",
    phone: "Je telefoon",
    copy: "Kopiëren",
    copied: "Gekopieerd.",
    test: "🧪 Testbericht",
    import: "Importeren",
    watch: "👁 Product volgen",
    watchTitle: "Product volgen",
    watchName: "Product",
    watchMin: "Altijd minstens",
    watchSave: "Volgen",
    cancel: "Annuleren",
    close: "Sluiten",
  },
};

export function simpleTexts(hass) {
  return pickLang(TEXT, hass);
}

/** Notify actions of the Home Assistant app ("mobile_app_…"), named like the phone. */
export function phoneTargets(hass) {
  const notify = (hass && hass.services && hass.services.notify) || {};
  return Object.keys(notify)
    .filter((name) => name.startsWith("mobile_app_"))
    .sort()
    .map((name) => ({ action: `notify.${name}`, name: name.replace(/^mobile_app_/, "").replace(/_/g, " ") }));
}

const DONE_KEY = "larder-notify-done";
const PHONE_KEY = "larder-notify-phone";

function stored(key) {
  try {
    return window.localStorage.getItem(key) || "";
  } catch {
    return "";
  }
}

function store(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* only for this session */
  }
}

export function installSimple(Dashboard, { el, DOMAIN, isAdmin }) {
  const proto = Dashboard.prototype;
  const button = (cls, label, onClick) => {
    const b = el("button", cls, label);
    b.type = "button";
    if (onClick) b.addEventListener("click", onClick);
    return b;
  };

  /** Extra rows of "Let's go": containers yes/no (administrators) and the reminder on the phone. */
  proto.startExtraRows = function startExtraRows() {
    const hass = this._hass;
    const t = simpleTexts(hass);
    const before = [];
    if (isAdmin(hass)) {
      const row = el("div", "boughtrow");
      row.dataset.step = "containers";
      const text = el("span", "name");
      text.append(el("span", "", `🥡 ${t.containersStep}`), el("span", "sub", t.containersHint));
      const pick = el("select");
      pick.dataset.role = "start-containers";
      pick.setAttribute("aria-label", t.containersStep);
      for (const [value, label] of [["on", t.containersYes], ["off", t.containersNo]]) {
        const o = el("option", "", label);
        o.value = value;
        pick.append(o);
      }
      pick.value = this.feature("containers") ? "on" : "off";
      pick.addEventListener("change", async () => {
        pick.disabled = true;
        try {
          const res = await hass.callWS({ type: `${DOMAIN}/feature_set`, name: "containers", on: pick.value === "on" });
          if (res && res.features) this.applyFeatures(res.features);
          this.showNotice(t.containersSaved(pick.value === "on"));
        } catch (err) {
          this.showNotice((err && err.message) || String(err));
        } finally {
          pick.disabled = false;
        }
      });
      row.append(text, pick);
      before.push(row);
    }
    const notify = el("div", "boughtrow");
    notify.dataset.step = "4";
    const done = stored(DONE_KEY) === "1";
    if (done) notify.classList.add("done");
    const ntext = el("span", "name");
    ntext.append(el("span", "", `${done ? "✅" : "4."} ${t.notifyStep}`), el("span", "sub", t.notifyStepHint));
    const go = button(done ? "" : "primary", t.notifyButton, () => this.openNotifySetup());
    go.dataset.role = "start-notify";
    notify.append(ntext, go);
    return { before, after: [notify] };
  };

  /** Start page line until a blueprint was imported (administrators; "Later" hides it for 30 days). */
  proto.notifyReminder = function notifyReminder() {
    const hass = this._hass;
    if (!isAdmin(hass) || stored(DONE_KEY) === "1") return null;
    const later = Number(stored(`${DONE_KEY}-later`) || 0);
    if (later && Date.now() < later) return null;
    const t = simpleTexts(hass);
    const line = el("div", "putreminder");
    line.dataset.role = "notify-reminder";
    const open = button("link", t.reminder, () => this.openNotifySetup());
    open.dataset.role = "notify-reminder-open";
    const hide = button("link", t.reminderLater, () => {
      store(`${DONE_KEY}-later`, String(Date.now() + 30 * 86400000));
      this._sig = "";
      this._update();
    });
    hide.dataset.role = "notify-reminder-later";
    line.append(open, hide);
    return line;
  };

  /** #321: the phone, a test push and the blueprints with one-tap import. */
  proto.openNotifySetup = function openNotifySetup() {
    const hass = this._hass;
    const t = simpleTexts(hass);
    const admin = isAdmin(hass);
    const phones = phoneTargets(hass);
    const status = el("p", "hint");
    status.dataset.role = "notify-status";
    const parts = [el("h2", "", t.title), el("p", "hint", t.intro)];
    let current = phones.find((p) => p.action === stored(PHONE_KEY)) || phones[0] || null;
    const action = el("code", "notifyaction", current ? current.action : "");
    action.dataset.role = "notify-action";
    if (phones.length) {
      const pick = el("select");
      pick.dataset.role = "notify-phone";
      for (const p of phones) {
        const o = el("option", "", p.name);
        o.value = p.action;
        pick.append(o);
      }
      pick.value = current.action;
      pick.addEventListener("change", () => {
        current = phones.find((p) => p.action === pick.value) || null;
        action.textContent = current ? current.action : "";
        store(PHONE_KEY, pick.value);
      });
      const label = el("label", "", t.phone);
      label.append(pick);
      const copy = button("", t.copy, async () => {
        try {
          await navigator.clipboard.writeText(action.textContent);
          status.textContent = t.copied;
        } catch {
          status.textContent = action.textContent;
        }
      });
      copy.dataset.role = "notify-copy";
      const test = button("", t.test, async () => {
        if (!current) return;
        try {
          await hass.callService("notify", current.action.replace(/^notify\./, ""), { title: t.testTitle, message: t.testMessage });
          status.textContent = t.testSent;
        } catch {
          status.textContent = t.testFailed;
        }
      });
      test.dataset.role = "notify-test";
      const row = el("div", "notifyrow");
      row.append(action, copy, test);
      parts.push(label, el("p", "hint", t.copyHint), row, status);
    } else {
      parts.push(el("p", "hint warn", t.noPhone));
    }
    const list = el("div", "notifylist");
    for (const name of BLUEPRINTS) {
      const [title, sub] = (t.blueprints || TEXT.en.blueprints)[name] || TEXT.en.blueprints[name];
      const row = el("div", "boughtrow");
      row.dataset.blueprint = name;
      const text = el("span", "name");
      text.append(el("span", "", title), el("span", "sub", sub));
      row.append(text);
      if (admin) {
        const link = el("a", "pdf", t.import);
        link.href = blueprintImportUrl(name);
        link.target = "_blank";
        link.rel = "noopener";
        link.dataset.role = "notify-import";
        link.addEventListener("click", () => store(DONE_KEY, "1"));
        row.append(link);
      }
      list.append(row);
    }
    parts.push(el("p", "hint", admin ? t.steps : t.adminOnly), list);
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.close, () => this._closeDialog()));
    parts.push(buttons);
    this._form.replaceChildren(...parts);
    this._submit = null;
    this._overlay.hidden = false;
  };

  proto.watchLabel = function watchLabel() {
    return simpleTexts(this._hass).watch;
  };

  /** #323: minimum stock for a product that is not in stock (yet). */
  proto.openWatchProduct = function openWatchProduct(onDone = null) {
    const hass = this._hass;
    const t = simpleTexts(hass);
    const name = el("input");
    name.type = "text";
    name.maxLength = 120;
    name.placeholder = t.watchNamePlaceholder;
    name.dataset.f = "watch-name";
    const min = el("input");
    min.type = "number";
    min.min = "1";
    min.max = "99";
    min.value = "1";
    min.inputMode = "numeric";
    min.dataset.f = "watch-min";
    const field = (label, input) => {
      const wrap = el("label", "", label);
      wrap.append(input);
      return wrap;
    };
    const error = el("div", "error");
    error.setAttribute("role", "alert");
    const submit = button("submit", t.watchSave, null);
    submit.type = "submit";
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.cancel, () => this._closeDialog()), submit);
    this._form.replaceChildren(el("h2", "", t.watchTitle), el("p", "hint", t.watchIntro), field(t.watchName, name), field(t.watchMin, min), error, buttons);
    this._submit = async () => {
      const content = name.value.trim();
      const value = Math.max(1, Math.min(99, parseInt(min.value, 10) || 1));
      if (!content) {
        name.focus();
        return;
      }
      try {
        const res = await hass.callWS({
          type: `${DOMAIN}/stock_min`,
          content,
          min: value,
          kind: this._opts && this._opts.scope === "household" ? "household" : "pack",
        });
        this._closeDialog();
        this.showNotice(t.watchSaved(content, value));
        if (onDone) onDone(res);
      } catch (err) {
        error.textContent = (err && err.message) || t.watchFailed;
      }
    };
    this._overlay.hidden = false;
    name.focus();
  };
}
