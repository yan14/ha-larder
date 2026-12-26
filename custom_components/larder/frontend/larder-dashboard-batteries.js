/**
 * Larder dashboard (6.22, Block 70): batteries and rechargeables.
 *
 * #307 battery types in stock (with a minimum per type), #308 devices with batteries from Home Assistant (type,
 * number, *Replaced*), #265 rechargeables (interval, last charged, cycles, *Charged*). One dialog under
 * More → 🔋 Batteries & rechargeables, and one line on the start page when something needs doing.
 * `installBatteries` attaches the methods to the dashboard class.
 */

const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    menu: "🔋 Batterien, Akkus & Wechsel",
    title: "🔋 Batterien, Akkus & Wechsel",
    reminder: (devices, charge) =>
      [devices ? `🔋 ${devices} ${devices === 1 ? "Gerät braucht" : "Geräte brauchen"} Batterien` : "", charge ? `🔌 ${charge} ${charge === 1 ? "Akku" : "Akkus"} laden` : ""]
        .filter(Boolean)
        .join(" · "),
    devices: "Geräte mit Batterie",
    devicesNone: "Keine Geräte mit Batterie-Sensor gefunden.",
    threshold: "Hinweis unter (%)",
    type: "Typ",
    typeNone: "– Typ wählen –",
    typeOther: "Anderer …",
    typeAsk: "Batterietyp (z. B. CR2450)",
    count: "Anzahl",
    auto: "erkannt",
    inStock: (n) => (n ? `${n} im Vorrat` : "keine im Vorrat"),
    replaced: "🔋 Gewechselt",
    replacedOn: (d) => `gewechselt ${d}`,
    replacedDone: (r) => (r.missing ? `🔋 ${r.name}: ${r.taken} entnommen, ${r.missing} fehlen – stehen auf der Einkaufsliste.` : `🔋 ${r.name}: ${r.taken} ${r.type || ""} aus dem Vorrat genommen.`),
    stock: "Vorrat nach Typ",
    stockNone: "Noch keine Batterien im Vorrat – als Haushaltsartikel einlagern (z. B. „Varta AA 8er“), der Typ wird aus dem Namen erkannt.",
    minimum: "Mindestens",
    used: (n) => `in ${n} ${n === 1 ? "Gerät" : "Geräten"}`,
    listed: "🛒 auf der Liste",
    rechargeables: "Akkus",
    rechargeablesHint: "Kamera, Werkzeug, Eneloops … – mit Lade-Intervall erinnert Larder ans Laden.",
    rechargeableNone: "Noch kein Akku.",
    name: "Name",
    interval: "Laden alle … Tage (0 = nie erinnern)",
    add: "＋ Akku",
    save: "Speichern",
    charged: "⚡ Geladen",
    empty: "🪫 Leer",
    emptyDone: (n) => `🪫 ${n} ist leer.`,
    stateCharged: "geladen",
    stateEmpty: "🪫 leer",
    batteryType: "Typ (optional)",
    batteryCount: "Stück",
    lastLabel: "Zuletzt geladen",
    stateLabel: "Zustand",
    tagged: "🏷 Tag",
    tagRemove: "Tag entfernen",
    assignTitle: "🔌 Als Akku oder 🔁 Wechsel",
    assignHint: "Ein Scan fragt dann auf dem Handy: geladen oder leer? – bzw. heute gewechselt?",
    assignNew: "＋ Neuer Akku …",
    assignName: "Name (z. B. Akkuschrauber oder Box 1)",
    assignSave: "Tag zuordnen",
    assignDone: (n) => `🔌 Tag gehört jetzt zu ${n}.`,
    rechargeableStock: (n, c) => `${n} ${n === 1 ? "Akku" : "Akkus"} (${c} geladen)`,
    chargedDone: (n) => `⚡ ${n} geladen.`,
    lastCharged: (d) => (d ? `zuletzt ${d}` : "noch nie geladen"),
    every: (n) => (n ? `alle ${n} Tage` : "ohne Erinnerung"),
    cycles: (n) => `${n} ${n === 1 ? "Zyklus" : "Zyklen"}`,
    due: (n) => (n ? `⚠️ seit ${n} ${n === 1 ? "Tag" : "Tagen"} fällig` : "⚠️ fällig"),
    edit: "✏️",
    delete: "🗑",
    close: "Schließen",
    failed: "Das hat nicht geklappt.",
    changes: "🔁 Wechsel",
    changesHint: "Wasserfilter, Entkalken, Rauchmelder testen … – auch ohne Vorrat. Larder erinnert, wenn es so weit ist.",
    changeNone: "Noch nichts zum Wechseln.",
    changeAdd: "＋ Wechsel",
    changeEveryLabel: "Alle",
    weeks: "Wochen",
    months: "Monate",
    lastChanged: "Zuletzt gewechselt",
    code: "Code (QR, Strichcode, Data Matrix)",
    codeKeep: "Code gespeichert – leer lassen, um ihn zu behalten",
    scan: "📷 Code scannen",
    codeRemove: "Code entfernen",
    sensor: "Sensor (optional, z. B. Filter-Rest in %)",
    sensorMode: "Fällig",
    sensorBelow: "bei höchstens",
    sensorAbove: "ab",
    sensorEvery: "alle … seit dem Wechsel",
    sensorValue: "Wert",
    changed: "🔁 Gewechselt",
    changedDone: (n) => `🔁 ${n} gewechselt.`,
    changeEvery: (w, m) => (m ? `alle ${m} ${m === 1 ? "Monat" : "Monate"}` : w ? `alle ${String(w).replace(".", ",")} ${w === 1 ? "Woche" : "Wochen"}` : ""),
    changeDue: (d) => (d == null ? "" : d < 0 ? `⚠️ seit ${-d} ${d === -1 ? "Tag" : "Tagen"} fällig` : d === 0 ? "⚠️ heute fällig" : `in ${d} ${d === 1 ? "Tag" : "Tagen"}`),
    sensorNow: (r) => (r.sensor_mode === "every" ? `${r.sensor_since ?? "–"} von ${r.sensor_value}` : `jetzt ${r.sensor_now ?? "–"} (fällig ${r.sensor_mode === "above" ? "ab" : "bei"} ${r.sensor_value})`),
    average: (n, d) => (d ? `${n}× gewechselt, im Schnitt alle ${d} Tage` : `${n}× gewechselt`),
    inStockShort: (n) => `${n} im Vorrat`,
    coded: "📷 Code",
    belongs: "Gehört zum Gerät",
    belongsNone: "– keines –",
    askChanged: "Heute gewechselt?",
    askCharged: "Geladen oder leer?",
    lastNever: "noch nie",
    level: (l) => (l == null ? "niedrig" : `${Math.round(l)} %`),
  },
  en: {
    menu: "🔋 Batteries, rechargeables & changes",
    title: "🔋 Batteries, rechargeables & changes",
    reminder: (devices, charge) =>
      [devices ? `🔋 ${devices} ${devices === 1 ? "device needs" : "devices need"} batteries` : "", charge ? `🔌 charge ${charge} ${charge === 1 ? "battery" : "batteries"}` : ""]
        .filter(Boolean)
        .join(" · "),
    devices: "Devices with batteries",
    devicesNone: "No devices with a battery sensor found.",
    threshold: "Hint below (%)",
    type: "Type",
    typeNone: "– choose type –",
    typeOther: "Other …",
    typeAsk: "Battery type (e.g. CR2450)",
    count: "Number",
    auto: "detected",
    inStock: (n) => (n ? `${n} in stock` : "none in stock"),
    replaced: "🔋 Replaced",
    replacedOn: (d) => `replaced ${d}`,
    replacedDone: (r) => (r.missing ? `🔋 ${r.name}: ${r.taken} taken, ${r.missing} missing – on the shopping list.` : `🔋 ${r.name}: ${r.taken} ${r.type || ""} taken from the stock.`),
    stock: "Stock by type",
    stockNone: "No batteries in stock yet – put them away as household items (e.g. “Varta AA 8 pack”), the type is read from the name.",
    minimum: "At least",
    used: (n) => `in ${n} ${n === 1 ? "device" : "devices"}`,
    listed: "🛒 on the list",
    rechargeables: "Rechargeables",
    rechargeablesHint: "Camera, tools, Eneloops … – with a charge interval Larder reminds you to charge.",
    rechargeableNone: "No rechargeable yet.",
    name: "Name",
    interval: "Charge every … days (0 = never remind)",
    add: "＋ Rechargeable",
    save: "Save",
    charged: "⚡ Charged",
    empty: "🪫 Empty",
    emptyDone: (n) => `🪫 ${n} is empty.`,
    stateCharged: "charged",
    stateEmpty: "🪫 empty",
    batteryType: "Type (optional)",
    batteryCount: "Pieces",
    lastLabel: "Last charged",
    stateLabel: "State",
    tagged: "🏷 Tag",
    tagRemove: "Remove tag",
    assignTitle: "🔌 As a rechargeable or 🔁 change",
    assignHint: "A scan then asks on the phone: charged or empty? – or: changed today?",
    assignNew: "＋ New rechargeable …",
    assignName: "Name (e.g. cordless drill or box 1)",
    assignSave: "Assign tag",
    assignDone: (n) => `🔌 The tag now belongs to ${n}.`,
    rechargeableStock: (n, c) => `${n} rechargeable${n === 1 ? "" : "s"} (${c} charged)`,
    chargedDone: (n) => `⚡ ${n} charged.`,
    lastCharged: (d) => (d ? `last ${d}` : "never charged"),
    every: (n) => (n ? `every ${n} days` : "no reminder"),
    cycles: (n) => `${n} ${n === 1 ? "cycle" : "cycles"}`,
    due: (n) => (n ? `⚠️ due for ${n} ${n === 1 ? "day" : "days"}` : "⚠️ due"),
    edit: "✏️",
    delete: "🗑",
    close: "Close",
    failed: "That did not work.",
    changes: "🔁 Changes",
    changesHint: "Water filter, descaling, testing the smoke detector … – also without stock. Larder reminds you when it is time.",
    changeNone: "Nothing to change yet.",
    changeAdd: "＋ Change",
    changeEveryLabel: "Every",
    weeks: "weeks",
    months: "months",
    lastChanged: "Last changed",
    code: "Code (QR, barcode, Data Matrix)",
    codeKeep: "Code saved – leave empty to keep it",
    scan: "📷 Scan code",
    codeRemove: "Remove code",
    sensor: "Sensor (optional, e.g. filter left in %)",
    sensorMode: "Due",
    sensorBelow: "at most",
    sensorAbove: "from",
    sensorEvery: "every … since the change",
    sensorValue: "Value",
    changed: "🔁 Changed",
    changedDone: (n) => `🔁 ${n} changed.`,
    changeEvery: (w, m) => (m ? `every ${m} ${m === 1 ? "month" : "months"}` : w ? `every ${w} ${w === 1 ? "week" : "weeks"}` : ""),
    changeDue: (d) => (d == null ? "" : d < 0 ? `⚠️ due for ${-d} ${d === -1 ? "day" : "days"}` : d === 0 ? "⚠️ due today" : `in ${d} ${d === 1 ? "day" : "days"}`),
    sensorNow: (r) => (r.sensor_mode === "every" ? `${r.sensor_since ?? "–"} of ${r.sensor_value}` : `now ${r.sensor_now ?? "–"} (due ${r.sensor_mode === "above" ? "from" : "at"} ${r.sensor_value})`),
    average: (n, d) => (d ? `changed ${n}×, every ${d} days on average` : `changed ${n}×`),
    inStockShort: (n) => `${n} in stock`,
    coded: "📷 Code",
    belongs: "Belongs to the appliance",
    belongsNone: "– none –",
    askChanged: "Changed today?",
    askCharged: "Charged or empty?",
    lastNever: "never",
    level: (l) => (l == null ? "low" : `${Math.round(l)} %`),
  },
  fr: {
    menu: "🔋 Piles, accus & remplacements",
    title: "🔋 Piles, accus & remplacements",
    reminder: (devices, charge) =>
      [devices ? `🔋 ${devices} appareil${devices === 1 ? "" : "s"} : piles à changer` : "", charge ? `🔌 ${charge} accu${charge === 1 ? "" : "s"} à charger` : ""].filter(Boolean).join(" · "),
    devices: "Appareils à piles",
    devicesNone: "Aucun appareil avec capteur de batterie.",
    threshold: "Alerte sous (%)",
    type: "Type",
    typeNone: "– choisir le type –",
    typeOther: "Autre …",
    typeAsk: "Type de pile (p. ex. CR2450)",
    count: "Nombre",
    auto: "détecté",
    inStock: (n) => (n ? `${n} en stock` : "aucune en stock"),
    replaced: "🔋 Remplacées",
    replacedOn: (d) => `remplacées le ${d}`,
    replacedDone: (r) => (r.missing ? `🔋 ${r.name} : ${r.taken} retirées, ${r.missing} manquent – sur la liste de courses.` : `🔋 ${r.name} : ${r.taken} ${r.type || ""} retirées du stock.`),
    stock: "Stock par type",
    stockNone: "Pas encore de piles – rangez-les comme articles ménagers (p. ex. « Varta AA x8 »), le type est lu dans le nom.",
    minimum: "Au moins",
    used: (n) => `dans ${n} appareil${n === 1 ? "" : "s"}`,
    listed: "🛒 sur la liste",
    rechargeables: "Accus",
    rechargeablesHint: "Appareil photo, outils, Eneloop … – avec un intervalle, Larder rappelle de charger.",
    rechargeableNone: "Pas encore d'accu.",
    name: "Nom",
    interval: "Charger tous les … jours (0 = jamais)",
    add: "＋ Accu",
    save: "Enregistrer",
    charged: "⚡ Chargé",
    empty: "🪫 Vide",
    emptyDone: (n) => `🪫 ${n} est vide.`,
    stateCharged: "chargé",
    stateEmpty: "🪫 vide",
    batteryType: "Type (facultatif)",
    batteryCount: "Pièces",
    lastLabel: "Dernière charge",
    stateLabel: "État",
    tagged: "🏷 Tag",
    tagRemove: "Retirer le tag",
    assignTitle: "🔌 Comme accu ou 🔁 remplacement",
    assignHint: "Un scan demande alors sur le téléphone : chargé ou vide ?",
    assignNew: "＋ Nouvel accu …",
    assignName: "Nom (p. ex. perceuse ou boîte 1)",
    assignSave: "Associer le tag",
    assignDone: (n) => `🔌 Le tag appartient maintenant à ${n}.`,
    rechargeableStock: (n, c) => `${n} accu${n === 1 ? "" : "s"} (${c} chargés)`,
    chargedDone: (n) => `⚡ ${n} chargé.`,
    lastCharged: (d) => (d ? `dernière fois ${d}` : "jamais chargé"),
    every: (n) => (n ? `tous les ${n} jours` : "sans rappel"),
    cycles: (n) => `${n} cycle${n === 1 ? "" : "s"}`,
    due: (n) => (n ? `⚠️ à charger depuis ${n} jour${n === 1 ? "" : "s"}` : "⚠️ à charger"),
    edit: "✏️",
    delete: "🗑",
    close: "Fermer",
    failed: "Cela n'a pas marché.",
    changes: "🔁 Remplacements",
    changesHint: "Filtre à eau, détartrage, test du détecteur de fumée … – aussi sans stock. Larder vous le rappelle.",
    changeNone: "Rien à remplacer pour l'instant.",
    changeAdd: "＋ Remplacement",
    changeEveryLabel: "Tous les",
    weeks: "semaines",
    months: "mois",
    lastChanged: "Dernier remplacement",
    code: "Code (QR, code-barres, Data Matrix)",
    codeKeep: "Code enregistré – laisser vide pour le garder",
    scan: "📷 Scanner un code",
    codeRemove: "Retirer le code",
    sensor: "Capteur (facultatif, p. ex. filtre restant en %)",
    sensorMode: "À faire",
    sensorBelow: "à au plus",
    sensorAbove: "à partir de",
    sensorEvery: "tous les … depuis le remplacement",
    sensorValue: "Valeur",
    changed: "🔁 Changé",
    changedDone: (n) => `🔁 ${n} changé.`,
    changeEvery: (w, m) => (m ? `tous les ${m} mois` : w ? `toutes les ${w} semaine${w === 1 ? "" : "s"}` : ""),
    changeDue: (d) => (d == null ? "" : d < 0 ? `⚠️ en retard de ${-d} jour${d === -1 ? "" : "s"}` : d === 0 ? "⚠️ aujourd'hui" : `dans ${d} jour${d === 1 ? "" : "s"}`),
    sensorNow: (r) => (r.sensor_mode === "every" ? `${r.sensor_since ?? "–"} sur ${r.sensor_value}` : `actuel ${r.sensor_now ?? "–"} (seuil ${r.sensor_value})`),
    average: (n, d) => (d ? `${n}× changé, tous les ${d} jours en moyenne` : `${n}× changé`),
    inStockShort: (n) => `${n} en stock`,
    coded: "📷 Code",
    belongs: "Appartient à l'appareil",
    belongsNone: "– aucun –",
    askChanged: "Changé aujourd'hui ?",
    askCharged: "Chargé ou vide ?",
    lastNever: "jamais",
    level: (l) => (l == null ? "faible" : `${Math.round(l)} %`),
  },
  nl: {
    menu: "🔋 Batterijen, accu's & vervangen",
    title: "🔋 Batterijen, accu's & vervangen",
    reminder: (devices, charge) =>
      [devices ? `🔋 ${devices} ${devices === 1 ? "apparaat heeft" : "apparaten hebben"} batterijen nodig` : "", charge ? `🔌 ${charge} ${charge === 1 ? "accu" : "accu's"} opladen` : ""]
        .filter(Boolean)
        .join(" · "),
    devices: "Apparaten met batterij",
    devicesNone: "Geen apparaten met batterijsensor gevonden.",
    threshold: "Melding onder (%)",
    type: "Type",
    typeNone: "– type kiezen –",
    typeOther: "Ander …",
    typeAsk: "Batterijtype (bijv. CR2450)",
    count: "Aantal",
    auto: "herkend",
    inStock: (n) => (n ? `${n} in voorraad` : "geen in voorraad"),
    replaced: "🔋 Vervangen",
    replacedOn: (d) => `vervangen ${d}`,
    replacedDone: (r) => (r.missing ? `🔋 ${r.name}: ${r.taken} genomen, ${r.missing} ontbreken – op de boodschappenlijst.` : `🔋 ${r.name}: ${r.taken} ${r.type || ""} uit de voorraad genomen.`),
    stock: "Voorraad per type",
    stockNone: "Nog geen batterijen – berg ze op als huishoudartikel (bijv. „Varta AA 8 stuks”), het type wordt uit de naam gehaald.",
    minimum: "Minstens",
    used: (n) => `in ${n} ${n === 1 ? "apparaat" : "apparaten"}`,
    listed: "🛒 op de lijst",
    rechargeables: "Accu's",
    rechargeablesHint: "Camera, gereedschap, Eneloops … – met een laadinterval herinnert Larder je aan opladen.",
    rechargeableNone: "Nog geen accu.",
    name: "Naam",
    interval: "Opladen elke … dagen (0 = nooit herinneren)",
    add: "＋ Accu",
    save: "Opslaan",
    charged: "⚡ Opgeladen",
    empty: "🪫 Leeg",
    emptyDone: (n) => `🪫 ${n} is leeg.`,
    stateCharged: "opgeladen",
    stateEmpty: "🪫 leeg",
    batteryType: "Type (optioneel)",
    batteryCount: "Stuks",
    lastLabel: "Laatst opgeladen",
    stateLabel: "Toestand",
    tagged: "🏷 Tag",
    tagRemove: "Tag verwijderen",
    assignTitle: "🔌 Als accu of 🔁 vervangen",
    assignHint: "Een scan vraagt dan op de telefoon: opgeladen of leeg?",
    assignNew: "＋ Nieuwe accu …",
    assignName: "Naam (bijv. accuboormachine of box 1)",
    assignSave: "Tag koppelen",
    assignDone: (n) => `🔌 De tag hoort nu bij ${n}.`,
    rechargeableStock: (n, c) => `${n} accu${n === 1 ? "" : "'s"} (${c} opgeladen)`,
    chargedDone: (n) => `⚡ ${n} opgeladen.`,
    lastCharged: (d) => (d ? `laatst ${d}` : "nog nooit opgeladen"),
    every: (n) => (n ? `elke ${n} dagen` : "geen herinnering"),
    cycles: (n) => `${n} ${n === 1 ? "cyclus" : "cycli"}`,
    due: (n) => (n ? `⚠️ sinds ${n} ${n === 1 ? "dag" : "dagen"} nodig` : "⚠️ nodig"),
    edit: "✏️",
    delete: "🗑",
    close: "Sluiten",
    failed: "Dat is niet gelukt.",
    changes: "🔁 Vervangen",
    changesHint: "Waterfilter, ontkalken, rookmelder testen … – ook zonder voorraad. Larder herinnert je eraan.",
    changeNone: "Nog niets om te vervangen.",
    changeAdd: "＋ Vervangen",
    changeEveryLabel: "Elke",
    weeks: "weken",
    months: "maanden",
    lastChanged: "Laatst vervangen",
    code: "Code (QR, streepjescode, Data Matrix)",
    codeKeep: "Code opgeslagen – leeg laten om te bewaren",
    scan: "📷 Code scannen",
    codeRemove: "Code verwijderen",
    sensor: "Sensor (optioneel, bijv. filter over in %)",
    sensorMode: "Nodig",
    sensorBelow: "bij hoogstens",
    sensorAbove: "vanaf",
    sensorEvery: "elke … sinds het vervangen",
    sensorValue: "Waarde",
    changed: "🔁 Vervangen",
    changedDone: (n) => `🔁 ${n} vervangen.`,
    changeEvery: (w, m) => (m ? `elke ${m} ${m === 1 ? "maand" : "maanden"}` : w ? `elke ${w} ${w === 1 ? "week" : "weken"}` : ""),
    changeDue: (d) => (d == null ? "" : d < 0 ? `⚠️ ${-d} ${d === -1 ? "dag" : "dagen"} te laat` : d === 0 ? "⚠️ vandaag" : `over ${d} ${d === 1 ? "dag" : "dagen"}`),
    sensorNow: (r) => (r.sensor_mode === "every" ? `${r.sensor_since ?? "–"} van ${r.sensor_value}` : `nu ${r.sensor_now ?? "–"} (grens ${r.sensor_value})`),
    average: (n, d) => (d ? `${n}× vervangen, gemiddeld elke ${d} dagen` : `${n}× vervangen`),
    inStockShort: (n) => `${n} op voorraad`,
    coded: "📷 Code",
    belongs: "Hoort bij apparaat",
    belongsNone: "– geen –",
    askChanged: "Vandaag vervangen?",
    askCharged: "Opgeladen of leeg?",
    lastNever: "nooit",
    level: (l) => (l == null ? "laag" : `${Math.round(l)} %`),
  },
};

