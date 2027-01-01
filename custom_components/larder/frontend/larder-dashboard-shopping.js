/**
 * Larder dashboard (4.10): shopping mode – the shopping lists by store section; ticking an item off puts it into
 * stock at its usual place – and recurring purchases (a crate of water every Friday).
 *
 * `installShopping` attaches the methods to the dashboard class (like larder-dashboard-items.js).
 */


/** 6.0: texts in the user's language; French and Dutch fall back to English for anything missing. */
const { button, dateField, field, isAdmin } = await import(`./larder-tools.js${new URL(import.meta.url).search}`); // 7.45.1
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);
const { checkoutTexts } = await import(`./larder-dashboard-checkout.js${new URL(import.meta.url).search}`); // 7.3 (Block 88)
const { inplaceTexts } = await import(`./larder-dashboard-inplace.js${new URL(import.meta.url).search}`); // 7.55 (#509)
const { seasonTexts } = await import(`./larder-dashboard-season.js${new URL(import.meta.url).search}`); // 7.4 (#354)

/** "→ Pantry · Shelf" for the notice after ticking off. */
function shoppingTextsAdded(lang, r) {
  return TEXT[lang].added(r);
}

/** 6.10: helpers for the shopping list items. */
function baseName(summary) {
  return String(summary || "").split(" (", 1)[0].trim().toLowerCase();
}
function baseNameShown(summary) {
  return String(summary || "").split(" (", 1)[0].trim();
}
export function splitLines(text) {
  return [...new Set(String(text || "").split(/\r?\n/).map((l) => l.replace(/^\s*(?:[-*•–]|\d+[.)])\s*/, "").trim()).filter(Boolean))].slice(0, 50);
}
/** The note of an item: its description, or what a list without descriptions keeps in brackets (6.10, #244). */
function itemDescription(item) {
  if (item.description) return item.description;
  const m = String(item.summary || "").match(/\(([^()]*\d[^()]*×[^()]*|[^()]*·[^()]*)\)\s*$/);
  return m ? m[1].trim() : "";
}
export function splitDescription(text) {
  const parts = String(text || "").split(" · ");
  if (parts.length > 1 && /^\d/.test(parts[0])) return { amount: parts[0], note: parts.slice(1).join(" · ") };
  if (/^\d+\s*(×|x|stk|stück|pcs)?$/i.test(parts[0])) return { amount: parts[0], note: "" };
  return { amount: "", note: String(text || "") };
}
/** "2×" / "3 x" / "2 Stück" → 2 packs; anything else (e.g. "500 g") → 1. */
export function packsOf(item) {
  const { amount } = splitDescription(itemDescription(item));
  const m = /^(\d+)\s*(×|x|stk|stück|pcs|packs?|packungen?)?$/i.exec(amount.trim());
  return m ? Math.max(1, Math.min(50, Number(m[1]))) : 1;
}

const INTRO_KEY = "larder-shop-intro";
const INTRO_TIMES = 3; // 6.29 (#326): the explanation for the first visits only

