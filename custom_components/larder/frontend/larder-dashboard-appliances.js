/**
 * Larder dashboard (7.34, Block 119): appliances and warranties (#266, #106) – list, one appliance with its receipt and
 * manual, add and change, and the line on the start page before a warranty ends.
 *
 * `installAppliances` attaches the methods to the dashboard class. Nothing here is stock: an appliance has no entities.
 */

const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);
const { shrinkPicture } = await import(`./larder-dashboard-pictures.js${new URL(import.meta.url).search}`);

const span = (days, [day, days_, month, months, year, years]) => {
  if (days < 60) return `${days} ${days === 1 ? day : days_}`;
  const m = Math.floor(days / 30.44);
  if (m < 24) return `${m} ${m === 1 ? month : months}`;
  const y = Math.floor(days / 365.25);
  return `${y} ${y === 1 ? year : years}`;
};
const DE = ["Tag", "Tage", "Monat", "Monate", "Jahr", "Jahre"];
const DE_IN = ["Tag", "Tagen", "Monat", "Monaten", "Jahr", "Jahren"];
const EN = ["day", "days", "month", "months", "year", "years"];
const FR = ["jour", "jours", "mois", "mois", "an", "ans"];
const NL = ["dag", "dagen", "maand", "maanden", "jaar", "jaar"];

