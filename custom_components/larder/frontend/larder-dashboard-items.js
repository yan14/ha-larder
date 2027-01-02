/**
 * Larder dashboard: bags (disposable, with NFC sticker or QR code) and packs (stock without a container).
 *
 * A module of its own so larder-dashboard.js does not grow further. `installItems` attaches the dialogs as
 * methods to the dashboard class: choice "Add what?", creating bags/packs, writing NFC stickers one after
 * another and "Transfer pack into a container".
 */

/** 6.0: texts in the user's language; French and Dutch fall back to English for anything missing. */
const { installLeisureKind } = await import(`./larder-dashboard-leisure-kind.js${new URL(import.meta.url).search}`); // 7.23.1
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);
const { rememberedText } = await import(`./larder-dashboard-barcodes.js${new URL(import.meta.url).search}`); // 7.31 (#483)
const { parsePrice } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);

const MAX_ITEMS = 30;
const UNITS = ["portions", "pieces", "slices", "grams", "milliliters"];

const TEXT = {
  de: {
    shopListHint: "Hier landet das Produkt, wenn es ausgeht. „Standardliste“ ist die Liste aus den Einstellungen.",
    howTitle: "So funktioniert Larder",
    howIntro: "Alles, was du lagerst, ist ein Eintrag mit Inhalt, Ort und MHD. Larder schätzt das MHD, sortiert nach Ablauf und setzt Leeres auf die Einkaufsliste. Es gibt diese Arten:",
    howEnd: "Tipp: Einfach anfangen – mit ＋ Neu oder 📥 Einkauf einräumen. Orte und Einstellungen lassen sich jederzeit ändern.",
    putAwayName: "Name (Obst, Brot …)",
    putAwayAddName: "Name hinzufügen",
    addTitle: "Was möchtest du anlegen?",
    kindContainer: "Behälter",
    kindContainerHint: "Wiederverwendbar, mit QR-Code oder NFC-Tag",
    kindBag: "Beutel",
    kindBagHint: "Einweg, z. B. Vakuumbeutel: verschwindet nach dem Leeren",
    kindPack: "Packung",
    kindPackHint: "Konserven, Gläser, Nudeln – mit oder ohne Strichcode",
    addPutAway: "Einkauf einräumen",
    addPutAwayHint: "Strichcode scannen, Kassenbon oder Foto – Bekanntes kommt an seinen Platz",
    titleBag: "Beutel anlegen",
    titlePack: "Packungen anlegen",
    kindHousehold: "Haushaltsartikel",
    kindHouseholdHint: "Ohne Haltbarkeit, z. B. Klopapier, Waschmittel, Batterien",
    asHousehold: "🧻 Sieht nach einem Haushaltsartikel aus – als Haushaltsartikel anlegen",
    asLeisure: (area) => `🎉 Gehört wohl zu Genuss / Hobby – in „${area}“ anlegen`,
    titleHousehold: "Haushaltsartikel anlegen",
    kindVoucher: "Gutschein",
    kindVoucherHint: "Mit Wert und Ablaufdatum – damit keiner verfällt",
    kindLeisure: "Genuss / Hobby",
    kindLeisureHint: "Kommt an einen Ort für Genuss, z. B. Wein, Shisha-Tabak, Bastelsachen",
    leisureArea: (name) => `Bitte bei „${name}“ noch den Ort für Genuss wählen.`,
    kindMedicine: "Medikament",
    kindMedicineHint: "Mit Verfallsdatum, z. B. Ibuprofen, Nasenspray, Pflaster",
    titleMedicine: "Medikamente anlegen",
    expiry: "Verfallsdatum",
    expiryOptional: "Ablaufdatum (optional)",
    createdMedicine: (n) => (n === 1 ? "1 Medikament angelegt." : `${n} Medikamente angelegt.`),
    shopList: "Einkaufsliste",
    shopListDefault: "Standardliste",
    packSize: "Stück je Packung",
    stockEntries: "Einträge",
    packSizeShort: "je Pckg.",
    piece: "Einheit, z. B. Rollen",
    createdHousehold: (n) => (n === 1 ? "1 Haushaltsartikel angelegt." : `${n} Haushaltsartikel angelegt.`),
    stockPacks: (packs) => `${packs} ${packs === "1" ? "Packung" : "Packungen"}`,
    area: "Ort",
    compartment: "Fach (optional)",
    compartmentHint: "z. B. Schublade 2",
    placedOpen: (n) => (n === 1 ? "📍 Neues einräumen" : `📍 ${n} neue einräumen`),
    placedTitle: "📍 Wohin damit?",
    receiptCompare: (total, expected, diff) => `🧾 Bon: ${total}${expected ? ` · erwartet ca. ${expected} (${diff})` : ""}`,
    placedHint: "Jedes Produkt bekommt seinen eigenen Platz – vorgeschlagen aus Gruppe, Produkt oder Tabelle. Alles änderbar, nichts wird zusammengelegt.",
    placedName: "Name",
    placedCount: "Anzahl",
    placedKnown: "✓ bekannt",
    placedNew: "neu",
    placedWhy: { same: "📍 wo es schon liegt", before: "📍 wo es zuletzt lag", free: "📍 Fach mit dem meisten Platz", leisure: "📍 Marke oder Sorte liegt schon hier" },
    placedWhyGroup: (g) => `📍 wie deine ${g}`,
    placedWhyTable: (k) => `📍 laut Tabelle: ${k}`,
    storageKinds: { fridge: "Kühlschrank", zero: "0-Grad-Fach", freezer: "Gefrierschrank", pantry: "Vorratsschrank" },
    placedAll: (n) => (n === 1 ? "📥 Einräumen" : `📥 Alle ${n} einräumen`),
    placedDone: (n) => (n === 1 ? "1 Produkt eingeräumt." : `${n} Produkte eingeräumt.`),
    noArea: "Kein Ort",
    content: "Inhalt",
    count: "Anzahl Beutel",
    quantity: "Menge",
    packs: "Anzahl",
    bestBefore: "MHD",
    bestBeforeBag: "MHD (leer = schätzen)",
    vacuum: "Vakuumiert",
    more: "＋ Weitere Zeile",
    remove: "Zeile entfernen",
    scan: "Strichcode scannen",
    scanFound: (name) => `Gefunden: ${name} (Open Food Facts)`,
    scanNotFound: (code) => `Zu ${code} wurde nichts gefunden. Bitte von Hand eintragen.`,
    create: "Anlegen",
    cancel: "Abbrechen",
    done: "Fertig",
    needContent: "Bitte mindestens einen Inhalt eintragen.",
    tooMany: `Höchstens ${MAX_ITEMS} auf einmal.`,
    failed: "Anlegen fehlgeschlagen.",
    createdBag: (n) => (n === 1 ? "1 Beutel angelegt." : `${n} Beutel angelegt.`),
    createdPack: (n) => (n === 1 ? "1 Packung angelegt." : `${n} Packungen angelegt.`),
    createdHint: "Jetzt jeden Beutel kennzeichnen: mit einem NFC-Sticker oder einem gedruckten Etikett.",
    nfc: "📡 NFC-Sticker",
    labels: "🖨 Etiketten",
    nfcTitle: (i, n) => `NFC-Sticker ${i} von ${n}`,
    nfcWrite: "✍ Sticker beschreiben",
    nfcScanHint: "Halte einen Sticker ans Handy: neue Sticker beschreibst du mit dem Knopf, schon beschriebene werden einfach gescannt.",
    nfcLinked: "Sticker verknüpft.",
    nfcInUse: "Dieser Sticker gehört schon zu einem anderen Behälter.",
    nfcFailed: "Verknüpfen fehlgeschlagen.",
    next: "Weiter ›",
    skip: "Überspringen",
    nfcDone: (n) => `${n} Sticker verknüpft.`,
    transferTitle: "In Behälter umfüllen",
    transferInto: "Leerer Behälter",
    transferNone: "Es gibt gerade keinen leeren Behälter.",
    transferHint: "Inhalt und Nährwerte wandern in den Behälter, das MHD wird für die angebrochene Ware neu geschätzt (höchstens wie aufgedruckt). Die Packung wird um eins weniger.",
    transfer: "Umfüllen",
    transferDone: (name, left) => `Umgefüllt in ${name}.${left ? ` Noch ${left} im Vorrat.` : ""}`,
    transferFailed: "Umfüllen fehlgeschlagen.",
    stockTitle: "Produkte",
    usageLasts: (weeks, takes, months) => `reicht noch ca. ${weeks} · aus ${takes} Entnahmen in ${months}`,
    usagePerWeek: (amount) => `ca. ${amount} pro Woche · `,
    suggestMinAbout: (n, amount) => `Vorschlag: mindestens ${n} (ca. ${amount})`,
    suggestMin: (n) => `Vorschlag: mindestens ${n}`,
    priceEach: (p, est) => `${est ? "ca. " : ""}${p} € je Packung${est ? " (Open Prices)" : ""}`,
    priceHistory: "Preisverlauf",
    valueOf: (v) => `Wert ca. ${v} €`,
    stockValue: (v, n) => `Vorrat im Wert von ca. ${v} € (${n} Produkte mit Preis)`,
    price: "€",
    againTitle: "💡 Mal wieder …?",
    againItem: (n) => `${n}× in den letzten 90 Tagen gegessen, gerade nicht da`,
    againShop: "🛒 Einkaufsliste",
    againShopped: (c) => `${c} steht auf der Einkaufsliste.`,
    againDismiss: "Nicht jetzt",
    lowTitle: "⏳ Bald leer",
    lowItem: (n, days) => `noch ${n}, reicht ca. ${days} ${days === 1 ? "Tag" : "Tage"}`,
    lowShopped: (c) => `${c} steht auf der Einkaufsliste.`,
    lowDismiss: "Eine Woche ausblenden",
    recallTitle: "⚠️ Rückrufwarnung",
    recallIn: (list) => `Im Vorrat: ${list}`,
    recallVia: { barcode: "Strichcode", brand: "Marke und Name", name: "Name" },
    recallMatched: (via) => `Übereinstimmung: ${via} – bitte Packung prüfen`,
    recallOpen: "Zur Warnung",
    recallRead: "Gelesen",
    reportTitle: (label) => `📅 ${label}`,
    codeTitle: "Strichcode",
    openedMark: "🔓 angebrochen",
    codeScan: "📷 Strichcode",
    codeOldest: (place) => `Ältestes zuerst: ${place}`,
    codeNone: (name) => `${name || "Dieses Produkt"} ist nicht im Vorrat.`,
    codeAdd: "Als Packung anlegen",
    codeLink: "🔗 Mit Produkt im Vorrat verknüpfen",
    codeLinkTitle: "Strichcode zuordnen",
    codeLinkHint: (code) => `Zu welchem Produkt im Vorrat gehört ${code}? Larder merkt sich den Strichcode, der nächste Scan findet es.`,
    codeLinkNone: "Im Vorrat ist gerade kein Produkt.",
    codeLinkSave: "Verknüpfen",
    codeLinkFailed: "Verknüpfen fehlgeschlagen.",
    codeLinked: (name) => `Strichcode mit ${name} verknüpft.`,
    codeUnknown: (code) => `Zu ${code} wurde nichts gefunden.`,
    replaceTitle: "🔁 Bald wechseln",
    replaceEveryOptional: "🔁 Wechseln alle (optional)",
    replaceUnits: { weeks: "Wochen", months: "Monate" },
    replaceEveryHint: "Wasserfilter, Staubsaugerbeutel … – Larder erinnert, wenn gewechselt werden muss.",
    replaceWhen: (days, date) => (days < 0 ? `überfällig seit ${date}` : days === 0 ? "heute fällig" : `fällig am ${date}`),
    replaced: "Gewechselt",
    replacedDone: (name) => `${name}: gewechselt, ein Stück entnommen.`,
    putAway: "Einräumen",
    putAwayHint: "Gekaufte Produkte nacheinander scannen: bekannte kommen als Packung an ihren gewohnten Ort, neue kommen mit „Fertig“ an einen vorgeschlagenen Platz. Danach eine Liste für MHD und Preis – oder später.",
    putAwayScan: "Scannen",
    putAwayPhoto: "📸 Foto vom Einkauf",
    putAwayPhotoReading: (n) => `📸 Lese ${n} ${n === 1 ? "Foto" : "Fotos"} …`,
    putAwayPhotoDone: (n, c) => `📸 ${n} Produkte erkannt${c ? `, ${c} bitte prüfen` : ""}`,
    putAwayPhotoFailed: "Auf dem Foto war nichts zu erkennen.",
    putAwayPhotoProblem: (status, d) =>
      d.error === "ai_admin_only"
        ? "Die KI dürfen hier nur Administratoren nutzen – ein Admin kann das in den Einstellungen für alle freigeben."
        : d.error === "shopping_photo_none"
          ? "Auf dem Foto war nichts zu erkennen."
          : status === 413
            ? "Das Foto ist zu groß."
            : d.error === "unsupported_type"
              ? `Dieses Bildformat geht nicht (${d.type || "?"}).`
              : `Die KI konnte das Foto nicht lesen${d.message ? `: ${d.message}` : status ? ` (HTTP ${status})` : ""}.`,
    putAwayCheck: "⚠️ bitte prüfen",
    putAwayCode: "Strichcode eingeben",
    putAwayAddCode: "Hinzufügen",
    putAwayAdded: "Eingeräumt",
    putAwayNow: (n) => `jetzt ${n}`,
    putAwayDate: "Preis/MHD",
    putAwayPrice: "Preis",
    autoReorder: "🔁 Nach Verbrauch nachkaufen",
    autoReorderHint: "Kommt auf die Einkaufsliste, sobald es laut Verbrauch bis zum nächsten Einkauf nicht mehr reicht – vor dem Mindestbestand.",
    autoAdded: (items) => `Auf die Einkaufsliste: ${items}`,
    putAwayTicked: "✓ abgehakt",
    codeAdded: (place) => `Eine Packung mehr in ${place}. Preis und MHD gleich eintragen:`,
    boughtAdded: (name, place) => `${name} → ${place}`,
    putAwayUnknown: (n) => (n === 1 ? "1 unbekanntes Produkt" : `${n} unbekannte Produkte`),
    putAwayEmpty: "Noch nichts gescannt.",
    putAwayDoneOne: (name, place) => `${name} → ${place}`,
    putAwayUnknownOne: (name) => `Neu: ${name} – Ort am Ende`,
    putAwayUnknownAgain: (name, n) => `Neu: ${name} – ${n}× gescannt`,
    putAwayCounter: (n) => `${n} gescannt`,
    codeUsed: "Verbraucht",
    codeUsedPiece: "−1 Stück",
    codeThrown: "Weggeworfen",
    codeOpen: "Anbrechen",
    codeMove: "Umräumen",
    codeNewPack: "Neue Packung hinzufügen",
    codeDetail: "Karte dieser Packung öffnen",
    codeDetailShort: "Details",
    codeTransfer: "In Behälter umfüllen",
    transferNew: "Neuen Behälter anlegen",
    codeUsedDone: (place) => `Eine Packung aus ${place} verbraucht.`,
    codeUsedPieceDone: (place) => `Ein Stück aus ${place} entnommen.`,
    codeThrownDone: (place) => `Eine Packung aus ${place} weggeworfen.`,
    codeDate: (d) => `MHD ${d}`,
    noDate: "ohne MHD",
    stockEarliest: (d) => `frühestes MHD ${d}`,
    boughtTitle: "🛒 Eingekauft – in den Vorrat?",
    boughtAdd: "In den Vorrat",
    boughtDismiss: "Nicht anlegen",
    stockIntro: "Packungen nach Produkt, über alle Orte zusammengezählt. Mit Mindestbestand kommt ein Produkt auf die Einkaufsliste, sobald weniger da ist.",
    stockNoList: "Für den Mindestbestand fehlt noch eine Einkaufsliste in den Einstellungen.",
    stockEmpty: "Noch keine Packungen. Lege sie über ＋ → Packung an.",
    stockMin: "Mindestens",
    receiptStore: "Laden (vom Kassenbon)",
    storePrices: "Preise je Laden",
    storeCheapest: "günstigster",
    groupLabel: "📦 Gehört zu",
    groupPlaceholder: "z. B. Milch",
    groupHint: "Gruppe von Hand: Produkte bleiben getrennt, die Gruppe zeigt die Summe, hat einen eigenen Mindestbestand und ein Rezept mit dem Gruppennamen nimmt jedes davon.",
    groupMembers: (n) => `Gruppe · ${n} ${n === 1 ? "Produkt" : "Produkte"}`,
    stockSearch: "🔍 Produkt suchen …",
    stockAsList: "Liste",
    stockAsColumns: "Spalten",
    stockNoHit: "Nichts gefunden.",
    groupOf: (g) => `📦 ${g}`,
    sizeLabel: "⚖️ Inhalt je Stück",
    sizeHint: "Was eine gezählte Packung enthält (500 g, 1 l). Leer = von der Packungsgröße gelesen.",
    sizeUnits: { g: "g", ml: "ml", pcs: "Stück" },
    stepLabel: "➖ Menge pro Klick",
    stepHint: "So viel nimmt −1 (z. B. 2 Scheiben). Leer = eins.",
    amountAbout: (a) => `≈ ${a}`,
    perUnit: { kg: "kg", l: "l", piece: "Stück" },
    openedAfter: "🔓 Nach dem Öffnen verbrauchen innerhalb von",
    openedAfterUnit: "Tagen",
    openedAfterHint: "Steht auf der Packung (📷 liest es). Larder nimmt das statt seines eigenen Wertes, nur für dieses Produkt.",
    storageDays: "📦 Eigene Lagerdauer (Tage)",
    storagePlaces: { fridge: "Kühlschrank", freezer: "Gefrierschrank", pantry: "Vorrat" },
    storageDaysHint: "Z. B. für selbstgemachte Marmelade. Larder nimmt das statt seines eigenen Wertes, nur für dieses Produkt; das 0-Grad-Fach nimmt den Kühlschrank-Wert.",
    stockLow: "zu wenig",
    stockNone: "keine mehr da",
    stockFailed: "Speichern fehlgeschlagen.",
    receipt: "Kassenbon / Rechnung",
    receiptJoined: (n) => (n === 1 ? "1 bekanntes Produkt an seinen üblichen Ort gelegt." : `${n} bekannte Produkte an ihren üblichen Ort gelegt.`),
    receiptBusy: "Kassenbon wird gelesen …",
    receiptDone: (n) => `${n} Produkt(e) vom Kassenbon übernommen. Bitte prüfen und das MHD ergänzen.`,
    receiptTitle: "🧾 Vom Kassenbon / der Rechnung",
    receiptFailed: "Kein Kassenbon und keine Rechnung erkannt.",
    receiptError: "Der Kassenbon konnte nicht gelesen werden – die KI-Aufgabe hat einen Fehler gemeldet.",
    moveTitle: "Verschieben / aufteilen",
    moveCount: (n) => `Wie viele? (von ${n})`,
    moveTo: "Nach",
    moveHint: "Liegt dort schon dieselbe Ware mit demselben MHD, werden die Packungen zusammengelegt.",
    move: "Verschieben",
    moveDone: (n, place) => `${n} nach ${place} verschoben.`,
    moveFailed: "Verschieben fehlgeschlagen.",
    unitLabel: "Einheit",
    units: { portions: "Portionen", pieces: "Stück", slices: "Scheiben", grams: "Gramm", milliliters: "Milliliter" },
  },
  en: {
    shopListHint: "This is where the product goes when it runs out. “Default list” is the list from the settings.",
    howTitle: "How Larder works",
    howIntro: "Everything you store is an entry with contents, place and best-before date. Larder estimates the date, sorts by expiry and puts what runs out on the shopping list. There are these kinds:",
    howEnd: "Tip: just start – with ＋ New or 📥 Put the shopping away. Places and settings can be changed any time.",
    putAwayName: "Name (fruit, bread …)",
    putAwayAddName: "Add name",
    addTitle: "What do you want to add?",
    kindContainer: "Container",
    kindContainerHint: "Reusable, with a QR code or NFC tag",
    kindBag: "Bag",
    kindBagHint: "Single use, e.g. vacuum bags: gone after emptying",
    kindPack: "Pack",
    kindPackHint: "Cans, jars, pasta – with or without barcode",
    addPutAway: "Put the shopping away",
    addPutAwayHint: "Scan barcodes, a receipt or a photo – known products go to their place",
    titleBag: "Add bags",
    titlePack: "Add packs",
    kindHousehold: "Household item",
    kindHouseholdHint: "No best-before date, e.g. toilet paper, detergent, batteries",
    asHousehold: "🧻 Looks like a household item – add it as a household item",
    asLeisure: (area) => `🎉 Probably belongs to leisure / hobby – add it to “${area}”`,
    titleHousehold: "Add household items",
    kindVoucher: "Voucher",
    kindVoucherHint: "With value and expiry date – so none expires unused",
    kindLeisure: "Leisure / hobby",
    kindLeisureHint: "Goes to a place for leisure, e.g. wine, shisha tobacco, craft supplies",
    leisureArea: (name) => `Please choose the place for leisure for “${name}”.`,
    kindMedicine: "Medicine",
    kindMedicineHint: "With an expiry date, e.g. ibuprofen, nasal spray, plasters",
    titleMedicine: "Add medicines",
    expiry: "Expiry date",
    expiryOptional: "Expiry date (optional)",
    createdMedicine: (n) => (n === 1 ? "1 medicine added." : `${n} medicines added.`),
    shopList: "Shopping list",
    shopListDefault: "Default list",
    packSize: "Pieces per pack",
    stockEntries: "Entries",
    packSizeShort: "per pack",
    piece: "Unit, e.g. rolls",
    createdHousehold: (n) => (n === 1 ? "1 household item added." : `${n} household items added.`),
    stockPacks: (packs) => `${packs} ${packs === "1" ? "pack" : "packs"}`,
    area: "Place",
    compartment: "Compartment (optional)",
    compartmentHint: "e.g. drawer 2",
    placedOpen: (n) => (n === 1 ? "📍 Put away the new one" : `📍 Put away ${n} new ones`),
    placedTitle: "📍 Where does it go?",
    receiptCompare: (total, expected, diff) => `🧾 Receipt: ${total}${expected ? ` · expected about ${expected} (${diff})` : ""}`,
    placedHint: "Every product gets its own place – suggested from its group, the product or the table. Everything can be changed, nothing is merged.",
    placedName: "Name",
    placedCount: "Count",
    placedKnown: "✓ known",
    placedNew: "new",
    placedWhy: { same: "📍 where it already is", before: "📍 where it was last time", free: "📍 compartment with the most room", leisure: "📍 this brand or product is already here" },
    placedWhyGroup: (g) => `📍 like your ${g}`,
    placedWhyTable: (k) => `📍 from the table: ${k}`,
    storageKinds: { fridge: "fridge", zero: "0 °C compartment", freezer: "freezer", pantry: "pantry" },
    placedAll: (n) => (n === 1 ? "📥 Put away" : `📥 Put away all ${n}`),
    placedDone: (n) => (n === 1 ? "1 product put away." : `${n} products put away.`),
    noArea: "No place",
    content: "Contents",
    count: "Number of bags",
    quantity: "Qty",
    packs: "Count",
    bestBefore: "Best before",
    bestBeforeBag: "Best before (empty = estimate)",
    vacuum: "Vacuum sealed",
    more: "＋ Another row",
    remove: "Remove row",
    scan: "Scan barcode",
    scanFound: (name) => `Found: ${name} (Open Food Facts)`,
    scanNotFound: (code) => `Nothing found for ${code}. Please enter it by hand.`,
    create: "Add",
    cancel: "Cancel",
    done: "Done",
    needContent: "Please enter at least one content.",
    tooMany: `At most ${MAX_ITEMS} at once.`,
    failed: "Adding failed.",
    createdBag: (n) => (n === 1 ? "1 bag added." : `${n} bags added.`),
    createdPack: (n) => (n === 1 ? "1 pack added." : `${n} packs added.`),
    createdHint: "Now mark each bag: with an NFC sticker or a printed label.",
    nfc: "📡 NFC stickers",
    labels: "🖨 Labels",
    nfcTitle: (i, n) => `NFC sticker ${i} of ${n}`,
    nfcWrite: "✍ Write sticker",
    nfcScanHint: "Hold a sticker to the phone: write new stickers with the button, stickers already written are simply scanned.",
    nfcLinked: "Sticker linked.",
    nfcInUse: "This sticker already belongs to another container.",
    nfcFailed: "Linking failed.",
    next: "Next ›",
    skip: "Skip",
    nfcDone: (n) => `${n} sticker${n === 1 ? "" : "s"} linked.`,
    transferTitle: "Move into a container",
    transferInto: "Empty container",
    transferNone: "There is no empty container right now.",
    transferHint: "Contents and nutrition move into the container, the best-before date is estimated again for the opened food (at most as printed). The pack count goes down by one.",
    transfer: "Move",
    transferDone: (name, left) => `Moved into ${name}.${left ? ` ${left} left in stock.` : ""}`,
    transferFailed: "Moving failed.",
    stockTitle: "Products",
    usageLasts: (weeks, takes, months) => `lasts about ${weeks} · from ${takes} takes in ${months}`,
    usagePerWeek: (amount) => `about ${amount} per week · `,
    suggestMinAbout: (n, amount) => `Suggested: at least ${n} (about ${amount})`,
    suggestMin: (n) => `Suggested: at least ${n}`,
    priceEach: (p, est) => `${est ? "approx. " : ""}€${p} per pack${est ? " (Open Prices)" : ""}`,
    priceHistory: "Price history",
    valueOf: (v) => `value approx. €${v}`,
    stockValue: (v, n) => `Stock worth approx. €${v} (${n} products with a price)`,
    price: "€",
    againTitle: "💡 Time for … again?",
    againItem: (n) => `eaten ${n}× in the last 90 days, none left`,
    againShop: "🛒 Shopping list",
    againShopped: (c) => `${c} is on the shopping list.`,
    againDismiss: "Not now",
    lowTitle: "⏳ Running low",
    lowItem: (n, days) => `${n} left, lasts about ${days} ${days === 1 ? "day" : "days"}`,
    lowShopped: (c) => `${c} is on the shopping list.`,
    lowDismiss: "Hide for a week",
    recallTitle: "⚠️ Recall warning",
    recallIn: (list) => `In stock: ${list}`,
    recallVia: { barcode: "barcode", brand: "brand and name", name: "name" },
    recallMatched: (via) => `Matched by ${via} – please check the pack`,
    recallOpen: "Open warning",
    recallRead: "Read",
    reportTitle: (label) => `📅 ${label}`,
    codeTitle: "Barcode",
    openedMark: "🔓 opened",
    codeScan: "📷 Barcode",
    codeOldest: (place) => `Oldest first: ${place}`,
    codeNone: (name) => `${name || "This product"} is not in stock.`,
    codeAdd: "Add as a pack",
    codeLink: "🔗 Link to a product in stock",
    codeLinkTitle: "Assign barcode",
    codeLinkHint: (code) => `Which product in stock does ${code} belong to? Larder remembers the barcode, the next scan finds it.`,
    codeLinkNone: "There is no product in stock right now.",
    codeLinkSave: "Link",
    codeLinkFailed: "Linking failed.",
    codeLinked: (name) => `Barcode linked to ${name}.`,
    codeUnknown: (code) => `Nothing found for ${code}.`,
    replaceTitle: "🔁 Replace soon",
    replaceEveryOptional: "🔁 Replace every (optional)",
    replaceUnits: { weeks: "weeks", months: "months" },
    replaceEveryHint: "Water filter, vacuum bags … – Larder reminds you when it is time to replace.",
    replaceWhen: (days, date) => (days < 0 ? `overdue since ${date}` : days === 0 ? "due today" : `due ${date}`),
    replaced: "Replaced",
    replacedDone: (name) => `${name}: replaced, one piece taken.`,
    putAway: "Put away",
    putAwayHint: "Scan the bought products one after another: known ones go to their usual place as a pack, new ones go to a suggested place with \"Done\". Then one list for date and price – or later.",
    putAwayScan: "Scan",
    putAwayPhoto: "📸 Photo of the shopping",
    putAwayPhotoReading: (n) => `📸 Reading ${n} photo${n === 1 ? "" : "s"} …`,
    putAwayPhotoDone: (n, c) => `📸 ${n} products recognised${c ? `, ${c} please check` : ""}`,
    putAwayPhotoFailed: "Nothing could be recognised on the photo.",
    putAwayPhotoProblem: (status, d) =>
      d.error === "ai_admin_only"
        ? "Only administrators may use the AI here – an admin can allow it for everyone in the settings."
        : d.error === "shopping_photo_none"
          ? "Nothing could be recognised on the photo."
          : status === 413
            ? "The photo is too large."
            : d.error === "unsupported_type"
              ? `This picture format does not work (${d.type || "?"}).`
              : `The AI could not read the photo${d.message ? `: ${d.message}` : status ? ` (HTTP ${status})` : ""}.`,
    putAwayCheck: "⚠️ please check",
    putAwayCode: "Enter barcode",
    putAwayAddCode: "Add",
    putAwayAdded: "Put away",
    putAwayNow: (n) => `now ${n}`,
    putAwayDate: "Price/date",
    putAwayPrice: "Price",
    autoReorder: "🔁 Buy again by consumption",
    autoReorderHint: "Goes onto the shopping list as soon as it will not last until the next shopping trip by its consumption – before the minimum stock.",
    autoAdded: (items) => `On the shopping list: ${items}`,
    putAwayTicked: "✓ ticked off",
    codeAdded: (place) => `One pack more in ${place}. Add price and date right away:`,
    boughtAdded: (name, place) => `${name} → ${place}`,
    putAwayUnknown: (n) => (n === 1 ? "1 unknown product" : `${n} unknown products`),
    putAwayEmpty: "Nothing scanned yet.",
    putAwayDoneOne: (name, place) => `${name} → ${place}`,
    putAwayUnknownOne: (name) => `New: ${name} – place at the end`,
    putAwayUnknownAgain: (name, n) => `New: ${name} – scanned ${n}×`,
    putAwayCounter: (n) => `${n} scanned`,
    codeUsed: "Used up",
    codeUsedPiece: "−1 piece",
    codeThrown: "Thrown away",
    codeOpen: "Open",
    codeMove: "Move",
    codeNewPack: "Add a new pack",
    codeDetail: "Open the card of this pack",
    codeDetailShort: "Details",
    codeTransfer: "Into a container",
    transferNew: "New container",
    codeUsedDone: (place) => `One pack from ${place} used up.`,
    codeUsedPieceDone: (place) => `Took one piece from ${place}.`,
    codeThrownDone: (place) => `One pack from ${place} thrown away.`,
    codeDate: (d) => `best before ${d}`,
    noDate: "no best-before date",
    stockEarliest: (d) => `earliest best before ${d}`,
    boughtTitle: "🛒 Bought – add to the stock?",
    boughtAdd: "Add to stock",
    boughtDismiss: "Don't add",
    stockIntro: "Packs by product, summed over all places. With a minimum stock a product goes onto the shopping list as soon as there is less.",
    stockNoList: "For the minimum stock, choose a shopping list in the settings first.",
    stockEmpty: "No packs yet. Add them with ＋ → Pack.",
    stockMin: "At least",
    receiptStore: "Store (from the receipt)",
    storePrices: "Prices per store",
    storeCheapest: "cheapest",
    groupLabel: "📦 Belongs to",
    groupPlaceholder: "e.g. milk",
    groupHint: "A group by hand: the products stay separate, the group shows the total, has its own minimum stock and a recipe naming the group takes any of them.",
    groupMembers: (n) => `Group · ${n} ${n === 1 ? "product" : "products"}`,
    stockSearch: "🔍 Search products …",
    stockAsList: "List",
    stockAsColumns: "Columns",
    stockNoHit: "Nothing found.",
    groupOf: (g) => `📦 ${g}`,
    sizeLabel: "⚖️ Contents per piece",
    sizeHint: "What one counted pack holds (500 g, 1 l). Empty = read from the package size.",
    sizeUnits: { g: "g", ml: "ml", pcs: "pieces" },
    stepLabel: "➖ Amount per tap",
    stepHint: "This much is taken by −1 (e.g. 2 slices). Empty = one.",
    amountAbout: (a) => `≈ ${a}`,
    perUnit: { kg: "kg", l: "l", piece: "piece" },
    openedAfter: "🔓 Once opened, use within",
    openedAfterUnit: "days",
    openedAfterHint: "Printed on the pack (📷 reads it). Larder uses it instead of its own value, only for this product.",
    storageDays: "📦 Own storage time (days)",
    storagePlaces: { fridge: "Fridge", freezer: "Freezer", pantry: "Pantry" },
    storageDaysHint: "E.g. for homemade jam. Larder uses it instead of its own value, only for this product; the 0 °C compartment uses the fridge value.",
    stockLow: "too few",
    stockNone: "none left",
    stockFailed: "Saving failed.",
    receipt: "Receipt / invoice",
    receiptJoined: (n) => (n === 1 ? "1 known product put at its usual place." : `${n} known products put at their usual place.`),
    receiptBusy: "Reading the receipt …",
    receiptDone: (n) => `${n} product(s) taken from the receipt. Please check them and add the best-before dates.`,
    receiptTitle: "🧾 From the receipt / invoice",
    receiptFailed: "No receipt or invoice was recognised.",
    receiptError: "The receipt could not be read – the AI task reported an error.",
    moveTitle: "Move / split",
    moveCount: (n) => `How many? (of ${n})`,
    moveTo: "To",
    moveHint: "If the same food with the same best-before date is already there, the packs are merged.",
    move: "Move",
    moveDone: (n, place) => `${n} moved to ${place}.`,
    moveFailed: "Moving failed.",
    unitLabel: "Unit",
    units: { portions: "portions", pieces: "pieces", slices: "slices", grams: "grams", milliliters: "milliliters" },
  },
  fr: {
    shopListHint: "C'est là que le produit arrive quand il est épuisé. « Liste par défaut » est la liste des réglages.",
    howTitle: "Comment fonctionne Larder",
    howIntro: "Tout ce que tu stockes est une entrée avec contenu, lieu et date. Larder estime la date, trie par péremption et met ce qui manque sur la liste de courses. Il y a ces types :",
    howEnd: "Astuce : commence simplement – avec ＋ Ajouter ou 📥 Ranger les courses. Lieux et réglages se changent à tout moment.",
    putAwayName: "Nom (fruits, pain …)",
    putAwayAddName: "Ajouter le nom",
    addTitle: "Que voulez-vous ajouter ?",
    kindContainer: "Contenant",
    kindContainerHint: "Réutilisable, avec code QR ou tag NFC",
    kindBag: "Sachet",
    kindBagHint: "À usage unique, par ex. sachets sous vide : disparaît une fois vidé",
    kindPack: "Paquet",
    kindPackHint: "Conserves, bocaux, pâtes – avec ou sans code-barres",
    addPutAway: "Ranger les courses",
    addPutAwayHint: "Scanner les codes-barres, un ticket ou une photo – le connu va à sa place",
    titleBag: "Ajouter des sachets",
    titlePack: "Ajouter des paquets",
    kindHousehold: "Article d'entretien",
    kindHouseholdHint: "Sans date de péremption, par ex. papier toilette, lessive, piles",
    asHousehold: "🧻 On dirait un article ménager – l’ajouter comme article ménager",
    asLeisure: (area) => `🎉 Va sans doute dans plaisir / loisir – l’ajouter dans « ${area} »`,
    titleHousehold: "Ajouter des articles d'entretien",
    kindVoucher: "Bon d'achat",
    kindVoucherHint: "Avec valeur et date d'expiration – pour qu'aucun ne se perde",
    kindLeisure: "Plaisir / loisir",
    kindLeisureHint: "Va dans un lieu plaisir, par ex. vin, tabac à chicha, bricolage",
    leisureArea: (name) => `Choisis encore le lieu plaisir pour « ${name} ».`,
    kindMedicine: "Médicament",
    kindMedicineHint: "Avec date d'expiration, par ex. ibuprofène, spray nasal, pansements",
    titleMedicine: "Ajouter des médicaments",
    expiry: "Date d'expiration",
    expiryOptional: "Date d'expiration (facultatif)",
    createdMedicine: (n) => (n === 1 ? "1 médicament ajouté." : `${n} médicaments ajoutés.`),
    shopList: "Liste de courses",
    shopListDefault: "Liste par défaut",
    packSize: "Pièces par paquet",
    stockEntries: "Entrées",
    packSizeShort: "par paq.",
    piece: "Unité, par ex. rouleaux",
    createdHousehold: (n) => (n === 1 ? "1 article d'entretien ajouté." : `${n} articles d'entretien ajoutés.`),
    stockPacks: (packs) => `${packs} ${packs === "1" ? "paquet" : "paquets"}`,
    area: "Lieu",
    compartment: "Compartiment (facultatif)",
    compartmentHint: "par ex. tiroir 2",
    placedOpen: (n) => (n === 1 ? "📍 Ranger le nouveau" : `📍 Ranger ${n} nouveaux`),
    placedTitle: "📍 Où le ranger ?",
    receiptCompare: (total, expected, diff) => `🧾 Ticket : ${total}${expected ? ` · prévu env. ${expected} (${diff})` : ""}`,
    placedHint: "Chaque produit a sa propre place – suggérée par son groupe, le produit ou le tableau. Tout est modifiable, rien n'est fusionné.",
    placedName: "Nom",
    placedCount: "Nombre",
    placedKnown: "✓ connu",
    placedNew: "nouveau",
    placedWhy: { same: "📍 là où il est déjà", before: "📍 là où il était la dernière fois", free: "📍 compartiment le plus libre", leisure: "📍 cette marque ou ce produit est déjà ici" },
    placedWhyGroup: (g) => `📍 comme tes ${g}`,
    placedWhyTable: (k) => `📍 selon le tableau : ${k}`,
    storageKinds: { fridge: "réfrigérateur", zero: "compartiment 0 °C", freezer: "congélateur", pantry: "placard" },
    placedAll: (n) => (n === 1 ? "📥 Ranger" : `📥 Ranger les ${n}`),
    placedDone: (n) => (n === 1 ? "1 produit rangé." : `${n} produits rangés.`),
    noArea: "Sans lieu",
    content: "Contenu",
    count: "Nombre de sachets",
    quantity: "Qté",
    packs: "Nombre",
    bestBefore: "À consommer avant",
    bestBeforeBag: "À consommer avant (vide = estimer)",
    vacuum: "Sous vide",
    more: "＋ Une ligne de plus",
    remove: "Retirer la ligne",
    scan: "Scanner le code-barres",
    scanFound: (name) => `Trouvé : ${name} (Open Food Facts)`,
    scanNotFound: (code) => `Rien trouvé pour ${code}. Saisissez-le à la main.`,
    create: "Ajouter",
    cancel: "Annuler",
    done: "Terminé",
    needContent: "Saisissez au moins un contenu.",
    tooMany: `Au plus ${MAX_ITEMS} à la fois.`,
    failed: "L'ajout a échoué.",
    createdBag: (n) => (n === 1 ? "1 sachet ajouté." : `${n} sachets ajoutés.`),
    createdPack: (n) => (n === 1 ? "1 paquet ajouté." : `${n} paquets ajoutés.`),
    createdHint: "Marquez maintenant chaque sachet : avec un autocollant NFC ou une étiquette imprimée.",
    nfc: "📡 Autocollants NFC",
    labels: "🖨 Étiquettes",
    nfcTitle: (i, n) => `Autocollant NFC ${i} sur ${n}`,
    nfcWrite: "✍ Écrire l'autocollant",
    nfcScanHint: "Approchez un autocollant du téléphone : écrivez les nouveaux avec le bouton, ceux déjà écrits sont simplement scannés.",
    nfcLinked: "Autocollant lié.",
    nfcInUse: "Cet autocollant appartient déjà à un autre contenant.",
    nfcFailed: "La liaison a échoué.",
    next: "Suivant ›",
    skip: "Passer",
    nfcDone: (n) => `${n} autocollant${n === 1 ? "" : "s"} lié${n === 1 ? "" : "s"}.`,
    transferTitle: "Transvaser dans un contenant",
    transferInto: "Contenant vide",
    transferNone: "Aucun contenant vide pour le moment.",
    transferHint: "Contenu et valeurs nutritives passent dans le contenant, la date est réestimée pour l'aliment entamé (au plus celle imprimée). Le nombre de paquets baisse d'un.",
    transfer: "Transvaser",
    transferDone: (name, left) => `Transvasé dans ${name}.${left ? ` Encore ${left} en stock.` : ""}`,
    transferFailed: "Le transvasement a échoué.",
    stockTitle: "Produits",
    usageLasts: (weeks, takes, months) => `tient environ ${weeks} · d'après ${takes} prélèvements en ${months}`,
    usagePerWeek: (amount) => `environ ${amount} par semaine · `,
    suggestMinAbout: (n, amount) => `Suggestion : au moins ${n} (environ ${amount})`,
    suggestMin: (n) => `Suggestion : au moins ${n}`,
    priceEach: (p, est) => `${est ? "env. " : ""}${p} € par paquet${est ? " (Open Prices)" : ""}`,
    priceHistory: "Historique des prix",
    valueOf: (v) => `valeur env. ${v} €`,
    stockValue: (v, n) => `Stock d'une valeur d'env. ${v} € (${n} produits avec prix)`,
    price: "€",
    againTitle: "💡 Encore envie de … ?",
    againItem: (n) => `mangé ${n}× ces 90 derniers jours, plus rien`,
    againShop: "🛒 Liste de courses",
    againShopped: (c) => `${c} est sur la liste de courses.`,
    againDismiss: "Pas maintenant",
    lowTitle: "⏳ Bientôt épuisé",
    lowItem: (n, days) => `encore ${n}, tient environ ${days} ${days === 1 ? "jour" : "jours"}`,
    lowShopped: (c) => `${c} est sur la liste de courses.`,
    lowDismiss: "Masquer une semaine",
    recallTitle: "⚠️ Rappel de produit",
    recallIn: (list) => `En stock : ${list}`,
    recallVia: { barcode: "code-barres", brand: "marque et nom", name: "nom" },
    recallMatched: (via) => `Correspondance par ${via} – vérifiez l'emballage`,
    recallOpen: "Ouvrir l'alerte",
    recallRead: "Lu",
    reportTitle: (label) => `📅 ${label}`,
    codeTitle: "Code-barres",
    openedMark: "🔓 entamé",
    codeScan: "📷 Code-barres",
    codeOldest: (place) => `Le plus ancien d'abord : ${place}`,
    codeNone: (name) => `${name || "Ce produit"} n'est pas en stock.`,
    codeAdd: "Ajouter comme paquet",
    codeLink: "🔗 Lier à un produit en stock",
    codeLinkTitle: "Attribuer le code-barres",
    codeLinkHint: (code) => `À quel produit en stock appartient ${code} ? Larder retient le code-barres, le prochain scan le trouvera.`,
    codeLinkNone: "Aucun produit en stock pour le moment.",
    codeLinkSave: "Lier",
    codeLinkFailed: "La liaison a échoué.",
    codeLinked: (name) => `Code-barres lié à ${name}.`,
    codeUnknown: (code) => `Rien trouvé pour ${code}.`,
    replaceTitle: "🔁 À remplacer bientôt",
    replaceEveryOptional: "🔁 Remplacer tous les (facultatif)",
    replaceUnits: { weeks: "semaines", months: "mois" },
    replaceEveryHint: "Filtre à eau, sacs d'aspirateur … – Larder rappelle quand il faut remplacer.",
    replaceWhen: (days, date) => (days < 0 ? `en retard depuis le ${date}` : days === 0 ? "à faire aujourd'hui" : `à faire le ${date}`),
    replaced: "Remplacé",
    replacedDone: (name) => `${name} : remplacé, une pièce prélevée.`,
    putAway: "Ranger",
    putAwayHint: "Scannez les produits achetés l'un après l'autre : les connus vont à leur place habituelle comme paquet, les nouveaux vont à une place proposée avec « Terminé ». Ensuite une liste pour la date et le prix – ou plus tard.",
    putAwayScan: "Scanner",
    putAwayPhoto: "📸 Photo des courses",
    putAwayPhotoReading: (n) => `📸 Lecture de ${n} photo${n === 1 ? "" : "s"} …`,
    putAwayPhotoDone: (n, c) => `📸 ${n} produits reconnus${c ? `, ${c} à vérifier` : ""}`,
    putAwayPhotoFailed: "Rien n'a été reconnu sur la photo.",
    putAwayPhotoProblem: (status, d) =>
      d.error === "ai_admin_only"
        ? "Seuls les administrateurs peuvent utiliser l'IA ici – un admin peut l'ouvrir à tous dans les réglages."
        : d.error === "shopping_photo_none"
          ? "Rien n'a été reconnu sur la photo."
          : status === 413
            ? "La photo est trop grande."
            : d.error === "unsupported_type"
              ? `Ce format d'image ne marche pas (${d.type || "?"}).`
              : `L'IA n'a pas pu lire la photo${d.message ? ` : ${d.message}` : status ? ` (HTTP ${status})` : ""}.`,
    putAwayCheck: "⚠️ à vérifier",
    putAwayCode: "Saisir le code-barres",
    putAwayAddCode: "Ajouter",
    putAwayAdded: "Rangé",
    putAwayNow: (n) => `maintenant ${n}`,
    putAwayDate: "Prix/date",
    putAwayPrice: "Prix",
    autoReorder: "🔁 Racheter selon la consommation",
    autoReorderHint: "Arrive sur la liste de courses dès qu'il ne tiendra plus jusqu'aux prochaines courses selon la consommation – avant le stock minimum.",
    autoAdded: (items) => `Sur la liste de courses : ${items}`,
    putAwayTicked: "✓ coché",
    codeAdded: (place) => `Un paquet de plus dans ${place}. Ajoutez tout de suite prix et date :`,
    boughtAdded: (name, place) => `${name} → ${place}`,
    putAwayUnknown: (n) => (n === 1 ? "1 produit inconnu" : `${n} produits inconnus`),
    putAwayEmpty: "Rien scanné pour l'instant.",
    putAwayDoneOne: (name, place) => `${name} → ${place}`,
    putAwayUnknownOne: (name) => `Nouveau : ${name} – place à la fin`,
    putAwayUnknownAgain: (name, n) => `Nouveau : ${name} – scanné ${n}×`,
    putAwayCounter: (n) => `${n} scannés`,
    codeUsed: "Consommé",
    codeUsedPiece: "−1 pièce",
    codeThrown: "Jeté",
    codeOpen: "Entamer",
    codeMove: "Déplacer",
    codeNewPack: "Ajouter un nouveau paquet",
    codeDetail: "Ouvrir la fiche de ce paquet",
    codeDetailShort: "Détails",
    codeTransfer: "Dans un contenant",
    transferNew: "Nouveau contenant",
    codeUsedDone: (place) => `Un paquet de ${place} consommé.`,
    codeUsedPieceDone: (place) => `Une pièce prise dans ${place}.`,
    codeThrownDone: (place) => `Un paquet de ${place} jeté.`,
    codeDate: (d) => `à consommer avant le ${d}`,
    noDate: "sans date de péremption",
    stockEarliest: (d) => `au plus tôt le ${d}`,
    boughtTitle: "🛒 Acheté – ajouter au stock ?",
    boughtAdd: "Ajouter au stock",
    boughtDismiss: "Ne pas ajouter",
    stockIntro: "Paquets par produit, additionnés sur tous les endroits. Avec un stock minimum, un produit arrive sur la liste de courses dès qu'il y en a moins.",
    stockNoList: "Pour le stock minimum, choisissez d'abord une liste de courses dans les paramètres.",
    stockEmpty: "Pas encore de paquets. Ajoutez-les avec ＋ → Paquet.",
    stockMin: "Au moins",
    receiptStore: "Magasin (d'après le ticket)",
    storePrices: "Prix par magasin",
    storeCheapest: "le moins cher",
    groupLabel: "📦 Fait partie de",
    groupPlaceholder: "p. ex. lait",
    groupHint: "Un groupe choisi à la main : les produits restent séparés, le groupe montre le total, a son propre stock minimum et une recette qui nomme le groupe prend n'importe lequel.",
    groupMembers: (n) => `Groupe · ${n} produit${n === 1 ? "" : "s"}`,
    groupOf: (g) => `📦 ${g}`,
    amountAbout: (a) => `≈ ${a}`,
    stockSearch: "🔍 Chercher un produit …",
    stockAsList: "Liste",
    stockAsColumns: "Colonnes",
    stockNoHit: "Rien trouvé.",
    sizeLabel: "⚖️ Contenu par pièce",
    sizeHint: "Ce que contient un paquet compté (500 g, 1 l). Vide = lu sur la taille du paquet.",
    sizeUnits: { g: "g", ml: "ml", pcs: "lieux" },
    stepLabel: "➖ Quantité par clic",
    stepHint: "−1 retire autant (p. ex. 2 tranches). Vide = un.",
    perUnit: { kg: "kg", l: "l", piece: "lieu" },
    openedAfter: "🔓 Une fois entamé, à consommer dans les",
    openedAfterUnit: "jours",
    openedAfterHint: "Imprimé sur l'emballage (📷 le lit). Larder l'utilise à la place de sa propre valeur, pour ce produit seulement.",
    storageDays: "📦 Durée de conservation propre (jours)",
    storagePlaces: { fridge: "Réfrigérateur", freezer: "Congélateur", pantry: "Garde-manger" },
    storageDaysHint: "Par ex. pour une confiture maison. Larder l'utilise à la place de sa propre valeur, pour ce produit seulement ; le compartiment 0 °C utilise la valeur du réfrigérateur.",
    stockLow: "trop peu",
    stockNone: "plus rien",
    stockFailed: "L'enregistrement a échoué.",
    receipt: "Ticket / facture",
    receiptJoined: (n) => (n === 1 ? "1 produit connu rangé à sa place habituelle." : `${n} produits connus rangés à leur place habituelle.`),
    receiptBusy: "Lecture du ticket …",
    receiptDone: (n) => `${n} produit(s) repris du ticket. Vérifiez-les et ajoutez les dates de péremption.`,
    receiptTitle: "🧾 D'après le ticket / la facture",
    receiptFailed: "Aucun ticket ni facture reconnu.",
    receiptError: "Le ticket n'a pas pu être lu – la tâche IA a signalé une erreur.",
    moveTitle: "Déplacer / partager",
    moveCount: (n) => `Combien ? (sur ${n})`,
    moveTo: "Vers",
    moveHint: "Si le même aliment avec la même date s'y trouve déjà, les paquets sont regroupés.",
    move: "Déplacer",
    moveDone: (n, place) => `${n} déplacé(s) vers ${place}.`,
    moveFailed: "Le déplacement a échoué.",
    unitLabel: "Unité",
    units: { portions: "portions", pieces: "lieux", slices: "tranches", grams: "grammes", milliliters: "millilitres" },
  },
  nl: {
    shopListHint: "Hier komt het product als het op is. „Standaardlijst” is de lijst uit de instellingen.",
    howTitle: "Zo werkt Larder",
    howIntro: "Alles wat je bewaart is een item met inhoud, plek en houdbaarheidsdatum. Larder schat de datum, sorteert op houdbaarheid en zet wat op is op het boodschappenlijstje. Er zijn deze soorten:",
    howEnd: "Tip: begin gewoon – met ＋ Toevoegen of 📥 Boodschappen opbergen. Plekken en instellingen kun je altijd wijzigen.",
    putAwayName: "Naam (fruit, brood …)",
    putAwayAddName: "Naam toevoegen",
    addTitle: "Wat wil je toevoegen?",
    kindContainer: "Doos",
    kindContainerHint: "Herbruikbaar, met QR-code of NFC-tag",
    kindBag: "Zakje",
    kindBagHint: "Eenmalig, bijv. vacuümzakjes: weg na het legen",
    kindPack: "Verpakking",
    kindPackHint: "Blikken, potten, pasta – met of zonder barcode",
    addPutAway: "Boodschappen opbergen",
    addPutAwayHint: "Barcodes scannen, kassabon of foto – bekende producten gaan naar hun plek",
    titleBag: "Zakjes toevoegen",
    titlePack: "Verpakkingen toevoegen",
    kindHousehold: "Huishoudartikel",
    kindHouseholdHint: "Zonder houdbaarheidsdatum, bijv. toiletpapier, wasmiddel, batterijen",
    asHousehold: "🧻 Lijkt een huishoudelijk artikel – als huishoudelijk artikel toevoegen",
    asLeisure: (area) => `🎉 Hoort waarschijnlijk bij genot / hobby – toevoegen aan "${area}"`,
    titleHousehold: "Huishoudartikelen toevoegen",
    kindVoucher: "Tegoedbon",
    kindVoucherHint: "Met waarde en vervaldatum – zodat er geen ongebruikt verloopt",
    kindLeisure: "Genot / hobby",
    kindLeisureHint: "Gaat naar een genotplek, bijv. wijn, shishatabak, knutselspullen",
    leisureArea: (name) => `Kies nog de genotruimte voor "${name}".`,
    kindMedicine: "Medicijn",
    kindMedicineHint: "Met vervaldatum, bijv. ibuprofen, neusspray, pleisters",
    titleMedicine: "Medicijnen toevoegen",
    expiry: "Vervaldatum",
    expiryOptional: "Vervaldatum (optioneel)",
    createdMedicine: (n) => (n === 1 ? "1 medicijn toegevoegd." : `${n} medicijnen toegevoegd.`),
    shopList: "Boodschappenlijst",
    shopListDefault: "Standaardlijst",
    packSize: "Stuks per verpakking",
    stockEntries: "Items",
    packSizeShort: "per verp.",
    piece: "Eenheid, bijv. rollen",
    createdHousehold: (n) => (n === 1 ? "1 huishoudartikel toegevoegd." : `${n} huishoudartikelen toegevoegd.`),
    stockPacks: (packs) => `${packs} ${packs === "1" ? "verpakking" : "verpakkingen"}`,
    area: "Plek",
    compartment: "Vak (optioneel)",
    compartmentHint: "bijv. lade 2",
    placedOpen: (n) => (n === 1 ? "📍 Nieuwe opbergen" : `📍 ${n} nieuwe opbergen`),
    placedTitle: "📍 Waar moet het heen?",
    receiptCompare: (total, expected, diff) => `🧾 Bon: ${total}${expected ? ` · verwacht ca. ${expected} (${diff})` : ""}`,
    placedHint: "Elk product krijgt een eigen plek – voorgesteld vanuit de groep, het product of de tabel. Alles is aan te passen, niets wordt samengevoegd.",
    placedName: "Naam",
    placedCount: "Aantal",
    placedKnown: "✓ bekend",
    placedNew: "nieuw",
    placedWhy: { same: "📍 waar het al ligt", before: "📍 waar het de vorige keer lag", free: "📍 vak met de meeste ruimte", leisure: "📍 dit merk of product ligt hier al" },
    placedWhyGroup: (g) => `📍 zoals je ${g}`,
    placedWhyTable: (k) => `📍 volgens de tabel: ${k}`,
    storageKinds: { fridge: "koelkast", zero: "0 °C-vak", freezer: "vriezer", pantry: "voorraadkast" },
    placedAll: (n) => (n === 1 ? "📥 Opbergen" : `📥 Alle ${n} opbergen`),
    placedDone: (n) => (n === 1 ? "1 product opgeborgen." : `${n} producten opgeborgen.`),
    noArea: "Geen plek",
    content: "Inhoud",
    count: "Aantal zakjes",
    quantity: "Hvh",
    packs: "Aantal",
    bestBefore: "Houdbaar tot",
    bestBeforeBag: "Houdbaar tot (leeg = schatten)",
    vacuum: "Vacuüm verpakt",
    more: "＋ Nog een regel",
    remove: "Regel verwijderen",
    scan: "Barcode scannen",
    scanFound: (name) => `Gevonden: ${name} (Open Food Facts)`,
    scanNotFound: (code) => `Niets gevonden voor ${code}. Vul het met de hand in.`,
    create: "Toevoegen",
    cancel: "Annuleren",
    done: "Klaar",
    needContent: "Vul minstens één inhoud in.",
    tooMany: `Hoogstens ${MAX_ITEMS} tegelijk.`,
    failed: "Toevoegen mislukt.",
    createdBag: (n) => (n === 1 ? "1 zakje toegevoegd." : `${n} zakjes toegevoegd.`),
    createdPack: (n) => (n === 1 ? "1 verpakking toegevoegd." : `${n} verpakkingen toegevoegd.`),
    createdHint: "Markeer nu elk zakje: met een NFC-sticker of een afgedrukt etiket.",
    nfc: "📡 NFC-stickers",
    labels: "🖨 Etiketten",
    nfcTitle: (i, n) => `NFC-sticker ${i} van ${n}`,
    nfcWrite: "✍ Sticker schrijven",
    nfcScanHint: "Houd een sticker bij de telefoon: nieuwe stickers schrijf je met de knop, al beschreven stickers worden gewoon gescand.",
    nfcLinked: "Sticker gekoppeld.",
    nfcInUse: "Deze sticker hoort al bij een andere doos.",
    nfcFailed: "Koppelen mislukt.",
    next: "Volgende ›",
    skip: "Overslaan",
    nfcDone: (n) => `${n} ${n === 1 ? "sticker" : "stickers"} gekoppeld.`,
    transferTitle: "Overdoen in een doos",
    transferInto: "Lege doos",
    transferNone: "Er is nu geen lege doos.",
    transferHint: "Inhoud en voedingswaarden gaan naar de doos, de houdbaarheid wordt opnieuw geschat voor aangebroken voedsel (hoogstens zoals gedrukt). Het aantal verpakkingen gaat één omlaag.",
    transfer: "Overdoen",
    transferDone: (name, left) => `Overgedaan in ${name}.${left ? ` Nog ${left} in voorraad.` : ""}`,
    transferFailed: "Overdoen mislukt.",
    stockTitle: "Voorraad",
    usageLasts: (weeks, takes, months) => `gaat ongeveer ${weeks} mee · uit ${takes} keer pakken in ${months}`,
    usagePerWeek: (amount) => `ca. ${amount} per week · `,
    suggestMinAbout: (n, amount) => `Voorstel: minstens ${n} (ca. ${amount})`,
    suggestMin: (n) => `Voorstel: minstens ${n}`,
    priceEach: (p, est) => `${est ? "ca. " : ""}€ ${p} per verpakking${est ? " (Open Prices)" : ""}`,
    priceHistory: "Prijsverloop",
    valueOf: (v) => `waarde ca. € ${v}`,
    stockValue: (v, n) => `Voorraad ter waarde van ca. € ${v} (${n} producten met prijs)`,
    price: "€",
    againTitle: "💡 Weer eens …?",
    againItem: (n) => `${n}× gegeten in de afgelopen 90 dagen, niets meer over`,
    againShop: "🛒 Boodschappenlijst",
    againShopped: (c) => `${c} staat op de boodschappenlijst.`,
    againDismiss: "Niet nu",
    lowTitle: "⏳ Bijna op",
    lowItem: (n, days) => `nog ${n}, gaat ongeveer ${days} ${days === 1 ? "dag" : "dagen"} mee`,
    lowShopped: (c) => `${c} staat op de boodschappenlijst.`,
    lowDismiss: "Een week verbergen",
    recallTitle: "⚠️ Terugroepactie",
    recallIn: (list) => `In voorraad: ${list}`,
    recallVia: { barcode: "barcode", brand: "merk en naam", name: "naam" },
    recallMatched: (via) => `Gevonden via ${via} – controleer de verpakking`,
    recallOpen: "Waarschuwing openen",
    recallRead: "Gelezen",
    reportTitle: (label) => `📅 ${label}`,
    codeTitle: "Barcode",
    openedMark: "🔓 aangebroken",
    codeScan: "📷 Barcode",
    codeOldest: (place) => `Oudste eerst: ${place}`,
    codeNone: (name) => `${name || "Dit product"} is niet in voorraad.`,
    codeAdd: "Als verpakking toevoegen",
    codeLink: "🔗 Aan een product in voorraad koppelen",
    codeLinkTitle: "Barcode toewijzen",
    codeLinkHint: (code) => `Bij welk product in voorraad hoort ${code}? Larder onthoudt de barcode, de volgende scan vindt het.`,
    codeLinkNone: "Er is nu geen product in voorraad.",
    codeLinkSave: "Koppelen",
    codeLinkFailed: "Koppelen mislukt.",
    codeLinked: (name) => `Barcode gekoppeld aan ${name}.`,
    codeUnknown: (code) => `Niets gevonden voor ${code}.`,
    replaceTitle: "🔁 Binnenkort vervangen",
    replaceEveryOptional: "🔁 Vervangen elke (optioneel)",
    replaceUnits: { weeks: "weken", months: "maanden" },
    replaceEveryHint: "Waterfilter, stofzuigerzakken … – Larder herinnert je eraan.",
    replaceWhen: (days, date) => (days < 0 ? `te laat sinds ${date}` : days === 0 ? "vandaag aan de beurt" : `aan de beurt op ${date}`),
    replaced: "Vervangen",
    replacedDone: (name) => `${name}: vervangen, één stuk gepakt.`,
    putAway: "Opbergen",
    putAwayHint: "Scan de gekochte producten na elkaar: bekende gaan als verpakking naar hun vaste plek, nieuwe gaan met \"Klaar\" naar een voorgestelde plek. Daarna één lijst voor datum en prijs – of later.",
    putAwayScan: "Scannen",
    putAwayPhoto: "📸 Foto van de boodschappen",
    putAwayPhotoReading: (n) => `📸 ${n} foto${n === 1 ? "" : "'s"} lezen …`,
    putAwayPhotoDone: (n, c) => `📸 ${n} producten herkend${c ? `, ${c} graag controleren` : ""}`,
    putAwayPhotoFailed: "Op de foto was niets te herkennen.",
    putAwayPhotoProblem: (status, d) =>
      d.error === "ai_admin_only"
        ? "Alleen beheerders mogen de AI hier gebruiken – een beheerder kan dit in de instellingen voor iedereen openzetten."
        : d.error === "shopping_photo_none"
          ? "Op de foto was niets te herkennen."
          : status === 413
            ? "De foto is te groot."
            : d.error === "unsupported_type"
              ? `Dit beeldformaat werkt niet (${d.type || "?"}).`
              : `De AI kon de foto niet lezen${d.message ? `: ${d.message}` : status ? ` (HTTP ${status})` : ""}.`,
    putAwayCheck: "⚠️ graag controleren",
    putAwayCode: "Barcode invoeren",
    putAwayAddCode: "Toevoegen",
    putAwayAdded: "Opgeborgen",
    putAwayNow: (n) => `nu ${n}`,
    putAwayDate: "Prijs/datum",
    putAwayPrice: "Prijs",
    autoReorder: "🔁 Opnieuw kopen naar verbruik",
    autoReorderHint: "Komt op de boodschappenlijst zodra het naar verbruik niet meer tot de volgende boodschappen genoeg is – vóór de minimumvoorraad.",
    autoAdded: (items) => `Op de boodschappenlijst: ${items}`,
    putAwayTicked: "✓ afgevinkt",
    codeAdded: (place) => `Eén verpakking meer in ${place}. Vul meteen prijs en datum in:`,
    boughtAdded: (name, place) => `${name} → ${place}`,
    putAwayUnknown: (n) => (n === 1 ? "1 onbekend product" : `${n} onbekende producten`),
    putAwayEmpty: "Nog niets gescand.",
    putAwayDoneOne: (name, place) => `${name} → ${place}`,
    putAwayUnknownOne: (name) => `Nieuw: ${name} – plek aan het eind`,
    putAwayUnknownAgain: (name, n) => `Nieuw: ${name} – ${n}× gescand`,
    putAwayCounter: (n) => `${n} gescand`,
    codeUsed: "Op",
    codeUsedPiece: "−1 stuk",
    codeThrown: "Weggegooid",
    codeOpen: "Openen",
    codeMove: "Verplaatsen",
    codeNewPack: "Nieuwe verpakking toevoegen",
    codeDetail: "De kaart van deze verpakking openen",
    codeDetailShort: "Details",
    codeTransfer: "In een doos",
    transferNew: "Nieuwe doos",
    codeUsedDone: (place) => `Eén verpakking uit ${place} opgemaakt.`,
    codeUsedPieceDone: (place) => `Eén stuk uit ${place} gepakt.`,
    codeThrownDone: (place) => `Eén verpakking uit ${place} weggegooid.`,
    codeDate: (d) => `houdbaar tot ${d}`,
    noDate: "geen houdbaarheidsdatum",
    stockEarliest: (d) => `vroegst houdbaar tot ${d}`,
    boughtTitle: "🛒 Gekocht – aan de voorraad toevoegen?",
    boughtAdd: "Aan voorraad toevoegen",
    boughtDismiss: "Niet toevoegen",
    stockIntro: "Verpakkingen per product, opgeteld over alle plekken. Met een minimumvoorraad komt een product op de boodschappenlijst zodra er minder is.",
    stockNoList: "Kies voor de minimumvoorraad eerst een boodschappenlijst in de instellingen.",
    stockEmpty: "Nog geen verpakkingen. Voeg ze toe met ＋ → Verpakking.",
    stockMin: "Minstens",
    receiptStore: "Winkel (van de kassabon)",
    storePrices: "Prijzen per winkel",
    storeCheapest: "goedkoopst",
    groupLabel: "📦 Hoort bij",
    groupPlaceholder: "bijv. melk",
    groupHint: "Een groep met de hand: de producten blijven apart, de groep toont het totaal, heeft een eigen minimumvoorraad en een recept met de groepsnaam neemt elk ervan.",
    groupMembers: (n) => `Groep · ${n} product${n === 1 ? "" : "en"}`,
    groupOf: (g) => `📦 ${g}`,
    amountAbout: (a) => `≈ ${a}`,
    stockSearch: "🔍 Product zoeken …",
    stockAsList: "Lijst",
    stockAsColumns: "Kolommen",
    stockNoHit: "Niets gevonden.",
    sizeLabel: "⚖️ Inhoud per stuk",
    sizeHint: "Wat één getelde verpakking bevat (500 g, 1 l). Leeg = van de verpakkingsgrootte gelezen.",
    sizeUnits: { g: "g", ml: "ml", pcs: "stuks" },
    stepLabel: "➖ Hoeveelheid per tik",
    stepHint: "Zoveel neemt −1 (bijv. 2 sneden). Leeg = één.",
    perUnit: { kg: "kg", l: "l", piece: "stuk" },
    openedAfter: "🔓 Na openen opmaken binnen",
    openedAfterUnit: "dagen",
    openedAfterHint: "Staat op de verpakking (📷 leest het). Larder gebruikt dit in plaats van de eigen waarde, alleen voor dit product.",
    storageDays: "📦 Eigen bewaartijd (dagen)",
    storagePlaces: { fridge: "Koelkast", freezer: "Vriezer", pantry: "Voorraadkast" },
    storageDaysHint: "Bijv. voor zelfgemaakte jam. Larder gebruikt dit in plaats van de eigen waarde, alleen voor dit product; het 0 °C-vak gebruikt de koelkastwaarde.",
    stockLow: "te weinig",
    stockNone: "niets meer",
    stockFailed: "Opslaan mislukt.",
    receipt: "Kassabon / factuur",
    receiptJoined: (n) => (n === 1 ? "1 bekend product op de vaste plek gezet." : `${n} bekende producten op hun vaste plek gezet.`),
    receiptBusy: "Kassabon wordt gelezen …",
    receiptDone: (n) => `${n} product(en) van de kassabon overgenomen. Controleer ze en vul de houdbaarheidsdata aan.`,
    receiptTitle: "🧾 Van de kassabon / factuur",
    receiptFailed: "Geen kassabon of factuur herkend.",
    receiptError: "De kassabon kon niet worden gelezen – de AI-taak meldde een fout.",
    moveTitle: "Verplaatsen / splitsen",
    moveCount: (n) => `Hoeveel? (van ${n})`,
    moveTo: "Naar",
    moveHint: "Als hetzelfde voedsel met dezelfde datum er al ligt, worden de verpakkingen samengevoegd.",
    move: "Verplaatsen",
    moveDone: (n, place) => `${n} verplaatst naar ${place}.`,
    moveFailed: "Verplaatsen mislukt.",
    unitLabel: "Eenheid",
    units: { portions: "porties", pieces: "stuks", slices: "plakken", grams: "gram", milliliters: "milliliter" },
  },
};

