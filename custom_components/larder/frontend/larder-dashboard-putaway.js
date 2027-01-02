/**
 * Larder dashboard (6.1, Block 46): finishing the shopping.
 *
 * "Recently put away" (#167): one list of everything put away, bought in the shopping mode, read from a receipt or
 * added with ＋ – price, best-before date and place in columns, one Save. Opens after putting away and under
 * More → 📝 Recently put away. The best-before date is suggested from earlier purchases of exactly this product
 * (#168), else (fresh food) from the shelf-life table, and marked as a suggestion.
 * `installPutAway` attaches the methods to the dashboard class (like larder-dashboard-items.js).
 */

/** Texts in the user's language; French and Dutch fall back to English for anything missing. */
const { installLeisureKind } = await import(`./larder-dashboard-leisure-kind.js${new URL(import.meta.url).search}`); // 7.23.1
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);
const { button, dateField, parsePrice } = await import(`./larder-tools.js${new URL(import.meta.url).search}`); // 7.27
export { parsePrice };

/** 6.27: "5. Dez." instead of "2026-12-05" (ISO day from the backend, shown in the user's language). */
const DAY_FORMATS = new Map();

export function shortDay(iso, hass) {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  const lang = String((hass && hass.language) || "en");
  if (!DAY_FORMATS.has(lang)) DAY_FORMATS.set(lang, new Intl.DateTimeFormat(lang, { day: "numeric", month: "short" }));
  return DAY_FORMATS.get(lang).format(d);
}