const TEXT = {
  de: {
    menu: "🛡 Geräte & Garantien",
    title: "🛡 Geräte & Garantien",
    intro: "Kaufdatum, Garantie, Beleg und Anleitung an einem Ort. Larder erinnert, bevor eine Garantie endet.",
    empty: "Noch kein Gerät. Fang mit dem an, was teuer war oder zuletzt gekauft wurde.",
    none: "Nichts gefunden.",
    search: "Name, Marke, Modell oder Raum",
    counts: (n, sum) => `${n} ${n === 1 ? "Gerät" : "Geräte"}${sum ? ` · Kaufpreise zusammen ${sum}` : ""}`,
    add: "＋ Gerät",
    export: "Als CSV speichern (z. B. für die Versicherung)",
    close: "Schließen", back: "Zurück", cancel: "Abbrechen", save: "Speichern", edit: "Bearbeiten",
    newTitle: "Gerät hinzufügen", editTitle: "Gerät bearbeiten",
    name: "Gerät", namePlaceholder: "z. B. Waschmaschine", brand: "Marke", model: "Modell", serial: "Seriennummer",
    bought: "Gekauft am", shop: "Laden", price: "Preis (€)",
    warranty: "Garantie", noWarranty: "keine Angabe", years: (n) => `${n} ${n === 1 ? "Jahr" : "Jahre"} ab Kauf`, untilDate: "bis zu einem Datum", months: (n) => `${n} Monate ab Kauf`,
    until: "Garantie bis", remind: "Erinnern", never: "nie", before: (n) => (n % 30 ? `${n} Tage vorher` : n === 30 ? "1 Monat vorher" : `${n / 30} Monate vorher`),
    area: "Raum", noArea: "Kein Raum", receiptPlace: "Beleg liegt in", receiptHint: "z. B. Ordner Garantie",
    manual: "Link zur Anleitung", manualHint: "https://…", note: "Notiz", more: "Mehr Angaben",
    needName: "Bitte einen Namen eingeben.", needBought: "Für die Garantie ab Kauf fehlt das Kaufdatum.", badUrl: "Der Link muss mit http:// oder https:// beginnen.", badPrice: "Der Preis ist keine Zahl.",
    failed: "Das hat gerade nicht geklappt.", saved: (n) => `${n} gespeichert.`,
    ok: (d, days) => `Garantie bis ${d} · noch ${span(days, DE)}`, soon: (d, days) => (days === 0 ? "Garantie endet heute" : `Garantie endet in ${span(days, DE_IN)} (${d})`), ended: (d) => `Garantie abgelaufen am ${d}`, noEnd: "Keine Garantie eingetragen",
    openManual: "📖 Anleitung öffnen", receipt: "🧾 Kassenbon", plate: "🏷 Typenschild", take: (n) => `${n} fotografieren`, change: "Foto ändern", drop: "Foto entfernen", large: (n) => `${n} groß ansehen`,
    remove: "Gerät löschen", removeSure: "Wirklich löschen? Auch die Fotos.", removed: (n) => `${n} gelöscht.`,
    line: (n, days) => (days === 0 ? `🛡 ${n}: Garantie endet heute` : `🛡 ${n}: Garantie endet in ${span(days, DE_IN)}`), lineMore: (n) => ` und ${n} weitere`,
    photoNote: "Kassenbons verblassen. Ein Foto hilft, wenn der Beleg nicht mehr lesbar ist.",
  },
  en: {
    menu: "🛡 Appliances & warranties",
    title: "🛡 Appliances & warranties",
    intro: "Purchase date, warranty, receipt and manual in one place. Larder reminds you before a warranty ends.",
    empty: "No appliance yet. Start with what was expensive or bought last.",
    none: "Nothing found.",
    search: "Name, brand, model or room",
    counts: (n, sum) => `${n} ${n === 1 ? "appliance" : "appliances"}${sum ? ` · purchase prices ${sum} in total` : ""}`,
    add: "＋ Appliance",
    export: "Save as CSV (e.g. for the insurance)",
    close: "Close", back: "Back", cancel: "Cancel", save: "Save", edit: "Edit",
    newTitle: "Add an appliance", editTitle: "Edit appliance",
    name: "Appliance", namePlaceholder: "e.g. washing machine", brand: "Brand", model: "Model", serial: "Serial number",
    bought: "Bought on", shop: "Shop", price: "Price (€)",
    warranty: "Warranty", noWarranty: "not given", years: (n) => `${n} ${n === 1 ? "year" : "years"} from purchase`, untilDate: "until a date", months: (n) => `${n} months from purchase`,
    until: "Warranty until", remind: "Remind", never: "never", before: (n) => (n % 30 ? `${n} days before` : n === 30 ? "1 month before" : `${n / 30} months before`),
    area: "Room", noArea: "No room", receiptPlace: "Receipt kept in", receiptHint: "e.g. warranty folder",
    manual: "Link to the manual", manualHint: "https://…", note: "Note", more: "More details",
    needName: "Please enter a name.", needBought: "The warranty from purchase needs the purchase date.", badUrl: "The link must start with http:// or https://.", badPrice: "The price is not a number.",
    failed: "That did not work just now.", saved: (n) => `${n} saved.`,
    ok: (d, days) => `Warranty until ${d} · ${span(days, EN)} left`, soon: (d, days) => (days === 0 ? "Warranty ends today" : `Warranty ends in ${span(days, EN)} (${d})`), ended: (d) => `Warranty ended on ${d}`, noEnd: "No warranty entered",
    openManual: "📖 Open the manual", receipt: "🧾 Receipt", plate: "🏷 Name plate", take: (n) => `Photograph: ${n}`, change: "Change photo", drop: "Remove photo", large: (n) => `View large: ${n}`,
    remove: "Delete appliance", removeSure: "Really delete? The photos, too.", removed: (n) => `${n} deleted.`,
    line: (n, days) => (days === 0 ? `🛡 ${n}: warranty ends today` : `🛡 ${n}: warranty ends in ${span(days, EN)}`), lineMore: (n) => ` and ${n} more`,
    photoNote: "Receipts fade. A photo helps when the paper can no longer be read.",
  },
  fr: {
    menu: "🛡 Appareils et garanties",
    title: "🛡 Appareils et garanties",
    intro: "Date d'achat, garantie, ticket et notice au même endroit. Larder prévient avant la fin d'une garantie.",
    empty: "Aucun appareil. Commencez par ce qui a coûté cher ou vient d'être acheté.",
    none: "Rien trouvé.",
    search: "Nom, marque, modèle ou pièce",
    counts: (n, sum) => `${n} ${n === 1 ? "appareil" : "appareils"}${sum ? ` · prix d'achat ${sum} au total` : ""}`,
    add: "＋ Appareil",
    export: "Enregistrer en CSV (par ex. pour l'assurance)",
    close: "Fermer", back: "Retour", cancel: "Annuler", save: "Enregistrer", edit: "Modifier",
    newTitle: "Ajouter un appareil", editTitle: "Modifier l'appareil",
    name: "Appareil", namePlaceholder: "par ex. lave-linge", brand: "Marque", model: "Modèle", serial: "Numéro de série",
    bought: "Acheté le", shop: "Magasin", price: "Prix (€)",
    warranty: "Garantie", noWarranty: "non indiquée", years: (n) => `${n} ${n === 1 ? "an" : "ans"} après l'achat`, untilDate: "jusqu'à une date", months: (n) => `${n} mois après l'achat`,
    until: "Garantie jusqu'au", remind: "Rappel", never: "jamais", before: (n) => (n % 30 ? `${n} jours avant` : `${n / 30} mois avant`),
    area: "Pièce", noArea: "Sans pièce", receiptPlace: "Ticket rangé dans", receiptHint: "par ex. classeur garanties",
    manual: "Lien vers la notice", manualHint: "https://…", note: "Note", more: "Plus de détails",
    needName: "Veuillez saisir un nom.", needBought: "Pour la garantie après l'achat, il manque la date d'achat.", badUrl: "Le lien doit commencer par http:// ou https://.", badPrice: "Le prix n'est pas un nombre.",
    failed: "Cela n'a pas marché.", saved: (n) => `${n} enregistré.`,
    ok: (d, days) => `Garantie jusqu'au ${d} · encore ${span(days, FR)}`, soon: (d, days) => (days === 0 ? "La garantie se termine aujourd'hui" : `Fin de garantie dans ${span(days, FR)} (${d})`), ended: (d) => `Garantie terminée le ${d}`, noEnd: "Aucune garantie saisie",
    openManual: "📖 Ouvrir la notice", receipt: "🧾 Ticket de caisse", plate: "🏷 Plaque signalétique", take: (n) => `Photographier : ${n}`, change: "Changer la photo", drop: "Retirer la photo", large: (n) => `Voir en grand : ${n}`,
    remove: "Supprimer l'appareil", removeSure: "Vraiment supprimer ? Les photos aussi.", removed: (n) => `${n} supprimé.`,
    line: (n, days) => (days === 0 ? `🛡 ${n} : la garantie se termine aujourd'hui` : `🛡 ${n} : fin de garantie dans ${span(days, FR)}`), lineMore: (n) => ` et ${n} de plus`,
    photoNote: "Les tickets s'effacent. Une photo aide quand le papier n'est plus lisible.",
  },
  nl: {
    menu: "🛡 Apparaten & garanties",
    title: "🛡 Apparaten & garanties",
    intro: "Aankoopdatum, garantie, bon en handleiding op één plek. Larder herinnert je voordat een garantie afloopt.",
    empty: "Nog geen apparaat. Begin met wat duur was of het laatst is gekocht.",
    none: "Niets gevonden.",
    search: "Naam, merk, model of ruimte",
    counts: (n, sum) => `${n} ${n === 1 ? "apparaat" : "apparaten"}${sum ? ` · aankoopprijzen samen ${sum}` : ""}`,
    add: "＋ Apparaat",
    export: "Als CSV opslaan (bijv. voor de verzekering)",
    close: "Sluiten", back: "Terug", cancel: "Annuleren", save: "Opslaan", edit: "Bewerken",
    newTitle: "Apparaat toevoegen", editTitle: "Apparaat bewerken",
    name: "Apparaat", namePlaceholder: "bijv. wasmachine", brand: "Merk", model: "Model", serial: "Serienummer",
    bought: "Gekocht op", shop: "Winkel", price: "Prijs (€)",
    warranty: "Garantie", noWarranty: "niet ingevuld", years: (n) => `${n} jaar vanaf aankoop`, untilDate: "tot een datum", months: (n) => `${n} maanden vanaf aankoop`,
    until: "Garantie tot", remind: "Herinneren", never: "nooit", before: (n) => (n % 30 ? `${n} dagen ervoor` : n === 30 ? "1 maand ervoor" : `${n / 30} maanden ervoor`),
    area: "Ruimte", noArea: "Geen ruimte", receiptPlace: "Bon ligt in", receiptHint: "bijv. map garantie",
    manual: "Link naar de handleiding", manualHint: "https://…", note: "Notitie", more: "Meer gegevens",
    needName: "Vul een naam in.", needBought: "Voor garantie vanaf aankoop ontbreekt de aankoopdatum.", badUrl: "De link moet met http:// of https:// beginnen.", badPrice: "De prijs is geen getal.",
    failed: "Dat lukte nu niet.", saved: (n) => `${n} opgeslagen.`,
    ok: (d, days) => `Garantie tot ${d} · nog ${span(days, NL)}`, soon: (d, days) => (days === 0 ? "Garantie loopt vandaag af" : `Garantie loopt over ${span(days, NL)} af (${d})`), ended: (d) => `Garantie afgelopen op ${d}`, noEnd: "Geen garantie ingevuld",
    openManual: "📖 Handleiding openen", receipt: "🧾 Kassabon", plate: "🏷 Typeplaatje", take: (n) => `Foto maken: ${n}`, change: "Foto wijzigen", drop: "Foto verwijderen", large: (n) => `Groot bekijken: ${n}`,
    remove: "Apparaat verwijderen", removeSure: "Echt verwijderen? Ook de foto's.", removed: (n) => `${n} verwijderd.`,
    line: (n, days) => (days === 0 ? `🛡 ${n}: garantie loopt vandaag af` : `🛡 ${n}: garantie loopt over ${span(days, NL)} af`), lineMore: (n) => ` en nog ${n}`,
    photoNote: "Kassabonnen vervagen. Een foto helpt als de bon niet meer leesbaar is.",
  },
};