const TEXT = {
  de: {
    chipsLabel: "Schnell dazu:",
    pasteTitle: (n) => `${n} Einträge einfügen`,
    pasteHint: "Jede Zeile wird ein Eintrag. Weghaken, was nicht auf die Liste soll.",
    pasteAdd: "Auf die Liste",
    pasteDone: (n, dup) => `${n === 1 ? "1 Eintrag" : `${n} Einträge`} auf die Liste gesetzt${dup ? `, ${dup} stand${dup === 1 ? "" : "en"} schon drauf` : ""}.`,
    noteEdit: "Menge und Notiz",
    noteAmount: "Menge",
    noteAmountHint: "z. B. 2× oder 500 g",
    noteLabel: "Notiz",
    noteHint: "z. B. laktosefrei, die große Packung",
    noteKeep: "„2×“ legt beim Abhaken zwei Packungen in den Vorrat. Ähnliche Produkte bleiben getrennte Einträge.",
    noteSave: "Speichern",
    totalLine: (open, basket, missing) => `💶 ca. ${open} offen${basket ? ` · ${basket} im Korb` : ""}${missing ? ` · ${missing} ohne Preis` : ""}`,
    removeLabel: "Streichen – nicht mehr nötig",
    removed: (name) => `${name} gestrichen.`,
    removedMinimum: "Er hat einen Mindestbestand und kommt wieder auf die Liste, wenn er knapp wird.",
    storeAdd: "＋ Geschäft",
    moreButton: "Mehr",
    moreTitle: "Weitere Aktionen",
    addPlaceholder: "Auf die Liste …",
    addButton: "＋",
    addLabel: "Auf die Einkaufsliste setzen",
    addDone: (name) => `${name} steht auf der Liste.`,
    addAlready: (name) => `${name} steht schon auf der Liste.`,
    addFailed: "Konnte nicht auf die Liste gesetzt werden.",
    tickedNotice: (name, r) => `${name} ${shoppingTextsAdded("de", r)}`,
    undo: "Rückgängig",
    undone: (name) => `${name} ist wieder offen.`,
    title: "Einkaufen",
    menu: "🛒 Einkaufsmodus",
    intro: "Nach Abteilungen sortiert. Abhaken hakt den Eintrag auf der Liste ab und legt ihn gleich in den Vorrat, an seinen üblichen Ort.",
    empty: "Nichts auf den Einkaufslisten.",
    noList: "Wähle zuerst eine Einkaufsliste in den Einstellungen.",
    check: "Abhaken",
    added: (r) => `→ ${[r.area, r.compartment].filter(Boolean).join(" · ") || "Vorrat"}${r.added > 1 ? ` (+${r.added})` : ""}`,
    unknown: "unbekannt – zu Hause beim Einräumen anlegen",
    extrasSummary: (store) => (store ? `🏪 ${store}` : "🏪 Laden"),
    loading: "Einkaufslisten werden geladen …",
    loadFailed: (msg) => `Die Einkaufslisten konnten nicht geladen werden${msg ? `: ${msg}` : "."}`,
    listFailed: (name, msg) => `${name}: nicht lesbar (${msg})`,
    listOpen: (name, n) => `${name}: ${n} offen`,
    listMissing: (id) => `Die eingestellte Einkaufsliste ${id} gibt es in Home Assistant gerade nicht. Bitte in den Einstellungen der Integration neu wählen.`,
    failed: "Abhaken fehlgeschlagen.",
    addUnknown: (n) => (n === 1 ? "＋ 1 neuen Artikel anlegen" : `＋ ${n} neue Artikel anlegen`),
    reload: "🔄 Aktualisieren",
    storeWhere: "📍 Wo bist du?",
    storeAll: "Überall",
    storeNew: "Laden, z. B. Rewe",
    storeOrder: (name) => `🏪 Abteilungen bei ${name}`,
    forDishes: (names) => `für ${names}`,
    planGone: (names) => `🛒 Nicht mehr auf der Liste: ${names}.`,
    planLess: (names) => `🛒 Menge angepasst: ${names}.`,
    orderLearned: (store, n) => `🧭 Bei ${store} hakst du anders ab, als die Liste sortiert ist (${n} Einkäufe). Diese Reihenfolge übernehmen?`,
    orderYes: "Übernehmen",
    orderNo: "Nein",
    orderTaken: "🧭 Reihenfolge übernommen.",
    elsewhere: (n, store) => `Woanders gekauft (${n}) – bisher nicht bei ${store}`,
    boughtAt: (stores) => `bisher bei ${stores}`,
    scan: "📷 Scannen",
    receipt: "🧾 Kassenbon",
    putAway: "📥 Einräumen",
    details: "€ / MHD",
    detailsLabel: "Preis und MHD eintragen",
    price: "Preis (€)",
    bestBefore: "MHD",
    save: "Speichern",
    detailsDone: (price, date) => [price ? `${price.toFixed(2).replace(".", ",")} €` : null, date ? `MHD ${date.split("-").reverse().join(".")}` : null].filter(Boolean).join(" · "),
    extraTitle: "Gescannt, nicht auf der Liste",
    scanAdded: (name, place) => `${name} → ${place}`,
    scanUnknown: (name) => `${name || "Unbekannt"}: unbekannt – zu Hause beim Einräumen anlegen`,
    scanFailed: "Scannen fehlgeschlagen.",
    recurring: "🔁 Wiederkehrend",
    recurringTitle: "Wiederkehrende Einkäufe",
    recurringIntro: "Kommt automatisch auf die Liste – an den gewählten Tagen oder alle paar Tage, morgens um 8 Uhr; nie doppelt, solange es noch offen ist.",
    recurringNone: "Noch nichts eingetragen.",
    name: "Was",
    namePlaceholder: "z. B. Wasserkiste",
    days: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"],
    every: "oder alle … Tage",
    list: "Liste",
    listDefault: "Standardliste",
    add: "Hinzufügen",
    remove: "Entfernen",
    close: "Schließen",
    needName: "Bitte einen Namen eingeben.",
    needWhen: "Bitte Wochentage oder „alle … Tage“ wählen.",
    when: (e, days) => (e.weekdays && e.weekdays.length ? e.weekdays.map((d) => days[d]).join(", ") : `alle ${e.every_days} Tage`),
    order: "📦 Bestellung vorbereiten",
    orderTitle: "📦 Bestellung vorbereiten",
    orderIntro: "Was bis zur übernächsten Lieferung ausgeht (nach Verbrauch) oder unter dem Mindestbestand ist. Kopieren und in die App des Ladens übertragen – oder auf die Einkaufsliste.",
    orderDate: "Liefertag",
    orderSaveDate: "Liefertag merken",
    orderSaved: (d) => (d ? `Liefertag gemerkt – an dem Tag kommt eine Erinnerung zum Einräumen (Blueprint „delivery day“).` : "Kein Liefertag gemerkt."),
    orderNone: "Bis dahin geht nichts aus.",
    orderLine: (r) => `${r.need}× ${r.name}`,
    orderWhy: (r) => (r.reason === "min" ? `noch ${r.count}, Mindestbestand` : r.lasts_days === 0 ? "schon leer" : `reicht noch ${r.lasts_days} ${r.lasts_days === 1 ? "Tag" : "Tage"}`),
    orderCopy: "📋 Kopieren",
    orderCopied: "Liste kopiert.",
    orderList: "🛒 Auf die Einkaufsliste",
    orderListed: (n) => `${n} auf die Einkaufsliste gesetzt.`,
  },
  en: {
    chipsLabel: "Quick add:",
    pasteTitle: (n) => `Paste ${n} items`,
    pasteHint: "Every line becomes an item. Untick what should not go on the list.",
    pasteAdd: "Onto the list",
    pasteDone: (n, dup) => `${n === 1 ? "1 item" : `${n} items`} put on the list${dup ? `, ${dup} already on it` : ""}.`,
    noteEdit: "Amount and note",
    noteAmount: "Amount",
    noteAmountHint: "e.g. 2× or 500 g",
    noteLabel: "Note",
    noteHint: "e.g. lactose-free, the big pack",
    noteKeep: "“2×” puts two packs into stock when ticked off. Similar products stay separate items.",
    noteSave: "Save",
    totalLine: (open, basket, missing) => `💶 about ${open} open${basket ? ` · ${basket} in the basket` : ""}${missing ? ` · ${missing} without a price` : ""}`,
    removeLabel: "Strike off – not needed any more",
    removed: (name) => `${name} struck off.`,
    removedMinimum: "It has a minimum stock and comes back onto the list when it runs low.",
    storeAdd: "＋ Store",
    moreButton: "More",
    moreTitle: "More actions",
    addPlaceholder: "Onto the list …",
    addButton: "＋",
    addLabel: "Put on the shopping list",
    addDone: (name) => `${name} is on the list.`,
    addAlready: (name) => `${name} is already on the list.`,
    addFailed: "Could not be put on the list.",
    tickedNotice: (name, r) => `${name} ${shoppingTextsAdded("en", r)}`,
    undo: "Undo",
    undone: (name) => `${name} is open again.`,
    title: "Shopping",
    menu: "🛒 Shopping mode",
    intro: "Sorted by store section. Ticking an item off completes it on the list and puts it into stock right away, at its usual place.",
    empty: "Nothing on the shopping lists.",
    noList: "Choose a shopping list in the settings first.",
    check: "Tick off",
    added: (r) => `→ ${[r.area, r.compartment].filter(Boolean).join(" · ") || "stock"}${r.added > 1 ? ` (+${r.added})` : ""}`,
    unknown: "unknown – add it at home when putting away",
    extrasSummary: (store) => (store ? `🏪 ${store}` : "🏪 Store"),
    loading: "Loading the shopping lists …",
    loadFailed: (msg) => `The shopping lists could not be loaded${msg ? `: ${msg}` : "."}`,
    listFailed: (name, msg) => `${name}: cannot be read (${msg})`,
    listOpen: (name, n) => `${name}: ${n} open`,
    listMissing: (id) => `The shopping list ${id} chosen in the settings does not exist in Home Assistant right now. Please choose it again in the integration's settings.`,
    failed: "Ticking off failed.",
    addUnknown: (n) => (n === 1 ? "＋ Add 1 new item" : `＋ Add ${n} new items`),
    reload: "🔄 Refresh",
    storeWhere: "📍 Where are you?",
    storeAll: "Everywhere",
    storeNew: "Store, e.g. Rewe",
    storeOrder: (name) => `🏪 Sections at ${name}`,
    forDishes: (names) => `for ${names}`,
    planGone: (names) => `🛒 No longer on the list: ${names}.`,
    planLess: (names) => `🛒 Amount adjusted: ${names}.`,
    orderLearned: (store, n) => `🧭 At ${store} you tick things off in another order than the list has (${n} trips). Use this order?`,
    orderYes: "Use it",
    orderNo: "No",
    orderTaken: "🧭 Order taken over.",
    elsewhere: (n, store) => `Bought elsewhere (${n}) – not at ${store} so far`,
    boughtAt: (stores) => `so far at ${stores}`,
    scan: "📷 Scan",
    receipt: "🧾 Receipt",
    putAway: "📥 Put away",
    details: "€ / date",
    detailsLabel: "Enter price and best-before date",
    price: "Price (€)",
    bestBefore: "Best before",
    save: "Save",
    detailsDone: (price, date) => [price ? `€${price.toFixed(2)}` : null, date ? `best before ${date}` : null].filter(Boolean).join(" · "),
    extraTitle: "Scanned, not on the list",
    scanAdded: (name, place) => `${name} → ${place}`,
    scanUnknown: (name) => `${name || "Unknown"}: unknown – add it at home when putting away`,
    scanFailed: "Scanning failed.",
    recurring: "🔁 Recurring",
    recurringTitle: "Recurring purchases",
    recurringIntro: "Goes onto the list automatically – on the chosen days or every few days, in the morning at 8; never twice while it is still open.",
    recurringNone: "Nothing yet.",
    name: "What",
    namePlaceholder: "e.g. crate of water",
    days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    every: "or every … days",
    list: "List",
    listDefault: "Default list",
    add: "Add",
    remove: "Remove",
    close: "Close",
    needName: "Please enter a name.",
    needWhen: "Please choose weekdays or “every … days”.",
    when: (e, days) => (e.weekdays && e.weekdays.length ? e.weekdays.map((d) => days[d]).join(", ") : `every ${e.every_days} days`),
    order: "📦 Prepare the order",
    orderTitle: "📦 Prepare the order",
    orderIntro: "What runs out before the delivery after this one (by consumption) or is below its minimum stock. Copy it into the shop's app – or put it onto the shopping list.",
    orderDate: "Delivery day",
    orderSaveDate: "Remember the delivery day",
    orderSaved: (d) => (d ? "Delivery day remembered – on that day a reminder to put away comes (blueprint “delivery day”)." : "No delivery day remembered."),
    orderNone: "Nothing runs out by then.",
    orderLine: (r) => `${r.need}× ${r.name}`,
    orderWhy: (r) => (r.reason === "min" ? `${r.count} left, minimum stock` : r.lasts_days === 0 ? "already gone" : `lasts ${r.lasts_days} more ${r.lasts_days === 1 ? "day" : "days"}`),
    orderCopy: "📋 Copy",
    orderCopied: "List copied.",
    orderList: "🛒 Onto the shopping list",
    orderListed: (n) => `${n} put onto the shopping list.`,
  },
  fr: {
    chipsLabel: "Ajout rapide :",
    pasteTitle: (n) => `Coller ${n} articles`,
    pasteHint: "Chaque ligne devient un article. Décoche ce qui ne doit pas aller sur la liste.",
    pasteAdd: "Sur la liste",
    pasteDone: (n, dup) => `${n === 1 ? "1 article" : `${n} articles`} ajouté(s)${dup ? `, ${dup} déjà présent(s)` : ""}.`,
    noteEdit: "Quantité et note",
    noteAmount: "Quantité",
    noteAmountHint: "p. ex. 2× ou 500 g",
    noteLabel: "Note",
    noteHint: "p. ex. sans lactose, le grand paquet",
    noteKeep: "« 2× » met deux paquets en stock en cochant. Les produits similaires restent séparés.",
    noteSave: "Enregistrer",
    totalLine: (open, basket, missing) => `💶 env. ${open} à acheter${basket ? ` · ${basket} dans le panier` : ""}${missing ? ` · ${missing} sans prix` : ""}`,
    removeLabel: "Rayer – plus nécessaire",
    removed: (name) => `${name} rayé.`,
    removedMinimum: "Il a un stock minimum et revient sur la liste quand il manque.",
    storeAdd: "＋ Magasin",
    moreButton: "Plus",
    moreTitle: "Autres actions",
    addPlaceholder: "Sur la liste …",
    addButton: "＋",
    addLabel: "Ajouter à la liste de courses",
    addDone: (name) => `${name} est sur la liste.`,
    addAlready: (name) => `${name} est déjà sur la liste.`,
    addFailed: "Impossible de l'ajouter à la liste.",
    tickedNotice: (name, r) => `${name} ${shoppingTextsAdded("fr", r)}`,
    undo: "Annuler",
    undone: (name) => `${name} est de nouveau ouvert.`,
    title: "Courses",
    menu: "🛒 Mode courses",
    intro: "Trié par rayon. Cocher un article le termine sur la liste et le met aussitôt en stock, à sa place habituelle.",
    empty: "Rien sur les listes de courses.",
    noList: "Choisissez d'abord une liste de courses dans les paramètres.",
    check: "Cocher",
    added: (r) => `→ ${[r.area, r.compartment].filter(Boolean).join(" · ") || "stock"}${r.added > 1 ? ` (+${r.added})` : ""}`,
    unknown: "inconnu – à ajouter à la maison en rangeant",
    extrasSummary: (store) => (store ? `🏪 ${store}` : "🏪 Magasin"),
    loading: "Chargement des listes de courses …",
    loadFailed: (msg) => `Les listes de courses n'ont pas pu être chargées${msg ? ` : ${msg}` : "."}`,
    listFailed: (name, msg) => `${name} : illisible (${msg})`,
    listOpen: (name, n) => `${name} : ${n} ouverts`,
    listMissing: (id) => `La liste de courses ${id} choisie dans les paramètres n'existe pas dans Home Assistant pour le moment. Choisissez-la à nouveau dans les paramètres de l'intégration.`,
    failed: "Le cochage a échoué.",
    addUnknown: (n) => (n === 1 ? "＋ Ajouter 1 nouvel article" : `＋ Ajouter ${n} nouveaux articles`),
    reload: "🔄 Actualiser",
    storeWhere: "📍 Où êtes-vous ?",
    storeAll: "Partout",
    storeNew: "Magasin, par ex. Carrefour",
    storeOrder: (name) => `🏪 Rayons chez ${name}`,
    forDishes: (names) => `pour ${names}`,
    planGone: (names) => `🛒 Retiré de la liste : ${names}.`,
    planLess: (names) => `🛒 Quantité adaptée : ${names}.`,
    orderLearned: (store, n) => `🧭 Chez ${store}, tu coches dans un autre ordre que celui de la liste (${n} courses). Utiliser cet ordre ?`,
    orderYes: "Utiliser",
    orderNo: "Non",
    orderTaken: "🧭 Ordre adopté.",
    elsewhere: (n, store) => `Acheté ailleurs (${n}) – jamais chez ${store} jusqu'ici`,
    boughtAt: (stores) => `jusqu'ici chez ${stores}`,
    scan: "📷 Scanner",
    receipt: "🧾 Ticket",
    putAway: "📥 Ranger",
    details: "€ / date",
    detailsLabel: "Saisir prix et date de péremption",
    price: "Prix (€)",
    bestBefore: "À consommer avant",
    save: "Enregistrer",
    detailsDone: (price, date) => [price ? `${price.toFixed(2).replace(".", ",")} €` : null, date ? `à consommer avant le ${date}` : null].filter(Boolean).join(" · "),
    extraTitle: "Scanné, pas sur la liste",
    scanAdded: (name, place) => `${name} → ${place}`,
    scanUnknown: (name) => `${name || "Inconnu"} : inconnu – à ajouter à la maison en rangeant`,
    scanFailed: "Le scan a échoué.",
    recurring: "🔁 Récurrent",
    recurringTitle: "Achats récurrents",
    recurringIntro: "Arrive automatiquement sur la liste – les jours choisis ou tous les quelques jours, le matin à 8 h ; jamais deux fois tant qu'il est encore ouvert.",
    recurringNone: "Rien pour l'instant.",
    name: "Quoi",
    namePlaceholder: "par ex. pack d'eau",
    days: ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"],
    every: "ou tous les … jours",
    list: "Liste",
    listDefault: "Liste par défaut",
    add: "Ajouter",
    remove: "Retirer",
    close: "Fermer",
    needName: "Veuillez saisir un nom.",
    needWhen: "Choisissez des jours de la semaine ou « tous les … jours ».",
    when: (e, days) => (e.weekdays && e.weekdays.length ? e.weekdays.map((d) => days[d]).join(", ") : `tous les ${e.every_days} jours`),
    order: "📦 Préparer la commande",
    orderTitle: "📦 Préparer la commande",
    orderIntro: "Ce qui sera épuisé avant la livraison suivante (selon la consommation) ou sous le stock minimum. Copiez-le dans l'appli du magasin – ou sur la liste de courses.",
    orderDate: "Jour de livraison",
    orderSaveDate: "Retenir le jour de livraison",
    orderSaved: (d) => (d ? "Jour de livraison retenu – ce jour-là un rappel pour ranger arrive (blueprint « delivery day »)." : "Aucun jour de livraison retenu."),
    orderNone: "Rien ne sera épuisé d'ici là.",
    orderLine: (r) => `${r.need}× ${r.name}`,
    orderWhy: (r) => (r.reason === "min" ? `encore ${r.count}, stock minimum` : r.lasts_days === 0 ? "déjà épuisé" : `tient encore ${r.lasts_days} ${r.lasts_days === 1 ? "jour" : "jours"}`),
    orderCopy: "📋 Copier",
    orderCopied: "Liste copiée.",
    orderList: "🛒 Sur la liste de courses",
    orderListed: (n) => `${n} mis sur la liste de courses.`,
  },
  nl: {
    chipsLabel: "Snel erbij:",
    pasteTitle: (n) => `${n} items plakken`,
    pasteHint: "Elke regel wordt een item. Vink uit wat niet op de lijst moet.",
    pasteAdd: "Op de lijst",
    pasteDone: (n, dup) => `${n === 1 ? "1 item" : `${n} items`} op de lijst gezet${dup ? `, ${dup} stond(en) er al op` : ""}.`,
    noteEdit: "Hoeveelheid en notitie",
    noteAmount: "Hoeveelheid",
    noteAmountHint: "bv. 2× of 500 g",
    noteLabel: "Notitie",
    noteHint: "bv. lactosevrij, de grote verpakking",
    noteKeep: "„2×” zet bij afvinken twee verpakkingen in de voorraad. Vergelijkbare producten blijven aparte items.",
    noteSave: "Opslaan",
    totalLine: (open, basket, missing) => `💶 ca. ${open} open${basket ? ` · ${basket} in het mandje` : ""}${missing ? ` · ${missing} zonder prijs` : ""}`,
    removeLabel: "Doorstrepen – niet meer nodig",
    removed: (name) => `${name} doorgestreept.`,
    removedMinimum: "Het heeft een minimumvoorraad en komt terug op de lijst als het opraakt.",
    storeAdd: "＋ Winkel",
    moreButton: "Meer",
    moreTitle: "Meer acties",
    addPlaceholder: "Op de lijst …",
    addButton: "＋",
    addLabel: "Op het boodschappenlijstje zetten",
    addDone: (name) => `${name} staat op de lijst.`,
    addAlready: (name) => `${name} staat al op de lijst.`,
    addFailed: "Kon niet op de lijst gezet worden.",
    tickedNotice: (name, r) => `${name} ${shoppingTextsAdded("nl", r)}`,
    undo: "Ongedaan maken",
    undone: (name) => `${name} staat weer open.`,
    title: "Boodschappen",
    menu: "🛒 Winkelmodus",
    intro: "Gesorteerd op winkelafdeling. Afvinken rondt het artikel af op de lijst en zet het meteen in de voorraad, op de gebruikelijke plek.",
    empty: "Niets op de boodschappenlijsten.",
    noList: "Kies eerst een boodschappenlijst in de instellingen.",
    check: "Afvinken",
    added: (r) => `→ ${[r.area, r.compartment].filter(Boolean).join(" · ") || "voorraad"}${r.added > 1 ? ` (+${r.added})` : ""}`,
    unknown: "onbekend – thuis bij het opbergen toevoegen",
    extrasSummary: (store) => (store ? `🏪 ${store}` : "🏪 Winkel"),
    loading: "Boodschappenlijsten worden geladen …",
    loadFailed: (msg) => `De boodschappenlijsten konden niet worden geladen${msg ? `: ${msg}` : "."}`,
    listFailed: (name, msg) => `${name}: niet leesbaar (${msg})`,
    listOpen: (name, n) => `${name}: ${n} open`,
    listMissing: (id) => `De in de instellingen gekozen boodschappenlijst ${id} bestaat nu niet in Home Assistant. Kies hem opnieuw in de instellingen van de integratie.`,
    failed: "Afvinken mislukt.",
    addUnknown: (n) => (n === 1 ? "＋ 1 nieuw artikel toevoegen" : `＋ ${n} nieuwe artikelen toevoegen`),
    reload: "🔄 Vernieuwen",
    storeWhere: "📍 Waar ben je?",
    storeAll: "Overal",
    storeNew: "Winkel, bijv. Albert Heijn",
    storeOrder: (name) => `🏪 Afdelingen bij ${name}`,
    forDishes: (names) => `voor ${names}`,
    planGone: (names) => `🛒 Niet meer op de lijst: ${names}.`,
    planLess: (names) => `🛒 Hoeveelheid aangepast: ${names}.`,
    orderLearned: (store, n) => `🧭 Bij ${store} vink je in een andere volgorde af dan de lijst heeft (${n} keer). Deze volgorde gebruiken?`,
    orderYes: "Gebruiken",
    orderNo: "Nee",
    orderTaken: "🧭 Volgorde overgenomen.",
    elsewhere: (n, store) => `Elders gekocht (${n}) – tot nu toe niet bij ${store}`,
    boughtAt: (stores) => `tot nu toe bij ${stores}`,
    scan: "📷 Scannen",
    receipt: "🧾 Kassabon",
    putAway: "📥 Opbergen",
    details: "€ / datum",
    detailsLabel: "Prijs en houdbaarheidsdatum invoeren",
    price: "Prijs (€)",
    bestBefore: "Houdbaar tot",
    save: "Opslaan",
    detailsDone: (price, date) => [price ? `€ ${price.toFixed(2).replace(".", ",")}` : null, date ? `houdbaar tot ${date}` : null].filter(Boolean).join(" · "),
    extraTitle: "Gescand, niet op de lijst",
    scanAdded: (name, place) => `${name} → ${place}`,
    scanUnknown: (name) => `${name || "Onbekend"}: onbekend – thuis bij het opbergen toevoegen`,
    scanFailed: "Scannen mislukt.",
    recurring: "🔁 Terugkerend",
    recurringTitle: "Terugkerende aankopen",
    recurringIntro: "Komt vanzelf op de lijst – op de gekozen dagen of om de paar dagen, 's ochtends om 8 uur; nooit twee keer zolang het nog open staat.",
    recurringNone: "Nog niets.",
    name: "Wat",
    namePlaceholder: "bijv. krat water",
    days: ["Ma", "Di", "Wo", "Do", "Vr", "Za", "Zo"],
    every: "of elke … dagen",
    list: "Lijst",
    listDefault: "Standaardlijst",
    add: "Toevoegen",
    remove: "Verwijderen",
    close: "Sluiten",
    needName: "Vul een naam in.",
    needWhen: "Kies weekdagen of „elke … dagen”.",
    when: (e, days) => (e.weekdays && e.weekdays.length ? e.weekdays.map((d) => days[d]).join(", ") : `elke ${e.every_days} dagen`),
    order: "📦 Bestelling voorbereiden",
    orderTitle: "📦 Bestelling voorbereiden",
    orderIntro: "Wat vóór de volgende levering op raakt (naar verbruik) of onder de minimumvoorraad is. Kopieer het naar de app van de winkel – of zet het op de boodschappenlijst.",
    orderDate: "Leverdag",
    orderSaveDate: "Leverdag onthouden",
    orderSaved: (d) => (d ? "Leverdag onthouden – op die dag komt een herinnering om op te bergen (blueprint „delivery day”)." : "Geen leverdag onthouden."),
    orderNone: "Tot dan raakt niets op.",
    orderLine: (r) => `${r.need}× ${r.name}`,
    orderWhy: (r) => (r.reason === "min" ? `nog ${r.count}, minimumvoorraad` : r.lasts_days === 0 ? "al op" : `gaat nog ${r.lasts_days} ${r.lasts_days === 1 ? "dag" : "dagen"} mee`),
    orderCopy: "📋 Kopiëren",
    orderCopied: "Lijst gekopieerd.",
    orderList: "🛒 Op de boodschappenlijst",
    orderListed: (n) => `${n} op de boodschappenlijst gezet.`,
  },
};