/** Duration in words: "3 Tage", "2 Wochen", "4 Monate" (or English, French, Dutch). */
const SPAN_WORDS = {
  fr: { day: ["jour", "jours"], week: "semaines", month: ["mois", "mois"] },
  nl: { day: ["dag", "dagen"], week: "weken", month: ["maand", "maanden"] },
};

export function spanText(days, de, dative = false, lang = "") {
  const d = Math.max(0, Math.round(days));
  const words = SPAN_WORDS[String(lang || "").toLowerCase().slice(0, 2)];
  if (words && !de) {
    if (d < 14) return `${d} ${words.day[d === 1 ? 0 : 1]}`;
    if (d < 60) return `${Math.round(d / 7)} ${words.week}`;
    const mm = Math.round(d / 30);
    return `${mm} ${words.month[mm === 1 ? 0 : 1]}`;
  }
  if (d < 14) return de ? `${d} ${d === 1 ? "Tag" : dative ? "Tagen" : "Tage"}` : `${d} day${d === 1 ? "" : "s"}`;
  if (d < 60) {
    const w = Math.round(d / 7);
    return de ? `${w} Wochen` : `${w} weeks`;
  }
  const m = Math.round(d / 30);
  if (!de) return `${m} month${m === 1 ? "" : "s"}`;
  return `${m} ${m === 1 ? "Monat" : dative ? "Monaten" : "Monate"}`;
}