const TEXT = {
  de: {
    choiceTitle: "📥 Einkauf einräumen",
    choiceIntro: "Wie möchtest du deinen Einkauf erfassen?",
    choiceScan: "Scannen",
    choiceScanHint: "Strichcode für Strichcode – Bekanntes kommt gleich an seinen Platz.",
    choiceReceipt: "Kassenbon oder Rechnung",
    choiceReceiptHint: "Foto vom Kassenbon oder PDF-Rechnung vom Online-Einkauf.",
    choicePhoto: "Foto",
    choicePhotoHint: "Einkauf auf den Tisch, ein oder mehrere Fotos – die KI erkennt die Produkte, auch Obst und Brot. Scannen geht danach weiter.",
    choiceHand: "Von Hand",
    choiceHandHint: "Eintippen – Packung, Beutel (z. B. vakuumiert vom Metzger, mit NFC-Tag), Haushalt oder Medikament.",
    receiptTitle: "🧾 Kassenbon oder Rechnung lesen",
    receiptIntro: "Larder liest Produkte, Anzahl und Preise. Danach prüfst du die Liste und trägst das MHD nach.",
    receiptPhoto: "📷 Foto vom Kassenbon",
    receiptPdf: "📄 PDF-Rechnung",
    cancel: "Abbrechen",
    menu: "📝 Zuletzt eingeräumt",
    title: "Zuletzt eingeräumt",
    titleNow: "Eben eingeräumt",
    newName: "Name",
    newKind: "Art",
    kinds: { pack: "Lebensmittel", household: "Haushalt", medicine: "Medikament", leisure: "Genuss / Hobby" },
    leisureArea: (name) => `Bitte bei „${name}“ noch den Ort für Genuss wählen.`,
    laterHint: "Keine Zeit? „Später“ – die Startseite erinnert an alles ohne MHD.",
    later: "Später",
    openReminder: (n) => `📝 ${n} eingeräumt ohne MHD – jetzt ergänzen`,
    intro: "Preis, MHD und Ort für alles auf einmal nachtragen. 💡 und 📸 sind nur Vorschläge – sie gelten erst, wenn du sie antippst.",
    finish: "📝 Preis, MHD und Ort nachtragen",
    showAll: "Alle der letzten 7 Tage",
    onlyOpen: "Nur Unvollständiges",
    none: "In den letzten 7 Tagen wurde nichts eingeräumt.",
    allDone: "Alles vollständig – nichts nachzutragen.",
    price: "Preis (€)",
    date: "MHD",
    area: "Ort",
    noArea: "Kein Ort",
    compartment: "Fach",
    store: "Laden",
    added: (n, count) => (count > n ? `+${n} (jetzt ${count})` : `+${n}`),
    day: (d) => `eingeräumt ${d}`,
    suggestHistory: (days) => `💡 Wie beim letzten Kauf: ${days} ${days === 1 ? "Tag" : "Tage"}`,
    suggestTable: (days) => `💡 Schätzung (Tabelle): ${days} ${days === 1 ? "Tag" : "Tage"}`,
    suggestPhoto: "📸 Auf dem Foto gelesen – bitte mit der Packung vergleichen",
    suggestUse: (d) => `${d} übernehmen`,
    save: "Speichern",
    saving: "Wird gespeichert …",
    saved: (n) => (n === 1 ? "1 Eintrag gespeichert." : `${n} Einträge gespeichert.`),
    nothing: "Nichts geändert.",
    failed: "Speichern fehlgeschlagen.",
    remove: (name) => `${name} löschen`,
    removed: (name) => `${name} gelöscht.`,
    removeFailed: "Löschen ging nicht.",
    undo: "↩ Rückgängig",
    undone: (name) => `${name} ist wieder da.`,
    undoFailed: "Rückgängig ging nicht.",
    less: (name) => `${name}: eins weniger`,
    rename: (name) => `${name} umbenennen`,
    renameSave: "Übernehmen",
    close: "Schließen",
    priceLabel: "💶 Preis pro Packung",
    priceStore: "Laden (optional)",
    priceSave: "Preis speichern",
    priceSaved: "Preis gespeichert.",
    priceFailed: "Preis konnte nicht gespeichert werden.",
  },
  en: {
    choiceTitle: "📥 Put the shopping away",
    choiceIntro: "How do you want to add your shopping?",
    choiceScan: "Scan",
    choiceScanHint: "Barcode by barcode – known products go straight to their place.",
    choiceReceipt: "Receipt or invoice",
    choiceReceiptHint: "Photo of the receipt or PDF invoice from an online order.",
    choicePhoto: "Photo",
    choicePhotoHint: "Shopping on the table, one or more photos – the AI recognises the products, fruit and bread too. Scanning goes on afterwards.",
    choiceHand: "By hand",
    choiceHandHint: "Type it in – pack, bag (e.g. vacuum-packed from the butcher, with an NFC tag), household or medicine.",
    receiptTitle: "🧾 Read a receipt or invoice",
    receiptIntro: "Larder reads products, counts and prices. Then you check the list and add the best-before dates.",
    receiptPhoto: "📷 Photo of the receipt",
    receiptPdf: "📄 PDF invoice",
    cancel: "Cancel",
    menu: "📝 Recently put away",
    title: "Recently put away",
    titleNow: "Just put away",
    newName: "Name",
    newKind: "Kind",
    kinds: { pack: "Food", household: "Household", medicine: "Medicine", leisure: "Leisure / hobby" },
    leisureArea: (name) => `Please choose the place for leisure for “${name}”.`,
    laterHint: "No time? \"Later\" – the start page reminds you of everything without a best-before date.",
    later: "Later",
    openReminder: (n) => `📝 ${n} put away without a best-before date – add it now`,
    intro: "Add price, best-before date and place for everything at once. 💡 and 📸 are only suggestions – they count once you tap them.",
    finish: "📝 Add price, date and place",
    showAll: "Everything of the last 7 days",
    onlyOpen: "Only incomplete ones",
    none: "Nothing was put away in the last 7 days.",
    allDone: "Everything complete – nothing to add.",
    price: "Price (€)",
    date: "Best before",
    area: "Place",
    noArea: "No place",
    compartment: "Compartment",
    store: "Store",
    added: (n, count) => (count > n ? `+${n} (now ${count})` : `+${n}`),
    day: (d) => `put away ${d}`,
    suggestHistory: (days) => `💡 Like the last purchase: ${days} ${days === 1 ? "day" : "days"}`,
    suggestTable: (days) => `💡 Estimate (table): ${days} ${days === 1 ? "day" : "days"}`,
    suggestPhoto: "📸 Read on the photo – please compare it with the pack",
    suggestUse: (d) => `Use ${d}`,
    save: "Save",
    saving: "Saving …",
    saved: (n) => (n === 1 ? "1 entry saved." : `${n} entries saved.`),
    nothing: "Nothing changed.",
    failed: "Saving failed.",
    remove: (name) => `Delete ${name}`,
    removed: (name) => `${name} deleted.`,
    removeFailed: "Could not delete it.",
    undo: "↩ Undo",
    undone: (name) => `${name} is back.`,
    undoFailed: "Could not undo.",
    less: (name) => `${name}: one less`,
    rename: (name) => `Rename ${name}`,
    renameSave: "Use it",
    close: "Close",
    priceLabel: "💶 Price per pack",
    priceStore: "Store (optional)",
    priceSave: "Save price",
    priceSaved: "Price saved.",
    priceFailed: "The price could not be saved.",
  },
  fr: {
    choiceTitle: "📥 Ranger les courses",
    choiceIntro: "Comment veux-tu saisir tes courses ?",
    choiceScan: "Scanner",
    choiceScanHint: "Code-barres après code-barres – les produits connus vont directement à leur place.",
    choiceReceipt: "Ticket ou facture",
    choiceReceiptHint: "Photo du ticket ou facture PDF d'une commande en ligne.",
    choicePhoto: "Photo",
    choicePhotoHint: "Les courses sur la table, une ou plusieurs photos – l'IA reconnaît les produits, fruits et pain aussi. On peut scanner ensuite.",
    choiceHand: "À la main",
    choiceHandHint: "Saisir – paquet, sachet (p. ex. sous vide du boucher, avec tag NFC), entretien ou médicament.",
    receiptTitle: "🧾 Lire un ticket ou une facture",
    receiptIntro: "Larder lit les produits, quantités et prix. Ensuite tu vérifies la liste et ajoutes les dates.",
    receiptPhoto: "📷 Photo du ticket",
    receiptPdf: "📄 Facture PDF",
    cancel: "Annuler",
    menu: "📝 Rangé récemment",
    title: "Rangé récemment",
    titleNow: "Juste rangé",
    newName: "Nom",
    newKind: "Type",
    kinds: { pack: "Aliment", household: "Ménage", medicine: "Médicament", leisure: "Plaisir / loisir" },
    leisureArea: (name) => `Choisis encore le lieu plaisir pour « ${name} ».`,
    laterHint: "Pas le temps ? « Plus tard » – la page d'accueil rappelle tout ce qui n'a pas de DLUO.",
    later: "Plus tard",
    openReminder: (n) => `📝 ${n} rangés sans DLUO – compléter maintenant`,
    intro: "Ajoutez prix, date et emplacement pour tout en une fois. 💡 et 📸 ne sont que des suggestions – elles comptent quand vous les touchez.",
    finish: "📝 Ajouter prix, date et emplacement",
    showAll: "Tout des 7 derniers jours",
    onlyOpen: "Seulement l'incomplet",
    none: "Rien n'a été rangé ces 7 derniers jours.",
    allDone: "Tout est complet – rien à ajouter.",
    price: "Prix (€)",
    date: "À consommer avant",
    area: "Lieu",
    noArea: "Sans lieu",
    compartment: "Compartiment",
    store: "Magasin",
    added: (n, count) => (count > n ? `+${n} (maintenant ${count})` : `+${n}`),
    day: (d) => `rangé le ${d}`,
    suggestHistory: (days) => `💡 Comme au dernier achat : ${days} ${days === 1 ? "jour" : "jours"}`,
    suggestTable: (days) => `💡 Estimation (tableau) : ${days} ${days === 1 ? "jour" : "jours"}`,
    suggestPhoto: "📸 Lu sur la photo – à comparer avec le paquet",
    suggestUse: (d) => `Utiliser ${d}`,
    save: "Enregistrer",
    saving: "Enregistrement …",
    saved: (n) => (n === 1 ? "1 entrée enregistrée." : `${n} entrées enregistrées.`),
    nothing: "Rien n'a changé.",
    failed: "L'enregistrement a échoué.",
    remove: (name) => `Supprimer ${name}`,
    removed: (name) => `${name} supprimé.`,
    removeFailed: "Suppression impossible.",
    undo: "↩ Annuler",
    undone: (name) => `${name} est de retour.`,
    undoFailed: "Annulation impossible.",
    less: (name) => `${name} : un de moins`,
    rename: (name) => `Renommer ${name}`,
    renameSave: "Appliquer",
    close: "Fermer",
    priceLabel: "💶 Prix par paquet",
    priceStore: "Magasin (facultatif)",
    priceSave: "Enregistrer le prix",
    priceSaved: "Prix enregistré.",
    priceFailed: "Le prix n'a pas pu être enregistré.",
  },
  nl: {
    choiceTitle: "📥 Boodschappen opbergen",
    choiceIntro: "Hoe wil je je boodschappen invoeren?",
    choiceScan: "Scannen",
    choiceScanHint: "Barcode na barcode – bekende producten gaan meteen naar hun plek.",
    choiceReceipt: "Kassabon of factuur",
    choiceReceiptHint: "Foto van de kassabon of pdf-factuur van een online bestelling.",
    choicePhoto: "Foto",
    choicePhotoHint: "Boodschappen op tafel, één of meer foto's – de AI herkent de producten, ook fruit en brood. Daarna kun je verder scannen.",
    choiceHand: "Met de hand",
    choiceHandHint: "Intypen – verpakking, zakje (bv. vacuüm van de slager, met NFC-tag), huishouden of medicijn.",
    receiptTitle: "🧾 Kassabon of factuur lezen",
    receiptIntro: "Larder leest producten, aantallen en prijzen. Daarna controleer je de lijst en vul je de data aan.",
    receiptPhoto: "📷 Foto van de kassabon",
    receiptPdf: "📄 Pdf-factuur",
    cancel: "Annuleren",
    menu: "📝 Onlangs opgeborgen",
    title: "Onlangs opgeborgen",
    titleNow: "Net opgeborgen",
    newName: "Naam",
    newKind: "Soort",
    kinds: { pack: "Voedsel", household: "Huishouden", medicine: "Medicijn", leisure: "Genot / hobby" },
    leisureArea: (name) => `Kies nog de genotruimte voor "${name}".`,
    laterHint: "Geen tijd? \"Later\" – de startpagina herinnert je aan alles zonder houdbaarheidsdatum.",
    later: "Later",
    openReminder: (n) => `📝 ${n} opgeborgen zonder houdbaarheidsdatum – nu aanvullen`,
    intro: "Vul prijs, houdbaarheid en plek voor alles tegelijk in. 💡 en 📸 zijn alleen voorstellen – ze gelden pas als je erop tikt.",
    finish: "📝 Prijs, datum en plek invullen",
    showAll: "Alles van de afgelopen 7 dagen",
    onlyOpen: "Alleen onvolledige",
    none: "De afgelopen 7 dagen is niets opgeborgen.",
    allDone: "Alles compleet – niets in te vullen.",
    price: "Prijs (€)",
    date: "Houdbaar tot",
    area: "Plek",
    noArea: "Geen plek",
    compartment: "Vak",
    store: "Winkel",
    added: (n, count) => (count > n ? `+${n} (nu ${count})` : `+${n}`),
    day: (d) => `opgeborgen ${d}`,
    suggestHistory: (days) => `💡 Zoals bij de vorige aankoop: ${days} ${days === 1 ? "dag" : "dagen"}`,
    suggestTable: (days) => `💡 Schatting (tabel): ${days} ${days === 1 ? "dag" : "dagen"}`,
    suggestPhoto: "📸 Op de foto gelezen – vergelijk met de verpakking",
    suggestUse: (d) => `${d} gebruiken`,
    save: "Opslaan",
    saving: "Opslaan …",
    saved: (n) => (n === 1 ? "1 item opgeslagen." : `${n} items opgeslagen.`),
    nothing: "Niets gewijzigd.",
    failed: "Opslaan mislukt.",
    remove: (name) => `${name} verwijderen`,
    removed: (name) => `${name} verwijderd.`,
    removeFailed: "Verwijderen lukte niet.",
    undo: "↩ Ongedaan maken",
    undone: (name) => `${name} is terug.`,
    undoFailed: "Ongedaan maken lukte niet.",
    less: (name) => `${name}: één minder`,
    rename: (name) => `${name} hernoemen`,
    renameSave: "Overnemen",
    close: "Sluiten",
    priceLabel: "💶 Prijs per verpakking",
    priceStore: "Winkel (optioneel)",
    priceSave: "Prijs opslaan",
    priceSaved: "Prijs opgeslagen.",
    priceFailed: "De prijs kon niet worden opgeslagen.",
  },
};

