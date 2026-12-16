/**
 * Larder dashboard (7.3, Block 88): in the shop and at the checkout.
 *
 * #352 loyalty cards (More → 💳 Loyalty cards): name, shop, number and barcode type – the barcode comes from Larder
 * as SVG (drawn locally) – or the picture of an image entity of another integration (e.g. ha-lidl, ha-rewe).
 * #359 checkout view: the card of the current shop and its valid vouchers, swipe between them, mark used ones.
 * #360 "didn't get it": keep for the next trip or get it at another shop. #362 share the list as text.
 * `installCheckout` attaches the methods to the dashboard class.
 */

const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    menuCards: "💳 Kundenkarten",
    cardsTitle: "💳 Kundenkarten",
    cardsIntro: "Für den ganzen Haushalt. An der Kasse zeigt Larder die Karte des Ladens groß als Strichcode – ohne fremden Dienst.",
    cardsEmpty: "Noch keine Kundenkarte.",
    cardAdd: "＋ Karte hinzufügen",
    cardEdit: "Bearbeiten",
    cardDelete: "Löschen",
    cardTitleNew: "Neue Kundenkarte",
    cardTitleEdit: "Kundenkarte bearbeiten",
    cardName: "Name (z. B. Payback, Kaufland Card)",
    cardStore: "Laden",
    cardNumber: "Nummer",
    cardFormat: "Strichcode",
    formats: { ean13: "EAN-13 (13 Ziffern)", code128: "Code 128 (Ziffern und Buchstaben)", qr: "QR-Code" },
    cardSource: "Woher kommt die Karte?",
    sourceNumber: "Nummer eintippen",
    sourceEntity: "Bild einer anderen Integration",
    cardEntity: "Bild-Entität",
    cardEntityHint: "Zum Beispiel der QR-Code der Kundenkarte aus ha-lidl oder ha-rewe – immer aktuell, nichts abzutippen.",
    noImages: "Keine Bild-Entität gefunden.",
    cardZone: "Zone des Ladens (optional)",
    cardZoneHint: "Bist du in dieser Zone, zeigt die Kasse diese Karte zuerst.",
    noZone: "Keine",
    invalidNumber: "Die Nummer passt nicht zum Strichcode (EAN-13: 12 oder 13 Ziffern mit richtiger Prüfziffer).",
    needName: "Bitte einen Namen eingeben.",
    saved: "Gespeichert.",
    save: "Speichern",
    cancel: "Abbrechen",
    close: "Schließen",
    checkout: "💳 Kasse",
    checkoutLabel: "An der Kasse: Kundenkarte und Gutscheine",
    checkoutTitle: (store) => (store ? `💳 An der Kasse – ${store}` : "💳 An der Kasse"),
    brightness: "Tipp: Bildschirm hell stellen, dann liest der Scanner besser.",
    nothing: (store) => (store ? `Für ${store} gibt es keine Kundenkarte und keinen gültigen Gutschein.` : "Noch keine Kundenkarte und kein gültiger Gutschein."),
    manageCards: "Kundenkarten verwalten",
    swipe: (n) => `${n} Karten und Gutscheine – wischen zum Blättern`,
    pictureMissing: "Das Bild ist gerade nicht verfügbar.",
    voucher: "Gutschein",
    voucherValue: (v) => `Wert ${v}`,
    voucherUntil: (d, days) => `gültig bis ${d}${days === 0 ? " (heute)" : days === 1 ? " (morgen)" : days != null && days <= 30 ? ` (noch ${days} Tage)` : ""}`,
    voucherCode: (c) => `Code: ${c}`,
    redeemAll: "✓ Eingelöst",
    redeemPart: "Teilbetrag",
    redeemPartButton: "abziehen",
    redeemed: "Eingelöst.",
    rest: (v) => `Noch ${v} übrig.`,
    redeemFailed: "Das hat nicht geklappt.",
    missed: "Nicht bekommen",
    missedTitle: (name) => `„${name}“ nicht bekommen`,
    missedNext: "Beim nächsten Einkauf",
    missedNextHint: "Bleibt auf der Liste, heute ausgeblendet.",
    missedOther: "In einem anderen Laden holen",
    missedOtherPlaceholder: "Laden",
    missedOtherButton: "Dort holen",
    keptTitle: (n) => `Nicht bekommen – nächstes Mal (${n})`,
    keptBack: "Zurückholen",
    prefer: (s) => `🏬 bei ${s}`,
    often: (n, other) => `⚠ fehlt hier oft (${n}×)${other ? ` – ${other}?` : ""}`,
    share: "📤 Liste teilen",
    shareTitle: "📤 Einkaufsliste teilen",
    shareHint: "Für jemanden ohne Home Assistant – per WhatsApp, Nachrichten oder Mail.",
    shareHeading: (store) => (store ? `Einkaufsliste (${store})` : "Einkaufsliste"),
    shareButton: "📤 Teilen",
    copyButton: "📋 Kopieren",
    copied: "Kopiert.",
    copyFailed: "Kopieren geht hier nicht – Text markieren und kopieren.",
    shareEmpty: "Die Liste ist leer.",
    missingPrices: (names) => `Ohne Preis: ${names.join(", ")}`,
  },
  en: {
    menuCards: "💳 Loyalty cards",
    cardsTitle: "💳 Loyalty cards",
    cardsIntro: "For the whole household. At the checkout Larder shows the shop's card as a large barcode – no outside service.",
    cardsEmpty: "No loyalty card yet.",
    cardAdd: "＋ Add a card",
    cardEdit: "Edit",
    cardDelete: "Delete",
    cardTitleNew: "New loyalty card",
    cardTitleEdit: "Edit loyalty card",
    cardName: "Name (e.g. Payback, Kaufland Card)",
    cardStore: "Shop",
    cardNumber: "Number",
    cardFormat: "Barcode",
    formats: { ean13: "EAN-13 (13 digits)", code128: "Code 128 (digits and letters)", qr: "QR code" },
    cardSource: "Where does the card come from?",
    sourceNumber: "Type the number",
    sourceEntity: "Picture of another integration",
    cardEntity: "Image entity",
    cardEntityHint: "For example the loyalty card QR code of ha-lidl or ha-rewe – always up to date, nothing to type.",
    noImages: "No image entity found.",
    cardZone: "Zone of the shop (optional)",
    cardZoneHint: "When you are in this zone, the checkout shows this card first.",
    noZone: "None",
    invalidNumber: "The number does not fit the barcode (EAN-13: 12 or 13 digits with a correct check digit).",
    needName: "Please enter a name.",
    saved: "Saved.",
    save: "Save",
    cancel: "Cancel",
    close: "Close",
    checkout: "💳 Checkout",
    checkoutLabel: "At the checkout: loyalty card and vouchers",
    checkoutTitle: (store) => (store ? `💳 At the checkout – ${store}` : "💳 At the checkout"),
    brightness: "Tip: turn the screen brightness up, the scanner reads it better.",
    nothing: (store) => (store ? `There is no loyalty card and no valid voucher for ${store}.` : "No loyalty card and no valid voucher yet."),
    manageCards: "Manage loyalty cards",
    swipe: (n) => `${n} cards and vouchers – swipe to browse`,
    pictureMissing: "The picture is not available right now.",
    voucher: "Voucher",
    voucherValue: (v) => `Value ${v}`,
    voucherUntil: (d, days) => `valid until ${d}${days === 0 ? " (today)" : days === 1 ? " (tomorrow)" : days != null && days <= 30 ? ` (${days} days left)` : ""}`,
    voucherCode: (c) => `Code: ${c}`,
    redeemAll: "✓ Used",
    redeemPart: "Part of it",
    redeemPartButton: "deduct",
    redeemed: "Used.",
    rest: (v) => `${v} left.`,
    redeemFailed: "That did not work.",
    missed: "Didn't get it",
    missedTitle: (name) => `Didn't get “${name}”`,
    missedNext: "On the next trip",
    missedNextHint: "Stays on the list, hidden for today.",
    missedOther: "Get it at another shop",
    missedOtherPlaceholder: "Shop",
    missedOtherButton: "Get it there",
    keptTitle: (n) => `Didn't get it – next time (${n})`,
    keptBack: "Bring back",
    prefer: (s) => `🏬 at ${s}`,
    often: (n, other) => `⚠ often missing here (${n}×)${other ? ` – ${other}?` : ""}`,
    share: "📤 Share the list",
    shareTitle: "📤 Share the shopping list",
    shareHint: "For someone without Home Assistant – via WhatsApp, Messages or mail.",
    shareHeading: (store) => (store ? `Shopping list (${store})` : "Shopping list"),
    shareButton: "📤 Share",
    copyButton: "📋 Copy",
    copied: "Copied.",
    copyFailed: "Copying does not work here – select the text and copy it.",
    shareEmpty: "The list is empty.",
    missingPrices: (names) => `Without a price: ${names.join(", ")}`,
  },
  fr: {
    menuCards: "💳 Cartes de fidélité",
    cardsTitle: "💳 Cartes de fidélité",
    cardsIntro: "Pour tout le foyer. À la caisse, Larder affiche la carte du magasin en grand code-barres – sans service externe.",
    cardsEmpty: "Pas encore de carte de fidélité.",
    cardAdd: "＋ Ajouter une carte",
    cardEdit: "Modifier",
    cardDelete: "Supprimer",
    cardTitleNew: "Nouvelle carte de fidélité",
    cardTitleEdit: "Modifier la carte de fidélité",
    cardName: "Nom (p. ex. Payback, carte Carrefour)",
    cardStore: "Magasin",
    cardNumber: "Numéro",
    cardFormat: "Code-barres",
    formats: { ean13: "EAN-13 (13 chiffres)", code128: "Code 128 (chiffres et lettres)", qr: "QR code" },
    cardSource: "D'où vient la carte ?",
    sourceNumber: "Saisir le numéro",
    sourceEntity: "Image d'une autre intégration",
    cardEntity: "Entité image",
    cardEntityHint: "Par exemple le QR code de la carte de fidélité de ha-lidl ou ha-rewe – toujours à jour, rien à saisir.",
    noImages: "Aucune entité image trouvée.",
    cardZone: "Zone du magasin (facultatif)",
    cardZoneHint: "Quand tu es dans cette zone, la caisse montre d'abord cette carte.",
    noZone: "Aucune",
    invalidNumber: "Le numéro ne correspond pas au code-barres (EAN-13 : 12 ou 13 chiffres avec une clé de contrôle correcte).",
    needName: "Merci de saisir un nom.",
    saved: "Enregistré.",
    save: "Enregistrer",
    cancel: "Annuler",
    close: "Fermer",
    checkout: "💳 Caisse",
    checkoutLabel: "À la caisse : carte de fidélité et bons d'achat",
    checkoutTitle: (store) => (store ? `💳 À la caisse – ${store}` : "💳 À la caisse"),
    brightness: "Astuce : augmente la luminosité de l'écran, le scanner lit mieux.",
    nothing: (store) => (store ? `Pas de carte de fidélité ni de bon valable pour ${store}.` : "Pas encore de carte de fidélité ni de bon valable."),
    manageCards: "Gérer les cartes de fidélité",
    swipe: (n) => `${n} cartes et bons – balaie pour feuilleter`,
    pictureMissing: "L'image n'est pas disponible pour le moment.",
    voucher: "Bon d'achat",
    voucherValue: (v) => `Valeur ${v}`,
    voucherUntil: (d, days) => `valable jusqu'au ${d}${days === 0 ? " (aujourd'hui)" : days === 1 ? " (demain)" : days != null && days <= 30 ? ` (encore ${days} jours)` : ""}`,
    voucherCode: (c) => `Code : ${c}`,
    redeemAll: "✓ Utilisé",
    redeemPart: "Une partie",
    redeemPartButton: "déduire",
    redeemed: "Utilisé.",
    rest: (v) => `Reste ${v}.`,
    redeemFailed: "Ça n'a pas marché.",
    missed: "Pas trouvé",
    missedTitle: (name) => `« ${name} » pas trouvé`,
    missedNext: "Aux prochaines courses",
    missedNextHint: "Reste sur la liste, masqué pour aujourd'hui.",
    missedOther: "L'acheter dans un autre magasin",
    missedOtherPlaceholder: "Magasin",
    missedOtherButton: "L'acheter là-bas",
    keptTitle: (n) => `Pas trouvé – la prochaine fois (${n})`,
    keptBack: "Remettre",
    prefer: (s) => `🏬 chez ${s}`,
    often: (n, other) => `⚠ souvent absent ici (${n}×)${other ? ` – ${other} ?` : ""}`,
    share: "📤 Partager la liste",
    shareTitle: "📤 Partager la liste de courses",
    shareHint: "Pour quelqu'un sans Home Assistant – par WhatsApp, Messages ou e-mail.",
    shareHeading: (store) => (store ? `Liste de courses (${store})` : "Liste de courses"),
    shareButton: "📤 Partager",
    copyButton: "📋 Copier",
    copied: "Copié.",
    copyFailed: "La copie ne marche pas ici – sélectionne le texte et copie-le.",
    shareEmpty: "La liste est vide.",
    missingPrices: (names) => `Sans prix : ${names.join(", ")}`,
  },
  nl: {
    menuCards: "💳 Klantenkaarten",
    cardsTitle: "💳 Klantenkaarten",
    cardsIntro: "Voor het hele huishouden. Bij de kassa toont Larder de kaart van de winkel als grote streepjescode – zonder externe dienst.",
    cardsEmpty: "Nog geen klantenkaart.",
    cardAdd: "＋ Kaart toevoegen",
    cardEdit: "Bewerken",
    cardDelete: "Verwijderen",
    cardTitleNew: "Nieuwe klantenkaart",
    cardTitleEdit: "Klantenkaart bewerken",
    cardName: "Naam (bijv. Bonuskaart, Payback)",
    cardStore: "Winkel",
    cardNumber: "Nummer",
    cardFormat: "Streepjescode",
    formats: { ean13: "EAN-13 (13 cijfers)", code128: "Code 128 (cijfers en letters)", qr: "QR-code" },
    cardSource: "Waar komt de kaart vandaan?",
    sourceNumber: "Nummer intypen",
    sourceEntity: "Afbeelding van een andere integratie",
    cardEntity: "Afbeeldingsentiteit",
    cardEntityHint: "Bijvoorbeeld de QR-code van de klantenkaart uit ha-lidl of ha-rewe – altijd actueel, niets intypen.",
    noImages: "Geen afbeeldingsentiteit gevonden.",
    cardZone: "Zone van de winkel (optioneel)",
    cardZoneHint: "Ben je in deze zone, dan toont de kassa deze kaart eerst.",
    noZone: "Geen",
    invalidNumber: "Het nummer past niet bij de streepjescode (EAN-13: 12 of 13 cijfers met een juist controlecijfer).",
    needName: "Vul een naam in.",
    saved: "Opgeslagen.",
    save: "Opslaan",
    cancel: "Annuleren",
    close: "Sluiten",
    checkout: "💳 Kassa",
    checkoutLabel: "Bij de kassa: klantenkaart en waardebonnen",
    checkoutTitle: (store) => (store ? `💳 Bij de kassa – ${store}` : "💳 Bij de kassa"),
    brightness: "Tip: zet het scherm helder, dan leest de scanner beter.",
    nothing: (store) => (store ? `Voor ${store} is er geen klantenkaart en geen geldige waardebon.` : "Nog geen klantenkaart en geen geldige waardebon."),
    manageCards: "Klantenkaarten beheren",
    swipe: (n) => `${n} kaarten en bonnen – veeg om te bladeren`,
    pictureMissing: "De afbeelding is nu niet beschikbaar.",
    voucher: "Waardebon",
    voucherValue: (v) => `Waarde ${v}`,
    voucherUntil: (d, days) => `geldig tot ${d}${days === 0 ? " (vandaag)" : days === 1 ? " (morgen)" : days != null && days <= 30 ? ` (nog ${days} dagen)` : ""}`,
    voucherCode: (c) => `Code: ${c}`,
    redeemAll: "✓ Ingewisseld",
    redeemPart: "Deelbedrag",
    redeemPartButton: "aftrekken",
    redeemed: "Ingewisseld.",
    rest: (v) => `Nog ${v} over.`,
    redeemFailed: "Dat is niet gelukt.",
    missed: "Niet gekregen",
    missedTitle: (name) => `„${name}” niet gekregen`,
    missedNext: "Bij de volgende boodschappen",
    missedNextHint: "Blijft op de lijst, vandaag verborgen.",
    missedOther: "In een andere winkel halen",
    missedOtherPlaceholder: "Winkel",
    missedOtherButton: "Daar halen",
    keptTitle: (n) => `Niet gekregen – volgende keer (${n})`,
    keptBack: "Terughalen",
    prefer: (s) => `🏬 bij ${s}`,
    often: (n, other) => `⚠ ontbreekt hier vaak (${n}×)${other ? ` – ${other}?` : ""}`,
    share: "📤 Lijst delen",
    shareTitle: "📤 Boodschappenlijst delen",
    shareHint: "Voor iemand zonder Home Assistant – via WhatsApp, Berichten of e-mail.",
    shareHeading: (store) => (store ? `Boodschappenlijst (${store})` : "Boodschappenlijst"),
    shareButton: "📤 Delen",
    copyButton: "📋 Kopiëren",
    copied: "Gekopieerd.",
    copyFailed: "Kopiëren werkt hier niet – selecteer de tekst en kopieer hem.",
    shareEmpty: "De lijst is leeg.",
    missingPrices: (names) => `Zonder prijs: ${names.join(", ")}`,
  },
};