export function shoppingTexts(hass) {
  return pickLang(TEXT, hass);
}

export function installShopping(Dashboard, { viewTexts, el, DOMAIN, todoLists, sectionNames, togetherTexts }) {
  const proto = Dashboard.prototype;
  const STORE_KEY = `${DOMAIN}.shop_store`;

  /** Choose the store you are in (null = everywhere); remembered on this device. */
  proto.setShopStore = function setShopStore(name) {
    this._shopStore = name || null;
    try {
      if (this._shopStore) window.localStorage.setItem(STORE_KEY, this._shopStore);
      else window.localStorage.removeItem(STORE_KEY);
    } catch {
      /* private mode: only for now */
    }
    this.loadShopping();
  };

  /** Chips "Everywhere · Rewe · Aldi · ＋" and the store's sections. */
  proto._storeBar = function _storeBar(data, t) {
    const bar = el("div", "storebar");
    bar.dataset.role = "shop-stores";
    bar.append(el("span", "lbl", t.storeWhere));
    const current = data.store || null;
    const chip = (label, name) => {
      const b = button(name === current || (!name && !current) ? "chip on" : "chip", label, () => this.setShopStore(name));
      b.dataset.store = name || "";
      return b;
    };
    bar.append(chip(t.storeAll, null));
    for (const store of data.stores || []) bar.append(chip(store.name, store.name));
    // 6.9 (#225): say what ＋ adds
    const add = button("chip", t.storeAdd, () => {
      const input = el("input");
      input.type = "text";
      input.maxLength = 60;
      input.placeholder = t.storeNew;
      input.dataset.role = "shop-store-new";
      input.addEventListener("keydown", async (ev) => {
        if (ev.key !== "Enter" || !input.value.trim()) return;
        ev.preventDefault();
        try {
          await this._hass.callWS({ type: `${DOMAIN}/store_save`, name: input.value.trim() });
        } catch {
          return;
        }
        this.setShopStore(input.value.trim());
      });
      add.replaceWith(input);
      input.focus();
    });
    add.dataset.role = "shop-store-add";
    add.setAttribute("aria-label", t.storeNew);
    bar.append(add);
    if (current && this.openSectionsDialog) {
      const store = (data.stores || []).find((s) => s.name === current) || { name: current };
      const order = button("link", t.storeOrder(current), () => this.openSectionsDialog(store, () => this.loadShopping()));
      order.dataset.role = "shop-store-order";
      bar.append(order);
    }
    return bar;
  };

  /** 7.18 (#417): "for Lasagne (Wed), Pizza (Fri)" – the planned dishes an item is for. */
  proto._forDishes = function _forDishes(item) {
    if (!item.for || !item.for.length) return null;
    const day = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString(this._lang ? this._lang() : this._hass.language, { weekday: "short" }).replace(/\.$/, "");
    return `🍽 ${shoppingTexts(this._hass).forDishes(item.for.map((d) => `${d.title} (${day(d.date)})`).join(", "))}`;
  };

  /** What deleting a planned dish changed on the shopping list. */
  proto.planShoppingNotice = function planShoppingNotice(shopping) {
    const { removed = [], updated = [] } = shopping || {};
    const t = shoppingTexts(this._hass);
    return [removed.length ? t.planGone(removed.join(", ")) : "", updated.length ? t.planLess(updated.join(", ")) : ""].filter(Boolean).join(" ") || null;
  };

  /** 7.18 (#418): the order learned from ticking off – only before the first tick of a trip. */
  proto._orderSuggestion = function _orderSuggestion(data, t) {
    const found = data.order_suggestion;
    if (!found || !data.store || Object.keys(this._shopDone || {}).length) return null;
    const names = sectionNames(this._hass);
    const box = el("div", "note orderlearned");
    box.dataset.role = "shop-order-learned";
    box.append(el("p", "", t.orderLearned(data.store, found.trips)), el("p", "sub", found.sections.map((s) => names[s] || s).join(" → ")));
    const answer = async (accept) => {
      for (const b of box.querySelectorAll("button")) b.disabled = true;
      try {
        await this._hass.callWS({ type: `${DOMAIN}/store_order_answer`, store: data.store, accept });
        if (accept) this.showNotice(t.orderTaken);
      } catch {
        this.showNotice(t.failed);
      }
      await this.loadShopping();
    };
    const buttons = el("div", "buttons");
    const no = button("", t.orderNo, () => answer(false));
    no.dataset.role = "shop-order-no";
    const yes = button("primary", t.orderYes, () => answer(true));
    yes.dataset.role = "shop-order-yes";
    buttons.append(no, yes);
    box.append(buttons);
    return box;
  };

  proto.shoppingTitle = function shoppingTitle() {
    return shoppingTexts(this._hass).title;
  };

  proto.loadShopping = async function loadShopping({ keep = false } = {}) {
    const hass = this._hass;
    if (!hass || !hass.callWS) return;
    const before = this._shopping;
    // 7.32 (#484): no connection – the list stays (or the one last seen on this device comes back)
    if (this.shopOffline() && this._shopFromDevice(before)) return;
    // with a list at hand nobody waits long for one that does not come
    const within = (promise) => (this._shopHasCopy(before) ? this._shopWithin(promise) : promise);
    try {
      // 5.9 (#140): "I am at …" – only what is bought there, in that store's order
      if (this._shopStore === undefined) {
        try {
          this._shopStore = window.localStorage.getItem(STORE_KEY) || null;
        } catch {
          this._shopStore = null;
        }
      }
      // 6.10 (#243): chips and names to type – fetched first, so the page is never drawn half loaded
      try {
        this._shopSuggest = await within(hass.callWS({ type: `${DOMAIN}/shopping_suggest` }));
      } catch {
        this._shopSuggest = null;
      }
      if (this.loadTemplates) await this.loadTemplates(); // 6.20 (#247)
      this._shopping = await within(hass.callWS(this._shopStore ? { type: `${DOMAIN}/shopping_mode`, store: this._shopStore } : { type: `${DOMAIN}/shopping_mode` }));
      this._shopKeepCopy(this._shopping);
      if (this.loadOfferMatches) await this.loadOfferMatches(this._shopping); // 7.11 (#379)
      if (this.loadShopPets) await this.loadShopPets(this._shopping, baseNameShown); // 7.42 (#496)
    } catch (err) {
      if (this._shopIsLost(err) && this._shopFromDevice(before)) return;
      this._shopping = { items: [], error: (err && err.message) || true };
    }
    if (keep && before && Array.isArray(before.items) && this._shopping && Array.isArray(this._shopping.items)) {
      // 6.9 (#224): refreshed by itself – what was just ticked off here stays (with Price/date and Undo)
      const uids = new Set(this._shopping.items.map((i) => i.uid));
      this._shopping.items.push(...before.items.filter((i) => this._shopDone[i.uid] && !uids.has(i.uid)));
    } else {
      this._shopDone = {};
      this._shopUnknown = [];
      this._shopExtra = [];
    }
    this._shopMarkWaiting();
    if (!keep && !this._shopping.error) this.loadSpending(); // 7.61 (#515): what is left of the budget
    this._shopSeen = this._shopListSig();
    this._sig = "";
    this._update();
  };

  /** 6.9 (#224): the lists' states – when they change elsewhere (another phone, the to-do app), reload. */
  proto._shopListSig = function _shopListSig() {
    const states = (this._hass && this._hass.states) || {};
    const lists = Object.keys(states).filter((id) => id.startsWith("todo.")).sort();
    return lists.map((id) => `${id}=${(states[id] || {}).state}`).join("|");
  };

  proto._shopOpenCount = function _shopOpenCount() {
    const states = (this._hass && this._hass.states) || {};
    return Object.keys(states).filter((id) => id.startsWith("todo.")).reduce((n, id) => n + (Number(states[id].state) || 0), 0);
  };

  proto._shopAutoRefresh = function _shopAutoRefresh() {
    if (!this._shopping || this._shopRefreshing) return;
    const sig = this._shopListSig();
    if (this._shopSeen === undefined) this._shopSeen = sig;
    if (sig === this._shopSeen) return;
    this._shopSeen = sig;
    const count = this._shopOpenCount();
    const grew = this._shopCountSeen === undefined || count > this._shopCountSeen;
    this._shopCountSeen = count;
    // own ticks lower the count: no reload needed; something new on a list (or nothing ticked here): reload
    if (!grew && Object.keys(this._shopDone || {}).length) return;
    this._shopRefreshing = true;
    setTimeout(async () => {
      try {
        await this.loadShopping({ keep: true });
      } finally {
        this._shopRefreshing = false;
      }
    }, 400);
  };

  /** 6.9 (#224): the rarely used buttons of the Shopping page, in one menu. */
  proto.openShopMore = function openShopMore() {
    const t = shoppingTexts(this._hass);
    const item = (role, label, run) => {
      const b = button("moreitem", label, () => {
        this._closeDialog();
        run();
      });
      b.dataset.role = role;
      return b;
    };
    const list = el("div", "choices shopmore");
    list.append(
      item("shop-order", t.order, () => this.openOrder()),
      item("shop-recurring", t.recurring, () => this.openRecurringDialog()),
      item("shop-templates", togetherTexts(this._hass).templatesMenu, () => this.openTemplates()),
      item("shop-share", checkoutTexts(this._hass).share, () => this.openShopShare()), // 7.3 (#362)
      item("shop-cards", checkoutTexts(this._hass).menuCards, () => this.openLoyaltyCards()), // 7.3 (#352)
      item("shop-reload", t.reload, () => this.loadShopping()),
      ...(isAdmin(this._hass) ? [item("shop-settings", inplaceTexts(this._hass).groups.shopping, () => this.openPageSettings("shopping"))] : []), // 7.55 (#509)
    );
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.close, () => this._closeDialog()));
    this._form.replaceChildren(el("h2", "", t.moreTitle), list, buttons);
    this._submit = null;
    this._overlay.hidden = false;
  };

  proto._shopCheck = async function _shopCheck(item) {
    const t = shoppingTexts(this._hass);
    if (this._shopDone[item.uid] && this._shopDone[item.uid].waiting) return this._shopUnwait(item); // 7.32 (#484)
    const ticked = this._shopDone[item.uid];
    if (ticked) return ticked.busy ? undefined : this._shopUndo(item, ticked); // 7.53 (#507): tapping the tick again takes it back
    const wait = { list: item.list, uid: item.uid, summary: item.summary, packs: packsOf(item), store: this._shopStore || null };
    if (this.shopOffline()) return this._shopWait(wait);
    this._shopDone[item.uid] = { busy: true };
    this._sig = "";
    this._update();
    try {
      const packs = packsOf(item); // 6.10 (#244): "2×" in the note puts two packs into stock
      const res = await this._hass.callWS({ type: `${DOMAIN}/shopping_check`, list: item.list, uid: item.uid, summary: item.summary, ...(packs > 1 ? { packs } : {}), ...(this._shopStore ? { store: this._shopStore } : {}) });
      if (res.status === "unknown") {
        this._shopUnknown.push({ content: res.name });
        this._shopDone[item.uid] = { text: t.unknown };
      } else {
        this._shopDone[item.uid] = { text: t.added(res), device_id: res.device_id, added: res.added || 1, suggest: res.suggest };
        // 6.7 (#200): say where it went, with a way back
        const name = res.content || item.summary;
        this.showNotice(t.tickedNotice(name, res), { label: t.undo, run: () => this._shopUndo(item, this._shopDone[item.uid]) });
      }
    } catch (err) {
      if (this._shopIsLost(err)) return this._shopWait({ ...wait, id: err.requestId, sent: true });
      delete this._shopDone[item.uid];
      this.showNotice(t.failed);
    }
    this._sig = "";
    this._update();
  };

  proto.shopAddedText = function shopAddedText(res) {
    return shoppingTexts(this._hass).added(res);
  };

  /** 6.9.3 (#242): strike an item off its list; Undo puts it back on the same list. */
  proto._shopRemove = async function _shopRemove(item) {
    const t = shoppingTexts(this._hass);
    let res;
    try {
      res = await this._hass.callWS({ type: `${DOMAIN}/shopping_remove`, list: item.list, uid: item.uid, summary: item.summary });
    } catch (err) {
      this.showNotice((err && err.message) || t.failed);
      return;
    }
    if (this._shopping && Array.isArray(this._shopping.items)) {
      this._shopping = { ...this._shopping, items: this._shopping.items.filter((i) => i.uid !== item.uid) };
    }
    this._shopSeen = undefined; // our own change: no reload needed
    this.showNotice(t.removed(item.summary) + (res && res.minimum ? ` ${t.removedMinimum}` : ""), {
      label: t.undo,
      run: async () => {
        try {
          await this._hass.callWS({ type: `${DOMAIN}/shopping_add`, item: item.summary, list: item.list });
          await this.loadShopping({ keep: true });
        } catch {
          this.showNotice(t.failed);
        }
      },
    });
    this._sig = "";
    this._update();
  };

  /** 6.7 (#200): undo a tick – back on the list, out of the stock again. */
  proto._shopUndo = async function _shopUndo(item, done) {
    const t = shoppingTexts(this._hass);
    try {
      await this._hass.callWS({
        type: `${DOMAIN}/shopping_undo`, list: item.list, uid: item.uid,
        ...(done && done.device_id ? { device_id: done.device_id, added: done.added || 1 } : {}),
      });
      delete this._shopDone[item.uid];
      this._shopUnknown = this._shopUnknown.filter((u) => u.content !== (item.summary || "").split(" (")[0]);
      this.showNotice(t.undone(item.summary));
    } catch {
      this.showNotice(t.failed);
    }
    this._sig = "";
    this._update();
  };

  /** 6.7 (#200): "Onto the list …" at the top of the Shopping page; 6.10: suggestions, chips, pasting lines. */
  proto._shopAddRow = function _shopAddRow(t) {
    const wrap = el("div", "shopaddwrap");
    const form = el("form", "bar search shopadd");
    const input = el("input");
    input.type = "text";
    input.maxLength = 255;
    input.placeholder = t.addPlaceholder;
    input.setAttribute("aria-label", t.addLabel);
    input.dataset.f = "shop-add";
    // 6.10 (#243): your known products while typing
    const suggest = this._shopSuggest || { chips: [], known: [] };
    const listId = "larder-shop-known";
    const datalist = el("datalist");
    datalist.id = listId;
    for (const name of suggest.known || []) {
      const o = el("option");
      o.value = name;
      datalist.append(o);
    }
    input.setAttribute("list", listId);
    const add = button("", t.addButton, null);
    add.type = "submit";
    add.dataset.role = "shop-add";
    add.setAttribute("aria-label", t.addLabel);
    add.title = t.addLabel;
    form.append(input, add, datalist);
    const addOne = (name) => this.shopAddOne(name); // 7.61 (#515): "2 butter" are two packs
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const name = input.value.trim();
      if (!name) return;
      add.disabled = true;
      await addOne(name);
      input.value = "";
      add.disabled = false;
    });
    // 6.10 (#246): a pasted list (e.g. from a chat) becomes one item per line
    input.addEventListener("paste", (ev) => {
      const text = (ev.clipboardData || window.clipboardData || { getData: () => "" }).getData("text");
      const lines = splitLines(text);
      if (lines.length < 2) return;
      ev.preventDefault();
      this.openShopPaste(lines);
    });
    wrap.append(form);
    // 6.10 (#243): bought often / lately – not what is on a list already; 7.54 (#508): one line to swipe
    const open = new Set(((this._shopping && this._shopping.items) || []).map((i) => baseName(i.summary)));
    const chips = (suggest.chips || []).filter((name) => !open.has(baseName(name)));
    const lacking = button("chip", viewTexts(this._hass).lacking, () => this.openLacking());
    lacking.dataset.role = "shop-lacking";
    if (!chips.length) {
      const box = el("div", "chips shopchips");
      box.append(this.trolleyChip(input), lacking); // 7.61 (#515)
      wrap.append(box);
    } else {
      const box = el("div", "chips shopchips");
      box.dataset.role = "shop-chips";
      box.setAttribute("aria-label", t.chipsLabel);
      box.append(this.trolleyChip(input), lacking); // 7.61 (#515)
      for (const name of chips) {
        const chip = button("chip", `＋ ${name}`, async () => {
          chip.disabled = true;
          await addOne(name);
        });
        chip.dataset.name = name;
        box.append(chip);
      }
      wrap.append(box);
    }
    return wrap;
  };

  /** 6.10 (#246): preview of the pasted lines – untick what should not go on the list. */
  proto.openShopPaste = function openShopPaste(lines) {
    const t = shoppingTexts(this._hass);
    const list = el("div", "checks");
    for (const line of lines) {
      const label = el("label", "check");
      const box = el("input");
      box.type = "checkbox";
      box.checked = true;
      box.value = line;
      const { name, packs } = this.splitCount(line); // 7.61 (#515)
      label.append(box, el("span", "", packs > 1 ? `${name} (${packs}×)` : line));
      list.append(label);
    }
    const status = el("p", "hint");
    const save = button("submit", t.pasteAdd, async () => {
      const chosen = [...list.querySelectorAll("input:checked")].map((b) => this.splitCount(b.value));
      const items = chosen.map((c) => c.name);
      const packs = chosen.map((c) => c.packs);
      if (!items.length) return;
      save.disabled = true;
      try {
        const res = await this._hass.callWS({ type: `${DOMAIN}/shopping_add_many`, items, ...(packs.some((n) => n > 1) ? { packs } : {}) });
        this._closeDialog();
        this.showNotice(t.pasteDone(res.added.length, res.already.length));
        await this.loadShopping({ keep: true });
      } catch {
        status.textContent = t.addFailed;
        save.disabled = false;
      }
    });
    save.dataset.role = "shop-paste-add";
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.close, () => this._closeDialog()), save);
    this._form.replaceChildren(el("h2", "", t.pasteTitle(lines.length)), el("p", "hint", t.pasteHint), list, status, buttons);
    this._submit = null;
    this._overlay.hidden = false;
  };

  /** 6.10 (#244): amount and note of one item. */
  proto.openShopNote = function openShopNote(item) {
    const t = shoppingTexts(this._hass);
    const { amount, note } = splitDescription(itemDescription(item));
    const amountIn = el("input");
    amountIn.type = "text";
    amountIn.maxLength = 30;
    amountIn.placeholder = t.noteAmountHint;
    amountIn.value = amount;
    amountIn.dataset.f = "shop-amount";
    const noteIn = el("input");
    noteIn.type = "text";
    noteIn.maxLength = 200;
    noteIn.placeholder = t.noteHint;
    noteIn.value = note;
    noteIn.dataset.f = "shop-note";
    const status = el("p", "hint");
    const save = button("submit", t.noteSave, async () => {
      save.disabled = true;
      try {
        const res = await this._hass.callWS({
          type: `${DOMAIN}/shopping_note`, list: item.list, uid: item.uid, summary: item.summary,
          amount: amountIn.value.trim(), note: noteIn.value.trim(),
        });
        item.description = res.description;
        if (res.summary !== item.summary) {
          item.summary = res.summary;
          item.description = "";
        }
        this._closeDialog();
        this._sig = "";
        this._update();
      } catch (err) {
        status.textContent = (err && err.message) || t.addFailed;
        save.disabled = false;
      }
    });
    save.dataset.role = "shop-note-save";
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.close, () => this._closeDialog()), save);
    this._form.replaceChildren(el("h2", "", baseNameShown(item.summary)), field(t.noteAmount, amountIn), field(t.noteLabel, noteIn), el("p", "hint", t.noteKeep), this.sectionPick(item, baseNameShown(item.summary)), this.storePick(baseNameShown(item.summary), item.always || null, (this._shopping && this._shopping.stores) || [], { once: item.prefer, onSaved: () => this.loadShopping({ keep: true }) }), this.minimumButton(baseNameShown(item.summary)), ...[this.priceCheck(baseNameShown(item.summary))].filter(Boolean), status, buttons); // 7.41 (#495)
    this._submit = null;
    this._overlay.hidden = false;
    amountIn.focus();
  };

  /** 6.10 (#245): what the list costs – open and already in the basket. */
  proto._shopTotal = function _shopTotal(items, t) {
    let open = 0;
    let basket = 0;
    let missing = 0;
    const names = []; // 7.3 (#361): named, not only counted
    for (const item of items) {
      if (!item.price) {
        missing += 1;
        names.push(baseNameShown(item.summary));
        continue;
      }
      const sum = item.price * packsOf(item);
      const done = (this._shopDone || {})[item.uid];
      if (done && !done.busy) basket += sum;
      else open += sum;
    }
    for (const extra of this._shopExtra || []) if (extra.price) basket += extra.price * (extra.packs || 1); // 7.61 (#515)
    if (!open && !basket) return null;
    const fmt = (v) => new Intl.NumberFormat(this._hass.language || "de", { style: "currency", currency: "EUR" }).format(v);
    const text = t.totalLine(fmt(open), basket ? fmt(basket) : null, missing);
    if (!names.length) {
      const line = el("p", "note shoptotal", text);
      line.dataset.role = "shop-total";
      return line;
    }
    const line = el("details", "note shoptotal");
    line.dataset.role = "shop-total";
    line.append(el("summary", "", text), el("p", "hint", checkoutTexts(this._hass).missingPrices(names)));
    return line;
  };

  proto.shoppingSig = function shoppingSig() {
    return [this._shopping, this._shopDone, this._shopUnknown, this._shopExtra, this._shopTemplates, this.shopWaitingSig(), this._spending && this._spending.budget];
  };

  /** 4.11: a barcode scanned in the store – ticks off the matching item, else into stock or collected. */
  proto._shopScan = async function _shopScan(code) {
    const t = shoppingTexts(this._hass);
    const value = String(code || "").trim();
    if (!value) return "";
    let res;
    try {
      res = await this._hass.callWS({ type: `${DOMAIN}/shopping_scan`, code: value, ...(this._shopStore ? { store: this._shopStore } : {}) });
    } catch {
      return t.scanFailed;
    }
    const place = (r) => [r.area, r.compartment].filter(Boolean).join(" · ");
    let message;
    if (res.status === "unknown") {
      if (!this._shopUnknown.some((u) => u.code && u.code === res.code)) {
        this._shopUnknown.push({ content: res.name || "", code: res.code, product: res.product || null });
      }
      message = t.scanUnknown(res.name);
    } else if (res.matched) {
      this._shopDone[res.uid] = { text: t.added(res), device_id: res.device_id, added: res.added || 1, suggest: res.suggest };
      message = t.scanAdded(res.content, place(res));
    } else {
      this._shopExtra.push({ content: res.content, text: t.added(res), device_id: res.device_id, added: res.added || 1, suggest: res.suggest, key: `x${this._shopExtra.length}` });
      message = t.scanAdded(res.content, place(res));
    }
    this._sig = "";
    this._update();
    return message;
  };

  /** Price and best-before date for what was just put into stock (inline under the item). */
  /** Price and best-before date of what was just put into stock (shopping mode, put away, barcode dialog). */
  proto._shopDetails = function _shopDetails(done, row, onSaved = null) {
    const hass = this._hass;
    const t = shoppingTexts(hass);
    const box = el("div", "shopdetails");
    const price = el("input");
    price.type = "text";
    price.inputMode = "decimal";
    price.placeholder = t.price;
    price.setAttribute("aria-label", t.price);
    price.dataset.f = "shop-price";
    const date = el("input");
    date.type = "date";
    date.setAttribute("aria-label", t.bestBefore);
    date.dataset.f = "shop-date";
    // 6.1 (#168): suggested from earlier purchases of exactly this product (or the table for fresh food)
    // 7.19.2: offered next to the field, never filled in by itself
    const suggest = done.kind !== "household" && done.suggest && done.suggest.best_before && this.dateSuggestion ? this.dateSuggestion(done.suggest, date) : null;
    const save = button("primary", t.save, async () => {
      const msg = { type: `${DOMAIN}/shopping_details`, device_id: done.device_id, added: done.added || 1 };
      const amount = parseFloat(String(price.value).replace(",", "."));
      if (amount > 0) msg.price = Math.round(amount * 100) / 100;
      if (date.value) msg.best_before = date.value;
      if (msg.best_before && date.dataset.guessed) msg.guessed = true;
      if (msg.price && this._view === "shopping" && this._shopStore) msg.store = this._shopStore; // 5.9: price at this store
      if (!msg.price && !msg.best_before) return;
      save.disabled = true;
      try {
        const res = await hass.callWS(msg);
        if (res && res.device_id) done.device_id = res.device_id;
        done.details = t.detailsDone(msg.price, msg.best_before);
      } catch {
        save.disabled = false;
        return;
      }
      done.editing = false;
      if (onSaved) {
        box.remove();
        onSaved(done);
        return;
      }
      this._sig = "";
      this._update();
    });
    save.dataset.role = "shop-details-save";
    // household items have no best-before date to enter here; 📷 reads the printed date (5.1)
    const photo = done.kind === "household" ? null : this._datePhotoButton(date);
    box.append(...[price, done.kind === "household" ? null : dateField(date, t.bestBefore), photo, save, suggest].filter(Boolean));
    row.after(box);
    return box;
  };

  /** 6.6 (#176, #177): what runs out before the next delivery – copy it, or onto the shopping list; the delivery day. */
  proto.openOrder = async function openOrder(day = null) {
    const hass = this._hass;
    const t = shoppingTexts(hass);
    let data = { items: [], text: "", date: null, saved: null };
    try {
      data = await hass.callWS({ type: `${DOMAIN}/order_prepare`, ...(day ? { date: day } : {}) });
    } catch {
      /* empty */
    }
    const date = el("input");
    date.type = "date";
    date.dataset.f = "order-date";
    date.value = data.date || "";
    date.setAttribute("aria-label", t.orderDate);
    date.addEventListener("change", () => this.openOrder(date.value || null));
    const status = el("p", "hint");
    status.setAttribute("role", "status");
    const remember = button("link", t.orderSaveDate, async () => {
      const res = await hass.callWS({ type: `${DOMAIN}/delivery_set`, date: date.value || null });
      status.textContent = t.orderSaved(res.date);
    });
    remember.dataset.role = "order-remember";
    const list = el("ul", "orderlist");
    for (const r of data.items || []) {
      const li = el("li", "", t.orderLine(r));
      li.append(el("span", "sub", ` · ${t.orderWhy(r)}`));
      list.append(li);
    }
    const copy = button("", t.orderCopy, async () => {
      try {
        await navigator.clipboard.writeText(data.text);
        status.textContent = t.orderCopied;
      } catch {
        status.textContent = data.text;
      }
    });
    copy.dataset.role = "order-copy";
    const toList = button("primary", t.orderList, async () => {
      toList.disabled = true;
      try {
        const res = await hass.callWS({ type: `${DOMAIN}/order_to_list`, names: (data.items || []).map((r) => r.name) });
        status.textContent = t.orderListed((res.added || []).length);
      } catch (err) {
        status.textContent = (err && err.message) || t.noList;
        toList.disabled = false;
      }
    });
    toList.dataset.role = "order-list";
    const has = (data.items || []).length > 0;
    const actions = el("div", "buttons");
    actions.append(button("cancel", t.close, () => this._closeDialog()), ...(has ? [copy, toList] : []));
    const dateRow = el("div", "putfilters");
    dateRow.append(el("span", "", t.orderDate), date, remember);
    this._form.replaceChildren(el("h2", "", t.orderTitle), el("p", "hint", t.orderIntro), dateRow, has ? list : el("p", "hint", t.orderNone), status, actions);
    this._submit = null;
    this._overlay.hidden = false;
  };

  proto.canReadReceipt = function canReadReceipt() {
    return !!(this._canGenerate() && this._hass && this._hass.fetchWithAuth);
  };

  proto._renderShopping = function _renderShopping() {
    const hass = this._hass;
    const t = shoppingTexts(hass);
    const names = sectionNames(hass);
    const data = this._shopping;
    const frag = document.createDocumentFragment();
    // 7.54 (#508): one row, the symbol above the word
    const bar = el("div", "bar stacked");
    const stacked = (cls, label, run) => {
      const b = button(cls, "", run);
      const at = label.indexOf(" ");
      b.append(el("span", "ico", label.slice(0, at + 1)), el("span", "word", label.slice(at + 1)));
      return b;
    };
    if (this._classic._hasBarcodeScanner && this._classic._hasBarcodeScanner()) {
      const scan = stacked("", t.scan, () => this._classic.scanBarcodeSeries((code) => this._shopScan(code)));
      scan.dataset.role = "shop-scan";
      bar.append(scan);
    }
    // 6.7 (#193): one way to put the shopping away
    const putAway = stacked("", t.putAway, () => this.openPutAwayChoice());
    putAway.dataset.role = "shop-putaway";
    bar.append(putAway);
    // 7.3 (#359): at the checkout – loyalty card and vouchers of the shop
    const ct = checkoutTexts(hass);
    const checkout = stacked("", ct.checkout, () => this.openCheckout((this._shopping && this._shopping.store) || null));
    checkout.dataset.role = "shop-checkout";
    checkout.setAttribute("aria-label", ct.checkoutLabel);
    bar.append(checkout);
    // 6.9 (#224): order, recurring and refresh under "⋯" – the page refreshes itself
    const more = stacked("", `⋯ ${t.moreButton}`, () => this.openShopMore());
    more.dataset.role = "shop-more";
    bar.append(more);
    frag.append(bar);
    this._shopAutoRefresh();
    const waiting = this.shopWaitingBox(); // 7.32 (#484)
    if (waiting) frag.append(waiting);
    if (!data) {
      frag.append(el("p", "hint", t.loading));
      this._main.replaceChildren(frag);
      return;
    }
    // 6.29 (#326): the list first – the explanation only the first times, store, together and templates folded
    if (this._shopIntro === undefined) {
      // counted once per opening of the dashboard
      let seen = 0;
      try {
        seen = Number(window.localStorage.getItem(INTRO_KEY) || 0);
        if (seen < INTRO_TIMES) window.localStorage.setItem(INTRO_KEY, String(seen + 1));
      } catch {
        seen = 0;
      }
      this._shopIntro = seen < INTRO_TIMES;
    }
    if (!data.error && data.configured !== false) frag.append(this._shopAddRow(t));
    // 7.54 (#508): shop, amount and "Done" side by side, so the list starts right below
    const info = el("div", "viewrow shopinfo");
    if (!data.error) {
      const extras = el("details", "shopextras");
      extras.dataset.role = "shop-extras";
      if (this._shopExtrasOpen) extras.open = true;
      extras.addEventListener("toggle", () => (this._shopExtrasOpen = extras.open));
      extras.append(el("summary", "", t.extrasSummary(data.store || "")));
      extras.append(this._storeBar(data, t));
      // 6.20 (#248, #247): "I am going shopping" and the templates
      if (data.configured !== false && this._togetherBar) extras.append(this._togetherBar(data));
      info.append(extras);
    }
    const all = (data.items || []).filter((i) => !i.kept);
    const kept = (data.items || []).filter((i) => i.kept); // 7.3 (#360): not got today – next time
    const total = data.items ? this._shopTotal(data.store ? all.filter((i) => i.here !== false) : all, t) : null;
    if (total) info.append(total);
    const left = this.budgetLeft(); // 7.61 (#515)
    if (left) info.append(left);
    const finish = this.shopFinishButton ? this.shopFinishButton(data, packsOf) : null; // 7.17 (#414)
    if (finish) info.append(finish);
    if (info.childElementCount) frag.append(info);
    const learned = this._orderSuggestion(data, t); // 7.18 (#418)
    if (learned) frag.append(learned);
    // 5.9: at a store, what is only bought elsewhere goes to the end (folded)
    const here = data.store ? all.filter((i) => i.here !== false) : all;
    // 7.11 (#379): "🏷 Only offers"
    const offerBar = this.offerFilter ? this.offerFilter(here) : null;
    if (offerBar) info.append(offerBar);
    const items = this._onlyOffers ? here.filter((i) => i.offer) : here;
    const elsewhere = data.store ? all.filter((i) => i.here === false) : [];
    const hidden = this.hiddenLine(data.store, here.length, elsewhere.length); // 7.61 (#515)
    if (hidden) frag.append(hidden);
    if (data.error) {
      // 5.3.2: say why instead of an empty page
      const error = el("p", "note warn", t.loadFailed(data.error === true ? "" : data.error));
      error.dataset.role = "shop-error";
      frag.append(error);
    } else if (data.missing) {
      const missing = el("p", "note warn", t.listMissing(data.missing));
      missing.dataset.role = "shop-missing";
      frag.append(missing);
    } else if (!items.length) {
      frag.append(el("p", "note", data.configured === false || this._listChosen === false ? t.noList : t.empty));
      if (data.configured === false && isAdmin(hass)) frag.append(this.newListHint()); // 7.61 (#515)
    }
    // which lists were read: open items or why one could not be read
    const status = (data.lists || []).filter((l) => l.error || !items.length);
    if (status.length) {
      const box = el("div", "shoplists");
      box.dataset.role = "shop-lists";
      for (const l of status) box.append(el("p", `hint${l.error ? " warn" : ""}`, l.error ? t.listFailed(l.name, l.error) : t.listOpen(l.name, l.open)));
      frag.append(box);
    }
    const lists = new Set(items.map((i) => i.list));
    let current = null;
    let box = null;
    for (const item of items) {
      if (item.section !== current) {
        current = item.section;
        box = el("section", "stat shop");
        box.dataset.section = current;
        box.append(el("h3", "", names[current] || current));
        frag.append(box);
      }
      const done = this._shopDone[item.uid];
      const row = el("div", `boughtrow${done && !done.busy ? " done" : ""}`);
      row.dataset.uid = item.uid;
      const check = button(done ? (done.waiting ? "on waiting" : "on") : "", done ? (done.waiting ? "⏳" : "✓") : "○", () => this._shopCheck(item));
      check.dataset.role = "shop-check";
      check.setAttribute("aria-label", t.check);
      if (done && done.waiting) check.setAttribute("aria-label", this.shopWaitingLabel(item.summary));
      if (done && !done.waiting) check.setAttribute("aria-label", `${t.undo}: ${item.summary}`);
      check.disabled = !!done && !!done.busy;
      const text = el("span", "name");
      text.append(el("span", "", item.summary));
      // 6.10 (#244): amount and note; tapping the name edits them
      const desc = item.description || "";
      const where = item.prefer ? ct.prefer(item.prefer) : !data.store && item.stores && item.stores.length ? `💶 ${item.stores[0]}` : null; // cheapest store
      const often = item.often_missing ? ct.often(item.often_missing.count, item.often_missing.try) : null; // 7.3 (#360)
      const inSeason = item.seasonal ? seasonTexts(hass).inSeason : null; // 7.4 (#354)
      const sub = [desc ? `📝 ${desc}` : null, this._forDishes(item), done && done.text, inSeason, where, often, lists.size > 1 ? item.list_name : null].filter(Boolean).join(" · ");
      if (!done) {
        text.classList.add("editable");
        text.dataset.role = "shop-note";
        text.title = t.noteEdit;
        text.addEventListener("click", () => this.openShopNote(item));
      }
      if (sub) text.append(el("span", "sub", sub));
      if (item.offer && !done && this.offerNode) text.append(this.offerNode(item)); // 7.11 (#379)
      if (this.shopPetLines) text.append(...this.shopPetLines(baseNameShown(item.summary))); // 7.42 (#496)
      row.append(check);
      const thumb = this._thumb ? this._thumb(item.image) : null; // 6.24 (#309)
      if (thumb) row.append(thumb);
      row.append(text);
      // 7.3 (#360): not got it here – next trip or another shop
      if (!done) {
        const missed = button("strike worded", "⏭", () => this.openShopMissed(item));
        missed.append(el("span", "word", viewTexts(hass).later)); // 7.54 (#508)
        missed.dataset.role = "shop-missed";
        missed.title = ct.missed;
        missed.setAttribute("aria-label", `${ct.missed}: ${item.summary}`);
        row.append(missed);
      }
      // 6.9.3 (#242): strike it off – not needed any more, nothing goes into stock
      if (!done) {
        const strike = button("strike worded", "✕", () => this._shopRemove(item));
        strike.append(el("span", "word", viewTexts(hass).strike));
        strike.dataset.role = "shop-remove";
        strike.title = t.removeLabel;
        strike.setAttribute("aria-label", `${t.removeLabel}: ${item.summary}`);
        row.append(strike);
      }
      if (done && done.device_id) {
        if (done.details) text.append(el("span", "sub", done.details));
        const details = button("link", t.details, () => this._shopDetails(done, row));
        details.dataset.role = "shop-details";
        details.setAttribute("aria-label", t.detailsLabel);
        row.append(details);
      }
      box.append(row);
    }
    const offerBox = this.offerBox ? this.offerBox() : null; // 7.11 (#379): running low or bought often
    if (offerBox) frag.append(offerBox);
    if (elsewhere.length) {
      const other = el("details", "stat shop elsewhere");
      other.dataset.role = "shop-elsewhere";
      other.append(el("summary", "", t.elsewhere(elsewhere.length, data.store)));
      for (const item of elsewhere) {
        const row = el("div", "boughtrow");
        row.dataset.uid = item.uid;
        const text = el("span", "name");
        text.append(el("span", "", item.summary), el("span", "sub", item.prefer ? ct.prefer(item.prefer) : t.boughtAt(item.stores.join(", "))));
        const waits = this._shopDone[item.uid] && this._shopDone[item.uid].waiting;
        const check = button(waits ? "on waiting" : "", waits ? "⏳" : "○", () => this._shopCheck(item));
        check.dataset.role = "shop-check";
        check.setAttribute("aria-label", waits ? this.shopWaitingLabel(item.summary) : t.check);
        row.append(check, text);
        other.append(row);
      }
      frag.append(other);
    }
    if (kept.length) {
      const box = el("details", "stat shop elsewhere");
      box.dataset.role = "shop-kept";
      box.append(el("summary", "", ct.keptTitle(kept.length)));
      for (const item of kept) {
        const row = el("div", "boughtrow");
        row.dataset.uid = item.uid;
        const text = el("span", "name");
        text.append(el("span", "", item.summary));
        if (item.prefer) text.append(el("span", "sub", ct.prefer(item.prefer)));
        const back = button("link", ct.keptBack, () => this._shopKeptBack(item));
        back.dataset.role = "shop-kept-back";
        row.append(text, back);
        box.append(row);
      }
      frag.append(box);
    }
    if (this._shopExtra.length) {
      const extra = el("section", "stat shop");
      extra.dataset.role = "shop-extra";
      extra.append(el("h3", "", t.extraTitle));
      for (const done of this._shopExtra) {
        const row = el("div", "boughtrow done");
        row.dataset.uid = done.key;
        const text = el("span", "name");
        text.append(el("span", "", done.content), el("span", "sub", [done.text, done.details].filter(Boolean).join(" · ")));
        const details = button("link", t.details, () => this._shopDetails(done, row));
        details.dataset.role = "shop-details";
        row.append(el("span", "", "✓"), text, details);
        extra.append(row);
      }
      frag.append(extra);
    }
    const finishBelow = finish && this.shopFinishButton(data, packsOf);
    if (finishBelow) {
      // 7.54 (#508): at the end of the list as well, with the next step
      const row = el("div", "bar finishbar");
      finishBelow.dataset.role = "shop-finish-below";
      const put = button("", t.putAway, () => this.openPutAwayChoice());
      put.dataset.role = "shop-putaway-below";
      row.append(finishBelow, put);
      frag.append(row);
    }
    if (this._shopIntro && !data.error) frag.append(el("p", "lead", t.intro));
    if (this._shopUnknown.length) {
      // 5.0 (#121): like put away – food packs and household items separately
      frag.append(...this._unknownButtons(this._shopUnknown, "shop-add-unknown", () => (this._shopUnknown = []), t.addUnknown));
    }
    this._main.replaceChildren(frag);
  };

  /** Recurring purchases: list with ✕, add with weekdays or every n days and a list. */
  proto.openRecurringDialog = async function openRecurringDialog() {
    const hass = this._hass;
    const t = shoppingTexts(hass);
    let items = [];
    try {
      items = (await hass.callWS({ type: `${DOMAIN}/recurring` })).items || [];
    } catch {
      items = [];
    }
    const listBox = el("div", "recurringlist");
    const draw = () => {
      listBox.replaceChildren();
      if (!items.length) listBox.append(el("p", "note", t.recurringNone));
      for (const e of items) {
        const row = el("div", "boughtrow");
        row.dataset.key = e.key;
        const text = el("span", "name");
        text.append(el("span", "", e.name), el("span", "sub", t.when(e, t.days)));
        const remove = button("", "✕", async () => {
          items = (await hass.callWS({ type: `${DOMAIN}/recurring_delete`, key: e.key })).items || [];
          draw();
        });
        remove.dataset.role = "recurring-remove";
        remove.setAttribute("aria-label", t.remove);
        row.append(text, remove);
        listBox.append(row);
      }
    };
    draw();
    const name = el("input");
    name.type = "text";
    name.maxLength = 120;
    name.placeholder = t.namePlaceholder;
    name.dataset.f = "recurring-name";
    const chosen = new Set();
    const days = el("div", "chips");
    t.days.forEach((label, i) => {
      const chip = button("daychip", label, () => {
        if (chosen.has(i)) chosen.delete(i);
        else chosen.add(i);
        chip.classList.toggle("on", chosen.has(i));
      });
      chip.dataset.day = String(i);
      days.append(chip);
    });
    const every = el("input");
    every.type = "number";
    every.min = "1";
    every.max = "365";
    every.inputMode = "numeric";
    every.dataset.f = "recurring-every";
    const list = el("select");
    list.dataset.f = "recurring-list";
    for (const l of [{ id: "", name: t.listDefault }, ...(todoLists ? todoLists(hass) : [])]) {
      const o = el("option", "", l.name);
      o.value = l.id;
      list.append(o);
    }
    const label = (text, control) => {
      const wrap = el("label", "", text);
      wrap.append(control);
      return wrap;
    };
    const error = el("div", "error");
    const add = button("primary", t.add, async () => {
      error.textContent = "";
      const msg = { type: `${DOMAIN}/recurring_set`, name: name.value.trim() };
      if (!msg.name) {
        error.textContent = t.needName;
        return;
      }
      if (chosen.size) msg.weekdays = [...chosen].sort();
      else if (parseInt(every.value, 10) > 0) msg.every_days = parseInt(every.value, 10);
      else {
        error.textContent = t.needWhen;
        return;
      }
      if (list.value) msg.list = list.value;
      items = (await hass.callWS(msg)).items || [];
      name.value = "";
      every.value = "";
      chosen.clear();
      for (const chip of days.children) chip.classList.remove("on");
      draw();
    });
    add.dataset.role = "recurring-add";
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.close, () => this._closeDialog()));
    this._form.replaceChildren(
      el("h2", "", t.recurringTitle),
      el("p", "hint", t.recurringIntro),
      listBox,
      label(t.name, name),
      days,
      label(t.every, every),
      label(t.list, list),
      error,
      add,
      buttons,
    );
    this._submit = null;
    this._overlay.hidden = false;
  };
}