/** 6.11 (#255): 1500 g → "1,5 kg", 330 ml → "330 ml", 6 pcs → "6 Stück". */
export function fmtAmount(amount, unit, comma, units) {
  const n = Number(amount) || 0;
  const num = (v) => {
    const text = String(Math.round(v * 10) / 10);
    return comma ? text.replace(".", ",") : text;
  };
  if (unit === "g") return n >= 1000 ? `${num(n / 1000)} kg` : `${num(n)} g`;
  if (unit === "ml") return n >= 1000 ? `${num(n / 1000)} l` : `${num(n)} ml`;
  return `${num(n)} ${(units && units.pcs) || "pcs"}`;
}

/** Amount with two decimals, in German with a comma. */
export function money(value, de) {
  const text = Number(value).toFixed(2);
  return de ? text.replace(".", ",") : text;
}

export function itemTexts(hass) {
  return pickLang(TEXT, hass);
}

/** 6.16 (#292): pieces per pack of a product – its own setting, else a clear "5 x 21 g" on the package (2–99). */
export function piecesOfPackage(product) {
  const own = parseInt((product || {}).pack_size, 10);
  if (own > 1) return own;
  const m = /^\s*(\d{1,2})\s*[x×]\s*\d/i.exec(String((product || {}).package || ""));
  const n = m ? parseInt(m[1], 10) : 0;
  return n > 1 ? n : 0;
}