export function applianceTexts(hass) {
  return pickLang(TEXT, hass);
}

const REMIND = [0, 7, 14, 30, 60, 90];
const YEARS = [1, 2, 3, 5, 10];
const PHOTO_SIZE = 1600; // a receipt must stay readable

/** "1.299,00 €", "1,299.00" or "1299.5" → number; empty → null, anything else NaN. */
export function parsePrice(text) {
  let v = String(text || "").replace(/[\s€']/g, "");
  if (!v) return null;
  // the last separator is the decimal one, unless exactly three digits follow it (then it groups thousands)
  const m = v.match(/^(\d[\d.,]*?)(?:[.,](\d{1,2}))?$/);
  if (!m) return NaN;
  v = m[1].replace(/[.,]/g, "") + (m[2] ? `.${m[2]}` : "");
  return Math.round(Number(v) * 100) / 100;
}

export function installAppliances(Dashboard, { el, DOMAIN, listAreas }) {
  const proto = Dashboard.prototype;
  const button = (cls, label, run, role) => {
    const b = el("button", cls, label);
    b.type = "button";
    if (role) b.dataset.role = role;
    b.addEventListener("click", run);
    return b;
  };
  const day = (hass, iso) => {
    if (!iso) return "";
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(String(hass.language || "en"), { day: "numeric", month: "short", year: "numeric" });
  };
  const euro = (hass, v) => new Intl.NumberFormat(String(hass.language || "en"), { style: "currency", currency: "EUR", maximumFractionDigits: v % 1 ? 2 : 0 }).format(v);
  const state = (hass, t, a) => (a.until ? t[a.status === "ended" ? "ended" : a.status === "soon" ? "soon" : "ok"](day(hass, a.until), a.days_left) : t.noEnd);
  const sub = (a) => [a.brand, a.model, a.area].filter(Boolean).join(" · ");

  proto.setWarranties = function setWarranties(list) {
    const next = Array.isArray(list) ? list : [];
    if (JSON.stringify(next) === JSON.stringify(this._warranties || [])) return;
    this._warranties = next;
    this._sig = "";
    this._update();
  };

  /** Start page, "To do": the next warranty that ends, a tap opens it. */
  proto.warrantyLine = function warrantyLine() {
    const list = this._warranties || [];
    if (!list.length || !this.feature("appliances")) return null;
    const t = applianceTexts(this._hass);
    const p = el("p", "goalline");
    p.append(button("link", t.line(list[0].name, list[0].days_left) + (list.length > 1 ? t.lineMore(list.length - 1) : ""), () => this.openAppliances("", list.length === 1 ? list[0].id : null), "warranty-line"));
    return p;
  };

  proto.openAppliances = async function openAppliances(note = "", openId = null) {
    const hass = this._hass;
    const t = applianceTexts(hass);
    let all;
    try {
      all = (await hass.callWS({ type: `${DOMAIN}/appliances` })).appliances || [];
    } catch {
      this.showNotice(t.failed);
      return;
    }
    const wanted = openId && all.find((a) => a.id === openId);
    if (wanted) {
      this.openAppliance(wanted);
      return;
    }
    const status = el("p", "hint", note);
    status.setAttribute("role", "status");
    const prices = !this.feature || this.feature("prices");
    const sum = prices ? all.reduce((s, a) => s + (a.price || 0), 0) : 0;
    const counts = el("p", "hint", all.length ? t.counts(all.length, sum ? euro(hass, sum) : "") : t.empty);
    counts.dataset.role = "appliance-counts";
    const list = el("div");
    list.dataset.role = "appliance-list";
    // what ends soon first, then by name
    const sorted = [...all].sort((a, b) => (a.status === "soon" ? a.days_left : 1e6) - (b.status === "soon" ? b.days_left : 1e6) || a.name.localeCompare(b.name));
    const search = el("input");
    search.type = "search";
    search.placeholder = t.search;
    search.setAttribute("aria-label", t.search);
    search.dataset.f = "appliance-search";
    const draw = () => {
      const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
      const shown = sorted.filter((a) => words.every((w) => `${a.name} ${sub(a)} ${a.serial || ""} ${a.shop || ""} ${a.note || ""}`.toLowerCase().includes(w)));
      list.replaceChildren(
        ...shown.map((a) => {
          const row = button("barcoderow", "", () => this.openAppliance(a), "appliance-row");
          row.dataset.id = a.id;
          row.append(el("span", "name", `${a.name}${a.photos && a.photos.receipt ? " 🧾" : ""}`));
          if (sub(a)) row.append(el("span", "sub", sub(a)));
          row.append(el("span", `sub warranty ${a.status}`, state(hass, t, a)));
          return row;
        }),
      );
      if (!shown.length && all.length) list.append(el("p", "note", t.none));
    };
    search.addEventListener("input", draw);
    draw();
    const save = el("a", "exportlink", t.export);
    save.dataset.role = "appliance-export";
    save.target = "_blank";
    save.rel = "noopener";
    save.hidden = true;
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.close, () => this._closeDialog(), "appliance-close"), button("submit", t.add, () => this.editAppliance(null), "appliance-add"));
    this._submit = null;
    this._form.replaceChildren(
      el("h2", "", t.title), el("p", "hint", t.intro), status, counts, ...(all.length > 6 ? [this._clearable ? this._clearable(search) : search] : []), list, save, buttons,
    );
    this._overlay.hidden = false;
    if (all.length) {
      try {
        save.href = await this._signedUrl(`/api/${DOMAIN}/export/appliances.csv`);
        save.hidden = false;
      } catch {
        /* stays hidden */
      }
    }
  };

  /** One appliance: warranty, details, manual, photos. */
  proto.openAppliance = function openAppliance(a) {
    const hass = this._hass;
    const t = applianceTexts(hass);
    const status = el("p", "error");
    status.setAttribute("role", "alert");
    const info = el("div", "applianceinfo");
    const lead = el("p", `lead warranty ${a.status}`, state(hass, t, a));
    lead.dataset.role = "appliance-warranty";
    info.append(lead);
    const prices = !this.feature || this.feature("prices");
    for (const [label, value] of [
      [t.brand, a.brand], [t.model, a.model], [t.serial, a.serial], [t.bought, [day(hass, a.bought), a.shop].filter(Boolean).join(" · ")],
      [t.price.replace(" (€)", ""), prices && a.price ? euro(hass, a.price) : null], [t.area, a.area], [t.receiptPlace, a.receipt_place],
    ]) if (value) info.append(el("p", "", `${label}: ${value}`));
    if (a.note) {
      const note = el("p", "", a.note);
      note.style.whiteSpace = "pre-line";
      info.append(note);
    }
    if (/^https?:\/\//.test(a.manual_url || "")) {
      const link = el("a", "pdf", t.openManual);
      link.href = a.manual_url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.dataset.role = "appliance-manual";
      info.append(link);
    }
    const photos = el("div", "appliancephotos");
    const send = async (slot, data) => {
      try {
        this.openAppliance((await hass.callWS({ type: `${DOMAIN}/appliance_photo`, appliance_id: a.id, slot, data })).appliance);
      } catch {
        status.textContent = t.failed;
      }
    };
    for (const slot of ["receipt", "plate"]) {
      const url = (a.photos || {})[slot];
      const box = el("div", "appliancephoto");
      const file = el("input");
      file.type = "file";
      file.accept = "image/*";
      file.hidden = true;
      file.dataset.f = `appliance-${slot}`;
      file.addEventListener("change", async () => {
        const picked = file.files && file.files[0];
        file.value = "";
        if (!picked) return;
        let data;
        try {
          data = await shrinkPicture(picked, PHOTO_SIZE);
        } catch {
          status.textContent = t.failed;
          return;
        }
        await send(slot, data);
      });
      if (url) {
        const open = el("a");
        open.href = url;
        open.target = "_blank";
        open.rel = "noopener";
        open.setAttribute("aria-label", t.large(t[slot]));
        const img = el("img");
        img.src = url;
        img.alt = t[slot];
        img.loading = "lazy";
        open.append(img);
        box.append(open, button("link", t.change, () => file.click(), `appliance-${slot}-change`), button("link", t.drop, () => send(slot, null), `appliance-${slot}-drop`));
      } else {
        box.append(button("", t.take(t[slot]), () => file.click(), `appliance-${slot}-take`));
      }
      box.append(file);
      photos.append(box);
    }
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.back, () => this.openAppliances(), "appliance-back"), button("submit", t.edit, () => this.editAppliance(a), "appliance-edit"));
    this._submit = null;
    this._form.replaceChildren(el("h2", "", a.name), info, photos, ...((a.photos || {}).receipt ? [] : [el("p", "hint", t.photoNote)]), status, buttons);
    this._overlay.hidden = false;
  };

  /** Add an appliance (null) or change one. Name, purchase and warranty first, the rest folded. */
  proto.editAppliance = function editAppliance(a) {
    const hass = this._hass;
    const t = applianceTexts(hass);
    const have = a || {};
    const f = {};
    const wrap = (label, control) => {
      const l = el("label", "", label);
      l.append(control);
      return l;
    };
    const field = (key, label, { type = "text", max = 80, hint = "", value = have[key] } = {}) => {
      const i = el(type === "area" ? "textarea" : "input");
      if (type !== "area") i.type = type === "number" ? "text" : type;
      if (type === "number") i.inputMode = "decimal";
      if (type !== "date") i.maxLength = max;
      i.placeholder = hint;
      i.value = value === undefined || value === null ? "" : String(value);
      i.dataset.f = `appliance-${key}`;
      f[key] = i;
      return wrap(label, i);
    };
    const select = (key, label, options, value) => {
      const s = el("select");
      s.dataset.f = `appliance-${key}`;
      for (const [v, text] of options) {
        const o = el("option", "", text);
        o.value = v;
        s.append(o);
      }
      s.value = value;
      f[key] = s;
      return wrap(label, s);
    };
    const months = have.warranty_months;
    const known = [...new Set([...YEARS.map((y) => y * 12), ...(months ? [months] : [])])].sort((x, y) => x - y);
    const kind = have.warranty_until ? "date" : months ? String(months) : a ? "" : "24";
    const head = [
      field("name", t.name, { hint: t.namePlaceholder }),
      field("bought", t.bought, { type: "date" }),
      select("warranty", t.warranty, [["", t.noWarranty], ...known.map((m) => [String(m), m % 12 ? t.months(m) : t.years(m / 12)]), ["date", t.untilDate]], kind),
    ];
    const until = field("warranty_until", t.until, { type: "date" });
    const remind = [...new Set([...REMIND, have.remind_days ?? 30])].sort((x, y) => x - y);
    const remindBox = select("remind_days", t.remind, remind.map((n) => [String(n), n ? t.before(n) : t.never]), String(have.remind_days ?? 30));
    const show = () => {
      until.hidden = f.warranty.value !== "date";
      remindBox.hidden = !f.warranty.value;
    };
    f.warranty.addEventListener("change", show);
    show();
    const more = el("details");
    more.dataset.role = "appliance-more";
    more.open = !!a;
    more.append(el("summary", "", t.more));
    const areas = [["", t.noArea], ...listAreas(hass, null, have.area_id || null).map((x) => [x.id, x.name])];
    more.append(
      field("brand", t.brand, { max: 60 }), field("model", t.model), field("serial", t.serial), field("shop", t.shop),
      ...(!this.feature || this.feature("prices") ? [field("price", t.price, { type: "number", max: 12, value: have.price === undefined ? "" : String(have.price).replace(".", String(hass.language || "").startsWith("en") ? "." : ",") })] : []),
      select("area_id", t.area, areas, areas.some(([id]) => id === have.area_id) ? have.area_id : ""),
      field("receipt_place", t.receiptPlace, { hint: t.receiptHint }), field("manual_url", t.manual, { max: 1000, hint: t.manualHint }), field("note", t.note, { type: "area", max: 1000 }),
    );
    const error = el("p", "error");
    error.setAttribute("role", "alert");
    const submit = el("button", "submit", t.save);
    submit.type = "submit";
    submit.dataset.role = "appliance-save";
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", a ? t.back : t.cancel, () => (a ? this.openAppliance(a) : this.openAppliances()), "appliance-cancel"));
    if (a) {
      let sure = false;
      const remove = button("remove", t.remove, async () => {
        if (!sure) {
          sure = true;
          remove.textContent = t.removeSure;
          return;
        }
        try {
          await hass.callWS({ type: `${DOMAIN}/appliance_remove`, appliance_id: a.id });
          this.setWarranties((this._warranties || []).filter((w) => w.id !== a.id));
          await this.openAppliances(t.removed(a.name));
        } catch {
          error.textContent = t.failed;
        }
      }, "appliance-remove");
      buttons.append(remove);
    }
    buttons.append(submit);
    this._form.replaceChildren(el("h2", "", a ? t.editTitle : t.newTitle), ...head, until, remindBox, more, error, buttons);
    this._overlay.hidden = false;
    if (!a) f.name.focus();
    this._submit = async () => {
      const text = (key) => (f[key].value.trim() ? f[key].value.trim() : null);
      const w = f.warranty.value;
      const price = f.price ? parsePrice(f.price.value) : null;
      error.textContent = !text("name") ? t.needName : w && w !== "date" && !f.bought.value ? t.needBought : text("manual_url") && !/^https?:\/\/[^\s"'<>]+$/.test(text("manual_url")) ? t.badUrl : price !== null && !(price >= 0) ? t.badPrice : "";
      if (error.textContent) return;
      const msg = {
        type: `${DOMAIN}/appliance_save`, ...(a ? { appliance_id: a.id } : {}),
        bought: f.bought.value || null, warranty_months: w && w !== "date" ? Number(w) : null, warranty_until: w === "date" ? f.warranty_until.value || null : null,
        remind_days: Number(f.remind_days.value), area_id: f.area_id.value || null,
      };
      for (const key of ["name", "brand", "model", "serial", "shop", "receipt_place", "manual_url", "note"]) msg[key] = text(key);
      if (f.price) {
        msg.price = price;
      }
      submit.disabled = true;
      try {
        const saved = (await hass.callWS(msg)).appliance;
        const rest = (this._warranties || []).filter((x) => x.id !== saved.id);
        this.setWarranties((saved.status === "soon" ? [...rest, { id: saved.id, name: saved.name, until: saved.until, days_left: saved.days_left }] : rest).sort((x, y) => x.days_left - y.days_left));
        this.openAppliance(saved);
        this.showNotice(t.saved(saved.name));
      } catch (err) {
        error.textContent = (err && err.message) || t.failed;
      } finally {
        submit.disabled = false;
      }
    };
  };
}