export function batteryTexts(hass) {
  return pickLang(TEXT, hass);
}

export function installBatteries(Dashboard, { el, DOMAIN }) {
  const proto = Dashboard.prototype;
  const button = (cls, text, onClick) => {
    const b = el("button", cls, text);
    b.type = "button";
    if (onClick) b.addEventListener("click", onClick);
    return b;
  };
  const numberInput = (value, min, max, role) => {
    const input = el("input");
    input.type = "number";
    input.min = String(min);
    input.max = String(max);
    input.value = String(value);
    input.dataset.f = role;
    return input;
  };
  const day = (iso, lang) => {
    if (!iso) return "";
    try {
      return new Date(`${iso}T12:00:00`).toLocaleDateString(lang, { day: "numeric", month: "short" });
    } catch {
      return iso;
    }
  };

  /** 6.31 (#318): one code with the scanner of the Home Assistant app (QR, barcode, Data Matrix); null if none. */
  proto.scanCode = function scanCode() {
    const external = this._hass && this._hass.auth && this._hass.auth.external;
    if (!this._hasQrScanner || !this._hasQrScanner() || typeof external.addCommandHandler !== "function") return Promise.resolve(null);
    const t = batteryTexts(this._hass);
    return new Promise((resolve) => {
      const original = external._commandHandler;
      const handler = (msg) => {
        if (msg && msg.command === "bar_code/scan_result") {
          external.addCommandHandler(original);
          external.fireMessage({ type: "bar_code/close" });
          resolve(String((msg.payload && msg.payload.rawValue) || "").trim() || null);
        } else if (msg && msg.command === "bar_code/aborted") {
          external.addCommandHandler(original);
          resolve(null);
        }
        return original ? original(msg) : undefined;
      };
      external.addCommandHandler(handler);
      external.fireMessage({ type: "bar_code/scan", payload: { title: t.scan, description: t.code, alternative_option_label: t.close } });
    });
  };

  /** 6.31 (#318): the code field of a rechargeable or a change item – typed, pasted or scanned. */
  const codeField = (dash, t, item, role) => {
    const wrap = el("label", "field");
    const row = el("div", "coderow");
    const input = el("input");
    input.type = "text";
    input.maxLength = 500;
    input.dataset.f = `${role}-code`;
    if (item && item.code) input.placeholder = t.codeKeep;
    row.append(input);
    let cleared = false;
    if (dash._hasQrScanner && dash._hasQrScanner()) {
      const scan = button("outline", t.scan, async () => {
        const code = await dash.scanCode();
        if (code) input.value = code;
      });
      scan.dataset.role = `${role}-scan`;
      row.append(scan);
    }
    if (item && (item.code || item.tag)) {
      const clear = button("outline", "✕", () => {
        cleared = true;
        input.value = "";
        input.placeholder = "";
        clear.remove();
      });
      clear.dataset.role = `${role}-code-clear`;
      clear.setAttribute("aria-label", t.codeRemove);
      row.append(clear);
    }
    wrap.append(el("span", "", t.code), row);
    const value = () => {
      if (input.value.trim()) return { code: input.value.trim() };
      if (cleared) return { code: null, tag_id: null };
      return {};
    };
    return { wrap, value };
  };

  proto.loadBatteries = async function loadBatteries() {
    const hass = this._hass;
    if (!hass || !hass.callWS) return null;
    try {
      this._batteries = await hass.callWS({ type: `${DOMAIN}/batteries` });
    } catch {
      this._batteries = null;
    }
    this._sig = "";
    this._update();
    return this._batteries;
  };

  /** One line on the start page when a device needs batteries or a rechargeable is due. */
  proto.batteryReminder = function batteryReminder() {
    const data = this._batteries;
    if (!data || (this.feature && !this.feature("household"))) return null;
    const devices = (data.devices || []).filter((d) => d.low).length;
    const charge = (data.rechargeables || []).filter((r) => r.due).length;
    if (!devices && !charge) return null;
    const b = button("link putreminder", batteryTexts(this._hass).reminder(devices, charge), () => this.openBatteries());
    b.dataset.role = "battery-reminder";
    return b;
  };

  /** 6.23 (#314): the "new tag" dialog – the tag for a rechargeable (existing or new). */
  proto._rechargeableChoices = function _rechargeableChoices(tagId) {
    const hass = this._hass;
    const t = batteryTexts(hass);
    const box = el("div", "shortcutchoices");
    box.dataset.role = "assign-rechargeable";
    box.append(el("h3", "", t.assignTitle), el("p", "hint", t.assignHint));
    const select = el("select");
    select.dataset.f = "assign-rechargeable";
    const name = el("input");
    name.type = "text";
    name.maxLength = 60;
    name.placeholder = t.assignName;
    name.dataset.f = "assign-rechargeable-name";
    const fill = (data) => {
      select.replaceChildren();
      // 6.31 (#318): change items too ("🔁 Wasserfilter")
      const rows = [...(data.rechargeables || []).map((r) => [r.id, r.name]), ...(data.changes || []).map((c) => [`change:${c.key}`, `🔁 ${c.name}`]), ["", t.assignNew]];
      for (const [value, label] of rows) {
        const o = el("option", "", label);
        o.value = value;
        select.append(o);
      }
      name.hidden = Boolean(select.value);
    };
    select.addEventListener("change", () => (name.hidden = Boolean(select.value)));
    fill(this._batteries || {});
    if (!this._batteries) this.loadBatteries().then((d) => d && fill(d));
    const save = button("outline", t.assignSave, async () => {
      const list = (this._batteries && this._batteries.rechargeables) || [];
      const change = ((this._batteries && this._batteries.changes) || []).find((c) => `change:${c.key}` === select.value);
      const chosen = list.find((r) => r.id === select.value);
      const label = change ? change.name : chosen ? chosen.name : name.value.trim();
      if (!label) return;
      try {
        if (change) await hass.callWS({ type: `${DOMAIN}/change_save`, key: change.key, name: change.name, tag_id: tagId });
        else
          await hass.callWS({
            type: `${DOMAIN}/rechargeable_save`,
            ...(chosen ? { key: chosen.id, interval: chosen.interval } : { interval: 0 }),
            name: label,
            tag_id: tagId,
          });
      } catch {
        this.showNotice(t.failed);
        return;
      }
      this._closeDialog();
      this.showNotice(t.assignDone(label));
      this.loadBatteries();
    });
    save.dataset.role = "assign-rechargeable-save";
    const row = el("div", "buttons");
    row.append(select, name, save);
    box.append(row);
    return box;
  };

  proto.openBatteries = async function openBatteries(data) {
    const hass = this._hass;
    const t = batteryTexts(hass);
    const lang = String(hass.language || "en");
    if (!data) data = await this.loadBatteries();
    if (!data) {
      this.showNotice(t.failed);
      return;
    }
    const call = async (msg, after) => {
      try {
        const res = await hass.callWS({ ...msg, type: `${DOMAIN}/${msg.type}` });
        if (after) after(res);
        const fresh = res && res.devices ? res : res && res.overview ? res.overview : await this.loadBatteries();
        this._batteries = fresh;
        this.openBatteries(fresh);
      } catch {
        this.showNotice(t.failed);
      }
    };
    const parts = [el("h2", "", t.title)];

    // ---- devices ----
    const devBox = el("div", "batterybox");
    devBox.dataset.role = "battery-devices";
    const head = el("div", "batteryhead");
    head.append(el("h3", "", t.devices));
    const thr = el("label", "inline");
    const thrInput = numberInput(data.threshold, 1, 90, "battery-threshold");
    thrInput.addEventListener("change", () => call({ type: "battery_threshold", value: Number(thrInput.value) || 20 }));
    thr.append(el("span", "sub", t.threshold), thrInput);
    head.append(thr);
    devBox.append(head);
    if (!(data.devices || []).length) devBox.append(el("p", "hint", t.devicesNone));
    for (const d of data.devices || []) {
      const row = el("div", `batteryrow${d.low ? " low" : ""}`);
      row.dataset.device = d.device_id;
      const name = el("div", "name");
      name.append(el("span", "", d.name), el("span", "sub", [d.area, t.level(d.level), d.replaced ? t.replacedOn(day(d.replaced, lang)) : ""].filter(Boolean).join(" · ")));
      const select = el("select");
      select.dataset.f = "battery-type";
      select.setAttribute("aria-label", `${t.type}: ${d.name}`); // 6.33 (#332)
      const options = [["", t.typeNone], ...(data.options || []).map((o) => [o, o])];
      if (d.type && !(data.options || []).includes(d.type)) options.push([d.type, d.type]);
      options.push(["__other", t.typeOther]);
      for (const [value, label] of options) {
        const o = el("option", "", label);
        o.value = value;
        select.append(o);
      }
      select.value = d.type || "";
      const count = numberInput(d.count || 1, 1, 24, "battery-count");
      count.setAttribute("aria-label", `${t.count}: ${d.name}`);
      count.className = "small";
      const save = () => {
        let battery = select.value;
        if (battery === "__other") {
          battery = (window.prompt(t.typeAsk) || "").trim();
          if (!battery) {
            select.value = d.type || "";
            return;
          }
        }
        call({ type: "battery_device_set", device_id: d.device_id, battery: battery || null, count: Number(count.value) || 1 });
      };
      select.addEventListener("change", save);
      count.addEventListener("change", save);
      const status = el("span", `sub${d.type && !d.enough ? " warn" : ""}`, d.type ? `${t.inStock(d.in_stock)}${d.source === "auto" ? ` · ${t.auto}` : ""}` : "");
      const swap = button(d.low ? "submit" : "outline", t.replaced, () =>
        call({ type: "battery_replaced", device_id: d.device_id }, (res) => this.showNotice(t.replacedDone(res))),
      );
      swap.dataset.role = "battery-replaced";
      const controls = el("div", "batterycontrols");
      controls.append(select, el("span", "sub", "×"), count, swap);
      row.append(name, controls, status);
      devBox.append(row);
    }
    parts.push(devBox);

    // ---- stock by type ----
    const stockBox = el("div", "batterybox");
    stockBox.dataset.role = "battery-stock";
    stockBox.append(el("h3", "", t.stock));
    if (!(data.types || []).some((r) => r.count || r.minimum)) stockBox.append(el("p", "hint", t.stockNone));
    for (const r of data.types || []) {
      const row = el("div", "batteryrow");
      row.dataset.battery = r.type;
      const name = el("div", "name");
      name.append(
        el("span", "", `${r.type} · ${r.count}`),
        el(
          "span",
          "sub",
          [
            r.products.map((p) => `${p.name} (${p.count})`).join(", "),
            r.rechargeable && r.rechargeable.count ? t.rechargeableStock(r.rechargeable.count, r.rechargeable.charged) : "",
            r.devices ? t.used(r.devices) : "",
            r.listed ? t.listed : "",
          ]
            .filter(Boolean)
            .join(" · "),
        ),
      );
      const min = el("label", "inline");
      const minInput = numberInput(r.minimum || 0, 0, 200, "battery-minimum");
      minInput.className = "small";
      minInput.addEventListener("change", () => call({ type: "battery_minimum", battery: r.type, min: Number(minInput.value) || 0 }));
      min.append(el("span", "sub", t.minimum), minInput);
      row.append(name, min);
      stockBox.append(row);
    }
    parts.push(stockBox);

    // ---- rechargeables ----
    const accBox = el("div", "batterybox");
    accBox.dataset.role = "battery-rechargeables";
    accBox.append(el("h3", "", t.rechargeables), el("p", "hint", t.rechargeablesHint));
    const editor = (item) => {
      const form = el("div", "batteryedit");
      const nameWrap = el("label", "field");
      const name = el("input");
      name.type = "text";
      name.maxLength = 60;
      name.value = item ? item.name : "";
      name.dataset.f = "rechargeable-name";
      nameWrap.append(el("span", "", t.name), name);
      const intWrap = el("label", "field");
      const interval = numberInput(item ? item.interval : 30, 0, 730, "rechargeable-interval");
      intWrap.append(el("span", "", t.interval), interval);
      // 6.23 (#315): a box of 12 × AA
      const typeWrap = el("label", "field");
      const type = el("select");
      type.dataset.f = "rechargeable-type";
      for (const [value, label] of [["", "–"], ...(data.options || []).map((o) => [o, o])]) {
        const o = el("option", "", label);
        o.value = value;
        type.append(o);
      }
      type.value = (item && item.battery) || "";
      typeWrap.append(el("span", "", t.batteryType), type);
      const countWrap = el("label", "field");
      const count = numberInput(item ? item.count || 1 : 1, 1, 200, "rechargeable-count");
      countWrap.append(el("span", "", t.batteryCount), count);
      // 6.24 (#316): the real state when entering existing rechargeables
      const lastWrap = el("label", "field");
      const last = el("input");
      last.type = "date";
      last.value = (item && item.last) || "";
      last.max = new Date().toISOString().slice(0, 10);
      last.dataset.f = "rechargeable-last";
      lastWrap.append(el("span", "", t.lastLabel), last);
      const stateWrap = el("label", "field");
      const stateSel = el("select");
      stateSel.dataset.f = "rechargeable-state";
      for (const [value, label] of [["charged", t.stateCharged], ["empty", t.stateEmpty]]) {
        const o = el("option", "", label);
        o.value = value;
        stateSel.append(o);
      }
      stateSel.value = (item && item.state) || "charged";
      stateWrap.append(el("span", "", t.stateLabel), stateSel);
      const code = codeField(this, t, item, "rechargeable"); // 6.31 (#318): the battery's own Data Matrix code
      const save = button("", t.save, () => {
        if (!name.value.trim()) return;
        call({
          type: "rechargeable_save",
          ...(item ? { key: item.id } : {}),
          name: name.value.trim(),
          interval: Number(interval.value) || 0,
          battery: type.value || null,
          count: Number(count.value) || 1,
          last: last.value || null,
          state: stateSel.value,
          ...code.value(),
        });
      });
      save.dataset.role = "rechargeable-save";
      form.append(nameWrap, intWrap, typeWrap, countWrap, lastWrap, stateWrap, code.wrap, save);
      return form;
    };
    if (!(data.rechargeables || []).length) accBox.append(el("p", "hint", t.rechargeableNone));
    for (const r of data.rechargeables || []) {
      const row = el("div", `batteryrow${r.due ? " low" : ""}`);
      row.dataset.rechargeable = r.id;
      const name = el("div", "name");
      name.append(
        el("span", "", `${r.name}${r.battery ? ` · ${r.count} × ${r.battery}` : ""}`),
        el(
          "span",
          "sub",
          [r.state === "empty" ? t.stateEmpty : "", r.due ? t.due(r.overdue_days) : "", t.lastCharged(r.last ? day(r.last, lang) : null), t.every(r.interval), t.cycles(r.cycles), r.tag ? t.tagged : "", r.code ? t.coded : ""]
            .filter(Boolean)
            .join(" · "),
        ),
      );
      const charged = button(r.due || r.state === "empty" ? "submit" : "outline", t.charged, () =>
        call({ type: "rechargeable_charged", key: r.id }, () => this.showNotice(t.chargedDone(r.name))),
      );
      charged.dataset.role = "rechargeable-charged";
      const empty = r.state !== "empty" ? button("outline", t.empty, () => call({ type: "rechargeable_empty", key: r.id }, () => this.showNotice(t.emptyDone(r.name)))) : null;
      if (empty) empty.dataset.role = "rechargeable-empty";
      const untag = r.tag
        ? button("outline", "✕ 🏷", () => call({ type: "rechargeable_save", key: r.id, name: r.name, interval: r.interval, tag_id: null }))
        : null;
      if (untag) {
        untag.dataset.role = "rechargeable-untag";
        untag.setAttribute("aria-label", t.tagRemove);
      }
      const edit = button("outline", t.edit, () => row.replaceWith(editor(r)));
      edit.setAttribute("aria-label", r.name);
      const del = button("outline", t.delete, () => call({ type: "rechargeable_delete", key: r.id }));
      del.dataset.role = "rechargeable-delete";
      del.setAttribute("aria-label", r.name);
      const controls = el("div", "batterycontrols");
      controls.append(...[charged, empty, untag, edit, del].filter(Boolean));
      row.append(name, controls);
      accBox.append(row);
    }
    const add = button("outline", t.add, () => add.replaceWith(editor(null)));
    add.dataset.role = "rechargeable-add";
    accBox.append(add);
    parts.push(accBox);
    parts.push(this._changesBox(data, call, lang));

    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.close, () => this._closeDialog()));
    parts.push(buttons);
    this._form.replaceChildren(...parts);
    this._submit = null;
    this._overlay.hidden = false;
  };

  /** 6.31 (#317): change items – water filter, descaling, smoke detector; weeks or months, code, sensor. */
  proto._changesBox = function _changesBox(data, call, lang) {
    const hass = this._hass;
    const t = batteryTexts(hass);
    const box = el("div", "batterybox");
    box.dataset.role = "battery-changes";
    box.append(el("h3", "", t.changes), el("p", "hint", t.changesHint));
    const sensors = Object.values(hass.states || {})
      .filter((st) => st.entity_id.startsWith("sensor.") && st.state !== "" && !Number.isNaN(Number(st.state)))
      .map((st) => st.entity_id)
      .sort();
    const editor = (item) => {
      const form = el("div", "batteryedit");
      form.dataset.role = "change-edit";
      const field = (label, node) => {
        const wrap = el("label", "field");
        wrap.append(el("span", "", label), node);
        return wrap;
      };
      const name = el("input");
      name.type = "text";
      name.maxLength = 255;
      name.value = item ? item.name : "";
      name.dataset.f = "change-name";
      const every = el("div", "everyrow");
      const amount = numberInput(item ? item.months || item.weeks || "" : "", 0, 520, "change-amount");
      amount.step = "1";
      const unit = el("select");
      unit.dataset.f = "change-unit";
      for (const [value, label] of [["weeks", t.weeks], ["months", t.months]]) {
        const o = el("option", "", label);
        o.value = value;
        unit.append(o);
      }
      unit.value = item && item.months ? "months" : item && item.weeks ? "weeks" : "months";
      every.append(amount, unit);
      const last = el("input");
      last.type = "date";
      last.value = (item && item.last) || "";
      last.max = new Date().toISOString().slice(0, 10);
      last.dataset.f = "change-last";
      const code = codeField(this, t, item, "change");
      // #319: a sensor with a threshold; the interval stays the fallback
      const sensor = el("input");
      sensor.type = "text";
      sensor.dataset.f = "change-sensor";
      sensor.value = (item && item.sensor) || "";
      sensor.placeholder = "sensor.…";
      const list = el("datalist");
      list.id = `larder-sensors-${Math.random().toString(36).slice(2, 8)}`;
      for (const id of sensors) {
        const o = el("option");
        o.value = id;
        list.append(o);
      }
      sensor.setAttribute("list", list.id);
      const sensorRow = el("div", "everyrow");
      const mode = el("select");
      mode.dataset.f = "change-sensor-mode";
      for (const [value, label] of [["below", t.sensorBelow], ["above", t.sensorAbove], ["every", t.sensorEvery]]) {
        const o = el("option", "", label);
        o.value = value;
        mode.append(o);
      }
      mode.value = (item && item.sensor_mode) || "below";
      const limit = el("input");
      limit.type = "number";
      limit.step = "any";
      limit.dataset.f = "change-sensor-value";
      limit.value = item && item.sensor_value != null ? String(item.sensor_value) : "";
      limit.setAttribute("aria-label", t.sensorValue);
      sensorRow.append(mode, limit);
      const sensorDetails = el("div", "sensorpart");
      sensorDetails.append(field(t.sensorMode, sensorRow));
      const showSensor = () => (sensorDetails.hidden = !sensor.value.trim());
      sensor.addEventListener("input", showSensor);
      showSensor();
      // 7.37 (#492): a change may belong to an appliance and is shown there, too
      const owner = el("select");
      owner.dataset.f = "change-appliance";
      for (const a of [{ id: "", name: t.belongsNone }, ...(data.appliances || [])]) {
        const o = el("option", "", a.name);
        o.value = a.id;
        owner.append(o);
      }
      owner.value = (item && item.appliance_id) || "";
      const error = el("div", "error");
      const save = button("", t.save, () => {
        const n = Number(String(amount.value).replace(",", ".")) || 0;
        if (!name.value.trim()) return;
        if (!n && !sensor.value.trim()) {
          error.textContent = t.failed;
          return;
        }
        call({
          type: "change_save",
          ...(item ? { key: item.key } : {}),
          name: name.value.trim(),
          ...(unit.value === "months" ? { months: Math.round(n), weeks: null } : { weeks: n, months: null }),
          ...(last.value ? { last: last.value } : {}),
          ...code.value(),
          ...((data.appliances || []).length ? { appliance_id: owner.value || null } : {}),
          sensor: sensor.value.trim() || null,
          ...(sensor.value.trim() ? { sensor_mode: mode.value, sensor_value: limit.value === "" ? null : Number(limit.value) } : {}),
        });
      });
      save.dataset.role = "change-save";
      form.append(
        field(t.name, name),
        field(t.changeEveryLabel, every),
        field(t.lastChanged, last),
        ...((data.appliances || []).length ? [field(t.belongs, owner)] : []),
        code.wrap,
        field(t.sensor, sensor),
        list,
        sensorDetails,
        error,
        save,
      );
      return form;
    };
    const changes = data.changes || [];
    if (!changes.length) box.append(el("p", "hint", t.changeNone));
    for (const r of changes) {
      const row = el("div", `batteryrow${r.days != null && r.days <= 0 ? " low" : ""}`);
      row.dataset.change = r.key;
      const name = el("div", "name");
      name.append(
        el("span", "", r.name),
        el(
          "span",
          "sub",
          [
            t.changeDue(r.days),
            t.changeEvery(r.weeks, r.months),
            r.sensor ? t.sensorNow(r) : "",
            `${t.lastChanged} ${r.count ? day(r.last, lang) : t.lastNever}`,
            r.count ? t.average(r.count, r.average_days) : "",
            r.stock ? t.inStockShort(r.stock) : "",
            r.appliance ? `🛡 ${r.appliance}` : "",
            r.tag ? t.tagged : "",
            r.code ? t.coded : "",
          ]
            .filter(Boolean)
            .join(" · "),
        ),
      );
      const done = button(r.days != null && r.days <= 0 ? "submit" : "outline", t.changed, () =>
        call({ type: "change_done", key: r.key }, () => this.showNotice(t.changedDone(r.name))),
      );
      done.dataset.role = "change-done";
      const edit = button("outline", t.edit, () => row.replaceWith(editor(r)));
      edit.setAttribute("aria-label", r.name);
      edit.dataset.role = "change-edit-open";
      const del = button("outline", t.delete, () => call({ type: "change_delete", key: r.key }));
      del.dataset.role = "change-delete";
      del.setAttribute("aria-label", r.name);
      const controls = el("div", "batterycontrols");
      controls.append(done, edit, del);
      row.append(name, controls);
      box.append(row);
    }
    const add = button("outline", t.changeAdd, () => add.replaceWith(editor(null)));
    add.dataset.role = "change-add";
    box.append(add);
    return box;
  };

  /** 6.31 (#318): what a scanned code belongs to – a rechargeable (charged/empty) or a change item (changed today?). */
  proto.openCodeItem = function openCodeItem(found) {
    const hass = this._hass;
    const t = batteryTexts(hass);
    const lang = String(hass.language || "en");
    const item = found.item;
    const act = async (msg, notice) => {
      try {
        await hass.callWS({ ...msg, type: `${DOMAIN}/${msg.type}` });
      } catch {
        this.showNotice(t.failed);
        return;
      }
      this._closeDialog();
      this.showNotice(notice);
      this.loadBatteries();
      if (this.loadReplaceDue) this.loadReplaceDue();
    };
    const parts = [];
    const buttons = el("div", "buttons");
    if (found.kind === "rechargeable") {
      parts.push(el("h2", "", `🔌 ${item.name}`), el("p", "hint", `${t.lastCharged(item.last ? day(item.last, lang) : null)} · ${t.cycles(item.cycles)}`), el("p", "", t.askCharged));
      const charged = button("submit", t.charged, () => act({ type: "rechargeable_charged", key: item.id }, t.chargedDone(item.name)));
      charged.dataset.role = "code-charged";
      const empty = button("outline", t.empty, () => act({ type: "rechargeable_empty", key: item.id }, t.emptyDone(item.name)));
      empty.dataset.role = "code-empty";
      buttons.append(button("cancel", t.close, () => this._closeDialog()), empty, charged);
    } else {
      parts.push(
        el("h2", "", `🔁 ${item.name}`),
        el("p", "hint", [t.changeDue(item.days), `${t.lastChanged} ${item.count ? day(item.last, lang) : t.lastNever}`, item.count ? t.average(item.count, item.average_days) : ""].filter(Boolean).join(" · ")),
        el("p", "", t.askChanged),
      );
      const done = button("submit", t.changed, () => act({ type: "change_done", key: item.key }, t.changedDone(item.name)));
      done.dataset.role = "code-changed";
      buttons.append(button("cancel", t.close, () => this._closeDialog()), done);
    }
    parts.push(buttons);
    this._form.replaceChildren(...parts);
    this._submit = null;
    this._overlay.hidden = false;
  };

  /** 6.31 (#318): look a code up; true when it belonged to a rechargeable or a change item (dialog open). */
  proto.openByCode = async function openByCode(code) {
    const hass = this._hass;
    if (!code || !hass || !hass.callWS) return false;
    let found;
    try {
      found = await hass.callWS({ type: `${DOMAIN}/code_lookup`, code: String(code).slice(0, 500) });
    } catch {
      return false;
    }
    if (!found || !found.kind) return false;
    this.openCodeItem(found);
    return true;
  };
}