/** Convert the rows of the dialog into the entries for `larder/create_items` (one bag per "count"). */
export function buildItems(kind, rows, vacuum = true) {
  const items = [];
  for (const row of rows) {
    const content = (row.content || "").trim();
    if (!content) continue;
    const item = { content };
    const quantity = parseInt(row.quantity, 10);
    if (kind === "household") {
      // household items are counted in pieces: packs × pieces per pack
      const size = Math.max(1, parseInt(row.packSize, 10) || 1);
      item.quantity = Math.max(1, quantity || 1) * size;
      item.unit = "pieces";
      const piece = (row.piece || "").trim();
      const product = { ...(row.product || {}) };
      if (size > 1) product.pack_size = size;
      if (piece) product.piece = piece;
      if (Object.keys(product).length) item.product = product;
    } else if (kind === "pack" && parseFloat(row.packSize) > 0 && ["grams", "milliliters"].includes(row.unit)) {
      // 7.9.1: "2 × 200 g" – two packs of 200 g each (the size per piece of the product, #255)
      item.quantity = Math.max(1, quantity || 1);
      item.unit = "pieces";
      item.piece_size = { amount: Math.min(99999, Math.round(parseFloat(row.packSize) * 10) / 10), unit: row.unit === "grams" ? "g" : "ml" };
    } else if (kind === "pack" && parseInt(row.packSize, 10) > 1) {
      // 6.16 (#292): packs × pieces per pack (the server counts pieces and remembers the size)
      item.quantity = Math.max(1, quantity || 1);
      item.unit = "pieces";
      item.pack_size = Math.min(999, parseInt(row.packSize, 10));
    } else if (quantity > 0) {
      item.quantity = quantity;
      if (UNITS.includes(row.unit)) item.unit = row.unit;
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(row.date || "")) item.best_before = row.date; // household items: optional
    if (kind !== "household" && row.product) item.product = row.product;
    const price = parseFloat(String(row.price || "").replace(",", "."));
    if (price > 0) item.product = { ...(item.product || {}), price: Math.round(price * 100) / 100, price_source: row.priceSource || "own" };
    if (kind === "bag") item.vacuum = !!vacuum;
    if (row.area_id) Object.assign(item, { area_id: row.area_id, ...((row.compartment || "").trim() ? { compartment: row.compartment.trim() } : {}) }); // 7.61 (#515)
    if (row.receipt && kind === "pack") item.receipt = true; // 4.11.1: known products go to their usual place
    if (item.receipt && row.household) item.household = true; // 5.0: new ones become household items
    const copies = kind === "bag" ? Math.max(1, parseInt(row.count, 10) || 1) : 1;
    for (let i = 0; i < copies; i++) items.push({ ...item });
  }
  return items;
}

/** 7.29 (#474): what "＋" is opened with when Larder suggests a "Genuss / Hobby" area. */
export const leisurePreset = (place) => (place ? { leisure: true, area_id: place.area_id, ...(place.compartment ? { compartment: place.compartment } : {}) } : {});