export function checkoutTexts(hass) {
  return pickLang(TEXT, hass);
}

/** The SVG from Larder as a picture (a data URL: nothing is inserted as HTML). */
export function svgSource(svg) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** #362: the open items as text, grouped by store section, with amount and note. */
export function shareText(items, { heading, sectionNames = {}, order = [] }) {
  const groups = new Map();
  const rank = new Map(order.map((s, i) => [s, i]));
  const sorted = [...items].sort((a, b) => (rank.has(a.section) ? rank.get(a.section) : 999) - (rank.has(b.section) ? rank.get(b.section) : 999));
  for (const item of sorted) {
    const key = item.section || "other";
    if (!groups.has(key)) groups.set(key, []);
    const desc = String(item.description || "").trim();
    groups.get(key).push(`- ${item.summary}${desc ? ` (${desc})` : ""}`);
  }
  const parts = [heading];
  for (const [section, lines] of groups) parts.push("", sectionNames[section] || section, ...lines);
  return parts.join("\n");
}

/** #352: the store whose zone the current user is in (person entity of the user), else null. */
export function zoneStore(hass, cards) {
  const states = (hass && hass.states) || {};
  const userId = hass && hass.user && hass.user.id;
  if (!userId) return null;
  const person = Object.values(states).find((s) => s.entity_id && s.entity_id.startsWith("person.") && (s.attributes || {}).user_id === userId);
  if (!person) return null;
  for (const card of cards || []) {
    const zone = card.zone && states[card.zone];
    if (zone && String((zone.attributes || {}).friendly_name || "").toLowerCase() === String(person.state || "").toLowerCase()) return card.store || card.name;
  }
  return null;
}

