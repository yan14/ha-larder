/**
 * Larder dashboard (6.22, Block 70): batteries and rechargeables.
 *
 * #307 battery types in stock (with a minimum per type), #308 devices with batteries from Home Assistant (type,
 * number, *Replaced*), #265 rechargeables (interval, last charged, cycles, *Charged*). One dialog under
 * More → 🔋 Batteries & rechargeables, and one line on the start page when something needs doing.
 * `installBatteries` attaches the methods to the dashboard class.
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

const TEXT = {
  de: {
    menu: "🔋 Batterien & Akkus",
    title: "🔋 Batterien & Akkus",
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
    assignTitle: "🔌 Als Akku",
    assignHint: "Ein Scan fragt dann auf dem Handy: geladen oder leer?",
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
    level: (l) => (l == null ? "niedrig" : `${Math.round(l)} %`),
  },
  en: {
    menu: "🔋 Batteries & rechargeables",
    title: "🔋 Batteries & rechargeables",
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
    assignTitle: "🔌 As a rechargeable",
    assignHint: "A scan then asks on the phone: charged or empty?",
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
    level: (l) => (l == null ? "low" : `${Math.round(l)} %`),
  },
  fr: {
    menu: "🔋 Piles & accus",
    title: "🔋 Piles & accus",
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
    assignTitle: "🔌 Comme accu",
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
    level: (l) => (l == null ? "faible" : `${Math.round(l)} %`),
  },
  nl: {
    menu: "🔋 Batterijen & accu's",
    title: "🔋 Batterijen & accu's",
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
    assignTitle: "🔌 Als accu",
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
    const fill = (list) => {
      select.replaceChildren();
      for (const [value, label] of [...list.map((r) => [r.id, r.name]), ["", t.assignNew]]) {
        const o = el("option", "", label);
        o.value = value;
        select.append(o);
      }
      name.hidden = Boolean(select.value);
    };
    select.addEventListener("change", () => (name.hidden = Boolean(select.value)));
    fill((this._batteries && this._batteries.rechargeables) || []);
    if (!this._batteries) this.loadBatteries().then((d) => d && fill(d.rechargeables || []));
    const save = button("outline", t.assignSave, async () => {
      const list = (this._batteries && this._batteries.rechargeables) || [];
      const chosen = list.find((r) => r.id === select.value);
      const label = chosen ? chosen.name : name.value.trim();
      if (!label) return;
      try {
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
        });
      });
      save.dataset.role = "rechargeable-save";
      form.append(nameWrap, intWrap, typeWrap, countWrap, lastWrap, stateWrap, save);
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
          [r.state === "empty" ? t.stateEmpty : "", r.due ? t.due(r.overdue_days) : "", t.lastCharged(r.last ? day(r.last, lang) : null), t.every(r.interval), t.cycles(r.cycles), r.tag ? t.tagged : ""]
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

    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.close, () => this._closeDialog()));
    parts.push(buttons);
    this._form.replaceChildren(...parts);
    this._submit = null;
    this._overlay.hidden = false;
  };
}