export function installItems(Dashboard, { viewTexts, sideOf = (p) => scopeOfKind(p.kind), petsOn = () => false, petTexts = () => ({}), isPet = () => false, el, isAdmin, listAreas, todoLists, scopeOfKind, isLeisureArea = () => false, DOMAIN, attachCompartmentChips, knownCompartments, rememberCompartment, attachPlaceSuggestion = null, preparePhoto = async (f) => f }) {
  const proto = Dashboard.prototype;

  const fmtDate = (hass, iso) => {
    if (!iso) return "";
    const [y, m, d] = iso.split("-");
    return String((hass && hass.language) || "en").toLowerCase().startsWith("de") ? `${d}.${m}.${y}` : iso;
  };
  const placeName = (p, t) => [p.area, p.compartment].filter(Boolean).join(" · ") || t.noArea;

  /** Take a bought pack by barcode: shows all places, the one with the earliest date first. */
  proto.takeByCode = async function takeByCode(code, content = null) {
    const hass = this._hass;
    const t = itemTexts(hass);
    // 6.31 (#318): the barcode on a filter or a battery may belong to a change item or a rechargeable
    if (code && !content && this.openByCode && (await this.openByCode(code))) return;
    let res;
    try {
      // 5.0 (search): by the product name instead of a barcode
      res = await hass.callWS(content ? { type: `${DOMAIN}/stock_code`, content } : { type: `${DOMAIN}/stock_code`, code });
    } catch {
      res = null;
    }
    const form = this._form;
    const close = button("cancel", t.cancel, () => this._closeDialog());
    if (!res || !res.entries || !res.entries.length) {
      const parts = [el("h2", "", (res && res.name) || t.codeTitle)];
      const digits = String((res && res.code) || code).replace(/\D/g, "");
      const link = digits.length >= 8 ? button("", t.codeLink, () => this._linkCode(digits)) : null;
      if (link) link.dataset.role = "code-link";
      if (res && res.name) {
        parts.push(el("p", "hint", t.codeNone(res.name)));
        const memory = res.remembered || {}; // 7.31 (#483): bought again – size, kind and place of the barcode
        if (rememberedText(hass, memory)) parts.push(el("p", "hint", rememberedText(hass, memory)));
        const add = button("submit", t.codeAdd, () =>
          // 7.29 (#474): a brand or product known from "Genuss / Hobby" goes there
          this.openItemsDialog((!res.leisure && memory.kind) || (res.product_type && res.product_type !== "food" && !res.leisure ? "household" : "pack"), {
            ...(memory.area_id ? { area_id: memory.area_id, compartment: memory.compartment, leisure: isLeisureArea(memory.area_id) } : leisurePreset(res.leisure)),
            rows: [{ content: res.name, quantity: 1, product: res.product, remembered: res.remembered }],
          }),
        );
        add.dataset.role = "code-add";
        parts.push(buttonsRow(...[close, link, add].filter(Boolean)));
      } else {
        parts.push(el("p", "hint", t.codeUnknown((res && res.code) || code)), buttonsRow(...[close, link].filter(Boolean)));
      }
      form.replaceChildren(...parts);
      this._submit = null;
      this._overlay.hidden = false;
      return res;
    }
    // found: every place (opened and oldest first), each with what can be done with one pack there
    const list = el("div", "codelist");
    res.entries.forEach((entry, i) => {
      const hh = entry.kind === "household";
      const nonFood = hh || entry.kind === "medicine";
      const row = el("div", `coderow${i === 0 ? " oldest" : ""}`);
      // 5.3.1 (#145): the place itself opens the card of the pack (date, price, details)
      const text = el("button", "text");
      text.type = "button";
      text.dataset.role = "code-detail";
      text.title = t.codeDetail;
      text.addEventListener("click", () => {
        this._closeDialog();
        this.openDetail(entry.device_id);
      });
      text.append(
        el("span", "name", `${placeName(entry, t)}: ${entry.count}`),
        el("span", "sub", [entry.opened ? t.openedMark : null, entry.best_before ? t.codeDate(fmtDate(hass, entry.best_before)) : nonFood ? null : t.noDate].filter(Boolean).join(" · ")),
      );
      const take = (outcome, done) => async (ev) => {
        ev.currentTarget.disabled = true;
        await this._takeOne(entry, outcome);
        this._closeDialog();
        this.showNotice(done(placeName(entry, t)), [...this.undoAction({ deviceId: entry.device_id, content: res.name }), ...(this.whyActions(res.name, outcome, entry.device_id) || [])]); // 7.22 (#434); 7.58 (#512): undo
        if (this._view === "stock") this.loadStock();
      };
      const used = button(i === 0 ? "primary" : "", hh ? t.codeUsedPiece : t.codeUsed, take("eaten", hh ? t.codeUsedPieceDone : t.codeUsedDone));
      used.dataset.role = "code-take";
      const thrown = button("", t.codeThrown, take("thrown", t.codeThrownDone));
      thrown.dataset.role = "code-thrown";
      const actions = el("div", "codeactions");
      actions.append(used, thrown);
      if (!entry.opened) {
        const open = button("", t.codeOpen, () => this.openOpenDialog(entry.device_id));
        open.dataset.role = "code-open";
        actions.append(open);
      }
      const move = button("", t.codeMove, () => this.openMoveDialog(entry.device_id));
      move.dataset.role = "code-move";
      actions.append(move);
      // 7.15 (#404, #428): what is left, the weights and a scale
      if (this.openWeightDialog) {
        const weigh = button("", this._weightLabel ? this._weightLabel() : "⚖", () => this.openWeightDialog(entry.device_id));
        weigh.dataset.role = "code-weigh";
        actions.append(weigh);
      }
      // 5.3.1 (#146): food packs can be transferred into a container right here
      if (entry.kind === "pack") {
        const transfer = button("", t.codeTransfer, () => this.openTransferDialog(entry.device_id));
        transfer.dataset.role = "code-transfer";
        actions.append(transfer);
      }
      const detail = button("link", t.codeDetailShort, () => {
        this._closeDialog();
        this.openDetail(entry.device_id);
      });
      detail.dataset.role = "code-detail-link";
      actions.append(detail);
      row.append(text, actions);
      list.append(row);
    });
    const known = res.known;
    // the price goes into the price field (editable), the rest of the product data stays with the row
    const { price: knownPrice, ...knownProduct } = (known && known.product) || {};
    const newPackDialog = () =>
      this.openItemsDialog(known && ["household", "medicine"].includes(known.kind) ? known.kind : "pack", {
        rows: [{ content: (known && known.content) || res.name, quantity: 1, product: knownProduct, price: knownPrice }],
        area_id: known && known.area_id,
        compartment: known && known.compartment,
      });
    // 5.0 (#120): one pack more joins the pack at the usual place (like put away), then price and date
    const another = button("link", `＋ ${t.codeNewPack}`, async () => {
      if (!known || !(res.code || content)) {
        newPackDialog();
        return;
      }
      let added;
      try {
        added = await hass.callWS(res.code ? { type: `${DOMAIN}/put_away`, code: res.code } : { type: `${DOMAIN}/put_away`, content: known.content });
      } catch {
        added = null;
      }
      if (!added || added.status !== "added") {
        newPackDialog();
        return;
      }
      this._codeAdded(added);
    });
    another.dataset.role = "code-new";
    const parts = [el("h2", "", res.name), el("p", "lead", t.codeOldest(placeName(res.entries[0], t))), list, another, this.minimumButton(res.name), this._historyLink(res.name, "code-history")]; // 7.55 (#509): the minimum right here
    parts.push(buttonsRow(close));
    form.replaceChildren(...parts);
    this._submit = null;
    this._overlay.hidden = false;
    return res;
  };

  /** Barcode dialog: one pack more was put at its usual place – price and date right away, or move it. */
  proto._codeAdded = function _codeAdded(added) {
    const t = itemTexts(this._hass);
    const row = el("div", "putrow");
    const sub = el("span", "sub", `${placeName(added, t)} · ${t.putAwayNow(added.count)}`);
    const text = el("span", "text");
    text.append(el("span", "name", `${added.content} +1`), sub);
    row.append(text);
    const done = { ...added };
    // 5.1 (#124): several packs at once – one more without scanning again
    const plus = button("", "＋1", async () => {
      plus.disabled = true;
      try {
        const more = await this._hass.callWS({ type: `${DOMAIN}/put_away`, content: added.content });
        if (more && more.status === "added") {
          done.added = (done.added || 1) + 1;
          done.count = more.count;
          row.querySelector(".name").textContent = `${added.content} +${done.added}`;
          sub.textContent = [placeName(added, t), t.putAwayNow(done.count), done.details].filter(Boolean).join(" · ");
        }
      } finally {
        plus.disabled = false;
      }
    });
    plus.dataset.role = "code-added-plus";
    row.append(plus);
    const ok = button("submit", t.done, () => this._closeDialog());
    ok.dataset.role = "code-added-done";
    const move = button("", t.codeMove, () => this.openMoveDialog(done.device_id));
    move.dataset.role = "code-added-move";
    this._form.replaceChildren(el("h2", "", added.content), el("p", "lead", t.codeAdded(placeName(added, t))), row, buttonsRow(move, ok));
    this._shopDetails(done, row, () => {
      sub.textContent = [placeName(added, t), t.putAwayNow(done.count), done.details].filter(Boolean).join(" · ");
    });
    this._submit = null;
    this._overlay.hidden = false;
    if (this._view === "stock") this.loadStock();
  };

  /** Assign a barcode to a product in the stock (pack without EAN, e.g. created under another name). */
  proto._linkCode = async function _linkCode(code) {
    const hass = this._hass;
    const t = itemTexts(hass);
    let products = [];
    try {
      products = (((await hass.callWS({ type: `${DOMAIN}/stock` })) || {}).products || []).filter((p) => p.count > 0);
    } catch {
      products = [];
    }
    const select = el("select");
    select.dataset.f = "code-product";
    for (const p of products) {
      const o = el("option", "", [p.name, p.brand].filter(Boolean).join(" · "));
      o.value = p.name;
      select.append(o);
    }
    const error = el("div", "error");
    error.setAttribute("role", "alert");
    const save = button("submit", t.codeLinkSave, async () => {
      if (!select.value) return;
      try {
        await hass.callWS({ type: `${DOMAIN}/stock_code_link`, code, content: select.value });
      } catch {
        error.textContent = t.codeLinkFailed;
        return;
      }
      this.showNotice(t.codeLinked(select.value));
      this.takeByCode(code);
    });
    save.dataset.role = "code-link-save";
    save.disabled = !products.length;
    this._form.replaceChildren(
      el("h2", "", t.codeLinkTitle),
      el("p", "hint", products.length ? t.codeLinkHint(code) : t.codeLinkNone),
      select,
      error,
      buttonsRow(button("cancel", t.cancel, () => this._closeDialog()), save),
    );
    this._submit = null;
    this._overlay.hidden = false;
  };

  /** Take one pack: count −1, the last one empties the entry (as eaten). */
  proto._takeOne = async function _takeOne(entry, outcome = "eaten") {
    const hass = this._hass;
    try {
      // one pack used up or thrown away; thrown away gets its own history entry (statistics, value)
      await hass.callWS({ type: `${DOMAIN}/pack_take`, device_id: entry.device_id, outcome });
      return;
    } catch {
      /* fall back to setting the count directly */
    }
    const row = this._rows().find((r) => r.id === entry.device_id);
    if (entry.count > 1 && row && row.dev.entities.number) {
      await hass.callService("number", "set_value", { entity_id: row.dev.entities.number, value: entry.count - 1 });
      return;
    }
    try {
      await hass.callWS({ type: `${DOMAIN}/empty`, device_id: entry.device_id, outcome });
    } catch {
      if (row && row.dev.entities.button) await hass.callService("button", "press", { entity_id: row.dev.entities.button });
    }
  };

  /**
   * Unknown products, collected while putting away, shopping or scanning (5.0, #121): one button for food packs
   * and one for household items, by the product type from the product databases (beauty, product → household).
   */
  /**
   * New products after scanning or from a receipt: one button that opens the list with a place per product
   * (6.13, #272). `foodLabel` keeps the wording of the shopping mode.
   */
  proto._unknownButtons = function _unknownButtons(unknown, role, onOpen = null, foodLabel = null) {
    const t = itemTexts(this._hass);
    const add = button("primary", (foodLabel || t.placedOpen)(unknown.length), () => {
      if (onOpen) onOpen();
      this.openPlacedCreate(unknown);
    });
    add.dataset.role = role;
    return [add];
  };

  /**
   * 6.13 (#272/#273/#283): new products, each with its own kind and place. Larder suggests the place from the
   * group, the product, the last time or the shelf-life table, and household items as household items; every
   * line can be changed. One tap puts everything away (one call per kind and place), then the list to finish
   * price and date. `items`: [{name|content, code?, count?, product?, product_type?, kind?, price?}].
   */
  proto.openPlacedCreate = async function openPlacedCreate(items, { title = null, extraIds = [], store = null, receipt = false, auto = false, total = null, expected = null, values = null } = {}) {
    const hass = this._hass;
    const t = itemTexts(hass);
    const form = this._form;
    const source = items.map((u) => ({
      name: String(u.name || u.content || u.code || "").trim(),
      count: Math.max(1, parseInt(u.count, 10) || 1),
      product: { ...(u.product || {}), ...(u.code && String(u.code).length >= 8 ? { ean: String(u.code) } : {}), ...(u.price ? { price: u.price, price_source: "receipt" } : {}) },
      price: u.price || null,
      line: u.line || null,
      product_type: u.product_type || null,
      kind: u.kind || (u.household ? "household" : null),
      best_before: u.best_before || null, // 6.18 (#301): read from a GS1 2D code
      best_before_read: u.best_before_read || null, // 7.19.2: read on a photo, to compare
      read: u.read || null, // 7.21 (#445): what the AI said before a remembered correction
      corrected: !!u.corrected,
    })).filter((u) => u.name);
    let plan = [];
    try {
      plan = (await hass.callWS({ type: `${DOMAIN}/put_away_plan`, items: source.map((u) => ({ name: u.name, kind: u.kind, product_type: u.product_type, ...(u.product.brand ? { brand: String(u.product.brand).slice(0, 120) } : {}), ...(u.product.ean ? { ean: String(u.product.ean) } : {}) })) })).items || [];
    } catch {
      plan = [];
    }
    const list = el("div", "placedlist");
    const lines = [];
    source.forEach((u, i) => {
      const p = plan[i] || {};
      const row = el("div", "placedrow");
      row.dataset.role = "placed-row";
      const name = el("input");
      name.type = "text";
      name.maxLength = 120;
      name.value = p.known && p.name ? p.name : u.name; // 6.13 (#280): the name of the product in stock
      name.dataset.f = "placed-name";
      name.setAttribute("aria-label", t.placedName);
      const count = el("input");
      count.type = "number";
      count.min = "1";
      count.max = "99";
      count.inputMode = "numeric";
      count.value = String(u.count);
      count.dataset.f = "placed-count";
      count.setAttribute("aria-label", t.placedCount);
      // 6.16 (#292): pieces per pack for new products (known ones keep theirs)
      const size = el("input");
      size.type = "number";
      size.min = "1";
      size.max = "999";
      size.inputMode = "numeric";
      size.placeholder = t.packSizeShort || t.packSize; // 6.27: fits the narrow field
      size.title = t.packSize;
      size.dataset.f = "placed-size";
      size.setAttribute("aria-label", t.packSize);
      const guessed = piecesOfPackage(u.product);
      if (guessed > 1) size.value = String(guessed);
      size.hidden = !!p.known;
      const kind = el("select");
      kind.dataset.f = "placed-kind";
      const kinds = [["pack", t.kindPack, null], ["household", t.kindHousehold, "household"], ["medicine", t.kindMedicine, "medicines"]];
      for (const [value, label] of kinds.filter(([v, , f]) => !f || !this.feature || this.feature(f) || v === (p.kind || u.kind))) {
        const o = el("option", "", label);
        o.value = value;
        kind.append(o);
      }
      kind.value = p.kind || u.kind || "pack";
      const area = el("select");
      area.dataset.f = "placed-area";
      const areasFor = (scope) => listAreas(hass, this._classic.larderLabel, p.area_id || "", scope ? scopeOfKind(scope) : null);
      for (const a of areasFor(null)) {
        const o = el("option", "", a.name);
        o.value = a.id;
        area.append(o);
      }
      area.value = p.area_id || "";
      let refresh = () => {};
      // 7.23.1: "Genuss / Hobby" too
      const leisure = installLeisureKind({ el, kind, area, areas: areasFor, isLeisureArea, label: t.kindLeisure, noArea: t.noArea, original: p.known || kind.value === "medicine" ? kind.value : "pack", onChange: () => refresh() });
      const compartment = el("input");
      compartment.type = "text";
      compartment.maxLength = 60;
      compartment.placeholder = t.compartmentHint;
      compartment.value = p.compartment || "";
      compartment.dataset.f = "placed-compartment";
      const head = el("div", "placedhead");
      const times = el("label", "times", "×");
      times.prepend(count);
      head.append(name, times, size, kind);
      const place = el("div", "placedplace");
      place.append(area, compartment);
      row.append(head, place);
      refresh = attachCompartmentChips(compartment, () => knownCompartments(hass, this._classic._devices, area.value), () => {});
      if (u.line || p.known || u.corrected) {
        // 6.13 (#280): what the receipt said and what Larder recognised
        const seen = el("div", "hint", [u.line ? `🧾 ${u.line} → ${name.value}` : null, u.corrected ? this.correctedText(u.read) : null, p.known ? t.placedKnown : t.placedNew].filter(Boolean).join(" · "));
        seen.dataset.role = "placed-seen";
        row.append(seen);
      } else if (receipt) {
        const seen = el("div", "hint", t.placedNew);
        seen.dataset.role = "placed-seen";
        row.append(seen);
      }
      const why = p.reason === "group" ? t.placedWhyGroup(p.group) : p.reason === "table" ? t.placedWhyTable(t.storageKinds[p.storage] || p.storage) : t.placedWhy[p.reason] || "";
      const memory = rememberedText(hass, p.remembered);
      if (memory) {
        const hint = el("div", "hint", memory);
        hint.dataset.role = "placed-remembered";
        row.append(hint);
      }
      if (why) {
        const hint = el("div", "hint placehint", why);
        hint.dataset.role = "placed-why";
        row.append(hint);
      }
      list.append(row);
      lines.push({ u, p, name, shown: name.value, count, size, kind, leisure, area, compartment });
      const before = values && values[i]; // 7.47.1: as it was before the page was reloaded
      if (before) {
        Object.assign(name, { value: before.name });
        count.value = before.count;
        size.value = before.size;
        for (const [node, value] of [[kind, before.kind], [area, before.area]]) {
          if (node.value === value || ![...node.options].some((o) => o.value === value)) continue;
          node.value = value;
          node.dispatchEvent(new Event("change"));
        }
        compartment.value = before.compartment;
      }
    });
    const keep = () => ({
      count: lines.length,
      data: {
        items, options: { title, extraIds, store: storeInput ? storeInput.value.trim() || null : store, receipt, total, expected },
        values: lines.map((l) => ({ name: l.name.value, count: l.count.value, size: l.size.value, kind: l.kind.value, area: l.area.value, compartment: l.compartment.value })),
      },
    });
    const packSizeOf = (l) => {
      const n = parseInt(l.size.value, 10);
      return !l.size.hidden && n > 1 ? { pack_size: Math.min(999, n) } : {};
    };
    const created = [...extraIds];
    const newIds = [];
    const status = el("p", "hint");
    status.setAttribute("role", "status");
    const submit = button("submit", t.placedAll(lines.length), null, "submit");
    submit.dataset.role = "placed-all";
    // receipt: the store its prices belong to (editable)
    let storeInput = null;
    if (receipt) {
      storeInput = el("input");
      storeInput.type = "text";
      storeInput.maxLength = 60;
      storeInput.value = store || "";
      storeInput.placeholder = t.receiptStore;
      storeInput.dataset.f = "placed-store";
    }
    // 7.3 (#361): the receipt's total next to what the list was expected to cost at this shop
    let compare = null;
    if (receipt && total) {
      const fmt = (v) => new Intl.NumberFormat(hass.language || "de", { style: "currency", currency: "EUR" }).format(v);
      const exp = expected && expected.total ? Number(expected.total) : null;
      const diff = exp ? `${total - exp >= 0 ? "+" : "−"}${fmt(Math.abs(total - exp))}` : null;
      compare = el("p", "note", t.receiptCompare(fmt(total), exp ? fmt(exp) : null, diff));
      compare.dataset.role = "placed-compare";
    }
    form.replaceChildren(
      el("h2", "", title || t.placedTitle),
      ...(compare ? [compare] : []),
      el("p", "hint", t.placedHint),
      ...(storeInput ? [field(t.receiptStore, storeInput)] : []),
      list,
      status,
      buttonsRow(button("cancel", t.cancel, () => this._closeDialog()), submit),
    );
    this._submit = async () => {
      const open = lines.find((l) => l.name.value.trim() && l.leisure.missingArea());
      if (open) {
        status.textContent = t.leisureArea(open.name.value.trim());
        open.area.focus();
        return;
      }
      if (receipt) {
        // 6.13 (#280): one call – known products join their place (and the list is ticked off), new ones and
        // moved ones are created at the place of their line; the price goes to the store of the receipt
        const shopName = storeInput.value.trim() || null;
        const rows = [];
        for (const l of lines) {
          const content = l.name.value.trim();
          if (!content) continue;
          const row = { content, quantity: Math.max(1, parseInt(l.count.value, 10) || 1), unit: "pieces", product: l.u.product, kind: l.leisure.value(), ...packSizeOf(l), ...(l.p.remembered ? { remembered: true } : {}) };
          const atSuggested = l.area.value === (l.p.area_id || "") && l.compartment.value.trim() === (l.p.compartment || "");
          if (!(l.p.known && content === l.p.name && atSuggested)) {
            Object.assign(row, { area_id: l.area.value || null, compartment: l.compartment.value.trim() });
            if (l.p.known) row.moved = true;
          }
          rows.push(row);
        }
        if (!rows.length) return;
        submit.disabled = true;
        let res;
        try {
          res = await hass.callWS({ type: `${DOMAIN}/receipt_add`, items: rows, ...(shopName ? { store: shopName } : {}) });
        } catch (err) {
          status.textContent = (err && err.message) || t.failed;
          submit.disabled = false;
          return;
        }
        for (const l of lines) rememberCompartment(l.area.value || "", l.compartment.value.trim());
        // 7.21 (#445): a changed name is used for the same line of the next receipt
        const corrections = lines
          .filter((l) => l.name.value.trim() && l.name.value.trim() !== l.shown)
          .map((l) => ({ read: l.u.line || l.u.read || l.u.name, meant: l.name.value.trim(), source: "receipt" }));
        if (corrections.length) hass.callWS({ type: `${DOMAIN}/photo_learn`, corrections }).catch(() => {});
        this.clearDraft();
        const ids = [...(res.added || []), ...(res.created || [])].map((r) => r.device_id).filter(Boolean);
        if (this.showNotice) this.showNotice(t.placedDone(rows.length));
        if (this.loadBought) this.loadBought();
        if (ids.length && this.openPutAwayList) this.openPutAwayList(ids);
        else this._closeDialog();
        return;
      }
      // one call per kind and place; nothing is merged – every line stays its own product
      const groups = new Map();
      const toGroup = (l, content) => {
        const key = JSON.stringify([l.leisure.value(), l.area.value, l.compartment.value.trim()]);
        if (!groups.has(key)) groups.set(key, { kind: l.leisure.value(), area_id: l.area.value || null, compartment: l.compartment.value.trim(), items: [], lines: [] });
        groups.get(key).lines.push(l);
        groups.get(key).items.push({ content, quantity: Math.max(1, parseInt(l.count.value, 10) || 1), unit: "pieces", product: l.u.product, ...packSizeOf(l), ...(l.p.remembered ? { remembered: true } : {}), ...(l.u.best_before ? { best_before: l.u.best_before } : l.u.best_before_read && !l.leisure.isLeisure() && l.leisure.value() !== "household" ? { best_before_read: l.u.best_before_read } : {}) });
      };
      const shop = storeInput ? storeInput.value.trim() || null : null;
      const known = [];
      for (const l of lines) {
        const content = l.name.value.trim();
        if (!content || l.booked) continue; // 7.47.1: booked before the connection was lost
        // a product of the stock left at its suggested place joins it there (and ticks the list off)
        if (l.p.known && content === l.p.name && l.area.value === (l.p.area_id || "") && l.compartment.value.trim() === (l.p.compartment || "")) {
          known.push({ line: l, content, packs: Math.max(1, parseInt(l.count.value, 10) || 1), price: l.u.price, read: l.u.best_before_read });
          continue;
        }
        if (shop && l.u.price) l.u.product = { ...l.u.product, store: shop };
        toGroup(l, content);
      }
      if (!groups.size && !known.length) return;
      submit.disabled = true;
      try {
        for (const k of known) {
          const res = await hass.callWS({ type: `${DOMAIN}/put_away`, content: k.content, packs: Math.min(50, k.packs), ...(k.read ? { best_before_read: k.read } : {}) });
          if (!res || res.status !== "added") {
            // 7.47.1: known by name only (e.g. a minimum stock, nothing there) – nothing was booked, so it is made anew
            toGroup(k.line, k.content);
            continue;
          }
          k.line.booked = true;
          if (res.device_id) created.push(res.device_id);
          if (k.price) await hass.callWS({ type: `${DOMAIN}/price_set`, content: k.content, price: k.price, ...(shop ? { store: shop } : {}) });
        }
        for (const g of groups.values()) {
          const msg = { type: `${DOMAIN}/create_items`, kind: g.kind, items: g.items, area_id: g.area_id };
          if (g.compartment) msg.compartment = g.compartment;
          const res = await hass.callWS(msg);
          rememberCompartment(g.area_id || "", g.compartment);
          for (const l of g.lines) l.booked = true;
          for (const made of res.items || []) {
            if (!made.device_id) continue;
            created.push(made.device_id);
            newIds.push(made.device_id);
          }
        }
      } catch (err) {
        status.textContent = (err && err.message) || t.failed;
        submit.disabled = false;
        return;
      }
      this.clearDraft();
      if (this.showNotice) this.showNotice(t.placedDone(lines.filter((l) => l.booked).length));
      this.loadBought && this.loadBought();
      if (this._view === "stock") this.loadStock();
      // 6.18 (#297): the one list – new products there with their name and what they are
      if (created.length && this.openPutAwayList) this.openPutAwayList(created, { newIds });
      else this._closeDialog();
    };
    this._overlay.hidden = false;
    this.keepDraft("placed", list, keep);
    this.saveDraft();
    // 6.18 (#298): after scanning, new products go to their suggested place right away (details in the one list)
    if (auto) await this._submit();
  };

  proto.putAwayTitle = function putAwayTitle() {
    return itemTexts(this._hass).putAway;
  };

  /**
   * Put away after shopping (#96): scan one product after another. Known products become one more pack at
   * their usual place right away; unknown ones are collected and added together at the end.
   */
  proto.openPutAway = function openPutAway({ noScan = false, unknown = null } = {}) {
    const hass = this._hass;
    const t = itemTexts(hass);
    const state = { done: [], unknown: unknown || [], scanning: false, scanned: (unknown || []).reduce((n, u) => n + (u.count || 1), 0), readAs: new Map(), open: new Set() };
    // 7.21 (#445): put away without checking and renamed afterwards – remembered as well
    const learnName = (from, to) => {
      const read = state.readAs.get(String(from || "").toLowerCase());
      if (read && to) hass.callWS({ type: `${DOMAIN}/photo_learn`, corrections: [{ read, meant: to }] }).catch(() => {});
    };
    this._putAway = state;
    const form = this._form;
    const list = el("div", "putaway");
    const status = el("p", "hint");
    status.dataset.role = "putaway-status";
    const code = el("input");
    code.type = "text";
    code.inputMode = "numeric";
    code.dataset.f = "putaway-code";
    code.placeholder = t.putAwayCode;
    code.setAttribute("aria-label", t.putAwayCode);
    const placeOf = (r) => [r.area, r.compartment].filter(Boolean).join(" · ") || t.noArea;

    const render = () => {
      const parts = [];
      if (state.done.length) {
        parts.push(el("h3", "", t.putAwayAdded));
        for (const r of state.done) {
          const row = el("div", "putrow");
          row.dataset.id = r.device_id;
          const text = el("span", "text");
          text.append(
            el("span", "name", `${r.content} +${r.times}`),
            el("span", "sub", [placeOf(r), t.putAwayNow(r.count), r.ticked && r.ticked.length ? t.putAwayTicked : null, r.details].filter(Boolean).join(" · ")),
          );
          row.append(text);
          // 7.19.1: recognised wrongly or one too many – away without a trace, or the right name
          const each = Math.max(1, Math.round((r.pieces || r.times) / r.times));
          const drop = async (times) => {
            const was = { ...r };
            const res = await this.removePutAway({ device_id: r.device_id, content: r.content, count: each * times, ticked: times >= r.times ? r.ticked || [] : [] }, status, async () => {
              // the pack may have come back as a new entry: look it up
              const rows = (await hass.callWS({ type: `${DOMAIN}/put_away_recent` })).rows || [];
              const back = rows.find((x) => x.device_id === was.device_id) || rows.find((x) => x.content === was.content);
              state.done = state.done.filter((x) => x !== r);
              if (back) state.done.unshift({ ...was, device_id: back.device_id, count: back.count });
              state.scanned += times;
              render();
            });
            if (!res) return false;
            state.scanned = Math.max(0, state.scanned - times);
            if (times >= r.times) state.done = state.done.filter((x) => x !== r);
            else Object.assign(r, { times: r.times - times, added: r.times - times, pieces: (r.pieces || r.times) - each * times, count: res.left });
            render();
            return true;
          };
          row.append(this._rowTools(r.content, {
            less: r.times > 1 ? () => drop(1) : null,
            rename: () => this._rowRename(row, r.content, async (name) => {
              const times = r.times;
              if (!(await drop(times))) return;
              learnName(r.content, name);
              for (let i = 0; i < times; i += 1) await handle(null, name);
            }),
            remove: () => drop(r.times),
          }));
          // 5.1 (#124): one more of the same without scanning again
          const plus = button("", "＋1", () => handle(null, r.content));
          plus.dataset.role = "putaway-plus";
          row.append(plus);
          // 5.0 (#120): price and best-before date right here, like in the shopping mode
          if (!r.details) {
            const details = button("link", r.kind === "household" ? t.putAwayPrice : t.putAwayDate, () => {
              details.remove();
              this._shopDetails(r, row, render);
            });
            details.dataset.role = "putaway-details";
            row.append(details);
          }
          parts.push(row);
        }
      }
      if (state.unknown.length) {
        parts.push(el("h3", "", t.putAwayUnknown(state.unknown.length)));
        for (const u of state.unknown) {
          const row = el("div", `putrow unknown${u.check ? " check" : ""}`);
          const label = u.name || u.code;
          row.append(el("span", "text", `${label}${u.count > 1 ? ` ${u.count}×` : ""}${u.check ? ` · ${t.putAwayCheck}` : ""}`));
          const gone = (n) => {
            state.scanned = Math.max(0, state.scanned - n);
            if (n >= (u.count || 1)) state.unknown = state.unknown.filter((x) => x !== u);
            else u.count -= n;
            render();
          };
          row.append(this._rowTools(label, {
            less: u.count > 1 ? () => gone(1) : null,
            // the right name may be a product Larder knows: then it goes to its place right away
            rename: () => this._rowRename(row, label, async (name) => {
              const { count = 1 } = u;
              if (u.code) {
                Object.assign(u, { name, check: false }); // scanned: the barcode stays with it
                render();
                return;
              }
              gone(count);
              learnName(label, name);
              for (let i = 0; i < count; i += 1) await handle(null, name, u.best_before_read || null);
            }),
            remove: () => gone(u.count || 1),
          }));
          parts.push(row);
        }
        // 6.13 (#272): a place per product; then one list for price and date of everything put away
        const placed = button("primary", t.placedOpen(state.unknown.length), () => finish());
        placed.dataset.role = "putaway-new";
        parts.push(placed);
      }
      if (!parts.length) parts.push(el("p", "hint", t.putAwayEmpty));
      list.replaceChildren(...parts);
      this.saveDraft(); // a scan is no input: say so
    };

    // 6.18 (#296, #297): "Done" never drops anything – new products go to their suggested place, then the one
    // list for name, kind, date, price and place of everything just put away
    const finish = async () => {
      // 7.47.1: what was scanned just before "Done" still waits for its answer – it belongs to it
      if (state.open.size) await Promise.allSettled([...state.open]);
      const unknown = state.unknown;
      state.unknown = [];
      if (state.done.length) this.loadBought(); // bought items of these products are taken care of
      const ids = state.done.map((r) => r.device_id);
      if (unknown.length) return this.openPlacedCreate(unknown, { extraIds: ids, auto: true });
      if (ids.length && this.openPutAwayList) return this.openPutAwayList(ids);
      return this._closeDialog();
    };

    /** `packs`, `best` (date confirmed by hand), `extra` (for a new product) come from the checked photo (7.21); then null = failed. */
    const handle = (...args) => {
      const answer = book(...args);
      state.open.add(answer);
      return answer.finally(() => state.open.delete(answer));
    };
    const book = async (raw, content = null, dateRead = null, { packs = 1, best = null, extra = null } = {}) => {
      const value = String(raw || "").trim();
      if (!value && !content) return "";
      let res;
      try {
        const msg = content ? { type: `${DOMAIN}/put_away`, content } : { type: `${DOMAIN}/put_away`, code: value };
        if (dateRead) msg.best_before_read = dateRead; // 7.12 (#422), 7.19.2: read on the photo – offered to compare, not entered
        if (packs > 1) msg.packs = packs;
        if (best) msg.best_before = best;
        res = await hass.callWS(msg);
      } catch (err) {
        status.textContent = (err && err.message) || t.failed;
        return extra ? null : status.textContent;
      }
      if (!res) return "";
      let message;
      state.scanned += packs;
      if (res.status === "added") {
        const known = state.done.find((r) => r.device_id === res.device_id);
        // several packs of it: price and date then apply to all of them (added)
        const pieces = Number(res.added) || packs; // a pack can count several pieces
        if (known) Object.assign(known, res, { pieces: (known.pieces || known.times) + pieces, times: known.times + packs, added: known.times + packs, new_entry: known.new_entry || res.new_entry, details: "" });
        else state.done.unshift({ ...res, ...(packs > 1 ? { added: packs } : {}), times: packs, pieces });
        const times = known ? known.times : packs;
        message = `✓ ${t.putAwayDoneOne(res.content, placeOf(res))}${times > 1 ? ` (${times}×)` : ""}${res.date_scanned ? ` · 📅 ${res.best_before}` : ""}`;
      } else {
        const digits = res.code || value;
        const label = (extra && extra.name) || res.name || content || digits;
        const same = (u) => (u.best_before || "") === (res.best_before || "") && (digits ? u.code === digits : !u.code && (u.name || "").toLowerCase() === label.toLowerCase());
        const before = state.unknown.find(same);
        // 6.13 (#274): scanned twice = two of it (the count goes into the list at the end)
        if (before) {
          before.count = (before.count || 1) + packs;
          if (dateRead && (!before.best_before_read || dateRead < before.best_before_read)) before.best_before_read = dateRead;
        }
        else state.unknown.push({ ...res, ...(extra || {}), code: digits, name: label, count: packs });
        message = `✓ ${before ? t.putAwayUnknownAgain(label, before.count) : t.putAwayUnknownOne(label)}`;
      }
      // 6.13 (#274): visible on every device (tablets do not vibrate) – in the scanner and in the dialog
      message = `${message} · ${t.putAwayCounter(state.scanned)}`;
      status.textContent = message;
      status.classList.remove("flash");
      void status.offsetWidth; // restart the animation
      status.classList.add("flash");
      render();
      if (this._view === "stock") this.loadStock();
      return message;
    };

    const add = button("", t.putAwayAddCode, async () => {
      await handle(code.value);
      code.value = "";
      code.focus();
    });
    add.dataset.role = "putaway-add";
    code.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        add.click();
      }
    });
    const manual = el("div", "putcode");
    manual.append(code, add);
    // 6.8 (#223): fruit, bread from the bakery … – by name, no barcode needed
    const name = el("input");
    name.type = "text";
    name.maxLength = 120;
    name.dataset.f = "putaway-name";
    name.placeholder = t.putAwayName;
    name.setAttribute("aria-label", t.putAwayName);
    const addName = button("", t.putAwayAddName, async () => {
      const value = name.value.trim();
      if (!value) return;
      await handle(null, value);
      name.value = "";
      name.focus();
    });
    addName.dataset.role = "putaway-add-name";
    name.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        addName.click();
      }
    });
    const byName = el("div", "putcode");
    byName.append(name, addName);
    const parts = [el("h2", "", t.putAway), el("p", "hint", t.putAwayHint), manual, byName];
    // 7.21 (Block 107): what the AI saw waits here until it is checked
    const checker = this.createPhotoCheck({
      book: async (rows) => {
        const failed = [];
        for (const row of rows) {
          const extra = { name: row.name.trim(), ...(row.household ? { household: true } : {}) };
          let left = row.count;
          while (left > 0) {
            const packs = Math.min(50, left);
            const ok = await handle(row.code || null, row.code ? null : extra.name, row.date ? null : row.dateRead, { packs, best: row.household ? null : row.date || null, extra });
            if (ok === null) {
              row.count = left;
              failed.push(row);
              break;
            }
            left -= packs;
          }
        }
        if (failed.length) status.textContent = `${status.textContent} ${checker.texts.partly}`;
        else setTimeout(() => finish(), 0);
        return failed;
      },
      changed: () => {
        done.hidden = checker.open();
        this.saveDraft();
      },
    });
    if (this._photoCheck) this._photoCheck.free();
    this._photoCheck = checker;
    // 6.24 (#284, #285): a photo of the shopping – what the AI sees joins what was scanned
    const readPhotos = async (files) => {
      if (!files.length) return;
      status.textContent = t.putAwayPhotoReading(files.length);
      let found = 0;
      let unsure = 0;
      let problem = null;
      for (const original of files) {
        let data = null;
        let shown = null;
        try {
          // 7.6.1: the field the server reads is "file" (it was "photo": every photo failed); scaled down first
          const file = await preparePhoto(original);
          shown = file;
          const body = new FormData();
          body.append("file", file, file.name || "photo.jpg");
          const res = await hass.fetchWithAuth(`/api/${DOMAIN}/shopping_photo`, { method: "POST", body });
          data = await res.json().catch(() => null);
          if (!res.ok) {
            problem = t.putAwayPhotoProblem(res.status, data || {});
            data = null;
          }
        } catch (err) {
          problem = t.putAwayPhotoProblem(0, { message: (err && err.message) || "" });
          data = null;
        }
        if (data && data.direct === false && (data.items || []).length) {
          // 7.21 (#442): nothing is booked before it was checked (unless the household chose otherwise)
          if (this._overlay.hidden || !form.contains(checker.node)) return; // closed meanwhile
          found += data.items.length;
          unsure += data.items.filter((i) => i.check).length;
          checker.add(shown, data);
          continue;
        }
        for (const item of (data && data.items) || []) {
          found += 1;
          state.readAs.set(item.name.toLowerCase(), item.read || item.name);
          if (item.barcode && !item.check) {
            // 7.6.1: the digits of the barcode were readable – the exact product, like a scan
            for (let i = 0; i < item.count; i += 1) await handle(item.barcode, null, item.best_before || null);
            continue;
          }
          if (item.check) {
            // not sure what it is: into the list of new ones, marked – not put away on a guess
            unsure += 1;
            const same = state.unknown.find((u) => !u.code && (u.name || "").toLowerCase() === item.name.toLowerCase());
            if (same) same.count = (same.count || 1) + item.count;
            else state.unknown.push({ name: item.name, count: item.count, check: true, ...(item.household ? { household: true } : {}), ...(item.best_before ? { best_before_read: item.best_before } : {}) });
            state.scanned += item.count;
            continue;
          }
          for (let i = 0; i < item.count; i += 1) await handle(null, item.name, item.best_before || null);
        }
      }
      status.textContent = found ? `${t.putAwayPhotoDone(found, unsure)} · ${t.putAwayCounter(state.scanned)}` : problem || t.putAwayPhotoFailed;
      render();
    };
    this._putAwayPhotos = readPhotos;
    if (this.canReadReceipt && this.canReadReceipt()) {
      const file = el("input");
      file.type = "file";
      file.accept = "image/*";
      file.multiple = true;
      file.hidden = true;
      file.dataset.role = "putaway-photo-file";
      file.addEventListener("change", () => {
        const picked = [...(file.files || [])];
        file.value = "";
        readPhotos(picked);
      });
      const photo = button("", t.putAwayPhoto, () => file.click());
      photo.dataset.role = "putaway-photo";
      parts.push(photo, file);
    }
    const canScan = this._classic._hasBarcodeScanner && this._classic._hasBarcodeScanner();
    if (canScan) {
      const scan = button("primary", `📷 ${t.putAwayScan}`, () => {
        state.scanning = this._classic.scanBarcodeSeries(handle, () => (state.scanning = false));
      });
      scan.dataset.role = "putaway-scan";
      parts.splice(2, 0, scan);
    }
    const done = button("submit", t.done, () => finish());
    done.dataset.role = "putaway-done";
    form.replaceChildren(...parts, status, checker.node, list, buttonsRow(done));
    this._submit = null;
    // 7.47.1: new products (scanned or seen on a photo) are not booked yet – they survive a reload
    this.keepDraft("putaway", list, () => {
      const seen = checker.rows().map((x) => ({
        name: x.name, count: x.count, check: !x.on || x.check, ...(x.code ? { code: x.code } : {}), ...(x.household ? { household: true } : {}),
        ...(x.date ? { best_before: x.date } : {}), ...(x.dateRead ? { best_before_read: x.dateRead } : {}),
      }));
      const all = [...state.unknown, ...seen];
      return all.length ? { count: all.length, data: { unknown: all } } : null;
    }, { keepOnClose: true });
    this._overlay.hidden = false;
    render();
    // in the app the scanner opens right away
    if (canScan && !noScan) state.scanning = this._classic.scanBarcodeSeries(handle, () => (state.scanning = false));
    return handle;
  };

  /** Open the app's barcode scanner and take the scanned goods. */
  proto.scanToTake = function scanToTake() {
    this._classic.scanBarcodeRaw((code) => this.takeByCode(code));
  };

  proto.loadBought = async function loadBought() {
    const hass = this._hass;
    if (!hass || !hass.callWS) return;
    try {
      this._bought = ((await hass.callWS({ type: `${DOMAIN}/bought` })) || {}).items || [];
    } catch {
      this._bought = [];
    }
    this._sig = "";
    this._update();
  };

  /** Start page: offer ticked-off items from the shopping list that Larder set as a pack. */
  proto._boughtBox = function _boughtBox(only = null) {
    const items = (this._bought || []).filter((item) => !only || only(item));
    if (!items.length) return null;
    const hass = this._hass;
    const t = itemTexts(hass);
    const dismiss = async (item) => {
      try {
        this._bought = ((await hass.callWS({ type: `${DOMAIN}/bought_dismiss`, item_id: item.id })) || {}).items || [];
      } catch {
        this._bought = this._bought.filter((b) => b.id !== item.id);
      }
      this._sig = "";
      this._update();
    };
    const box = el("section", "stat bought");
    box.append(el("h3", "", t.boughtTitle));
    for (const item of items) {
      const row = el("div", "boughtrow");
      row.dataset.id = item.id;
      const dialog = (kind = item.kind) =>
        this.openItemsDialog(["household", "medicine"].includes(kind) ? kind : "pack", {
          rows: [{ content: item.content, quantity: item.count || 1, product: item.product || null }],
          area_id: item.area_id,
          compartment: item.compartment,
          onCreated: () => dismiss(item),
        });
      // 5.0 (#120): a known product goes straight to its usual place; the dialog only for new ones
      const add = button("primary", t.boughtAdd, async () => {
        add.disabled = true;
        let res;
        try {
          res = await hass.callWS({ type: `${DOMAIN}/bought_add`, item_id: item.id });
        } catch {
          res = null;
        }
        add.disabled = false;
        if (!res || res.status !== "added") {
          dialog(res && res.kind);
          return;
        }
        this._bought = res.items || this._bought.filter((b) => b.id !== item.id);
        this.showNotice(t.boughtAdded(res.content, placeName(res, t)));
        this._sig = "";
        this._update();
      });
      add.dataset.role = "bought-add";
      const drop = button("", "✕", () => dismiss(item));
      drop.dataset.role = "bought-dismiss";
      drop.setAttribute("aria-label", t.boughtDismiss);
      drop.title = t.boughtDismiss;
      row.append(el("span", "name", item.summary || item.content), add, drop);
      box.append(row);
    }
    return box;
  };

  proto.loadCookAgain = async function loadCookAgain() {
    const hass = this._hass;
    if (!hass || !hass.callWS) return;
    try {
      this._again = await hass.callWS({ type: `${DOMAIN}/cook_again` });
    } catch {
      this._again = null;
    }
    this._sig = "";
    this._update();
  };

  /** Start page: eaten often, not there right now → onto the shopping list or hide for 30 days. */
  proto._againBox = function _againBox() {
    const data = this._again;
    if (!data || !data.items || !data.items.length) return null;
    const hass = this._hass;
    const t = itemTexts(hass);
    const box = el("section", "stat again");
    box.append(el("h3", "", t.againTitle));
    for (const item of data.items) {
      const row = el("div", "boughtrow");
      const text = el("span", "name");
      text.append(el("span", "", item.content), el("span", "sub", t.againItem(item.count)));
      row.append(text);
      const act = async (action) => {
        try {
          const res = await hass.callWS({ type: `${DOMAIN}/cook_again_action`, content: item.content, action });
          this._again = { ...this._again, items: res.items || [] };
          if (action === "shop") this.showNotice(t.againShopped(item.content));
        } catch {
          /* stays as it is */
        }
        this._sig = "";
        this._update();
      };
      if (data.shopping_list) {
        const shop = button("primary", t.againShop, () => act("shop"));
        shop.dataset.role = "again-shop";
        row.append(shop);
      }
      const drop = button("", "✕", () => act("dismiss"));
      drop.dataset.role = "again-dismiss";
      drop.setAttribute("aria-label", t.againDismiss);
      drop.title = t.againDismiss;
      row.append(drop);
      box.append(row);
    }
    return box;
  };

  proto.loadRunningLow = async function loadRunningLow() {
    const hass = this._hass;
    if (!hass || !hass.callWS) return;
    try {
      this._low = await hass.callWS({ type: `${DOMAIN}/running_low` });
    } catch {
      this._low = null;
    }
    this._sig = "";
    this._update();
  };

  /** Start page: products with a minimum stock that will run out soon according to the forecast. */
  proto.loadReplaceDue = async function loadReplaceDue() {
    const hass = this._hass;
    if (!hass || !hass.callWS) return;
    try {
      this._replaceDue = ((await hass.callWS({ type: `${DOMAIN}/replace_due` })) || {}).items || [];
    } catch {
      this._replaceDue = [];
    }
    this._sig = "";
    this._update();
  };

  /** Start page (household): consumables to replace within a week (water filter, vacuum bags …). */
  proto._replaceBox = function _replaceBox() {
    const items = this._replaceDue || [];
    if (!items.length) return null;
    const hass = this._hass;
    const t = itemTexts(hass);
    const box = el("section", "stat replace");
    box.dataset.role = "replace-due";
    box.append(el("h3", "", t.replaceTitle));
    for (const item of items) {
      const row = el("div", "boughtrow");
      const text = el("span", "name");
      text.append(el("span", "", item.name), el("span", "sub", t.replaceWhen(item.days, fmtDate(hass, item.due))));
      const done = button("primary", t.replaced, async () => {
        done.disabled = true;
        try {
          const res = await hass.callWS({ type: `${DOMAIN}/replaced`, content: item.name });
          this._replaceDue = res.due || [];
          this.showNotice(t.replacedDone(item.name));
        } catch {
          done.disabled = false;
        }
        this._sig = "";
        this._update();
      });
      done.dataset.role = "replace-done";
      row.append(text, done);
      box.append(row);
    }
    return box;
  };

  proto._lowBox = function _lowBox(only = null) {
    const data = this._low && { ...this._low, items: (this._low.items || []).filter((item) => !only || only(item)) };
    if (!data || !data.items || !data.items.length) return null;
    const hass = this._hass;
    const t = itemTexts(hass);
    const box = el("section", "stat low");
    box.append(el("h3", "", t.lowTitle));
    for (const item of data.items) {
      const row = el("div", "boughtrow");
      row.dataset.key = item.key;
      const text = el("span", "name");
      text.append(el("span", "", item.name), el("span", "sub", t.lowItem(item.count, item.lasts_days)));
      row.append(text);
      const act = async (action) => {
        try {
          const res = await hass.callWS({ type: `${DOMAIN}/running_low_action`, content: item.name, action });
          this._low = { ...this._low, items: res.items || [] };
          if (action === "shop") this.showNotice(t.lowShopped(item.name));
        } catch {
          /* stays as it is */
        }
        this._sig = "";
        this._update();
      };
      if (data.shopping_list) {
        const shop = button("primary", t.againShop, () => act("shop"));
        shop.dataset.role = "low-shop";
        row.append(shop);
      }
      const drop = button("", "✕", () => act("dismiss"));
      drop.dataset.role = "low-dismiss";
      drop.setAttribute("aria-label", t.lowDismiss);
      drop.title = t.lowDismiss;
      row.append(drop);
      box.append(row);
    }
    return box;
  };

  proto.loadRecalls = async function loadRecalls() {
    const hass = this._hass;
    if (!hass || !hass.callWS) return;
    try {
      this._recalls = ((await hass.callWS({ type: `${DOMAIN}/recalls` })) || {}).items || [];
    } catch {
      this._recalls = [];
    }
    this._sig = "";
    this._update();
  };

  /** Start page: recall warnings with matches in the stock, until "Read". */
  proto._recallBox = function _recallBox() {
    const items = this._recalls || [];
    if (!items.length) return null;
    const hass = this._hass;
    const t = itemTexts(hass);
    const de = String(hass.language || "en").toLowerCase().startsWith("de");
    const box = el("section", "stat recall");
    box.setAttribute("role", "alert");
    box.append(el("h3", "", t.recallTitle));
    for (const w of items) {
      const card = el("div", "recallitem");
      card.dataset.id = w.id;
      const date = w.date ? (de ? w.date.split("-").reverse().join(".") : w.date) : "";
      card.append(el("div", "title", w.title));
      if (w.reason) card.append(el("div", "sub", w.reason));
      const places = w.items.map((i) => [i.content, [i.area, i.compartment].filter(Boolean).join(" · ")].filter(Boolean).join(" – "));
      card.append(el("div", "sub in", t.recallIn([...new Set(places)].join("; "))));
      const via = [...new Set(w.items.map((i) => t.recallVia[i.via] || i.via))].join(", ");
      card.append(el("div", "sub via", `${t.recallMatched(via)}${date ? ` · ${date}` : ""}`));
      const actions = el("div", "actions");
      const open = el("a", "link", t.recallOpen);
      open.href = w.link;
      open.target = "_blank";
      open.rel = "noopener noreferrer";
      open.dataset.role = "recall-open";
      const read = button("primary", t.recallRead, async () => {
        try {
          this._recalls = ((await hass.callWS({ type: `${DOMAIN}/recall_read`, recall_id: w.id })) || {}).items || [];
        } catch {
          this._recalls = this._recalls.filter((r) => r.id !== w.id);
        }
        this._sig = "";
        this._update();
      });
      read.dataset.role = "recall-read";
      actions.append(open, read);
      card.append(actions);
      box.append(card);
    }
    return box;
  };

  proto.loadReport = async function loadReport() {
    const hass = this._hass;
    if (!hass || !hass.callWS) return;
    try {
      const res = await hass.callWS({ type: "call_service", domain: DOMAIN, service: "get_monthly_report", service_data: {}, return_response: true });
      this._report = (res && res.response) || null;
    } catch {
      this._report = null;
    }
    this._sig = "";
    this._update();
  };

  /** Statistics: report of the previous month (as the blueprint "Monthly report" sends it). */
  proto._reportBox = function _reportBox() {
    const r = this._report;
    if (!r || r.empty || !r.label) return null;
    const t = itemTexts(this._hass);
    const box = el("section", "stat report");
    box.append(el("h3", "", t.reportTitle(r.label)));
    for (const line of String(r.summary || "").split("\n")) box.append(el("p", "line", line));
    return box;
  };

  /**
   * The own values of exactly one product (5.7/5.8): "use within … after opening" and the own storage time.
   * In the product view – also for things only in containers (e.g. homemade jam).
   */
  proto._ownValues = function _ownValues(p, onChanged) {
    const hass = this._hass;
    const t = itemTexts(hass);
    const out = [];
    // 5.7 (#154): "use within … after opening" of exactly this product (by hand or 📷 from the pack)
    const after = el("input");
    after.type = "number";
    after.min = "0";
    after.max = "1095";
    after.inputMode = "numeric";
    after.placeholder = "–";
    after.dataset.role = "opened-after";
    after.value = p.opened_after ? String(p.opened_after) : "";
    let fromLabel = false;
    after.addEventListener("input", () => (fromLabel = false)); // typed by hand
    after.addEventListener("change", async () => {
      const days = Math.max(0, Math.min(1095, parseInt(after.value, 10) || 0));
      try {
        const res = await hass.callWS({ type: `${DOMAIN}/opened_after`, content: p.name, days: days || null, source: fromLabel ? "label" : "manual" });
        fromLabel = false;
        onChanged(res);
      } catch {
        this.showNotice(t.stockFailed);
      }
    });
    const wrap = el("label", "stockmin openedafter", t.openedAfter);
    wrap.append(after, el("span", "", t.openedAfterUnit));
    const photo = this._datePhotoButton ? this._datePhotoButton(after, null, "opened") : null;
    if (photo) {
      photo.querySelector("button").addEventListener("click", () => (fromLabel = true));
      wrap.append(photo);
    }
    out.push(wrap, el("p", "hint", t.openedAfterHint));
    // 5.8 (#158): own storage time of exactly this product per place kind (e.g. homemade jam)
    const own = el("div", "ownstorage");
    own.dataset.role = "storage-days";
    own.append(el("span", "", t.storageDays));
    for (const place of ["fridge", "freezer", "pantry"]) {
      const field = el("input");
      field.type = "number";
      field.min = "0";
      field.max = "3650";
      field.inputMode = "numeric";
      field.placeholder = "–";
      field.dataset.place = place;
      field.value = p.storage_days && p.storage_days[place] ? String(p.storage_days[place]) : "";
      field.addEventListener("change", async () => {
        const days = Math.max(0, Math.min(3650, parseInt(field.value, 10) || 0));
        try {
          const res = await hass.callWS({ type: `${DOMAIN}/storage_days`, content: p.name, [place]: days || null });
          onChanged(res);
        } catch {
          this.showNotice(t.stockFailed);
        }
      });
      const label = el("label", "stockmin", t.storagePlaces[place]);
      label.append(field);
      own.append(label);
    }
    out.push(own, el("p", "hint", t.storageDaysHint));
    return out;
  };

  /** 6.11 (Block 60): group (administrators), contents per piece and amount per tap of one product. */
  proto._unitSettings = function _unitSettings(p, onChanged) {
    const hass = this._hass;
    const t = itemTexts(hass);
    const out = [];
    const send = async (msg) => {
      try {
        onChanged(await hass.callWS({ ...msg, content: p.name }));
      } catch {
        this.showNotice(t.stockFailed);
      }
    };
    if (isAdmin(hass)) {
      const group = el("input");
      group.type = "text";
      group.maxLength = 80;
      group.placeholder = t.groupPlaceholder;
      group.value = p.group || "";
      group.dataset.role = "product-group";
      const known = [...new Set(((this._stock && this._stock.groups) || []).map((g) => g.name))];
      if (known.length) {
        const list = el("datalist");
        list.id = `larder-groups-${Math.random().toString(36).slice(2, 8)}`;
        for (const name of known) {
          const o = el("option");
          o.value = name;
          list.append(o);
        }
        group.setAttribute("list", list.id);
        out.push(list);
      }
      group.addEventListener("change", () => send({ type: `${DOMAIN}/product_group`, group: group.value.trim() || null }));
      const wrap = el("label", "stockmin productgroup", t.groupLabel);
      wrap.append(group);
      out.push(wrap, el("p", "hint", t.groupHint));
    }
    const amount = el("input");
    amount.type = "number";
    amount.min = "0";
    amount.step = "any";
    amount.inputMode = "decimal";
    amount.dataset.role = "product-size";
    const own = p.size && p.size.source === "own";
    amount.value = own ? String(p.size.amount) : "";
    amount.placeholder = p.size && !own ? String(p.size.amount) : "–";
    const unit = el("select");
    unit.dataset.role = "product-size-unit";
    for (const u of ["g", "ml", "pcs"]) {
      const o = el("option", "", t.sizeUnits[u]);
      o.value = u;
      unit.append(o);
    }
    unit.value = (p.size && p.size.unit) || "g";
    const sendSize = () => {
      const value = parseFloat(String(amount.value).replace(",", "."));
      send({ type: `${DOMAIN}/product_size`, amount: value > 0 ? value : null, unit: value > 0 ? unit.value : null });
    };
    amount.addEventListener("change", sendSize);
    unit.addEventListener("change", () => amount.value && sendSize());
    const sizeWrap = el("label", "stockmin productsize", t.sizeLabel);
    sizeWrap.append(amount, unit);
    out.push(sizeWrap, el("p", "hint", t.sizeHint));
    const step = el("input");
    step.type = "number";
    step.min = "0";
    step.step = "any";
    step.inputMode = "decimal";
    step.placeholder = "1";
    step.dataset.role = "take-step";
    step.value = p.step ? String(p.step) : "";
    step.addEventListener("change", () => {
      const value = parseFloat(String(step.value).replace(",", "."));
      send({ type: `${DOMAIN}/take_step`, step: value > 0 ? value : null });
    });
    const stepWrap = el("label", "stockmin takestep", t.stepLabel);
    stepWrap.append(step);
    out.push(stepWrap, el("p", "hint", t.stepHint));
    // 7.15 (#404, #405): minimum by amount and own spoon / piece weights
    if (this._minAmountSetting) out.push(...this._minAmountSetting(p, () => onChanged(null)));
    if (this._conversionSettings && (!p.kind || p.kind === "pack")) out.push(...this._conversionSettings(p, () => onChanged(null)));
    return out;
  };

  /** One group of the stock view (6.11 #254, 6.12 #271): total and its own minimum stock; the members follow below it. */
  proto._groupRow = function _groupRow(g, shown) {
    const hass = this._hass;
    const t = itemTexts(hass);
    const item = el("div", `stockitem stockgroup${g.low ? " low" : ""}`);
    item.dataset.group = g.key;
    const head = el("div", "stockhead");
    head.append(el("span", "name", `📦 ${g.name}`), el("span", "count", String(g.count)));
    if (g.low) head.append(el("span", "badge expired", g.count ? t.stockLow : t.stockNone));
    const min = el("input");
    min.type = "number";
    min.min = "0";
    min.max = "999";
    min.inputMode = "numeric";
    min.placeholder = "–";
    min.value = g.min ? String(g.min) : "";
    min.dataset.role = "group-min";
    min.setAttribute("aria-label", `${t.stockMin} (${g.name})`);
    min.addEventListener("change", async () => {
      const value = Math.max(0, Math.min(999, parseInt(min.value, 10) || 0));
      try {
        const res = await hass.callWS({ type: `${DOMAIN}/group_min`, group: g.name, min: value });
        this._stock = { ...this._stock, ...res };
        this._sig = "";
        this._update();
      } catch {
        this.showNotice(t.stockFailed);
      }
    });
    const minWrap = el("label", "stockmin", t.stockMin);
    minWrap.append(min);
    const fill = this.fillWrap(g, async (value) => { // 7.59 (#513)
      try {
        this._stock = { ...this._stock, ...(await hass.callWS({ type: `${DOMAIN}/group_min`, group: g.name, min: g.min, fill: value })) };
        this._sig = "";
        this._update();
      } catch {
        this.showNotice(t.stockFailed);
      }
    });
    head.append(minWrap, ...(fill ? [fill] : []));
    item.append(head, el("div", "sub", t.groupMembers(shown)));
    return item;
  };

  /**
   * 6.12 (#270/#271): the stock list – groups sorted in by their name with their members right below,
   * filtered by the search (name, brand, group; a hit on a member shows its group too).
   */
  proto._stockList = function _stockList(products, groups, query, onChanged) {
    const t = itemTexts(this._hass);
    const q = String(query || "").trim().toLocaleLowerCase();
    const hit = (text) => !q || String(text || "").toLocaleLowerCase().includes(q);
    const known = (p) => hit(p.name) || hit(p.brand) || !!this.fieldHit(p.name, q); // 7.38 (#267): own fields too
    const groupOf = new Map();
    for (const g of groups || []) for (const m of g.members) groupOf.set(m.name, g);
    const entries = [];
    const members = new Map();
    for (const p of products) {
      const g = p.group ? groupOf.get(p.name) : null;
      if (g) {
        if (!members.has(g.key)) members.set(g.key, []);
        members.get(g.key).push(p);
      } else if (known(p)) entries.push({ name: p.name, p });
    }
    for (const g of groups || []) {
      const all = members.get(g.key) || [];
      if (!all.length && !(g.min > 0 && this._opts.scope === "food")) continue;
      const shown = hit(g.name) ? all : all.filter(known);
      if (!shown.length && !hit(g.name)) continue;
      shown.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
      entries.push({ name: g.name, g, members: shown, total: all.length });
    }
    entries.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
    // 6.14.1: on wide screens optionally in columns; a group keeps its members together in a box of its own
    const list = el("div", `stocklist${this._opts.stockColumns ? " columns" : ""}`);
    for (const e of entries) {
      if (e.p) {
        list.append(this._stockItem(e.p, onChanged));
        continue;
      }
      const box = el("div", "stockgroupbox");
      box.dataset.group = e.g.key;
      const members = el("div", "groupmembers");
      for (const p of e.members) {
        const item = this._stockItem({ ...p, group: null }, onChanged); // the group is right above it
        item.classList.add("member");
        members.append(item);
      }
      box.append(this._groupRow(e.g, e.total), members);
      list.append(box);
    }
    if (!entries.length && q) list.append(el("p", "note", t.stockNoHit));
    return list;
  };

  /** One product of the stock (stock view and, since 5.5, the product view). `onChanged(res)` after a change. */
  proto._stockItem = function _stockItem(p, onChanged, inProduct = false) {
    const hass = this._hass;
    const t = itemTexts(hass);
    const hh = p.kind === "household";
    const packs = String(p.packs ?? "").replace(".", String(hass.language || "").toLowerCase().startsWith("de") ? "," : ".");
    const item = el("section", `stockitem${p.low ? " low" : ""}`);
    item.dataset.key = p.key;
    const head = el("div", "stockhead");
    const name = inProduct ? el("span", "name", p.name) : button("name link", p.name, () => this.openProduct(p.name));
    if (!inProduct) name.dataset.role = "stock-product";
    const thumb = !inProduct && this._thumb ? this._thumb(p.image) : null; // 6.24 (#309)
    const tick = !inProduct && this.stockTick ? this.stockTick(p) : null; // 7.20 (#451)
    if (tick) head.append(tick);
    if (thumb) head.append(thumb);
    head.append(name, el("span", "count", hh && p.piece ? `${p.count} ${p.piece}` : String(p.count)));
    if (p.low) head.append(el("span", "badge expired", p.count ? t.stockLow : t.stockNone));
    const min = el("input");
    min.type = "number";
    min.min = "0";
    min.max = "999";
    min.inputMode = "numeric";
    min.dataset.role = "stock-min";
    min.value = p.min ? String(p.min) : "";
    min.placeholder = "–";
    min.setAttribute("aria-label", `${t.stockMin} (${p.name})`);
    min.addEventListener("change", async () => {
      const value = Math.max(0, Math.min(999, parseInt(min.value, 10) || 0));
      try {
        const res = await hass.callWS({ type: `${DOMAIN}/stock_min`, content: p.name, min: value });
        onChanged(res);
      } catch {
        this.showNotice(t.stockFailed);
      }
    });
    const minWrap = el("label", "stockmin", t.stockMin);
    minWrap.append(min);
    const fill = this.fillWrap(p, async (value) => { // 7.59 (#513)
      try {
        onChanged(await hass.callWS({ type: `${DOMAIN}/stock_min`, content: p.name, min: p.min, fill: value }));
      } catch {
        this.showNotice(t.stockFailed);
      }
    });
    head.append(minWrap, ...(fill ? [fill] : []));
    item.append(head);
    const de = String(hass.language || "").toLowerCase().startsWith("de");
    const comma = /^(de|fr|nl)/.test(String(hass.language || "").toLowerCase());
    const own = p.list && (hass.states || {})[p.list];
    const listName = own ? `🛒 ${(own.attributes && own.attributes.friendly_name) || p.list}` : null;
    // 6.11 (Block 60): group and total amount (count × contents per piece)
    // 7.15 (#404): an opened pack counts with what is left; the minimum by amount next to it
    const amountUnit = p.size && p.size.unit !== "pcs" ? p.size.unit : !p.size && p.amount ? "g" : null;
    const total = amountUnit && p.amount ? t.amountAbout(fmtAmount(p.amount, amountUnit, comma, t.sizeUnits)) : null;
    const sub = [p.group ? t.groupOf(p.group) : null, p.pack_size > 1 ? t.stockPacks(packs) : null, total, p.brand, p.package, listName, p.earliest ? t.stockEarliest(fmtDate(hass, p.earliest)) : null].filter(Boolean).join(" · ");
    if (sub) item.append(el("div", "sub", sub));
    const ownFields = !inProduct && this.fieldsLine(p.name); // 7.38 (#267); the product view has them to edit
    if (ownFields) item.append(ownFields);
    if (p.usage) {
      const line = el("div", "usage", `${p.usage.amount_per_week ? t.usagePerWeek(fmtAmount(p.usage.amount_per_week, p.usage.amount_unit, comma, t.sizeUnits)) : ""}${t.usageLasts(spanText(p.usage.lasts_days, de, false, hass.language), p.usage.takes, spanText(p.usage.days, de, true, hass.language))}`);
      line.dataset.role = "stock-usage";
      item.append(line);
    }
    if (p.suggested_min && p.suggested_min !== p.min) {
      const suggest = button("link", p.suggested_min_amount ? t.suggestMinAbout(p.suggested_min, fmtAmount(p.suggested_min_amount, p.usage.amount_unit, comma, t.sizeUnits)) : t.suggestMin(p.suggested_min), async () => {
        min.value = String(p.suggested_min);
        min.dispatchEvent(new Event("change"));
      });
      suggest.dataset.role = "stock-suggest";
      item.append(suggest);
    }
    // 5.2 (#128): onto the list by consumption, before the minimum stock is reached
    const auto = el("label", "check stockauto");
    const autoBox = el("input");
    autoBox.type = "checkbox";
    autoBox.checked = !!p.auto;
    autoBox.dataset.role = "stock-auto";
    autoBox.addEventListener("change", async () => {
      try {
        const res = await hass.callWS({ type: `${DOMAIN}/auto_reorder`, content: p.name, enabled: autoBox.checked });
        if (res.added && res.added.length) this.showNotice(t.autoAdded(res.added.join(", ")));
        onChanged(res);
      } catch {
        autoBox.checked = !autoBox.checked;
        this.showNotice(t.stockFailed);
      }
    });
    auto.append(autoBox, el("span", "", t.autoReorder));
    auto.title = t.autoReorderHint;
    item.append(this.toListButton(p), auto); // 7.54 (#508)
    if (p.price) {
      const parts = [t.priceEach(money(p.price.price, comma), p.price.source === "openprices")];
      if (p.unit_price) parts.push(`${money(p.unit_price.price, comma)} €/${t.perUnit[p.unit_price.per]}`); // 6.11 (#256)
      if (p.value) parts.push(t.valueOf(money(p.value, comma)));
      item.append(el("div", "sub price", parts.join(" · ")));
    }
    if (p.store_prices && p.store_prices.length) {
      // 5.9 (#139): last price per store, cheapest first
      const de = String(hass.language || "").toLowerCase().startsWith("de");
    const comma = /^(de|fr|nl)/.test(String(hass.language || "").toLowerCase());
      const per = (r) => (r.unit_price ? ` = ${money(r.unit_price.price, comma)} €/${t.perUnit[r.unit_price.per]}` : ""); // 6.11 (#256)
      const parts = p.store_prices.map((r, i) => `${r.store} ${money(r.price, comma)}${per(r)}${i === 0 && p.store_prices.length > 1 ? ` (${t.storeCheapest})` : ""}`);
      const line = el("div", "sub storeprices", `🏪 ${t.storePrices}: ${parts.join(" · ")}`);
      line.dataset.role = "stock-store-prices";
      item.append(line);
    }
    if (p.price_history && p.price_history.length > 1) {
      // 4.11: own prices over time, e.g. 1,79 € → 1,99 € → 2,49 €
      const line = el("div", "sub pricehistory", `${t.priceHistory}: ${p.price_history.map((h) => `${money(h.price, comma)}${h.store ? ` (${h.store})` : ""}`).join(" → ")}`);
      line.dataset.role = "stock-price-history";
      item.append(line);
    }
    if (inProduct && this._priceEditor) item.append(this._priceEditor(p, onChanged)); // 6.1 (#170): price editable here
    const rare = []; // 7.63 (#517): folded, at the end
    if (inProduct && this._tableRowButton && scopeOfKind(p.kind) === "food") rare.push(this._tableRowButton(p.name, () => onChanged({}))); // 6.3 (#174)
    if (inProduct && scopeOfKind(p.kind) === "food") rare.push(...this._ownValues(p, onChanged));
    if (inProduct) rare.push(...this._unitSettings(p, onChanged)); // 6.11 (Block 60)
    const pet = inProduct && this.petToggle ? this.petToggle(p) : null; // 7.24 (#103)
    if (pet) item.append(pet);
    const petFood = inProduct && this.petFoodSection ? this.petFoodSection(p) : null; // 7.42 (#496)
    if (petFood) item.append(petFood);
    if (!inProduct) item.append(this._historyLink(p.name, "stock-history"));
    const places = el("div", "places");
    for (const place of p.places) {
      const date = (place.best_before ? ` · ${fmtDate(hass, place.best_before)}` : "") + (place.opened ? " · 🔓" : "");
      const chip = el("button", "place", `${[place.area, place.compartment].filter(Boolean).join(" · ") || "–"}: ${place.count}${date}`);
      chip.type = "button";
      chip.dataset.id = place.device_id;
      chip.addEventListener("click", () => {
        if (inProduct) this._closeDialog();
        this.openDetail(place.device_id);
      });
      if (inProduct) {
        // 5.5 (#142): −1 right in the product view
        const row = el("div", "placerow");
        const take = button("take", `−${String(p.step || 1).replace(".", comma ? "," : ".")}`, async () => {
          take.disabled = true;
          try {
            await hass.callWS({ type: `${DOMAIN}/pack_take`, device_id: place.device_id, outcome: "eaten" });
            onChanged(null);
          } catch {
            take.disabled = false;
            this.showNotice(t.stockFailed);
          }
        });
        take.dataset.role = "product-take";
        take.dataset.id = place.device_id;
        row.append(chip, take);
        places.append(row);
      } else places.append(chip);
    }
    if (p.places.length) item.append(places);
    if (rare.length) item.append(this.rareFold(p, rare.filter(Boolean)));
    return item;
  };

  proto.stockTitle = function stockTitle() {
    return itemTexts(this._hass).stockTitle;
  };

  proto.loadStock = async function loadStock() {
    const hass = this._hass;
    if (!hass || !hass.callWS) return;
    try {
      // 7.8.1 (#419): "Genuss / Hobby" only on its tab
      this._stockLeisure = this._opts.scope === "leisure";
      const fields = this.loadFields(); // 7.38 (#267)
      this._stock = await hass.callWS({ type: `${DOMAIN}/stock`, ...(this._stockLeisure ? { leisure: true } : {}) });
      await fields;
    } catch {
      this._stock = { products: [], error: true };
    }
    this._sig = "";
    this._update();
  };

  /** Stock view: all products with stock, places and minimum stock (editable directly). */
  proto._renderStock = function _renderStock() {
    const hass = this._hass;
    const t = itemTexts(hass);
    const frag = document.createDocumentFragment();
    const data = this._stock;
    if (!data) {
      this._main.replaceChildren(frag);
      return;
    }
    let top;
    {
      const bar = el("div", "bar");
      // 6.29 (#328): back to the entries of the same page
      const back = button("", `📦 ${t.stockEntries}`, () => this.setView("containers"));
      back.dataset.role = "stock-entries";
      bar.append(back);
      // 6.28 (#323): a minimum for something that is not in stock yet
      if (this.openWatchProduct) {
        const watch = button("", this.watchLabel(), () => this.openWatchProduct(() => this.loadStock()));
        watch.dataset.role = "stock-watch";
        bar.append(watch);
      }
      if (this._classic._hasBarcodeScanner && this._classic._hasBarcodeScanner()) {
        const scan = button("", t.codeScan, () => this.scanToTake());
        scan.dataset.role = "stock-scan";
        const putAway = button("", `📥 ${t.putAway}`, () => this.openPutAwayChoice());
        putAway.dataset.role = "stock-putaway";
        bar.append(putAway, scan);
      }
      top = bar;
    }
    const leisureArea = (p) => (p.places || []).some((place) => isLeisureArea(place.area_id));
    const products = data.products.filter((p) =>
      this._opts.scope === "leisure" ? leisureArea(p) : sideOf(p) === this._opts.scope, // #419
    );
    const groupBar = this.groupBarButtons(products, data.groups); // 7.20 (Block 108)
    // 7.54 (#508): search and list first; the buttons and the explanation fold into one line
    const fold = this.foldNode("stock", `⋯ ${viewTexts(hass).actions}`);
    const back = top.querySelector('[data-role="stock-entries"]');
    frag.append(this._scopeSwitch());
    top.append(...groupBar);
    const viewrow = el("div", "viewrow");
    const lacking = this.lackingChip(products);
    viewrow.append(back, ...(lacking ? [lacking] : []), fold);
    fold.append(top);
    const valued = products.filter((p) => p.value);
    const value = Math.round(valued.reduce((sum, p) => sum + p.value, 0) * 100) / 100;
    fold.append(el("p", "note", t.stockIntro));
    if (value) {
      const de = String(hass.language || "").toLowerCase().startsWith("de");
    const comma = /^(de|fr|nl)/.test(String(hass.language || "").toLowerCase());
      const total = el("p", "note", t.stockValue(money(value, comma), valued.length));
      total.dataset.role = "stock-value";
      fold.append(total);
    }
    if (!data.shopping_list && products.some((p) => p.min > 0)) frag.append(el("p", "note warn", t.stockNoList));
    if (!products.length) frag.append(el("p", "note", t.stockEmpty));
    const onChanged = (res) => {
      if (res && res.products) this._stock = { ...this._stock, products: res.products, ...(res.groups ? { groups: res.groups } : {}) };
      this._sig = "";
      if (res) this._update();
      else this.loadStock();
    };
    // 6.12 (#270): search like on the Larder page; only the list is redrawn while typing
    const draw = () => {
      const wanted = this._onlyLacking ? products.filter((p) => p.low) : products;
      const fit = this.filterByFields(wanted, this._onlyLacking ? (data.groups || []).filter((g) => wanted.some((p) => p.group === g.name || (g.members || []).some((m) => m.name === p.name))) : data.groups); // 7.38 (#267)
      if (this._onlyLacking && !wanted.length) return el("p", "note", viewTexts(hass).lackingNone);
      if (!fit.products.length && this.fieldFilterOn()) return this.fieldFilterNone();
      return this._stockList(fit.products, fit.groups, this._stockQuery, onChanged);
    };
    const redraw = () => {
      const next = draw();
      list.replaceWith(next);
      list = next;
    };
    const filterBar = this.fieldFilterBar(products, redraw); // first: drops a filter that is no longer offered
    let list = draw();
    if (products.length) {
      const search = el("input");
      search.type = "search";
      search.className = "stocksearch";
      search.placeholder = t.stockSearch;
      search.setAttribute("aria-label", t.stockSearch);
      search.dataset.role = "stock-search";
      search.value = this._stockQuery || "";
      search.addEventListener("input", () => {
        this._stockQuery = search.value;
        redraw();
      });
      // 6.14.1: list or columns (useful on wide screens; remembered on this device)
      const layout = button("stocklayout", this._opts.stockColumns ? `☰ ${t.stockAsList}` : `▦ ${t.stockAsColumns}`, () => {
        this._opts.stockColumns = !this._opts.stockColumns;
        this._saveOptions();
        this._sig = "";
        this._update();
      });
      layout.dataset.role = "stock-layout";
      const bar = el("div", "stocksearchbar");
      bar.append(this._clearable(search));
      top.append(layout);
      frag.append(bar);
      if (filterBar) (this.fieldFilterOn() ? frag : fold).append(filterBar);
    }
    frag.append(viewrow);
    frag.append(list);
    const selectBar = this.stockSelectBar(products); // 7.20 (#451)
    if (selectBar) frag.append(selectBar);
    this._main.replaceChildren(frag);
  };

  /** Move or split a pack (a part to another place). */
  proto.openMoveDialog = function openMoveDialog(deviceId, onDone = null) {
    const hass = this._hass;
    const t = itemTexts(hass);
    const row = this._rows().find((r) => r.id === deviceId);
    if (!row) return;
    const states = hass.states || {};
    const qty = Number((states[row.dev.entities.number] || {}).state) || 1;
    const unit = (states[row.dev.entities.select] || {}).state;
    const whole = ["container", "bag"].includes(row.kind); // 7.55 (#509): they move as a whole
    const total = !whole && ["pieces", "portions"].includes(unit) && qty > 0 ? qty : 1;
    const count = el("input");
    count.type = "number";
    count.min = "1";
    count.max = String(total);
    count.inputMode = "numeric";
    count.dataset.f = "count";
    count.value = String(total);
    const area = el("select");
    area.dataset.f = "area";
    for (const a of [{ id: "", name: t.noArea }, ...listAreas(hass, this._classic.larderLabel, row.areaId, scopeOfKind(row.kind))]) {
      const o = el("option", "", a.name);
      o.value = a.id;
      area.append(o);
    }
    area.value = row.areaId || "";
    const compartment = el("input");
    compartment.type = "text";
    compartment.maxLength = 60;
    compartment.dataset.f = "compartment";
    compartment.placeholder = t.compartmentHint;
    const error = el("div", "error");
    error.setAttribute("role", "alert");
    const submit = button("submit", t.move, null, "submit");
    this._form.replaceChildren(
      el("h2", "", t.moveTitle),
      el("p", "nfcitem", `${row.content} · ${[row.areaName, row.compartment].filter(Boolean).join(" · ")}`),
      ...(whole ? [] : [field(t.moveCount(total), count)]),
      field(t.moveTo, area),
      field(t.compartment, compartment),
      ...(whole ? [] : [el("p", "hint", t.moveHint)]),
      error,
      buttonsRow(button("cancel", t.cancel, () => this._closeDialog()), submit),
    );
    const refreshMoveChips = attachCompartmentChips(compartment, () => knownCompartments(hass, this._classic._devices, area.value), () => {});
    area.addEventListener("change", refreshMoveChips);
    this._submit = async () => {
      const n = Math.max(1, Math.min(total, parseInt(count.value, 10) || total));
      // 6.25 (#190): thawed raw food back into the freezer – warn first
      if (this.confirmRefreeze && this.isFreezerArea && this.isFreezerArea(area.value) && !this.confirmRefreeze(row)) return;
      submit.disabled = true;
      error.textContent = "";
      try {
        const msg = { type: `${DOMAIN}/pack_move`, device_id: deviceId, count: n, compartment: compartment.value.trim() };
        msg.area_id = area.value || null;
        const moved = await hass.callWS(msg);
        rememberCompartment(area.value, msg.compartment);
        const place = [area.value ? area.options[area.selectedIndex].textContent : t.noArea, compartment.value.trim()].filter(Boolean).join(" · ");
        this._closeDialog();
        this.showNotice(t.moveDone(n, place), row.content ? this.undoAction({ deviceId: (moved && moved.device_id) || deviceId }) : null); // 7.58 (#512)
        if (onDone) onDone();
        if (this._view === "stock") this.loadStock();
      } catch (err) {
        error.textContent = (err && err.message) || t.moveFailed;
      } finally {
        submit.disabled = false;
      }
    };
    this._overlay.hidden = false;
  };

  const buttonsRow = (...buttons) => {
    const row = el("div", "buttons");
    row.append(...buttons);
    return row;
  };
  const button = (cls, text, onClick, type = "button") => {
    const b = el("button", cls, text);
    b.type = type;
    if (onClick) b.addEventListener("click", onClick);
    return b;
  };
  const field = (label, control) => {
    const wrap = el("label", "", label);
    wrap.append(control);
    return wrap;
  };

  /** 6.8 (#212): a short explanation for the first start – what an entry is and the kinds of entries. */
  proto.openHowItWorks = function openHowItWorks() {
    const t = itemTexts(this._hass);
    const list = el("div", "howlist");
    for (const [icon, name, hint] of [
      ["🥡", t.kindContainer, t.kindContainerHint],
      ["🛍", t.kindBag, t.kindBagHint],
      ["📦", t.kindPack, t.kindPackHint],
      ["🧻", t.kindHousehold, t.kindHouseholdHint],
      ["💊", t.kindMedicine, t.kindMedicineHint],
      ["🎟️", t.kindVoucher, t.kindVoucherHint],
      ...(petsOn() ? [["🐾", petTexts(this._hass).add.replace(/^🐾 /, ""), petTexts(this._hass).addHint]] : []), // 7.58 (#512)
      ...(this.leisureShown && this.leisureShown() ? [["🍷", t.kindLeisure, t.kindLeisureHint]] : []),
    ]) {
      const row = el("div", "choice static");
      row.append(el("span", "ico", icon), el("span", "name", name), el("span", "sub", hint));
      list.append(row);
    }
    this._form.replaceChildren(el("h2", "", t.howTitle), el("p", "hint", t.howIntro), list, el("p", "hint", t.howEnd), buttonsRow(button("submit", t.done, () => this._closeDialog())));
    this._submit = null;
    this._overlay.hidden = false;
  };

  /** "＋": container (administrators only), bag, pack or household item. */
  proto.openAddMenu = function openAddMenu() {
    const t = itemTexts(this._hass);
    const choice = (role, icon, name, hint, run) => {
      const b = el("button", "choice");
      b.type = "button";
      b.dataset.role = role;
      b.append(el("span", "ico", icon), el("span", "name", name), el("span", "sub", hint));
      b.addEventListener("click", run);
      return b;
    };
    const choices = el("div", "choices");
    let note = null;
    // 6.27 (newbie test): the most common way in – scan, receipt or photo – right at the top
    if (this.openPutAwayChoice) choices.append(choice("add-putaway", "📥", t.addPutAway, t.addPutAwayHint, () => this.openPutAwayChoice()));
    if (isAdmin(this._hass) && (!this.feature || this.feature("containers"))) {
      choices.append(
        choice("add-container", "🥡", t.kindContainer, t.kindContainerHint, () => this.openVessel()), // 7.48 (#502)
      );
    }
    if (!this.feature || this.feature("containers")) note = this.adminNote("Container"); // 7.63 (#517)
    choices.append(
      choice("add-bag", "🛍", t.kindBag, t.kindBagHint, () => this.openItemsDialog("bag")),
      choice("add-pack", "📦", t.kindPack, t.kindPackHint, () => this.openItemsDialog("pack")),
    );
    // 6.16 (#263): only what is in use
    const on = (name) => !this.feature || this.feature(name);
    if (on("household")) choices.append(choice("add-household", "🧻", t.kindHousehold, t.kindHouseholdHint, () => this.openItemsDialog("household")));
    if (petsOn()) choices.append(choice("add-pets", "🐾", petTexts(this._hass).add, petTexts(this._hass).addHint, () => this.openItemsDialog("household", { pets: true }))); // 7.24 (#103)
    if (on("medicines")) choices.append(choice("add-medicine", "💊", t.kindMedicine, t.kindMedicineHint, () => this.openItemsDialog("medicine")));
    if (this.leisureShown && this.leisureShown()) choices.append(choice("add-leisure", "🍷", t.kindLeisure, t.kindLeisureHint, () => this.openItemsDialog("pack", { leisure: true }))); // 7.23.1
    if (on("vouchers")) choices.append(choice("add-voucher", "🎟️", t.kindVoucher, t.kindVoucherHint, () => this.openVoucherDialog()));
    // 5.1 (#125): recently used products, one tap adds one pack at its usual place
    const recent = el("div", "recent");
    recent.dataset.role = "recent";
    this._form.replaceChildren(el("h2", "", t.addTitle), recent, choices, ...(note ? [note] : []), buttonsRow(button("cancel", t.cancel, () => this._closeDialog())));
    this._submit = null;
    this._overlay.hidden = false;
    return this._recentChips(recent);
  };

  /** Create bags, packs or household items: several rows, one content per row. */
  proto.openItemsDialog = function openItemsDialog(kind, preset = null) {
    const hass = this._hass;
    const t = itemTexts(hass);
    const form = this._form;
    const bag = kind === "bag";
    const hh = kind === "household";
    const med = kind === "medicine";

    const area = el("select");
    area.dataset.f = "area";
    for (const a of [{ id: "", name: t.noArea }, ...listAreas(hass, this._classic.larderLabel, null, scopeOfKind(kind)).filter((x) => !(preset && preset.leisure) || isLeisureArea(x.id))]) {
      const o = el("option", "", a.name);
      o.value = a.id;
      area.append(o);
    }
    if (preset && preset.leisure && area.options.length > 1) {
      area.options[0].remove(); // 7.23.1: "Genuss / Hobby" always has an area
      area.value = area.options[0].value;
    }
    const remembered = preset && preset.area_id ? preset.area_id : (this._opts.itemArea || {})[preset && preset.leisure ? "leisure" : kind] || "";
    if ([...area.options].some((o) => o.value === remembered)) area.value = remembered;
    const compartment = el("input");
    compartment.type = "text";
    compartment.maxLength = 60;
    compartment.dataset.f = "compartment";
    compartment.placeholder = t.compartmentHint;
    if (preset && preset.compartment) compartment.value = preset.compartment;

    // own shopping list for these products (remembered per product; empty = the default list)
    let shopList = null;
    const lists = todoLists ? todoLists(hass) : [];
    if (lists.length > 1) {
      shopList = el("select");
      shopList.dataset.f = "shopping_list";
      for (const l of [{ id: "", name: t.shopListDefault }, ...lists]) {
        const o = el("option", "", l.name);
        o.value = l.id;
        shopList.append(o);
      }
    }

    const rows = el("div", "itemrows");
    const status = el("p", "hint");
    status.dataset.role = "item-status";
    status.hidden = true;
    // 7.31 (#483): a pack bought again is counted as before – in g / ml with the size of a full one
    const remember = (row, r) => {
      if (kind !== "pack" || !r) return;
      if (r.counted) {
        const unit = row.querySelector('[data-i="unit"]');
        unit.value = r.counted === "g" ? "grams" : "milliliters";
        unit.dispatchEvent(new Event("change"));
        row.querySelector('[data-i="packSize"]').value = String(r.net);
      }
      const text = rememberedText(hass, r);
      const old = row.querySelector('[data-role="item-remembered"]');
      if (old) old.remove();
      if (!text) return;
      const hint = el("div", "hint", text);
      hint.dataset.role = "item-remembered";
      row.append(hint);
    };
    // 7.61 (#515): from two rows on, each can go to a place of its own
    const forAll = this.placeForAllHint();
    const refreshPlaces = () => {
      for (const r of rows.children) r._showPlace();
      forAll.hidden = rows.children.length < 2;
    };
    const addRow = (values = {}) => {
      const row = el("div", "itemrow");
      const input = (name, type, placeholder) => {
        const i = el("input");
        i.type = type;
        i.dataset.i = name;
        if (placeholder) {
          i.placeholder = placeholder;
          i.setAttribute("aria-label", placeholder);
        }
        return i;
      };
      const content = input("content", "text", t.content);
      content.maxLength = 255;
      content.value = values.content || "";
      const quantity = input("quantity", "number", bag ? t.quantity : t.packs);
      quantity.min = "0";
      quantity.max = "9999";
      quantity.inputMode = "numeric";
      quantity.value = values.quantity ? String(values.quantity) : bag ? "" : "1";
      const unit = el("select");
      unit.dataset.i = "unit";
      unit.setAttribute("aria-label", t.unitLabel); // 6.33 (#332)
      for (const key of UNITS) {
        const o = el("option", "", t.units[key]);
        o.value = key;
        unit.append(o);
      }
      unit.value = values.unit && [...unit.options].some((o) => o.value === values.unit) ? values.unit : bag ? "grams" : "pieces";
      const dateText = bag ? t.bestBeforeBag : med ? t.expiry : hh ? t.expiryOptional : t.bestBefore;
      const date = input("date", "date", dateText);
      date.title = dateText;
      if (values.date) date.value = values.date; // 6.35 (#339): leftovers prefilled
      const second = el("div", "itemsub");
      if (bag) {
        const count = input("count", "number", t.count);
        count.min = "1";
        count.max = String(MAX_ITEMS);
        count.inputMode = "numeric";
        count.value = "1";
        count.title = t.count;
        const times = el("label", "times", "×");
        times.prepend(count);
        second.append(times);
      }
      const dateLabel = el("label", "datelabel", dateText);
      dateLabel.append(date);
      if (hh) {
        // packs × pieces per pack, e.g. 2 × 8 "Rollen"; no unit and no best-before date
        const product = values.product || {};
        const size = input("packSize", "number", t.packSizeShort || t.packSize); // 6.27: fits the narrow field
        size.setAttribute("aria-label", t.packSize);
        size.min = "1";
        size.max = "999";
        size.inputMode = "numeric";
        size.title = t.packSize;
        size.value = product.pack_size > 1 ? String(product.pack_size) : "";
        const piece = input("piece", "text", t.piece);
        piece.maxLength = 30;
        piece.title = t.piece;
        piece.value = product.piece || "";
        quantity.title = t.packs;
        const times = el("label", "times", "×");
        times.prepend(quantity);
        second.append(times, size, piece);
      } else if (kind === "pack") {
        // 6.16 (#292): pieces per pack also when adding food packs (Kinder bars 2 × 5)
        const size = input("packSize", "number", t.packSizeShort || t.packSize); // 6.27: fits the narrow field
        size.setAttribute("aria-label", t.packSize);
        size.min = "1";
        size.max = "999";
        size.inputMode = "numeric";
        size.title = t.packSize;
        const known = piecesOfPackage(values.product);
        if (known > 1) size.value = String(known);
        // 7.9.1: with g / ml the field is the content of one pack ("2 × 200 g"), else pieces per pack
        const sizeLabel = () => {
          const measured = { grams: "g", milliliters: "ml" }[unit.value];
          const text = measured ? `${measured} ${t.packSizeShort || t.packSize}` : t.packSizeShort || t.packSize;
          size.placeholder = text;
          size.title = measured ? text : t.packSize;
          size.setAttribute("aria-label", measured ? text : t.packSize);
          size.max = measured ? "99999" : "999";
          size.step = measured ? "0.1" : "1";
          size.inputMode = measured ? "decimal" : "numeric";
        };
        unit.addEventListener("change", sizeLabel);
        sizeLabel();
        const times = el("label", "times", "×");
        times.prepend(quantity);
        second.append(times, size, unit);
      } else {
        second.append(quantity, unit);
      }
      if (!bag) {
        const price = input("price", "text", t.price);
        price.inputMode = "decimal";
        price.className = "price";
        price.title = t.price;
        if (values.price) {
          price.value = money(values.price, String(hass.language || "").startsWith("de"));
          price.dataset.source = values.priceSource || "own";
        }
        price.addEventListener("input", () => delete price.dataset.source);
        second.append(price);
      }
      second.append(dateLabel);
      const remove = button("remove", "✕", () => {
        if (rows.children.length > 1) {
          row.remove();
          refreshPlaces();
        }
        else content.value = "";
      });
      remove.setAttribute("aria-label", t.remove);
      const first = el("div", "itemmain");
      first.append(content, remove);
      row.append(first, second);
      // scanned product data (EAN, brand, nutrition) stays even if the name is changed:
      // this way a later scan of the same barcode finds the pack again
      row._product = values.product || null;
      rows.append(row);
      this.rowPlace(row, { kind, rows, area: { area, compartment }, leisure: !!(preset && preset.leisure) }); // 7.61 (#515)
      refreshPlaces();
      remember(row, values.remembered);
      if (hh && petsOn()) {
        // 7.42 (#496): what an animal must not have, while the product is entered
        let timer = null;
        row._markPets = () => this.markPets([{ content: content.value.trim(), ean: (row._product || {}).ean, node: row }]);
        content.addEventListener("input", () => {
          clearTimeout(timer);
          timer = setTimeout(row._markPets, 400);
        });
        if (content.value.trim()) row._markPets();
      }
      return row;
    };
    if (preset && preset.rows && preset.rows.length) for (const values of preset.rows) addRow(values);
    else addRow();

    let suggestForScan = () => {};
    // 7.19.2: a household item typed as a food pack: one tap changes the kind, what is typed stays
    let asHousehold = null;
    if (kind === "pack") {
      asHousehold = button("link", t.asHousehold, () => {
        const row = rows.children[0];
        const v = (name) => (row.querySelector(`[data-i="${name}"]`) || {}).value || "";
        const price = Number(v("price").replace(",", ".")) || 0;
        const size = v("unit") === "pieces" ? Number(v("packSize")) || 0 : 0;
        const values = { content: v("content"), quantity: Number(v("quantity")) || 1, date: v("date"), product: { ...(row._product || {}), ...(size > 1 ? { pack_size: size } : {}) } };
        this.openItemsDialog("household", { ...(preset && preset.onCreated ? { onCreated: preset.onCreated } : {}), rows: [{ ...values, ...(price ? { price } : {}) }] });
      });
      asHousehold.dataset.role = "as-household";
      asHousehold.hidden = true;
    }

    const extras = [];
    if (!bag && this._classic._hasBarcodeScanner && this._classic._hasBarcodeScanner()) {
      const scan = button("link", `📷 ${t.scan}`, () => {
        this._classic.scanBarcodeRaw(async (code) => {
          let res = null;
          try {
            res = await hass.callWS({ type: `${DOMAIN}/product`, code });
          } catch {
            res = null;
          }
          status.hidden = false;
          if (!res || !res.found) {
            status.textContent = t.scanNotFound((res && res.code) || code);
            return;
          }
          status.textContent = t.scanFound(res.name);
          const free = [...rows.children].find((r) => !r.querySelector('[data-i="content"]').value.trim());
          const row = free || addRow();
          row.querySelector('[data-i="content"]').value = res.name;
          row._product = res.product || null;
          row._suggestPlace(); // 7.61 (#515)
          if (row._markPets) row._markPets(); // 7.42 (#496)
          remember(row, res.remembered);
          this.saveDraft();
          const place = res.remembered || {};
          if (place.area_id && !compartment.value.trim() && [...area.options].some((o) => o.value === place.area_id)) {
            area.value = place.area_id;
            compartment.value = place.compartment || "";
          } else suggestForScan();
        });
      });
      scan.dataset.role = "item-scan";
      extras.push(scan);
    }
    let receiptStore = null;
    let startReceipt = null;
    if (!bag && !hh && !med && this._canGenerate() && hass.fetchWithAuth) {
      // take a photo of the receipt: the AI suggests products with their count
      const file = el("input");
      file.type = "file";
      file.accept = "image/*,application/pdf"; // 6.1 (#169): also an invoice as PDF (online orders)
      file.hidden = true;
      file.dataset.role = "receipt-file";
      const receipt = button("link", `🧾 ${t.receipt}`, () => file.click());
      receipt.dataset.role = "item-receipt";
      // 5.9 (#141): the store read from the receipt (editable); its prices go to that store
      receiptStore = el("input");
      receiptStore.type = "text";
      receiptStore.maxLength = 60;
      receiptStore.placeholder = t.receiptStore;
      receiptStore.setAttribute("aria-label", t.receiptStore);
      receiptStore.dataset.f = "receipt-store";
      receiptStore.hidden = true;
      const readReceipt = async (photo) => {
        if (!photo) return;
        status.hidden = false;
        status.textContent = t.receiptBusy;
        receipt.disabled = true;
        try {
          const body = new FormData();
          const upload = /^image\//.test(photo.type || "") ? await preparePhoto(photo) : photo;
          body.append("file", upload, upload.name || "receipt.jpg");
          const res = await hass.fetchWithAuth(`/api/${DOMAIN}/receipt_photo`, { method: "POST", body });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !Array.isArray(data.items) || !data.items.length) {
            // 6.16.2: "nothing found" in words; a real failure with its detail as an error
            if (data.error === "receipt_photo_none" || (res.ok && Array.isArray(data.items))) throw new Error(data.message || t.receiptFailed);
            const failure = new Error(t.receiptError);
            failure.detail = data.message || (data.error ? `${data.error}${data.type ? ` (${data.type})` : ""}` : `HTTP ${res.status}`);
            throw failure;
          }
          // 6.13 (#280): every line gets its own place; known products join theirs
          // 6.19 (#276): a photo of the receipt can later be the proof for Open Prices (never a PDF invoice)
          this._receiptProof = /^image\//.test(photo.type || "") ? { file: photo, store: data.store || "", date: data.date || null } : null;
          if (this.openPlacedCreate) {
            this.openPlacedCreate(data.items, { title: t.receiptTitle, store: data.store || null, receipt: true, total: data.total || null, expected: data.expected || null });
            return;
          }
          for (const item of data.items) {
            const free = [...rows.children].find((r) => !r.querySelector('[data-i="content"]').value.trim());
            const row = free || addRow();
            row.querySelector('[data-i="content"]').value = item.name;
            row.querySelector('[data-i="quantity"]').value = String(item.count || 1);
            const priceInput = row.querySelector('[data-i="price"]');
            if (priceInput && item.price) {
              priceInput.value = money(item.price, String(hass.language || "").startsWith("de"));
              priceInput.dataset.source = "receipt";
            }
            row._product = null;
            row._receipt = true;
            // 5.0 (#121): household goods from the receipt become household items (if new)
            row._household = !!item.household;
            row.classList.toggle("household", row._household);
          }
          status.textContent = t.receiptDone(data.items.length);
          this.saveDraft();
          receiptStore.value = data.store || "";
          receiptStore.hidden = false;
        } catch (err) {
          status.textContent = (err && err.message) || t.receiptFailed;
          if (err && err.detail) status.replaceChildren(this.errorBox ? this.errorBox(t.receiptError, err.detail, "receipt-error") : t.receiptError);
        } finally {
          receipt.disabled = false;
        }
      };
      file.addEventListener("change", () => {
        const photo = file.files && file.files[0];
        file.value = "";
        readReceipt(photo);
      });
      extras.push(receipt, file, receiptStore);
      // 6.7 (#206): picked in the receipt dialog first, read right away
      if (preset && preset.receiptFile) startReceipt = () => readReceipt(preset.receiptFile);
    }
    const more = button("link", t.more, () => addRow().querySelector('[data-i="content"]').focus());
    more.dataset.role = "item-more";
    extras.push(more);

    let vacuum = null;
    if (bag) {
      vacuum = el("label", "check");
      const box = el("input");
      box.type = "checkbox";
      box.dataset.f = "vacuum";
      box.checked = true;
      vacuum.append(box, el("span", "", t.vacuum));
    }
    // 6.31 (#317): the change interval right when adding a household item (water filter, vacuum bags)
    let replaceField = null;
    let replaceAmount = null;
    let replaceUnit = null;
    if (hh) {
      replaceAmount = el("input");
      replaceAmount.type = "number";
      replaceAmount.min = "0";
      replaceAmount.max = "520";
      replaceAmount.inputMode = "numeric";
      replaceAmount.dataset.f = "replace-amount";
      replaceUnit = el("select");
      replaceUnit.dataset.f = "replace-unit";
      for (const key of ["months", "weeks"]) {
        const o = el("option", "", t.replaceUnits[key]);
        o.value = key;
        replaceUnit.append(o);
      }
      const row = el("div", "everyrow");
      row.append(replaceAmount, replaceUnit);
      replaceField = el("div", "replacefield");
      replaceField.append(field(t.replaceEveryOptional, row), el("p", "hint", t.replaceEveryHint));
    }
    // 7.48 (#502): the sticker of a bag right here
    const mark = { tag: null, write: false };
    const sticker = bag && this.stickerLine ? this.stickerLine(mark) : null;
    const error = el("div", "error");
    error.setAttribute("role", "alert");
    const submit = button("submit", t.create, null, "submit");
    form.replaceChildren(
      el("h2", "", startReceipt ? t.receiptTitle : bag ? t.titleBag : hh ? t.titleHousehold : med ? t.titleMedicine : t.titlePack),
      // 6.27 (newbie test): what it is first, where it goes after
      rows,
      ...extras,
      field(t.area, area),
      field(t.compartment, compartment),
      forAll,
      // 6.9 (#232): what the list is for
      ...(shopList ? [field(t.shopList, shopList), el("p", "hint", t.shopListHint)] : []),
      ...(replaceField ? [replaceField] : []),
      status,
      ...(vacuum ? [vacuum] : []),
      ...(sticker ? [sticker] : []),
      error,
      buttonsRow(button("cancel", t.cancel, () => this._closeDialog()), submit),
    );
    if (asHousehold) rows.after(asHousehold);
    // 7.29 (#474): the same for "Genuss / Hobby", with the area
    let leisurePlace = null;
    const asLeisure = kind === "bag" || med || (preset && preset.leisure) ? null : button("link", "", () => {
      const values = [...rows.children].map((row) => {
        const v = (name) => (row.querySelector(`[data-i="${name}"]`) || {}).value || "";
        const price = parsePrice(v("price"));
        const size = v("unit") === "pieces" || hh ? Number(v("packSize")) || 0 : 0;
        return { content: v("content"), quantity: Number(v("quantity")) || 1, product: { ...(row._product || {}), ...(size > 1 ? { pack_size: size } : {}) }, ...(price ? { price } : {}) };
      });
      this.openItemsDialog("pack", { ...(preset && preset.onCreated ? { onCreated: preset.onCreated } : {}), ...leisurePreset(leisurePlace), rows: values });
    });
    if (asLeisure) {
      asLeisure.dataset.role = "as-leisure";
      asLeisure.hidden = true;
      rows.after(asLeisure);
    }
    const chipsFor = () => knownCompartments(hass, this._classic._devices, area.value);
    const refreshChips = attachCompartmentChips(compartment, chipsFor, () => {});
    area.addEventListener("change", refreshChips);
    // 6.2 (#160): the compartment where the same already is, where it was last time, else the emptiest one
    if (attachPlaceSuggestion && !(preset && preset.compartment)) {
      const firstContent = () => {
        const input = [...rows.querySelectorAll('[data-i="content"]')].find((i) => i.value.trim());
        return input ? input.value : "";
      };
      const firstProduct = () => ([...rows.children].find((r) => r.querySelector('[data-i="content"]').value.trim()) || {})._product || null;
      // 7.19.2: the area of last time is no choice for this product (toilet paper after frozen pizza)
      let chosen = !!(preset && preset.area_id);
      area.addEventListener("change", () => (chosen = true));
      const onResult = (res) => {
        if (asLeisure) {
          leisurePlace = rows.children.length > 1 || isLeisureArea(area.value) ? null : res.leisure || null;
          asLeisure.hidden = !leisurePlace;
          if (leisurePlace) asLeisure.textContent = t.asLeisure(leisurePlace.area);
        }
        if (asHousehold) asHousehold.hidden = !res.household || !!res.leisure || rows.children.length > 1;
      };
      const suggestPlace = attachPlaceSuggestion(hass, { area, compartment, getContent: firstContent, getProduct: firstProduct, remembered: bag ? null : () => !chosen, onResult });
      suggestForScan = suggestPlace;
      if (firstContent()) suggestPlace();
      rows.addEventListener("change", (ev) => {
        if (ev.target && ev.target.dataset && ev.target.dataset.i === "content") suggestPlace();
      });
      area.addEventListener("change", suggestPlace);
    }
    this._submit = async () => {
      const data = [...rows.children].map((row) => {
        const v = (name) => {
          const node = row.querySelector(`[data-i="${name}"]`);
          return node ? node.value : "";
        };
        const priceNode = row.querySelector('[data-i="price"]');
        return {
          content: v("content"), quantity: v("quantity"), unit: v("unit"), date: v("date"), count: v("count"), product: row._product,
          packSize: v("packSize"), piece: v("piece"), area_id: v("area"), compartment: v("compartment"),
          price: v("price"), priceSource: priceNode && priceNode.dataset.source, receipt: !!row._receipt, household: !!row._household,
        };
      });
      const items = buildItems(kind, data, vacuum ? vacuum.querySelector("input").checked : true);
      error.textContent = "";
      if (!items.length) {
        error.textContent = t.needContent;
        return;
      }
      if (items.length > MAX_ITEMS) {
        error.textContent = t.tooMany;
        return;
      }
      submit.disabled = true;
      try {
        // rows read from a receipt: known products go to their usual place and join a pack there (4.11.1)
        const fromReceipt = items.filter((i) => i.receipt).map(({ receipt, area_id, compartment: own, ...rest }) => rest);
        const typed = items.filter((i) => !i.receipt);
        const place = {};
        if (area.value) place.area_id = area.value;
        if (compartment.value.trim()) {
          place.compartment = compartment.value.trim();
          rememberCompartment(area.value, place.compartment);
        }
        for (const i of typed) if (i.area_id && i.compartment) rememberCompartment(i.area_id, i.compartment);
        let res = { items: [] };
        let joined = 0;
        if (fromReceipt.length) {
          const store = receiptStore && receiptStore.value.trim();
          const rec = await hass.callWS({ type: `${DOMAIN}/receipt_add`, items: fromReceipt, ...place, ...(store ? { store } : {}) });
          joined = (rec.added || []).length;
          this._lastReceiptAdded = rec.added || [];
          res.items.push(...(rec.created || []));
        }
        if (typed.length) {
          const msg = { type: `${DOMAIN}/create_items`, kind, items: typed, ...place };
          if (shopList && shopList.value) msg.shopping_list = shopList.value;
          const created = await hass.callWS(msg);
          res.items.push(...((created && created.items) || []));
        }
        const every = replaceAmount ? Number(String(replaceAmount.value).replace(",", ".")) || 0 : 0;
        if (every > 0) {
          for (const name of new Set(items.map((i) => String(i.content || "").trim()).filter(Boolean))) {
            const msg = { type: `${DOMAIN}/change_save`, name };
            if (replaceUnit.value === "months") msg.months = Math.round(every);
            else msg.weeks = every;
            await hass.callWS(msg).catch(() => {});
          }
        }
        this.clearDraft();
        this._opts.itemArea = { ...(this._opts.itemArea || {}), [preset && preset.leisure ? "leisure" : kind]: area.value };
        this._saveOptions();
        const contents = fromReceipt.length ? [] : items.map((i) => i.content);
        const created = ((res && res.items) || []).map((it, i) => ({ ...it, content: contents[i] || "" }));
        const pets = preset && preset.pets ? items.map((i) => i.content) : [];
        const unknown = [...new Set(pets.filter((content) => !isPet({ kind: "household", content })))];
        if (unknown.length) await this.setPet(unknown, true); // 7.24 (#103): added as pet supplies, whatever the name
        if (created.length && (mark.tag || mark.write)) await this._bagStickers(created, mark);
        else if (created.length) this._itemsCreated(kind, created, pets.length ? "pets" : null);
        else {
          this.setScope(scopeOfKind(kind));
          this.setView("containers");
          this._closeDialog();
        }
        if (joined) this.showNotice(created.length ? `${t.receiptJoined(joined)} ${t.createdPack(created.length)}` : t.receiptJoined(joined));
        // 6.1 (#167): from a receipt or invoice, the list right away (dates are not on the receipt)
        if (fromReceipt.length && this.openPutAwayList) {
          const ids = [...(res.items || []).map((i) => i.device_id), ...((this._lastReceiptAdded || []).map((a) => a.device_id))];
          this.openPutAwayList(ids.filter(Boolean));
        }
        if (preset && preset.onCreated) preset.onCreated(created);
      } catch (err) {
        error.textContent = (err && err.message) || t.failed;
      } finally {
        submit.disabled = false;
      }
    };
    // 7.47.1: what is typed or scanned here survives a reload of the page
    const outside = () => [["area", area], ["compartment", compartment], ["shopList", shopList], ["receiptStore", receiptStore], ["replaceAmount", replaceAmount], ["replaceUnit", replaceUnit]].filter(([, node]) => node);
    if (preset && preset.values) {
      const before = preset.values;
      for (const [i, was] of before.rows.entries()) {
        const row = rows.children[i] || addRow();
        row._product = was.product || null;
        row._receipt = !!was.receipt;
        row._household = !!was.household;
        for (const node of row.querySelectorAll("[data-i]")) {
          if (was.fields[node.dataset.i] === undefined) continue;
          node.value = was.fields[node.dataset.i];
          if (node.tagName === "SELECT") node.dispatchEvent(new Event("change"));
        }
        row._showPlace();
      }
      for (const [name, node] of outside()) if (before.outside[name] !== undefined) node.value = before.outside[name];
      if (receiptStore && receiptStore.value) receiptStore.hidden = false;
      if (vacuum) vacuum.querySelector("input").checked = before.vacuum !== false;
    }
    if (preset && preset.dateGuess && this.followFreezer) this.followFreezer(area, rows.querySelector('[data-i="date"]'), preset.dateGuess); // 7.48 (#502)
    this.keepDraft("items", rows, () => {
      const kept = [...rows.children].map((row) => ({
        fields: Object.fromEntries([...row.querySelectorAll("[data-i]")].map((node) => [node.dataset.i, node.value])),
        product: row._product || null, receipt: !!row._receipt, household: !!row._household,
      })).filter((row) => (row.fields.content || "").trim());
      if (!kept.length) return null;
      const { pets, leisure } = preset || {};
      return {
        count: kept.length,
        data: { kind, preset: { ...(pets ? { pets } : {}), ...(leisure ? { leisure } : {}) }, rows: kept, outside: Object.fromEntries(outside().map(([name, node]) => [name, node.value])), vacuum: vacuum ? vacuum.querySelector("input").checked : true },
      };
    });
    this._overlay.hidden = false;
    if (startReceipt) startReceipt();
    else rows.querySelector('[data-i="content"]').focus();
  };

  /** 7.48 (#502): the sticker chosen in the dialog goes to the first bag, the others follow one after another. */
  proto._bagStickers = async function _bagStickers(created, mark) {
    const [first, ...others] = created;
    const rest = () => {
      if (others.length) this.openNfcSeries(others);
      else {
        this.setScope(scopeOfKind("bag"));
        this.setView("containers");
        this.showNotice(itemTexts(this._hass).createdBag(created.length));
      }
    };
    const tagId = mark.tag || this._classic._newTagId();
    try {
      await this._classic._linkTag({ tag_id: tagId, device_id: first.device_id });
    } catch (err) {
      this._itemsCreated("bag", created);
      this.showNotice((err && err.message) || itemTexts(this._hass).nfcFailed);
      return;
    }
    this._closeDialog();
    if (mark.write) await this.writeSticker(tagId, `${first.name} ${first.content}`.trim(), rest);
    else rest();
  };

  /** After creating: label the bags (NFC stickers one after another or print labels). */
  proto._itemsCreated = function _itemsCreated(kind, created, side = null) {
    const t = itemTexts(this._hass);
    this.setScope(side || scopeOfKind(kind));
    this.setView("containers");
    if (kind !== "bag") {
      this._closeDialog();
      this.showNotice(
        kind === "household" ? t.createdHousehold(created.length) : kind === "medicine" ? t.createdMedicine(created.length) : t.createdPack(created.length),
        this.undoAction ? this.undoAction() : null, // 6.29 (#324)
      );
      return;
    }
    const ids = created.map((c) => c.device_id).filter(Boolean);
    const list = el("ul", "created");
    for (const c of created) list.append(el("li", "", `${c.name} · ${c.content}`));
    const actions = [];
    const nfc = button("", t.nfc, () => this.openNfcSeries(created)); // anyone labels bags (containers only administrators)
    nfc.dataset.role = "items-nfc";
    actions.push(nfc);
    const labels = button("", t.labels, () => this.openLabelDialog(ids));
    labels.dataset.role = "items-labels";
    actions.push(labels, button("submit", t.done, () => this._closeDialog()));
    this._form.replaceChildren(el("h2", "", t.createdBag(created.length)), el("p", "hint", t.createdHint), list, buttonsRow(...actions));
    this._submit = null;
    this._overlay.hidden = false;
  };

  /** NFC stickers for several bags one after another: write (app) or scan a written one. */
  proto.openNfcSeries = function openNfcSeries(created) {
    const hass = this._hass;
    const t = itemTexts(hass);
    const classic = this._classic;
    const ext = hass.auth && hass.auth.external;
    const canWrite = !!(ext && typeof ext.fireMessage === "function" && (classic.canWriteTags || (ext.config && ext.config.canWriteTag)));
    const items = created.filter((c) => c.device_id);
    let index = 0;
    let linked = 0;
    const finish = () => {
      classic.cancelCapture("series");
      this._nfcSeries = null;
      this._closeDialog();
      if (linked) this.showNotice(t.nfcDone(linked));
    };
    const show = (message = "") => {
      if (index >= items.length) {
        finish();
        return;
      }
      const item = items[index];
      const status = el("p", "hint", message || t.nfcScanHint);
      status.dataset.role = "nfc-status";
      status.setAttribute("role", "status");
      const advance = (text) => {
        linked += 1;
        index += 1;
        show(index < items.length ? text : "");
      };
      // scan a sticker that is already written: link and go on
      classic.cancelCapture("series");
      classic.startCapture(
        async (tag) => {
          if (Object.values(classic._nfcLinks || {}).includes(tag)) {
            status.textContent = t.nfcInUse;
            return false;
          }
          try {
            await classic._linkTag({ tag_id: tag, device_id: item.device_id });
          } catch (err) {
            status.textContent = (err && err.message) || t.nfcFailed;
            return false;
          }
          advance(t.nfcLinked);
          return true;
        },
        "series",
        item.device_id,
      );
      const buttons = [button("cancel", t.done, finish), button("", t.skip, () => {
        index += 1;
        show();
      })];
      buttons[1].dataset.role = "nfc-skip";
      if (canWrite) {
        const write = button("submit", t.nfcWrite, async () => {
          const tagId = classic._newTagId();
          try {
            await classic._linkTag({ tag_id: tagId, device_id: item.device_id });
            // 5.3.1: the write step (write now / again / done), then the next bag
            await classic._writeNewTag(tagId, `${item.name} ${item.content}`.trim(), () => advance(""));
          } catch (err) {
            status.textContent = (err && err.message) || t.nfcFailed;
          }
        });
        write.dataset.role = "nfc-write";
        buttons.push(write);
      }
      const what = el("p", "nfcitem", `${item.name} · ${item.content}`);
      this._form.replaceChildren(el("h2", "", t.nfcTitle(index + 1, items.length)), what, status, buttonsRow(...buttons));
      this._submit = null;
      this._overlay.hidden = false;
    };
    this._nfcSeries = { finish };
    show();
  };

  /** Open a pack: choose an empty container, content and nutrition move into it. */
  proto.openTransferDialog = function openTransferDialog(deviceId) {
    const hass = this._hass;
    const t = itemTexts(hass);
    // 7.39.1: out of a container or bag always an amount
    const from = this._rows().find((r) => r.id === deviceId);
    if (from && ["container", "bag"].includes(from.kind)) {
      this.openPortionDialog(deviceId);
      return;
    }
    const empties = this._homeRows().filter((r) => r.content === "" && r.kind === "container");
    const error = el("div", "error");
    error.setAttribute("role", "alert");
    // 5.3.1 (#148): a new container right here (administrators), the pack goes into it once it exists
    const transferInto = async (target, name) => {
      const res = await hass.callWS({ type: `${DOMAIN}/transfer`, device_id: deviceId, target });
      this._closeDialog();
      if (!res || !res.left) this._closeDetail();
      this.showNotice(t.transferDone(name || "", res ? res.left : 0));
    };
    const newOne = isAdmin(hass)
      ? button("", `＋ ${t.transferNew}`, () => {
          this._closeDialog();
          this._classic.openAddDialog("", {
            onCreated: async (newId) => {
              const row = this._rows().find((r) => r.id === newId);
              try {
                await transferInto(newId, row ? row.name : "");
              } catch (err) {
                this.showNotice((err && err.message) || t.transferFailed);
              }
            },
          });
        })
      : null;
    if (newOne) newOne.dataset.role = "transfer-new";
    if (!empties.length) {
      this._form.replaceChildren(
        el("h2", "", t.transferTitle),
        el("p", "hint", t.transferNone),
        buttonsRow(...[button("cancel", t.cancel, () => this._closeDialog()), newOne].filter(Boolean)),
      );
      this._submit = null;
      this._overlay.hidden = false;
      this.offerPortion(deviceId);
      return;
    }
    const target = el("select");
    target.dataset.f = "target";
    for (const r of empties) {
      const o = el("option", "", [r.name, r.areaName].filter(Boolean).join(" · "));
      o.value = r.id;
      target.append(o);
    }
    const submit = button("submit", t.transfer, null, "submit");
    this._form.replaceChildren(
      el("h2", "", t.transferTitle),
      field(t.transferInto, target),
      ...(newOne ? [newOne] : []),
      el("p", "hint", t.transferHint),
      error,
      buttonsRow(button("cancel", t.cancel, () => this._closeDialog()), submit),
    );
    this._submit = async () => {
      submit.disabled = true;
      error.textContent = "";
      try {
        const row = empties.find((r) => r.id === target.value);
        await transferInto(target.value, row ? row.name : "");
      } catch (err) {
        error.textContent = (err && err.message) || t.transferFailed;
      } finally {
        submit.disabled = false;
      }
    };
    this._overlay.hidden = false;
    this.offerPortion(deviceId);
  };
}