export function installCheckout(Dashboard, { el, DOMAIN, isAdmin, sectionNames }) {
  const proto = Dashboard.prototype;
  const button = (cls, label, onClick, role) => {
    const b = el("button", cls, label);
    b.type = "button";
    if (role) b.dataset.role = role;
    if (onClick) b.addEventListener("click", onClick);
    return b;
  };
  const field = (label, control) => {
    const wrap = el("label", "", label);
    wrap.append(control);
    return wrap;
  };
  const money = (hass, v) => new Intl.NumberFormat(hass.language || "de", { style: "currency", currency: "EUR" }).format(v);
  const dayText = (hass, iso) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString(hass.language || "de") : "");

  /** The picture of a card: Larder's barcode, or the image entity's current picture. */
  proto._cardPicture = function _cardPicture(card) {
    const t = checkoutTexts(this._hass);
    const box = el("div", "barcode");
    if (card.entity) {
      const state = (this._hass.states || {})[card.entity];
      const src = state && (state.attributes || {}).entity_picture;
      if (!src || state.state === "unavailable") {
        box.append(el("p", "hint warn", t.pictureMissing));
        if (card.number && card.svg) box.append(this._svgImg(card.svg, card.name));
        return box;
      }
      const img = el("img");
      img.src = src;
      img.alt = card.name;
      box.append(img);
      return box;
    }
    if (card.svg) box.append(this._svgImg(card.svg, card.name));
    if (card.number) box.append(el("p", "cardnumber", card.number));
    return box;
  };

  proto._svgImg = function _svgImg(svg, alt) {
    const img = el("img");
    img.src = svgSource(svg);
    img.alt = alt;
    return img;
  };

  // ----- #352: loyalty cards -----

  proto.openLoyaltyCards = async function openLoyaltyCards() {
    const hass = this._hass;
    const t = checkoutTexts(hass);
    let cards = [];
    try {
      cards = ((await hass.callWS({ type: `${DOMAIN}/loyalty_cards` })) || {}).cards || [];
    } catch {
      cards = [];
    }
    const list = el("div", "cardlist");
    list.dataset.role = "cards-list";
    if (!cards.length) list.append(el("p", "note", t.cardsEmpty));
    for (const card of cards) {
      const row = el("div", "cardrow");
      row.dataset.card = card.id;
      const text = el("span", "name");
      text.append(el("span", "", card.name), el("span", "sub", [card.store, card.entity ? `🖼 ${card.entity}` : card.number].filter(Boolean).join(" · ")));
      row.append(
        text,
        button("link", t.cardEdit, () => this.openCardEdit(card), "card-edit"),
        button("link", t.cardDelete, async () => {
          await hass.callWS({ type: `${DOMAIN}/loyalty_card_delete`, card_id: card.id });
          this.openLoyaltyCards();
        }, "card-delete"),
      );
      list.append(row);
    }
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.close, () => this._closeDialog()), button("", t.cardAdd, () => this.openCardEdit(null), "card-add"));
    this._form.replaceChildren(el("h2", "", t.cardsTitle), el("p", "hint", t.cardsIntro), list, buttons);
    this._submit = null;
    this._overlay.hidden = false;
  };

  proto.openCardEdit = function openCardEdit(card) {
    const hass = this._hass;
    const t = checkoutTexts(hass);
    const states = hass.states || {};
    const input = (f, value, max = 60) => {
      const i = el("input");
      i.type = "text";
      i.maxLength = max;
      i.value = value || "";
      i.dataset.f = f;
      return i;
    };
    const name = input("card-name", card && card.name);
    const store = input("card-store", card && card.store);
    const stores = el("datalist");
    stores.id = "larder-card-stores";
    for (const s of (this._shopping && this._shopping.stores) || []) {
      const o = el("option");
      o.value = s.name;
      stores.append(o);
    }
    store.setAttribute("list", stores.id);
    const number = input("card-number", card && card.number, 300);
    number.inputMode = "text";
    const format = el("select");
    format.dataset.f = "card-format";
    for (const [value, label] of Object.entries(t.formats)) {
      const o = el("option", "", label);
      o.value = value;
      format.append(o);
    }
    format.value = (card && card.format) || "ean13";
    // where the card comes from: a number, or the picture of another integration
    const source = el("select");
    source.dataset.f = "card-source";
    for (const [value, label] of [["number", t.sourceNumber], ["entity", t.sourceEntity]]) {
      const o = el("option", "", label);
      o.value = value;
      source.append(o);
    }
    const images = Object.keys(states).filter((id) => id.startsWith("image.")).sort();
    const entity = el("select");
    entity.dataset.f = "card-entity";
    for (const id of images) {
      const o = el("option", "", `${(states[id].attributes || {}).friendly_name || id}`);
      o.value = id;
      entity.append(o);
    }
    if (card && card.entity) entity.value = card.entity;
    source.value = card && card.entity ? "entity" : "number";
    const zone = el("select");
    zone.dataset.f = "card-zone";
    for (const id of ["", ...Object.keys(states).filter((z) => z.startsWith("zone.")).sort()]) {
      const o = el("option", "", id ? `${(states[id].attributes || {}).friendly_name || id}` : t.noZone);
      o.value = id;
      zone.append(o);
    }
    zone.value = (card && card.zone) || "";
    const numberBox = el("div", "cardsource");
    numberBox.append(field(t.cardNumber, number), field(t.cardFormat, format));
    const entityBox = el("div", "cardsource");
    entityBox.append(field(t.cardEntity, entity), el("p", "hint", images.length ? t.cardEntityHint : t.noImages));
    const showSource = () => {
      numberBox.hidden = source.value !== "number";
      entityBox.hidden = source.value !== "entity";
    };
    source.addEventListener("change", showSource);
    showSource();
    const status = el("p", "hint");
    status.setAttribute("role", "status");
    status.dataset.role = "card-status";
    const save = button("submit", t.save, async () => {
      if (!name.value.trim()) {
        status.textContent = t.needName;
        name.focus();
        return;
      }
      const msg = { type: `${DOMAIN}/loyalty_card_save`, name: name.value.trim(), store: store.value.trim(), zone: zone.value };
      if (card && card.id) msg.card_id = card.id;
      if (source.value === "entity") {
        msg.entity = entity.value;
        msg.format = format.value;
        msg.number = number.value.trim();
      } else {
        msg.number = number.value.trim();
        msg.format = format.value;
      }
      try {
        await hass.callWS(msg);
      } catch (err) {
        status.textContent = err && err.code === "invalid_number" ? t.invalidNumber : (err && err.message) || t.invalidNumber;
        return;
      }
      this.openLoyaltyCards();
    }, "card-save");
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.cancel, () => this.openLoyaltyCards()), save);
    this._form.replaceChildren(
      el("h2", "", card ? t.cardTitleEdit : t.cardTitleNew),
      field(t.cardName, name),
      field(t.cardStore, store),
      stores,
      field(t.cardSource, source),
      numberBox,
      entityBox,
      field(t.cardZone, zone),
      el("p", "hint", t.cardZoneHint),
      status,
      buttons,
    );
    this._submit = null;
    this._overlay.hidden = false;
    name.focus();
  };

  // ----- #359: the checkout view -----

  proto.openCheckout = async function openCheckout(store = null) {
    const hass = this._hass;
    const t = checkoutTexts(hass);
    let data = { cards: [], vouchers: [] };
    let shop = store;
    try {
      if (!shop) {
        // being at the shop: the zone of a card
        const all = ((await hass.callWS({ type: `${DOMAIN}/loyalty_cards` })) || {}).cards || [];
        shop = zoneStore(hass, all);
      }
      data = (await hass.callWS(shop ? { type: `${DOMAIN}/checkout`, store: shop } : { type: `${DOMAIN}/checkout` })) || data;
    } catch {
      /* shown as empty */
    }
    const slides = el("div", "checkoutslides");
    slides.dataset.role = "checkout-slides";
    for (const card of data.cards || []) {
      const slide = el("section", "checkoutslide");
      slide.dataset.card = card.id;
      slide.append(el("h3", "", card.name), this._cardPicture(card));
      slides.append(slide);
    }
    for (const v of data.vouchers || []) {
      const slide = el("section", "checkoutslide voucherslide");
      slide.dataset.voucher = v.device_id || "";
      slide.append(el("h3", "", `🎟 ${v.name}`));
      const facts = [v.value ? t.voucherValue(money(hass, v.value)) : null, v.valid_until ? t.voucherUntil(dayText(hass, v.valid_until), v.days) : null].filter(Boolean);
      slide.append(el("p", "", facts.join(" · ")));
      if (v.svg) slide.append(this._svgImg(v.svg, v.name));
      if (v.code) slide.append(el("p", "cardnumber", t.voucherCode(v.code)));
      const status = el("p", "hint");
      status.setAttribute("role", "status");
      const amount = el("input");
      amount.type = "text";
      amount.inputMode = "decimal";
      amount.placeholder = t.redeemPart;
      amount.setAttribute("aria-label", t.redeemPart);
      amount.dataset.f = "voucher-part";
      const redeem = async (part) => {
        const msg = { type: `${DOMAIN}/voucher_redeem`, device_id: v.device_id };
        if (part) msg.amount = part;
        try {
          const res = await hass.callWS(msg);
          if (res && res.removed) {
            status.textContent = t.redeemed;
            slide.classList.add("done");
            slide.querySelectorAll("button, input").forEach((b) => (b.disabled = true));
          } else if (res) status.textContent = t.rest(money(hass, res.value));
        } catch {
          status.textContent = t.redeemFailed;
        }
      };
      const row = el("div", "voucherredeem");
      row.append(
        button("", t.redeemAll, () => redeem(null), "voucher-used"),
        amount,
        button("link", t.redeemPartButton, () => {
          const part = parseFloat(amount.value.replace(",", "."));
          if (part > 0) redeem(part);
          else amount.focus();
        }, "voucher-part-redeem"),
      );
      slide.append(row, status);
      slides.append(slide);
    }
    if (this.couponSlides) slides.append(...this.couponSlides(data.coupons)); // 7.11 (#381)
    const count = slides.children.length;
    const parts = [el("h2", "", t.checkoutTitle(shop || data.store || ""))];
    if (count) {
      parts.push(el("p", "hint", t.brightness));
      if (count > 1) parts.push(el("p", "hint", t.swipe(count)));
      parts.push(slides);
    } else {
      const none = el("p", "note", t.nothing(shop || ""));
      none.dataset.role = "checkout-empty";
      parts.push(none);
    }
    const buttons = el("div", "buttons");
    buttons.append(button("link", t.manageCards, () => this.openLoyaltyCards(), "checkout-cards"), button("cancel", t.close, () => this._closeDialog()));
    parts.push(buttons);
    this._form.replaceChildren(...parts);
    this._submit = null;
    this._overlay.hidden = false;
  };

  // ----- #360: didn't get it -----

  proto.openShopMissed = function openShopMissed(item) {
    const hass = this._hass;
    const t = checkoutTexts(hass);
    const store = (this._shopping && this._shopping.store) || null;
    const send = async (action, target = null) => {
      const msg = { type: `${DOMAIN}/shopping_missed`, summary: item.summary, action, store };
      if (target) msg.target = target;
      try {
        await hass.callWS(msg);
      } catch {
        return;
      }
      this._closeDialog();
      this.loadShopping({ keep: true });
    };
    const other = el("input");
    other.type = "text";
    other.maxLength = 60;
    other.placeholder = t.missedOtherPlaceholder;
    other.dataset.f = "missed-store";
    const chips = el("div", "chips");
    for (const s of ((this._shopping && this._shopping.stores) || []).filter((s) => s.name !== store)) {
      chips.append(button("chip", s.name, () => send("store", s.name), "missed-store-chip"));
    }
    const otherRow = el("div", "voicetry");
    otherRow.append(other, button("", t.missedOtherButton, () => (other.value.trim() ? send("store", other.value.trim()) : other.focus()), "missed-store-save"));
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.cancel, () => this._closeDialog()));
    this._form.replaceChildren(
      el("h2", "", t.missedTitle(item.summary)),
      button("moreitem", `⏭ ${t.missedNext}`, () => send("next"), "missed-next"),
      el("p", "hint", t.missedNextHint),
      el("h3", "", `🏬 ${t.missedOther}`),
      chips,
      otherRow,
      buttons,
    );
    this._submit = null;
    this._overlay.hidden = false;
  };

  proto._shopKeptBack = async function _shopKeptBack(item) {
    try {
      await this._hass.callWS({ type: `${DOMAIN}/shopping_missed`, summary: item.summary, action: "clear" });
    } catch {
      return;
    }
    this.loadShopping({ keep: true });
  };

  // ----- #362: share the list as text -----

  proto.openShopShare = function openShopShare() {
    const hass = this._hass;
    const t = checkoutTexts(hass);
    const data = this._shopping || {};
    const open = (data.items || []).filter((i) => !(this._shopDone || {})[i.uid] && !i.kept);
    const text = shareText(open, { heading: t.shareHeading(data.store || ""), sectionNames: sectionNames(hass), order: data.order || [] });
    const area = el("textarea");
    area.readOnly = true;
    area.rows = 12;
    area.value = open.length ? text : t.shareEmpty;
    area.dataset.f = "share-text";
    area.setAttribute("aria-label", t.shareTitle);
    const status = el("p", "hint");
    status.setAttribute("role", "status");
    status.dataset.role = "share-status";
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.close, () => this._closeDialog()));
    const copy = button("", t.copyButton, async () => {
      try {
        await navigator.clipboard.writeText(text);
        status.textContent = t.copied;
      } catch {
        area.select();
        status.textContent = t.copyFailed;
      }
    }, "share-copy");
    buttons.append(copy);
    if (typeof navigator !== "undefined" && navigator.share) {
      buttons.append(button("submit", t.shareButton, async () => {
        try {
          await navigator.share({ title: t.shareHeading(data.store || ""), text });
        } catch {
          /* cancelled */
        }
      }, "share-send"));
    }
    copy.disabled = !open.length;
    this._form.replaceChildren(el("h2", "", t.shareTitle), el("p", "hint", t.shareHint), area, status, buttons);
    this._submit = null;
    this._overlay.hidden = false;
  };
}