export function putAwayTexts(hass) {
  return pickLang(TEXT, hass);
}

/** Rows that still lack something (household items have no date). */
export function incomplete(row) {
  return !row.price || (row.kind !== "household" && !row.leisure && !row.best_before);
}

/** What changed in one row of the list: the message row for `larder/put_away_save`, or null. */
export function changedRow(row, values) {
  const out = { device_id: row.device_id, added: row.added };
  const price = parsePrice(values.price);
  if (price && price !== row.price) out.price = price;
  if (values.date && values.date !== row.best_before) {
    out.best_before = values.date;
    if (values.guessed) out.guessed = true;
  }
  if ((values.area_id || "") !== (row.area_id || "") || String(values.compartment || "").trim() !== (row.compartment || "")) {
    out.area_id = values.area_id || null;
    out.compartment = String(values.compartment || "").trim();
  }
  if (out.price && values.store) out.store = values.store;
  // 6.18 (#297): new products – renamed or another kind
  const name = String(values.content || "").trim();
  if (name && name !== row.content) out.content = name;
  if (values.kind && values.kind !== row.kind) out.kind = values.kind;
  return Object.keys(out).length > 2 ? out : null;
}

export function installPutAway(Dashboard, { el, DOMAIN, listAreas, isLeisureArea = () => false, attachCompartmentChips = null, knownCompartments = null }) {
  const proto = Dashboard.prototype;
  const input = (type, value, label, f) => {
    const i = el("input");
    i.type = type;
    if (value != null) i.value = value;
    i.setAttribute("aria-label", label);
    i.placeholder = label;
    i.dataset.f = f;
    return i;
  };

  const choice = (role, icon, name, hint, run) => {
    const b = el("button", "choice");
    b.type = "button";
    b.dataset.role = role;
    b.append(el("span", "ico", icon), el("span", "name", name), el("span", "sub", hint));
    b.addEventListener("click", run);
    return b;
  };

  /** 7.19.2: "💡 Like the last purchase: 7 days · Use 29 Dec" – the date only goes in by a tap. */
  proto.dateSuggestion = function dateSuggestion(suggest, date) {
    const t = putAwayTexts(this._hass);
    const why = suggest.source === "photo" ? t.suggestPhoto : suggest.source === "history" ? t.suggestHistory(suggest.days) : t.suggestTable(suggest.days);
    const box = el("div", "sub suggest");
    const day = new Date(`${suggest.best_before}T12:00:00`).toLocaleDateString((this._hass && this._hass.language) || "en", { day: "numeric", month: "short", year: "numeric" });
    const use = button("link", t.suggestUse(day), () => {
      date.value = suggest.best_before;
      date.classList.add("suggested");
      // an estimate teaches Larder nothing; a date compared with the pack does
      if (suggest.source !== "photo") date.dataset.guessed = "1";
      box.hidden = true;
    });
    use.dataset.role = "date-suggest";
    box.append(el("span", "", `${why} · `), use);
    date.addEventListener("input", () => {
      date.classList.remove("suggested");
      delete date.dataset.guessed;
    });
    return box;
  };

  // ----- 7.19.1: correcting a row (wrongly recognised, one too many) -----

  /** Small icon buttons for a row; a missing handler leaves its button out. */
  proto._rowTools = function _rowTools(name, { less = null, rename = null, remove }) {
    const t = putAwayTexts(this._hass);
    const box = el("span", "rowtools");
    const tool = (role, icon, label, run) => {
      const b = button("icon", icon, async () => {
        b.disabled = true;
        try {
          await run();
        } finally {
          b.disabled = false;
        }
      });
      b.dataset.role = role;
      b.setAttribute("aria-label", label);
      b.title = label;
      box.append(b);
    };
    if (less) tool("row-less", "−1", t.less(name), less);
    if (rename) tool("row-rename", "✏️", t.rename(name), rename);
    tool("row-remove", "🗑", t.remove(name), remove);
    return box;
  };

  /** Name field in place of the tools; Enter or "Use it" hands over the new name. */
  proto._rowRename = function _rowRename(row, current, onSave) {
    const t = putAwayTexts(this._hass);
    const open = row.querySelector(".rowrename");
    if (open) {
      open.remove();
      return;
    }
    const box = el("div", "rowrename");
    const field = input("text", current, t.newName, "row-name");
    field.maxLength = 120;
    const save = button("primary", t.renameSave, async () => {
      const value = field.value.trim();
      if (!value || value === current) {
        box.remove();
        return;
      }
      save.disabled = true;
      await onSave(value);
      save.disabled = false;
    });
    save.dataset.role = "row-rename-save";
    field.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        save.click();
      }
    });
    box.append(field, save);
    row.append(box);
    field.focus();
    field.select();
  };

  /** Packs put away by mistake go without a trace; `status` offers undo. Returns the answer or null. */
  proto.removePutAway = async function removePutAway({ device_id, content, count = null, ticked = [] }, status, onUndone) {
    const t = putAwayTexts(this._hass);
    let res;
    try {
      res = await this._hass.callWS({ type: `${DOMAIN}/put_away_remove`, device_id, ...(count ? { count } : {}), ...(ticked.length ? { ticked } : {}) });
    } catch (err) {
      status.textContent = (err && err.message) || t.removeFailed;
      return null;
    }
    const undo = button("link", t.undo, async () => {
      undo.disabled = true;
      try {
        await this._hass.callWS({ type: `${DOMAIN}/undo_recent` });
        status.textContent = t.undone(content);
        await onUndone();
      } catch {
        status.textContent = t.undoFailed;
      }
    });
    undo.dataset.role = "row-undo";
    status.replaceChildren(el("span", "", t.removed(count > 1 || !count ? content : `${content} (1×)`)), " ", undo);
    if (this._view === "stock" && this.loadStock) this.loadStock();
    return res;
  };

  /**
   * 6.7 (#193): one way to put the shopping away – scan, receipt/invoice or by hand. Start, Shopping, Larder
   * and More all open this; 📷 in the header stays for looking up and taking out.
   */
  proto.openPutAwayChoice = function openPutAwayChoice() {
    const t = putAwayTexts(this._hass);
    const choices = el("div", "choices");
    choices.append(choice("putaway-scan", "📷", t.choiceScan, t.choiceScanHint, () => this.openPutAway()));
    if (this.canReadReceipt && this.canReadReceipt()) {
      choices.append(choice("putaway-receipt", "🧾", t.choiceReceipt, t.choiceReceiptHint, () => this.openReceipt()));
    }
    // 6.24 (#284): a photo of the shopping – opens the put-away session and its photo picker
    if (this.canReadReceipt && this.canReadReceipt()) {
      choices.append(
        choice("putaway-photo-choice", "📸", t.choicePhoto, t.choicePhotoHint, () => {
          this.openPutAway({ noScan: true });
          const file = this._form.querySelector('[data-role="putaway-photo-file"]');
          if (file) file.click();
        }),
      );
    }
    // 6.9.1 (#239): by hand first asks what it is – a vacuum-packed bag can get its NFC tag right after
    choices.append(choice("putaway-hand", "✍️", t.choiceHand, t.choiceHandHint, () => this.openAddMenu()));
    const recent = button("link", t.menu, () => this.openPutAwayList());
    recent.dataset.role = "putaway-recent";
    const actions = el("div", "buttons");
    actions.append(button("cancel", t.cancel, () => this._closeDialog()));
    this._form.replaceChildren(el("h2", "", t.choiceTitle), el("p", "hint", t.choiceIntro), choices, recent, actions);
    this._submit = null;
    this._overlay.hidden = false;
  };

  /** 6.7 (#206): the receipt reader – photo or PDF first, then the list of packs read from it. */
  proto.openReceipt = function openReceipt() {
    const t = putAwayTexts(this._hass);
    const pick = (role, label, accept) => {
      const file = el("input");
      file.type = "file";
      file.accept = accept;
      file.hidden = true;
      file.dataset.role = `${role}-file`;
      file.addEventListener("change", () => {
        const picked = file.files && file.files[0];
        file.value = "";
        if (picked) this.openItemsDialog("pack", { receiptFile: picked });
      });
      const b = button("", label, () => file.click());
      b.dataset.role = role;
      return [b, file];
    };
    const choices = el("div", "buttons receiptpick");
    choices.append(...pick("receipt-photo", t.receiptPhoto, "image/*"), ...pick("receipt-pdf", t.receiptPdf, "application/pdf,image/*"));
    const actions = el("div", "buttons");
    actions.append(button("cancel", t.cancel, () => this._closeDialog()));
    this._form.replaceChildren(el("h2", "", t.receiptTitle), el("p", "hint", t.receiptIntro), choices, actions);
    this._submit = null;
    this._overlay.hidden = false;
  };

  /**
   * The list. `devices`: only these entries (right after putting away), with a switch to everything of the last
   * 7 days. Opens with only the incomplete ones when there are any.
   */
  proto.openPutAwayList = async function openPutAwayList(devices = null, { newIds = [], values = null } = {}) {
    const hass = this._hass;
    const t = putAwayTexts(hass);
    let rows = [];
    try {
      rows = (await hass.callWS({ type: `${DOMAIN}/put_away_recent` })).rows || [];
    } catch {
      rows = [];
    }
    // 6.18 (#297): right after putting away everything shows (new products need a look at name and kind)
    const fresh = new Set(newIds || []);
    const state = { devices: devices && devices.length ? new Set(devices) : null, onlyOpen: !values && !fresh.size && rows.some(incomplete) };
    const areas = [{ id: "", name: t.noArea }, ...listAreas(hass, this._classic && this._classic.larderLabel)];
    const list = el("div", "putlist");
    const status = el("p", "hint");
    status.setAttribute("role", "status");
    const inputs = new Map(); // device_id → its inputs

    const rowEl = (r) => {
      const box = el("div", "putrow putedit");
      box.dataset.id = r.device_id;
      const head = el("div", "text");
      const whereText = (place) => [place, r.day ? t.day(shortDay(r.day, hass)) : null].filter(Boolean).join(" · ");
      const placeNow = [r.area, r.compartment].filter(Boolean).join(" · ");
      const where = el("span", "sub", whereText(placeNow));
      head.append(
        el("span", "name", `${r.content} ${t.added(r.added, r.count)}`),
        where,
      );
      const headline = el("div", "puthead");
      const reload = async () => {
        rows = (await hass.callWS({ type: `${DOMAIN}/put_away_recent` })).rows || [];
        inputs.clear();
        render();
      };
      // 7.19.1: one less, another name, delete – only what was put away, older packs of the entry stay
      const correct = async (count) => {
        const res = await this.removePutAway({ device_id: r.device_id, content: r.content, count }, status, async () => {
          state.devices = null; // the pack may come back as a new entry
          await reload();
        });
        if (!res) return;
        if (count >= r.added) {
          rows = rows.filter((x) => x !== r);
          inputs.delete(r.device_id);
          box.remove();
          if (!list.children.length) render();
          return;
        }
        r.added -= count;
        r.count -= count;
        head.querySelector(".name").textContent = `${r.content} ${t.added(r.added, r.count)}`;
        if (r.added < 2) headline.querySelector('[data-role="row-less"]').remove();
      };
      headline.append(head, this._rowTools(r.content, {
        less: r.added > 1 ? () => correct(1) : null,
        rename: fresh.has(r.device_id) ? null : () => this._rowRename(headline, r.content, async (content) => {
          try {
            const res = await hass.callWS({ type: `${DOMAIN}/put_away_rename`, device_id: r.device_id, content, count: r.added });
            // in place: what is typed into the other rows stays
            inputs.set(res.device_id, inputs.get(r.device_id));
            if (res.device_id !== r.device_id) {
              inputs.delete(r.device_id);
              if (state.devices) state.devices.add(res.device_id);
              r.count = r.added;
            }
            Object.assign(r, { device_id: res.device_id, content });
            box.dataset.id = r.device_id;
            head.querySelector(".name").textContent = `${r.content} ${t.added(r.added, r.count)}`;
            headline.querySelector(".rowrename").remove();
          } catch (err) {
            status.textContent = (err && err.message) || t.failed;
          }
        }),
        remove: () => correct(r.added),
      }));
      const price = input("text", r.price ? String(r.price).replace(".", hass.language && /^(de|fr|nl)/.test(hass.language) ? "," : ".") : "", t.price, "pa-price");
      price.inputMode = "decimal";
      const fields = el("div", "putfields");
      fields.append(price);
      let date = null;
      let photo = null;
      let dateBox = null;
      if (r.kind !== "household") {
        date = input("date", r.best_before || "", t.date, "pa-date"); // 7.19.2: a suggestion is never filled in by itself
        fields.append((dateBox = dateField(date, t.date)));
        photo = this._datePhotoButton ? this._datePhotoButton(date) : null; // null without AI or administrator rights
        if (photo) fields.append(photo);
      }
      const area = el("select");
      area.dataset.f = "pa-area";
      area.setAttribute("aria-label", t.area);
      for (const a of areas) {
        const o = el("option", "", a.name);
        o.value = a.id;
        area.append(o);
      }
      if (r.area_id && !areas.some((a) => a.id === r.area_id)) {
        const o = el("option", "", r.area || r.area_id);
        o.value = r.area_id;
        area.append(o);
      }
      area.value = r.area_id || "";
      const compartment = input("text", r.compartment || "", t.compartment, "pa-compartment");
      compartment.maxLength = 60;
      fields.append(area, compartment);
      this.putCompartments(r, area, compartment); // 7.63.1
      // 7.45.1: another place – say so, and take back an estimate that was made for the old one
      area.addEventListener("change", () => {
        const next = area.selectedOptions[0] ? area.selectedOptions[0].textContent : "";
        const moved = (area.value || "") !== (r.area_id || "");
        where.textContent = whereText(moved ? [placeNow, next].filter(Boolean).join(" → ") : placeNow);
        const offer = box.querySelector(".suggestbox");
        if (!offer || !r.suggest || r.suggest.source !== "table") return;
        offer.classList.toggle("otherplace", moved);
        if (moved && date.dataset.guessed) {
          date.value = r.best_before || "";
          date.classList.remove("suggested");
          delete date.dataset.guessed;
        }
      });
      let name = null;
      let kind = null;
      let leisure = null;
      if (fresh.has(r.device_id)) {
        // 6.18 (#297): a new product – its name (from the product database) and what it is, in the same list
        const own = el("div", "putfields putnew");
        name = input("text", r.content, t.newName, "pa-name");
        name.maxLength = 120;
        kind = el("select");
        kind.dataset.f = "pa-kind";
        kind.setAttribute("aria-label", t.newKind);
        for (const [value, label, feature] of [["pack", t.kinds.pack, null], ["household", t.kinds.household, "household"], ["medicine", t.kinds.medicine, "medicines"]]) {
          if (feature && this.feature && !this.feature(feature) && value !== r.kind) continue;
          const o = el("option", "", label);
          o.value = value;
          kind.append(o);
        }
        kind.value = r.kind;
        own.append(name, kind);
        // 7.23.1: "Genuss / Hobby" too; it needs no best-before date
        const known = [...area.options].filter((o) => o.value).map((o) => ({ id: o.value, name: o.textContent }));
        const showDate = () => {
          for (const node of [date, dateBox, photo, box.querySelector(".suggestbox")]) if (node) node.hidden = leisure.isLeisure();
        };
        leisure = installLeisureKind({ el, kind, area, areas: () => known, isLeisureArea, label: t.kinds.leisure, noArea: t.noArea, original: r.kind === "medicine" ? "medicine" : "pack", onChange: () => showDate() });
        box.append(headline, own, fields);
      } else {
        box.append(headline, fields);
      }
      if (!r.best_before && r.suggest) {
        if (date) {
          const suggestion = this.dateSuggestion(r.suggest, date);
          suggestion.classList.add("suggestbox");
          box.append(suggestion);
        }
      }
      if (leisure && date) for (const node of [date, dateBox, photo, box.querySelector(".suggestbox")]) if (node) node.hidden = leisure.isLeisure();
      inputs.set(r.device_id, { row: r, price, date, area, compartment, name, kind, leisure });
      return box;
    };

    const render = () => {
      let shown = state.devices ? rows.filter((r) => state.devices.has(r.device_id)) : rows;
      if (state.onlyOpen) shown = shown.filter(incomplete);
      const parts = [];
      if (!rows.length) parts.push(el("p", "hint", t.none));
      else if (!shown.length) parts.push(el("p", "hint", t.allDone));
      for (const r of shown) parts.push(rowEl(r));
      list.replaceChildren(...parts);
      // 7.42 (#496): what an animal must not have
      const household = shown.map((r, i) => ({ content: r.content, node: parts[i], kind: r.kind })).filter((x) => x.kind === "household");
      if (household.length && this.markPets) this.markPets(household);
      title.textContent = state.devices ? t.titleNow : t.title;
      scope.hidden = !state.devices;
    };

    const title = el("h2", "", t.title);
    const filters = el("div", "putfilters");
    const scope = button("link", t.showAll, () => {
      state.devices = null;
      render();
    });
    scope.dataset.role = "putaway-all";
    const open = el("label", "check");
    const openBox = el("input");
    openBox.type = "checkbox";
    openBox.checked = state.onlyOpen;
    openBox.dataset.f = "pa-only-open";
    openBox.addEventListener("change", () => {
      state.onlyOpen = openBox.checked;
      render();
    });
    open.append(openBox, el("span", "", t.onlyOpen));
    filters.append(open, scope);

    const changeOf = (i, store = null) => changedRow(i.row, {
      price: i.price.value,
      date: i.date && !(i.leisure && i.leisure.isLeisure()) ? i.date.value : "",
      guessed: !!(i.date && i.date.dataset.guessed),
      area_id: i.area.value,
      compartment: i.compartment.value,
      store,
      content: i.name ? i.name.value : null,
      kind: i.leisure ? i.leisure.value() : null,
    });

    const save = button("submit", t.save, async () => {
      const store = this._shopStore || null;
      const changes = [];
      for (const [, i] of inputs) {
        if (!i.price.isConnected) continue;
        if (i.leisure && i.leisure.missingArea()) {
          status.textContent = t.leisureArea(i.name.value.trim() || i.row.content);
          i.area.focus();
          return;
        }
        const change = changeOf(i, store);
        if (change) changes.push(change);
      }
      if (!changes.length) {
        status.textContent = t.nothing;
        return;
      }
      save.disabled = true;
      status.textContent = t.saving;
      try {
        const res = await hass.callWS({ type: `${DOMAIN}/put_away_save`, rows: changes });
        rows = (await hass.callWS({ type: `${DOMAIN}/put_away_recent` })).rows || [];
        inputs.clear();
        render();
        this.saveDraft(); // nothing open any more
        status.textContent = t.saved(res.saved);
        if (this._view === "stock" && this.loadStock) this.loadStock();
      } catch (err) {
        status.textContent = (err && err.message) || t.failed;
      } finally {
        save.disabled = false;
      }
    });
    save.dataset.role = "putaway-save";
    // 6.18 (#298): right after putting away "Later" – the start page reminds of what has no date yet
    const close = button("cancel", state.devices ? t.later : t.close, () => {
      this._closeDialog();
      if (this.loadPutAwayOpen) this.loadPutAwayOpen();
    });
    close.dataset.role = "putaway-later";
    const buttons = el("div", "buttons");
    buttons.append(close, save);
    // 6.19 (#276): right after a receipt photo – share its prices with Open Prices (the user checks the photo first)
    if (state.devices && this.pricesButton) {
      const share = await this.pricesButton(rows.filter((r) => state.devices.has(r.device_id)));
      if (share) buttons.prepend(share);
    }
    const intro = el("p", "hint", state.devices ? `${t.intro} ${t.laterHint}` : t.intro);
    this._form.replaceChildren(title, intro, filters, list, status, buttons);
    this._submit = null;
    render();
    this._overlay.hidden = false;
    // 7.47.1: what is typed here and not saved survives a reload of the page
    for (const [id, was] of Object.entries(values || {})) {
      const i = inputs.get(id);
      if (!i) continue; // used up or saved meanwhile
      for (const [name, value] of Object.entries(was)) {
        const node = i[name];
        if (!node || node.value === undefined || node.value === value || (node.options && ![...node.options].some((o) => o.value === value))) continue;
        node.value = value;
        if (node.options) node.dispatchEvent(new Event("change"));
        if (node._refreshChips) node._refreshChips();
      }
    }
    this.keepDraft("putlist", list, () => {
      const open = [...inputs].filter(([, i]) => i && i.price.isConnected && changeOf(i));
      if (!open.length) return null;
      const typed = (i) => Object.fromEntries(["name", "kind", "area", "price", "date", "compartment"].filter((k) => i[k]).map((k) => [k, i[k].value]));
      return { count: open.length, data: { devices: state.devices ? [...state.devices] : null, newIds: [...fresh], values: Object.fromEntries(open.map(([id, i]) => [id, typed(i)])) } };
    });
    this.saveDraft();
  };

  /**
   * 7.63.1: the compartments of the chosen place as chips, the one this product is or was in first. Only offered, never
   * filled in. A row that has its compartment stays small until the field is used or the place changes.
   */
  proto.putCompartments = function putCompartments(row, area, compartment) {
    if (!attachCompartmentChips || !knownCompartments) return;
    const hass = this._hass;
    const best = new Map(row.area_id && row.compartment ? [[row.area_id, row.compartment]] : []); // place → compartment of this product
    const list = () => {
      if (!area.value) return [];
      const all = knownCompartments(hass, this._classic._devices, area.value);
      const first = best.get(area.value);
      if (!first) return all;
      const out = [first, ...all.filter((c) => c.toLowerCase() !== first.toLowerCase())];
      out.areaId = all.areaId;
      return out;
    };
    const refresh = attachCompartmentChips(compartment, list, () => {});
    const box = compartment.nextElementSibling;
    const show = async () => {
      refresh(); // shows the chips, too
      const place = area.value;
      if (!place || best.has(place) || !hass.callWS) return;
      best.set(place, "");
      try {
        const res = await hass.callWS({ type: `${DOMAIN}/place_suggest`, content: row.content, area_id: place });
        const s = res && res.suggestion;
        if (!s || !s.compartment || (s.area_id && s.area_id !== place)) return;
        best.set(place, s.compartment);
        refresh();
      } catch {
        /* the chips are enough */
      }
    };
    area.addEventListener("change", (ev) => {
      refresh(ev);
      show();
    });
    compartment.addEventListener("focus", show);
    box.hidden = true;
    if (!compartment.value && area.value) show();
  };

  /** 6.18 (#298): what was put away in the last days without a best-before date (food), for the start page. */
  proto.loadPutAwayOpen = async function loadPutAwayOpen() {
    const hass = this._hass;
    if (!hass || !hass.callWS) return;
    try {
      const rows = (await hass.callWS({ type: `${DOMAIN}/put_away_recent` })).rows || [];
      // 7.12.1 (#423): "Genuss / Hobby" needs no best-before date
      this._putAwayOpen = rows.filter((r) => r.kind !== "household" && !r.leisure && !r.best_before).length;
    } catch {
      this._putAwayOpen = 0;
    }
    this._sig = "";
    this._update();
  };

  /** 6.18 (#298): one button on the start page – "7 put away without a best-before date – add it now". */
  proto.putAwayReminder = function putAwayReminder() {
    const n = this._putAwayOpen || 0;
    if (!n) return null;
    const t = putAwayTexts(this._hass);
    const b = button("link putreminder", t.openReminder(n), () => this.openPutAwayList(null));
    b.dataset.role = "putaway-reminder";
    return b;
  };

  /** #170: the price of a product in the product view, for all its packs. */
  proto._priceEditor = function _priceEditor(p, onChanged) {
    const hass = this._hass;
    const t = putAwayTexts(hass);
    const box = el("div", "ownvalue priceedit");
    const comma = /^(de|fr|nl)/.test(String(hass.language || ""));
    const current = p.price && p.price.source !== "openprices" ? p.price.price : null;
    const price = input("text", current ? (comma ? String(current.toFixed(2)).replace(".", ",") : current.toFixed(2)) : "", t.price, "product-price");
    price.inputMode = "decimal";
    const store = input("text", "", t.priceStore, "product-store");
    store.maxLength = 60;
    const status = el("span", "sub");
    const save = button("", t.priceSave, async () => {
      save.disabled = true;
      try {
        await hass.callWS({ type: `${DOMAIN}/price_set`, content: p.name, price: parsePrice(price.value), store: store.value.trim() || null });
        if (this.showNotice) this.showNotice(t.priceSaved);
        if (onChanged) onChanged({});
      } catch {
        status.textContent = t.priceFailed;
      } finally {
        save.disabled = false;
      }
    });
    save.dataset.role = "product-price-save";
    box.append(el("span", "label", t.priceLabel), price, store, save, status);
    return box;
  };
}
