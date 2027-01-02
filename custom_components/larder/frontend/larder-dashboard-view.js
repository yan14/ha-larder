/**
 * Larder dashboard (7.54, #508): what keeps the pages tidy – "Take out", the boxes of the start page to choose and sort,
 * the folded view menus, and the search and favourites under More.
 */
const { button, isAdmin } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);
const { inplaceTexts } = await import(`./larder-dashboard-inplace.js${new URL(import.meta.url).search}`);
const { searchTexts } = await import(`./larder-dashboard-search.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    take: "📤 Entnehmen",
    takeTitle: "Was nimmst du heraus?",
    takeScan: "📷 Scannen",
    takeSoon: "Läuft bald ab:",
    takeUsed: (pack) => (pack ? "✅ 1 verbraucht" : "✅ Verbraucht"),
    takeThrown: (pack) => (pack ? "🗑 1 weggeworfen" : "🗑 Weggeworfen"),
    takePart: "⚖ Nur einen Teil",
    takeCard: "Karte öffnen",
    takeOther: "‹ Etwas anderes",
    usedDone: (name) => `${name}: verbraucht.`,
    failed: "Das hat nicht geklappt. Bitte noch einmal versuchen.",
    urgent: "Das sollte bald weg:",
    urgentAll: (n) => `Alle ${n} anzeigen`,
    urgentLess: "Weniger anzeigen",
    todoMore: (n) => `${n} weitere`,
    boxNames: { todo: "✅ Zu tun", early: "⏰ Rechtzeitig anfangen", month: "📊 Monat, Ziel und Budget" },
    startSetup: "⚙ Startseite anpassen",
    startHint: "Was bald weg muss und Warnungen stehen immer oben. Gilt für dieses Gerät.",
    show: { auto: "Automatisch", open: "Immer offen", folded: "Eingeklappt", off: "Aus" },
    up: "Nach oben",
    down: "Nach unten",
    reset: "Zurücksetzen",
    done: "Fertig",
    view: "Ansicht",
    actions: "Mehr",
    lacking: "🛒 Was fehlt?",
    lackingAll: "Alles anzeigen",
    lackingNone: "Nichts unter dem Mindestbestand.",
    toList: "🛒 Auf die Liste",
    addRecipe: "＋ Rezept",
    fits: "✅ Passt zum Vorrat",
    aiFold: "✨ KI-Ideen aus deinen Resten",
    planned: (title, n) => `📅 Heute: ${title}${n ? ` · ${n} weitere geplant` : ""}`,
    plannedLater: (n) => `📅 ${n === 1 ? "1 Gericht" : `${n} Gerichte`} geplant`,
    later: "später",
    strike: "weg",
    goingOn: "🛒 Du bist einkaufen",
    moreSearch: "Funktion suchen …",
    moreNone: (q) => `Nichts gefunden für „${q}“.`,
    favourites: "Favoriten",
    favAdd: (name) => `Zu den Favoriten: ${name}`,
    favRemove: (name) => `Aus den Favoriten: ${name}`,
    favHint: "Tippe auf ☆, damit etwas hier oben steht.",
    subs: {
      putaway: "Scannen, Bon, Foto oder von Hand", "putaway-list": "Was zuletzt dazukam, prüfen und ergänzen", "photo-check": "Was die KI auf Fotos schon kennt",
      leftovers: "In Behälter, Beutel oder Box, mit Datum", stocktake: "Prüfen, ob alles noch da ist", batch: "Ein Gericht auf mehrere Behälter verteilen", cards: "Barcodes für die Kasse", season: "Was gerade reif ist",
      labels: "QR-Etiketten auf Bögen", "contents-print": "Liste, was in Truhe oder Schrank liegt", "week-print": "Essensplan auf Papier",
      batteries: "Akkus und Batterien in deinen Geräten", holiday: "Wann niemand da ist: was vorher weg muss, Ruhe währenddessen, Einkauf danach", lent: "Behälter und Geräte, die bei anderen sind: an wen, seit wann, zurück bis", appliances: "Garantie, Rechnung, Anleitung", pets: "Wie lange das Futter reicht",
      stock: "Alle Produkte mit Menge, Mindestbestand und Preis", stats: "Verbraucht, weggeworfen, ausgegeben", journal: "Wer hat was wann entnommen", people: "Wem etwas gehört", freezer: "Was wie lange eingefroren ist",
      rescue: "Was diese Woche weg muss, einplanen oder einfrieren", supply: "Reicht der Vorrat für den Notfall?", datacare: "Fehlende Angaben nachtragen",
      "label-print": "Etiketten auf dem eigenen Drucker", quick: "Scannen per Widget, Kurzbefehl oder NFC", notify: "Täglich, was abläuft", voice: "Was du Assist sagen kannst", kitchen: "Große Ansicht für das Tablet an der Wand",
      places: "Fächer mit NFC oder QR", areas: "Räume, Schränke und was dort liegt", sections: "Reihenfolge im Laden", sizes: "Volumen deiner Behälter", data: "Sichern, übertragen, Tabelle",
      barcodes: "Gemerkte Barcodes ansehen und ändern", swap: "Was bei euch wofür einspringt", equipment: "Ofen, Grill, Töpfe und Formen für Rezepte", fields: "Eigene Angaben zu Produkten", diagnosis: "Wenn etwas langsam ist oder klemmt", settings: "Warnzeit, Budget, KI und mehr",
      grocy: "Vorrat aus Grocy holen", how: "Behälter, Beutel, Packung: was ist was", "start-setup": "Was dort steht und in welcher Reihenfolge",
    },
    // 7.58 (#512): words one looks for that are not on the page
    words: {"holiday": "urlaub reise verreisen ferien abwesend pause weg", "lent": "ausgeliehen leihen borgen nachbar oma zurück", "journal": "rückgängig zurück undo buchung verlauf", "how": "hilfe anleitung erklärung unterschied", "start-setup": "ausblenden reihenfolge sortieren", "stats": "teurer billiger preis budget ziel geld kalorien", "pets": "katze hund futter tier", "notify": "bescheid push nachricht erinnerung handy knapp warnung", "sections": "geschäft laden supermarkt abteilung reihenfolge", "equipment": "backofen pizzaofen grill auflaufform", "batteries": "fernbedienung akku", "settings": "einstellung bald ablaufend tage", "quick": "kamera scannen sticker", "data": "backup sicherung csv excel", "people": "person familie partner", "appliances": "staubsauger waschmaschine garantie beleg"},
  },
  en: {
    take: "📤 Take out",
    takeTitle: "What are you taking out?",
    takeScan: "📷 Scan",
    takeSoon: "Expiring soon:",
    takeUsed: (pack) => (pack ? "✅ 1 used up" : "✅ Used up"),
    takeThrown: (pack) => (pack ? "🗑 1 thrown away" : "🗑 Thrown away"),
    takePart: "⚖ Only a part",
    takeCard: "Open the card",
    takeOther: "‹ Something else",
    usedDone: (name) => `${name}: used up.`,
    failed: "That did not work. Please try again.",
    urgent: "Use these soon:",
    urgentAll: (n) => `Show all ${n}`,
    urgentLess: "Show fewer",
    todoMore: (n) => `${n} more`,
    boxNames: { todo: "✅ To do", early: "⏰ Start in time", month: "📊 Month, goal and budget" },
    startSetup: "⚙ Customise the start page",
    startHint: "What has to go soon and warnings are always on top. Applies to this device.",
    show: { auto: "Automatic", open: "Always open", folded: "Folded", off: "Off" },
    up: "Move up",
    down: "Move down",
    reset: "Reset",
    done: "Done",
    view: "View",
    actions: "More",
    lacking: "🛒 What do we lack?",
    lackingAll: "Show everything",
    lackingNone: "Nothing is below its minimum.",
    toList: "🛒 Onto the list",
    addRecipe: "＋ Recipe",
    fits: "✅ Fits the stock",
    aiFold: "✨ AI ideas for your leftovers",
    planned: (title, n) => `📅 Today: ${title}${n ? ` · ${n} more planned` : ""}`,
    plannedLater: (n) => `📅 ${n === 1 ? "1 dish" : `${n} dishes`} planned`,
    later: "later",
    strike: "remove",
    goingOn: "🛒 You are shopping",
    moreSearch: "Find a function …",
    moreNone: (q) => `Nothing found for “${q}”.`,
    favourites: "Favourites",
    favAdd: (name) => `Add to favourites: ${name}`,
    favRemove: (name) => `Remove from favourites: ${name}`,
    favHint: "Tap ☆ to keep something up here.",
    subs: {
      putaway: "Scan, receipt, photo or by hand", "putaway-list": "Check and complete what came in last", "photo-check": "What the AI already knows from photos",
      leftovers: "Into a container, bag or box, with a date", stocktake: "Check that everything is still there", batch: "Split one dish over several containers", cards: "Barcodes for the checkout", season: "What is ripe right now",
      labels: "QR labels on sheets", "contents-print": "List of what is in the freezer or cupboard", "week-print": "Meal plan on paper",
      batteries: "Batteries in your devices", holiday: "When nobody is at home: what has to go before, quiet meanwhile, shopping afterwards", lent: "Containers and appliances that are with others: to whom, since when, back by", appliances: "Warranty, invoice, manual", pets: "How long the food lasts",
      stock: "All products with amount, minimum and price", stats: "Used up, thrown away, spent", journal: "Who took what and when", people: "What belongs to whom", freezer: "What has been frozen for how long",
      rescue: "Plan or freeze what has to go this week", supply: "Is the stock enough for an emergency?", datacare: "Fill in what is missing",
      "label-print": "Labels on your own printer", quick: "Scan by widget, shortcut or NFC", notify: "What expires, every day", voice: "What you can say to Assist", kitchen: "Large view for the tablet on the wall",
      places: "Compartments with NFC or QR", areas: "Rooms, cupboards and what is kept there", sections: "The order in the shop", sizes: "Volume of your containers", data: "Back up, transfer, spreadsheet",
      barcodes: "See and change remembered barcodes", swap: "What stands in for what at home", equipment: "Oven, grill, pots and tins for recipes", fields: "Your own details on products", diagnosis: "When something is slow or stuck", settings: "Warning time, budget, AI and more",
      grocy: "Take over your stock from Grocy", how: "Container, bag, pack: which is which", "start-setup": "What stands there and in which order",
    },
    // 7.58 (#512): words one looks for that are not on the page
    words: {"holiday": "vacation trip travel away absent pause", "lent": "borrow lend loan neighbour grandma return", "journal": "undo revert booking history", "how": "help guide explain difference", "start-setup": "hide order sort", "stats": "dearer expensive price budget goal money calories", "pets": "cat dog food animal", "notify": "tell push message reminder phone low warning", "sections": "shop store supermarket aisle order", "equipment": "oven pizza oven grill baking dish", "batteries": "remote control rechargeable", "settings": "settings expiring days", "quick": "camera scan sticker", "data": "backup csv excel", "people": "person family partner", "appliances": "vacuum washing machine warranty receipt"},
  },
  fr: {
    take: "📤 Prendre",
    takeTitle: "Que prenez-vous ?",
    takeScan: "📷 Scanner",
    takeSoon: "Expire bientôt :",
    takeUsed: (pack) => (pack ? "✅ 1 consommé" : "✅ Consommé"),
    takeThrown: (pack) => (pack ? "🗑 1 jeté" : "🗑 Jeté"),
    takePart: "⚖ Une partie seulement",
    takeCard: "Ouvrir la fiche",
    takeOther: "‹ Autre chose",
    usedDone: (name) => `${name} : consommé.`,
    failed: "Cela n’a pas fonctionné. Veuillez réessayer.",
    urgent: "À consommer bientôt :",
    urgentAll: (n) => `Afficher les ${n}`,
    urgentLess: "Afficher moins",
    todoMore: (n) => `${n} de plus`,
    boxNames: { todo: "✅ À faire", early: "⏰ Commencer à temps", month: "📊 Mois, objectif et budget" },
    startSetup: "⚙ Personnaliser l’accueil",
    startHint: "Ce qui doit partir bientôt et les alertes restent toujours en haut. Valable pour cet appareil.",
    show: { auto: "Automatique", open: "Toujours ouvert", folded: "Replié", off: "Masqué" },
    up: "Monter",
    down: "Descendre",
    reset: "Réinitialiser",
    done: "Terminé",
    view: "Affichage",
    actions: "Plus",
    lacking: "🛒 Que manque-t-il ?",
    lackingAll: "Tout afficher",
    lackingNone: "Rien n’est sous son minimum.",
    toList: "🛒 Sur la liste",
    addRecipe: "＋ Recette",
    fits: "✅ Avec le stock",
    aiFold: "✨ Idées de l’IA pour vos restes",
    planned: (title, n) => `📅 Aujourd’hui : ${title}${n ? ` · ${n} de plus prévu${n === 1 ? "" : "s"}` : ""}`,
    plannedLater: (n) => `📅 ${n === 1 ? "1 plat prévu" : `${n} plats prévus`}`,
    later: "plus tard",
    strike: "retirer",
    goingOn: "🛒 Vous faites les courses",
    moreSearch: "Chercher une fonction …",
    moreNone: (q) => `Rien trouvé pour « ${q} ».`,
    favourites: "Favoris",
    favAdd: (name) => `Ajouter aux favoris : ${name}`,
    favRemove: (name) => `Retirer des favoris : ${name}`,
    favHint: "Touchez ☆ pour garder quelque chose ici.",
    subs: {
      putaway: "Scanner, ticket, photo ou à la main", "putaway-list": "Vérifier et compléter les derniers ajouts", "photo-check": "Ce que l’IA reconnaît déjà sur les photos",
      leftovers: "En contenant, sachet ou bac, avec une date", stocktake: "Vérifier que tout est encore là", batch: "Répartir un plat dans plusieurs contenants", cards: "Codes-barres pour la caisse", season: "Ce qui est mûr en ce moment",
      labels: "Étiquettes QR sur planches", "contents-print": "Liste du contenu du congélateur ou du placard", "week-print": "Le menu sur papier",
      batteries: "Les piles de vos appareils", holiday: "Quand personne n'est là : ce qui doit partir avant, le calme pendant, les courses après", lent: "Contenants et appareils qui sont chez d'autres : à qui, depuis quand, retour", appliances: "Garantie, facture, notice", pets: "Combien de temps dure la nourriture",
      stock: "Tous les produits avec quantité, minimum et prix", stats: "Consommé, jeté, dépensé", journal: "Qui a pris quoi et quand", people: "Ce qui appartient à qui", freezer: "Ce qui est congelé et depuis quand",
      rescue: "Prévoir ou congeler ce qui doit partir cette semaine", supply: "Le stock suffit-il en cas d’urgence ?", datacare: "Compléter ce qui manque",
      "label-print": "Étiquettes sur votre imprimante", quick: "Scanner par widget, raccourci ou NFC", notify: "Chaque jour, ce qui expire", voice: "Ce que vous pouvez dire à Assist", kitchen: "Grande vue pour la tablette au mur",
      places: "Compartiments avec NFC ou QR", areas: "Lieux, placards et leur contenu", sections: "L’ordre dans le magasin", sizes: "Volume de vos contenants", data: "Sauvegarder, transférer, tableau",
      barcodes: "Voir et modifier les codes-barres connus", swap: "Ce qui remplace quoi chez vous", equipment: "Four, grill, casseroles et moules pour les recettes", fields: "Vos propres informations sur les produits", diagnosis: "Quand c’est lent ou bloqué", settings: "Délai d’alerte, budget, IA et plus",
      grocy: "Reprendre le stock de Grocy", how: "Contenant, sachet, paquet : lequel est lequel", "start-setup": "Ce qui s'y trouve et dans quel ordre",
    },
    // 7.58 (#512): words one looks for that are not on the page
    words: {"holiday": "voyage absence partir pause congés", "lent": "prêter emprunter voisin mamie retour", "journal": "annuler réservation historique", "how": "aide mode d'emploi différence", "start-setup": "masquer ordre trier", "stats": "cher prix budget objectif argent calories", "pets": "chat chien nourriture animal", "notify": "prévenir push message rappel téléphone alerte", "sections": "magasin supermarché rayon ordre", "equipment": "four pizza gril plat", "batteries": "télécommande accu", "settings": "réglages péremption jours", "quick": "caméra scanner autocollant", "data": "sauvegarde csv excel", "people": "personne famille partenaire", "appliances": "aspirateur lave-linge garantie ticket"},
  },
  nl: {
    take: "📤 Uitnemen",
    takeTitle: "Wat neem je eruit?",
    takeScan: "📷 Scannen",
    takeSoon: "Verloopt binnenkort:",
    takeUsed: (pack) => (pack ? "✅ 1 opgebruikt" : "✅ Opgebruikt"),
    takeThrown: (pack) => (pack ? "🗑 1 weggegooid" : "🗑 Weggegooid"),
    takePart: "⚖ Alleen een deel",
    takeCard: "Kaart openen",
    takeOther: "‹ Iets anders",
    usedDone: (name) => `${name}: opgebruikt.`,
    failed: "Dat is niet gelukt. Probeer het nog eens.",
    urgent: "Dit moet binnenkort op:",
    urgentAll: (n) => `Alle ${n} tonen`,
    urgentLess: "Minder tonen",
    todoMore: (n) => `${n} meer`,
    boxNames: { todo: "✅ Te doen", early: "⏰ Op tijd beginnen", month: "📊 Maand, doel en budget" },
    startSetup: "⚙ Startpagina aanpassen",
    startHint: "Wat binnenkort weg moet en waarschuwingen staan altijd bovenaan. Geldt voor dit apparaat.",
    show: { auto: "Automatisch", open: "Altijd open", folded: "Ingeklapt", off: "Uit" },
    up: "Omhoog",
    down: "Omlaag",
    reset: "Terugzetten",
    done: "Klaar",
    view: "Weergave",
    actions: "Meer",
    lacking: "🛒 Wat ontbreekt?",
    lackingAll: "Alles tonen",
    lackingNone: "Niets onder het minimum.",
    toList: "🛒 Op de lijst",
    addRecipe: "＋ Recept",
    fits: "✅ Past bij de voorraad",
    aiFold: "✨ AI-ideeën voor je restjes",
    planned: (title, n) => `📅 Vandaag: ${title}${n ? ` · nog ${n} gepland` : ""}`,
    plannedLater: (n) => `📅 ${n === 1 ? "1 gerecht" : `${n} gerechten`} gepland`,
    later: "later",
    strike: "weg",
    goingOn: "🛒 Je bent aan het winkelen",
    moreSearch: "Functie zoeken …",
    moreNone: (q) => `Niets gevonden voor „${q}”.`,
    favourites: "Favorieten",
    favAdd: (name) => `Aan favorieten toevoegen: ${name}`,
    favRemove: (name) => `Uit favorieten halen: ${name}`,
    favHint: "Tik op ☆ om iets hierboven te houden.",
    subs: {
      putaway: "Scannen, bon, foto of met de hand", "putaway-list": "Controleren en aanvullen wat er laatst bij kwam", "photo-check": "Wat de AI al van foto's kent",
      leftovers: "In een bak, zak of doos, met datum", stocktake: "Kijken of alles er nog is", batch: "Een gerecht over meer bakken verdelen", cards: "Barcodes voor de kassa", season: "Wat nu rijp is",
      labels: "QR-etiketten op vellen", "contents-print": "Lijst van wat in de vriezer of kast ligt", "week-print": "Weekmenu op papier",
      batteries: "Batterijen in je apparaten", holiday: "Wanneer er niemand thuis is: wat vooraf op moet, rust ondertussen, boodschappen erna", lent: "Dozen en apparaten die bij anderen zijn: aan wie, sinds wanneer, terug vóór", appliances: "Garantie, factuur, handleiding", pets: "Hoe lang het voer meegaat",
      stock: "Alle producten met aantal, minimum en prijs", stats: "Opgebruikt, weggegooid, uitgegeven", journal: "Wie wat wanneer heeft gepakt", people: "Wat van wie is", freezer: "Wat hoe lang is ingevroren",
      rescue: "Wat deze week weg moet, plannen of invriezen", supply: "Is de voorraad genoeg voor nood?", datacare: "Aanvullen wat ontbreekt",
      "label-print": "Etiketten op je eigen printer", quick: "Scannen met widget, opdracht of NFC", notify: "Elke dag wat verloopt", voice: "Wat je tegen Assist kunt zeggen", kitchen: "Groot beeld voor de tablet aan de muur",
      places: "Vakken met NFC of QR", areas: "Plekken, kasten en wat daar ligt", sections: "De volgorde in de winkel", sizes: "Inhoud van je bakken", data: "Back-up, overzetten, spreadsheet",
      barcodes: "Onthouden barcodes bekijken en wijzigen", swap: "Wat bij jullie waarvoor invalt", equipment: "Oven, grill, pannen en vormen voor recepten", fields: "Eigen gegevens bij producten", diagnosis: "Als iets traag is of hapert", settings: "Waarschuwtijd, budget, AI en meer",
      grocy: "Voorraad uit Grocy overnemen", how: "Doos, zak, pak: wat is wat", "start-setup": "Wat daar staat en in welke volgorde",
    },
    // 7.58 (#512): words one looks for that are not on the page
    words: {"holiday": "reis afwezig weg pauze", "lent": "lenen geleend buren oma terug", "journal": "ongedaan boeking geschiedenis", "how": "hulp uitleg verschil", "start-setup": "verbergen volgorde sorteren", "stats": "duurder prijs budget doel geld calorieën", "pets": "kat hond voer dier", "notify": "melden push bericht herinnering telefoon waarschuwing", "sections": "winkel supermarkt afdeling volgorde", "equipment": "oven pizzaoven grill ovenschaal", "batteries": "afstandsbediening accu", "settings": "instellingen houdbaar dagen", "quick": "camera scannen sticker", "data": "back-up csv excel", "people": "persoon familie partner", "appliances": "stofzuiger wasmachine garantie bon"},
  },
};

export const viewTexts = (hass) => pickLang(TEXT, hass);

/** The boxes of the start page in their usual order. */
export const START_BOXES = ["todo", "early", "thaw", "low", "bought", "planned", "opened", "again", "household", "pets", "pharmacy", "voucher", "month", "datacare"];
const SHOW = ["auto", "open", "folded", "off"];
const PACKS = ["pack", "household", "medicine"];

/** The saved order, with boxes of a newer version at their usual place. */
export function startOrder(saved) {
  const order = (Array.isArray(saved) ? saved : []).filter((key, i, all) => START_BOXES.includes(key) && all.indexOf(key) === i);
  START_BOXES.forEach((key, i) => {
    if (order.includes(key)) return;
    const before = START_BOXES.slice(0, i).reverse().find((k) => order.includes(k));
    order.splice(before ? order.indexOf(before) + 1 : 0, 0, key);
  });
  return order;
}

/** What is saved on this device, checked. */
export function viewOptions(raw) {
  const show = raw.startShow && typeof raw.startShow === "object" ? raw.startShow : {};
  return {
    startOrder: Array.isArray(raw.startOrder) ? startOrder(raw.startOrder) : null,
    startShow: Object.fromEntries(Object.entries(show).filter(([key, value]) => START_BOXES.includes(key) && SHOW.includes(value) && value !== "auto")),
    startMoreOpen: raw.startMoreOpen === true,
    moreFavs: Array.isArray(raw.moreFavs) ? raw.moreFavs.filter((role) => typeof role === "string").slice(0, 20) : [],
    stockColumns: raw.stockColumns === true,
    printShopping: raw.printShopping === true,
  };
}

export function installView(Dashboard, { el, DOMAIN, countText, texts, saveOptions, isSoon, sortRows, daysLabel }) {
  const proto = Dashboard.prototype;
  const redraw = (self) => {
    self._sig = "";
    self._update();
  };

  /** A folded part of a page; whether it is open is kept while the page is open. */
  proto.foldNode = function foldNode(key, summary, cls = "") {
    const box = el("details", `fold ${cls}`.trim());
    box.dataset.role = `${key}-fold`;
    this._folds = this._folds || new Set();
    box.open = this._folds.has(key);
    box.addEventListener("toggle", () => (box.open ? this._folds.add(key) : this._folds.delete(key)));
    box.append(el("summary", "", summary));
    return box;
  };

  // ----- start page -----

  /** Everything that has to go soon in one list, the most urgent first; long lists end after six. */
  proto.urgentBox = function urgentBox(rows, t) {
    const vt = viewTexts(this._hass);
    const urgent = sortRows(rows.filter((r) => r.content && (isSoon(r) || (r.thawed && !r.frozen))), "date", this._lang());
    if (!urgent.length) return null;
    const box = el("section", "urgent");
    box.dataset.role = "urgent";
    const tiles = el("div", "tiles");
    const all = this._urgentAll || urgent.length <= 7;
    for (const row of all ? urgent : urgent.slice(0, 6)) tiles.append(this._soonTile(row, t));
    const head = el("div", "urgenthead");
    head.append(el("p", "lead", vt.urgent));
    if (isAdmin(this._hass)) {
      // 7.55 (#509): from when on something is in this list
      const label = inplaceTexts(this._hass).groups.dates;
      const set = button("icon", "⚙", () => this.openPageSettings("dates"), "urgent-settings");
      set.title = label;
      set.setAttribute("aria-label", label);
      head.append(set);
    }
    box.append(head, tiles);
    if (urgent.length > 7) {
      box.append(button("link", all ? vt.urgentLess : vt.urgentAll(urgent.length), () => {
        this._urgentAll = !all;
        redraw(this);
      }, "urgent-all"));
    }
    return box;
  };

  /** "To do": the first four, the rest folded. */
  proto.todoBox = function todoBox(title, lines) {
    if (!lines.length) return null;
    const box = el("section", "stat todo");
    box.dataset.role = "todo";
    const first = lines.length > 5 ? lines.slice(0, 4) : lines;
    box.append(el("h3", "", title), ...first);
    if (first.length < lines.length) {
      const more = this.foldNode("todo", viewTexts(this._hass).todoMore(lines.length - first.length));
      more.append(...lines.slice(first.length));
      box.append(more);
    }
    return box;
  };

  /**
   * The boxes in the chosen order: [key, nodes, open by itself]. "Automatic" keeps the first few open and what needs
   * something; returns what is shown and what goes into the folded block.
   */
  proto.arrangeStart = function arrangeStart(boxes) {
    const order = startOrder(this._opts.startOrder);
    const show = this._opts.startShow || {};
    const sorted = [...boxes].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0])).filter(([key]) => show[key] !== "off");
    const open = [];
    const folded = [];
    for (const [key, nodes, auto] of sorted) {
      if (show[key] === "open" || (!show[key] && auto)) open.push(...nodes);
      else folded.push([key, nodes]);
    }
    return { open, folded };
  };

  proto.startBoxName = function startBoxName(key, t) {
    return viewTexts(this._hass).boxNames[key] || t.startMoreNames[key] || t.scopes[key] || key;
  };

  proto.openStartSetup = function openStartSetup() {
    const vt = viewTexts(this._hass);
    const t = texts(this._hass);
    const list = el("div", "startsetup");
    const sides = new Set(this.scopesInUse());
    const used = (key) => !["household", "pets", "pharmacy"].includes(key) || sides.has(key);
    const keep = () => {
      saveOptions(this._opts);
      redraw(this);
    };
    const draw = (focus = null) => {
      const order = startOrder(this._opts.startOrder);
      const shown = order.filter(used);
      const move = (key, by) => {
        const other = shown[shown.indexOf(key) + by];
        const a = order.indexOf(key);
        const b = order.indexOf(other);
        [order[a], order[b]] = [order[b], order[a]];
        this._opts.startOrder = order;
        keep();
        draw([key, by < 0 ? "up" : "down"]);
      };
      list.replaceChildren(...shown.map((key, i) => {
        const name = this.startBoxName(key, t);
        const row = el("div", "startsetuprow");
        row.dataset.key = key;
        const up = button("icon", "▲", () => move(key, -1), "up");
        const down = button("icon", "▼", () => move(key, 1), "down");
        up.disabled = i === 0;
        down.disabled = i === shown.length - 1;
        up.setAttribute("aria-label", `${vt.up}: ${name}`);
        down.setAttribute("aria-label", `${vt.down}: ${name}`);
        const select = this._select(SHOW.map((k) => [k, vt.show[k]]), (this._opts.startShow || {})[key] || "auto", (value) => {
          const next = { ...(this._opts.startShow || {}) };
          if (value === "auto") delete next[key];
          else next[key] = value;
          this._opts.startShow = next;
          keep();
        }, name);
        row.append(el("span", "name", name), select, up, down);
        return row;
      }));
      if (focus) {
        const same = list.querySelector(`[data-key="${focus[0]}"] [data-role="${focus[1]}"]`);
        const next = same && same.disabled ? list.querySelector(`[data-key="${focus[0]}"] button:not(:disabled)`) : same;
        if (next) next.focus();
      }
    };
    draw();
    const buttons = el("div", "buttons");
    buttons.append(button("", vt.reset, () => {
      this._opts.startOrder = null;
      this._opts.startShow = {};
      keep();
      draw();
    }, "start-reset"), button("submit", vt.done, () => this._closeDialog(), "start-done"));
    this._form.replaceChildren(el("h2", "", vt.startSetup), el("p", "hint", vt.startHint), list, buttons);
    this._submit = null;
    this._overlay.hidden = false;
  };

  // ----- take out -----

  /** 📤 Take out: search or scan, then used up or thrown away. */
  proto.openTake = function openTake(initial = "") {
    const hass = this._hass;
    const vt = viewTexts(hass);
    const t = texts(hass);
    // like the search of the header, but a hit leads to "used up / thrown away"
    const form = this._form;
    const input = el("input");
    input.type = "search";
    input.dataset.f = "take-input";
    input.autocomplete = "off";
    input.placeholder = searchTexts(hass).placeholder;
    input.setAttribute("aria-label", vt.takeTitle);
    input.value = initial;
    const results = el("div", "searchlist");
    results.dataset.role = "take-results";
    const row = (match) => {
      const first = match.rows[0];
      const pack = PACKS.includes(first.kind);
      const place = [...new Set(match.rows.map((r) => [r.areaName, r.compartment].filter(Boolean).join(" · ")).filter(Boolean))];
      const item = button("searchrow", "", () => {
        if (pack && match.rows.length > 1) this.takeByCode("", match.name); // several places or dates: which one?
        else this.openTakeOne(first, input.value);
      }, "take-item");
      const days = match.rows.map((r) => r).filter((r) => r.days !== null).sort((a, b) => a.days - b.days)[0];
      item.append(el("span", "name", match.name), el("span", "sub", [pack ? countText(match.rows, this._lang()) : first.name, place.slice(0, 2).join(", "), days ? daysLabel(t, days) : null].filter(Boolean).join(" · ")));
      return item;
    };
    const draw = () => {
      const q = input.value.trim();
      const digits = q.replace(/\s/g, "");
      const parts = [];
      if (/^\d{8,14}$/.test(digits)) parts.push(button("primary", q, () => this.takeByCode(digits), "take-barcode"));
      if (q.length < 2) {
        const soon = sortRows(this._homeRows().filter((r) => r.content && r.kind !== "voucher" && (isSoon(r) || (r.thawed && !r.frozen))), "date", this._lang()).slice(0, 5);
        if (soon.length) parts.push(el("p", "hint", vt.takeSoon), ...soon.map((r) => row({ name: r.content, rows: [r] })));
      } else {
        const matches = this.searchMatches(q).filter((m) => m.rows[0].kind !== "voucher");
        parts.push(...matches.map(row));
        if (!matches.length && !parts.length) parts.push(el("p", "hint", searchTexts(hass).none(q)));
      }
      results.replaceChildren(...parts);
    };
    input.addEventListener("input", draw);
    input.addEventListener("keydown", (ev) => {
      if (ev.key !== "Enter") return;
      ev.preventDefault();
      const first = results.querySelector("button");
      if (first) first.click();
    });
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.close, () => this._closeDialog()));
    const barcode = this._classic._hasBarcodeScanner && this._classic._hasBarcodeScanner();
    if (barcode || (this._hasQrScanner && this._hasQrScanner())) {
      buttons.append(button("", vt.takeScan, () => {
        this._closeDialog();
        if (barcode) this.scanToTake();
        else this.scanOne();
      }, "take-scan"));
    }
    form.replaceChildren(el("h2", "", vt.takeTitle), this._clearable(input), results, buttons);
    this._submit = null;
    this._overlay.hidden = false;
    draw();
    setTimeout(() => input.isConnected && input.focus(), 0);
    return input;
  };

  proto.openTakeOne = function openTakeOne(row, back = "") {
    const vt = viewTexts(this._hass);
    const t = texts(this._hass);
    const pack = PACKS.includes(row.kind);
    const status = el("p", "error");
    const list = el("div", "choices takechoices");
    const book = async (outcome) => {
      for (const b of list.querySelectorAll("button")) b.disabled = true;
      try {
        await this._hass.callWS(pack ? { type: `${DOMAIN}/pack_take`, device_id: row.id, outcome } : { type: `${DOMAIN}/empty`, device_id: row.id, outcome });
      } catch (err) {
        status.textContent = (err && err.message) || vt.failed;
        for (const b of list.querySelectorAll("button")) b.disabled = false;
        return;
      }
      this._closeDialog();
      this.showNotice(outcome === "thrown" ? t.tileThrownDone(row.content) : vt.usedDone(row.content), [...this.undoAction({ deviceId: row.id, content: row.content }), ...(this.whyActions(row.content, outcome, row.id) || [])]); // 7.58 (#512): undo
    };
    list.append(
      button("moreitem", vt.takeUsed(pack), () => book("eaten"), "take-used"),
      button("moreitem", vt.takeThrown(pack), () => book("thrown"), "take-thrown"),
    );
    if (row.kind === "pack") list.append(button("moreitem", vt.takePart, () => this.openTakeAmount(row.id), "take-part"));
    list.append(button("moreitem", vt.takeCard, () => {
      this._closeDialog();
      this.openContainer(row);
    }, "take-card"));
    const buttons = el("div", "buttons");
    buttons.append(button("", vt.takeOther, () => this.openTake(back), "take-back"));
    this._form.replaceChildren(
      el("h2", "", row.content),
      el("p", "hint", [pack ? countText([row], this._lang()) : row.name, row.areaName, row.compartment, row.days !== null ? daysLabel(t, row) : null].filter(Boolean).join(" · ")),
      list, status, buttons,
    );
    this._submit = null;
    this._overlay.hidden = false;
  };

  // ----- More -----

  proto.moreSub = function moreSub(role) {
    return viewTexts(this._hass).subs[role.replace(/^menu-/, "")] || null;
  };

  proto._renderMore = function _renderMore() {
    const hass = this._hass;
    const t = texts(hass);
    const vt = viewTexts(hass);
    const frag = document.createDocumentFragment();
    const sections = this._moreItems().map(([key, items]) => [key, items.filter(([, , visible]) => visible)]).filter(([, items]) => items.length);
    const all = sections.flatMap(([, items]) => items);
    const favs = this._opts.moreFavs || [];
    const item = ([role, label, , run, own], inFavs = false) => {
      const row = el("div", "morerow");
      const sub = own || this.moreSub(role);
      const btn = button("moreitem", "", run, inFavs ? `fav-${role}` : role);
      btn.append(el("span", "label", label));
      if (sub) btn.append(el("span", "sub", sub));
      const on = favs.includes(role);
      const star = button("star", on ? "★" : "☆", () => {
        this._opts.moreFavs = on ? favs.filter((r) => r !== role) : [...favs, role];
        saveOptions(this._opts);
        redraw(this);
      });
      star.dataset.star = role;
      star.setAttribute("aria-pressed", String(on));
      star.setAttribute("aria-label", (on ? vt.favRemove : vt.favAdd)(label));
      row.append(btn, star);
      return row;
    };
    const section = (key, title, rows) => {
      const box = el("section", "more");
      box.dataset.section = key;
      box.append(el("h3", "", title), ...rows);
      return box;
    };
    if (!this._moreInput) {
      const input = el("input");
      input.type = "search";
      input.autocomplete = "off";
      input.dataset.role = "more-search";
      input.addEventListener("input", () => {
        this._moreQuery = input.value;
        if (this._drawMore) this._drawMore();
      });
      this._moreInput = input;
    }
    const input = this._moreInput;
    input.placeholder = vt.moreSearch;
    input.setAttribute("aria-label", vt.moreSearch);
    const bar = el("div", "bar search");
    bar.append(this._clearable(input));
    const list = el("div");
    const hint = this._aiSetupHint();
    this._drawMore = () => {
      const q = (this._moreQuery || "").trim().toLocaleLowerCase();
      if (q) {
        const matches = ([role, label, , , own]) => `${label} ${own || this.moreSub(role) || ""} ${(vt.words || {})[role.replace(/^menu-/, "")] || ""}`.toLocaleLowerCase().includes(q);
        const hits = all.filter(matches);
        const reserved = this.reservedItems(matches); // 7.63 (#517): there, but not for this person
        if (reserved && !hits.length) {
          list.replaceChildren(reserved);
          return;
        }
        list.replaceChildren(hits.length ? section("hits", vt.moreSearch.replace(/ ?…$/, ""), hits.map((x) => item(x))) : el("p", "note", vt.moreNone(this._moreQuery.trim())), ...(reserved ? [reserved] : []));
        return;
      }
      const chosen = favs.map((role) => all.find(([r]) => r === role)).filter(Boolean);
      list.replaceChildren(
        chosen.length ? section("favourites", `★ ${vt.favourites}`, chosen.map((x) => item(x, true))) : el("p", "hint favhint", vt.favHint),
        ...sections.map(([key, items]) => section(key, t.moreSections[key], items.map((x) => item(x)))),
        ...(hint ? [hint] : []),
        ...[this.reservedItems()].filter(Boolean),
      );
    };
    this._drawMore();
    frag.append(bar, list);
    this._main.replaceChildren(frag);
  };

  // ----- stock: what is missing -----

  /** "What do we lack?" shows only products below their minimum. */
  proto.lackingChip = function lackingChip(products) {
    const vt = viewTexts(this._hass);
    const n = products.filter((p) => p.low).length;
    if (!n && !this._onlyLacking) return null;
    const b = button(`chip${this._onlyLacking ? " active" : ""}`, this._onlyLacking ? vt.lackingAll : `${vt.lacking} (${n})`, () => {
      this._onlyLacking = !this._onlyLacking;
      redraw(this);
    }, "stock-lacking");
    b.setAttribute("aria-pressed", String(!!this._onlyLacking));
    return b;
  };

  proto.openLacking = function openLacking() {
    this._onlyLacking = true;
    if (!["food", "household", "pets"].includes(this._opts.scope)) this._opts.scope = "food";
    this.setView("stock");
  };

  proto.toListButton = function toListButton(p) {
    const vt = viewTexts(this._hass);
    const b = button("link", vt.toList, async () => {
      b.disabled = true;
      await this.putOnList(p.name);
      b.disabled = false;
    }, "stock-to-list");
    b.setAttribute("aria-label", `${vt.toList}: ${p.name}`);
    return b;
  };

  // ----- the running cooking mode, on every page -----

  proto.cookResume = function cookResume(label) {
    if (!this._cooking) return null;
    return this.tickResume(button("chip resume", "", () => this.showCooking(), "cook-resume"), `${label}: ${this.cookedTitles().join(" + ")}`); // 7.62 (#516): with the timer
  };

}
