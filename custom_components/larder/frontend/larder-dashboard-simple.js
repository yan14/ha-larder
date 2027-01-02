/**
 * Larder dashboard (6.28, Block 75): simpler to get started.
 *
 * #320 "reusable containers?" in Let's go (feature switch), #321 notifications from the dashboard (phone, test push,
 * blueprints with one-tap import), #323 watch a product that is not in stock yet (minimum stock).
 * 6.29 (Block 76): #324 undo in the toast instead of a question, #325 weekday chips and the free days of the week.
 * `installSimple` attaches the methods to the dashboard class.
 */

const { button, field } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const REPO = "https://github.com/yan14/ha-larder/blob/main/blueprints/automation/larder/";
/** 7.47 (#500): one for all alerts, one for what ends, one for the reviews – they come first. */
export const BLUEPRINTS = ["expiry_notification", "alerts", "ending_soon", "reviews", "rescue_list", "meal_today"];
/** 6.32 (#330): the other blueprints, behind "More blueprints" – so the dialog really has every one. */
export const MORE_BLUEPRINTS = ["morning_briefing", "opened_reminder", "store_reminder", "shopping_started", "shopping_done", "put_away", "delivery_day", "offer_alerts", "fridge_door", "door_open", "compartment_announce", "cooking_timer", "after_cooking", "tag_take", "appliance_take", "print_label"];
/** 7.47 (#500): a single topic each, all of them part of a combined one above. */
export const SINGLE_BLUEPRINTS = ["battery_alerts", "stock_alerts", "stocktake_due", "budget", "temperature_alert", "medicine_reminder", "warranty_reminder", "weekly_review", "monthly_report", "year_review"];

/** my.home-assistant.io link that opens the import dialog of a Larder blueprint. */
export function blueprintImportUrl(name) {
  return `https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=${encodeURIComponent(`${REPO}${name}.yaml`)}`;
}

const TEXT = {
  de: {
    taken: (name) => `${name || "Eine Packung"}: 1 verbraucht.`,
    undo: "↩ Rückgängig",
    wasThrown: "🗑 War weggeworfen",
    undone: "Rückgängig gemacht.",
    rethrown: "Als weggeworfen gebucht.",
    undoFailed: "Rückgängig ging nicht mehr – im Journal (Mehr → 📒 Journal) geht es noch.",
    today: "Heute",
    tomorrow: "Morgen",
    freeTitle: "Noch frei",
    freeDay: (label) => `＋ ${label}`,
    containersStep: "Wiederverwendbare Behälter?",
    containersHint: "Boxen mit QR-Code oder NFC-Tag, z. B. Zwilling Fresh & Save. Ohne sie zeigt Larder nur Packungen und Beutel.",
    containersYes: "Ja, mit Behältern",
    containersNo: "Nein, nur Packungen",
    containersSaved: (on) => (on ? "Behälter sind eingeschaltet." : "Nur Packungen – die Behälter sind ausgeblendet (Einstellungen → Funktionen)."),
    notifyStep: "Erinnerung aufs Handy",
    notifyStepHint: "Jeden Tag eine Push mit dem, was bald abläuft.",
    notifyButton: "🔔 Einrichten",
    reminder: "🔔 Erinnerung aufs Handy einrichten",
    reminderLater: "Später",
    menu: "🔔 Benachrichtigungen",
    title: "🔔 Benachrichtigungen",
    intro: "Die tägliche Erinnerung schaltest du gleich hier ein. Für alles andere gibt es weiter unten fertige Vorlagen.",
    phone: "Dein Handy",
    noPhone: "Kein Handy gefunden – in der Home Assistant App anmelden, dann erscheint es hier.",
    copyHint: "Beim Einrichten bei „Push notification“ eintragen:",
    copy: "Kopieren",
    copied: "Kopiert.",
    test: "🧪 Testnachricht",
    testTitle: "Larder",
    testMessage: "So sieht eine Erinnerung von Larder aus. 🥫",
    testSent: "Testnachricht geschickt.",
    testFailed: "Die Testnachricht ging nicht raus.",
    import: "Einrichten",
    adminOnly: "Diese Nachrichten richtet ein Administrator ein. Mit „📨 Admin fragen“ schickst du einem eine fertige Nachricht.",
    selfTitle: "Das kannst du selbst",
    selfHint: "Eine Testnachricht schicken und Produkte beobachten geht ohne Administrator, genau wie die tägliche Erinnerung oben.",
    askAdmin: "📨 Admin fragen",
    askLabel: "einen Administrator bitten",
    askCopied: "Nachricht kopiert – schick sie einem Administrator.",
    askMessage: (title, url, action) => `Kannst du bitte in Home Assistant den Larder-Blueprint „${title}“ importieren und eine Automatisierung daraus erstellen${action ? ` – mit meinem Handy ${action}` : ""}? Import: ${url}`,
    steps: "So geht's: Einrichten antippen → Home Assistant öffnet sich → „Blueprint importieren“ → „Automatisierung erstellen“ → Handy eintragen → Speichern.",
    singleBlueprints: (n) => `Einzeln statt gemeinsam (${n})`,
    singleHint: "Diese Themen stecken schon in „Meldungen“, „Was bald endet“ und „Rückblicke“. Wer sie benutzt, muss nichts ändern. Nimm nicht beides, sonst kommt manches doppelt.",
    blueprints: {
      alerts: ["Meldungen", "Bald leer, Rückrufe, Batterien, Wechsel, Budget, Inventur, zu warm – eine Automation, ein Schalter je Thema."],
      ending_soon: ["Was bald endet", "Medikamente, Gutscheine, Garantien und auf Wunsch Angebrochenes in einer Nachricht."],
      reviews: ["Rückblicke", "Woche, Monat und Jahr: gegessen, gerettet, weggeworfen."],
      morning_briefing: ["Morgenansage", "Ein Lautsprecher sagt, was es heute gibt, was auftauen muss und was abläuft."],
      shopping_done: ["Einkauf fertig", "„Anna war bei Rewe: 12 Artikel. Noch offen: 3.“ – mit Einräumen."],
      put_away: ["Eingeräumt", "Eine Nachricht über alles Neue, auf Wunsch nur für einen Ort oder nur ohne MHD."],
      door_open: ["Tür zu lange offen", "Wenn die Kühlschranktür offen steht, auf Wunsch mit Temperatur."],
      expiry_notification: ["Tägliche Zusammenfassung", "Was bald abläuft, mit Knöpfen Verbraucht, Einfrieren, +2 Tage – der wichtigste."],
      battery_alerts: ["Batterien, Akkus & Wechsel", "Wenn ein Gerät fast leere Batterien hat, ein Akku geladen oder etwas gewechselt werden muss – mit Knopf „Gewechselt“."],
      stocktake_due: ["Inventur der Woche", "Samstags ein Fach zum Durchsehen."],
      medicine_reminder: ["Medikamente & Gutscheine", "Was in der Hausapotheke abläuft und Gutscheine vor dem Verfall."],
      weekly_review: ["Wochenrückblick", "Gegessen und weggeworfen, was nächste Woche abläuft."],
      rescue_list: ["Retten-Liste", "Was diese Woche weg muss, mit „In den Wochenplan“."],
      meal_today: ["Was gibt's heute?", "Das geplante Gericht am Nachmittag."],
      stock_alerts: ["Bald leer, Rückrufe, Wechsel", "Wenn etwas ausgeht, zurückgerufen wird oder gewechselt werden muss."],
      opened_reminder: ["Angebrochenes", "Einmal pro Woche, was angebrochen ist und bald weg muss."],
      store_reminder: ["Erinnerung im Laden", "Beim Betreten eines Ladens, was dort noch auf der Liste steht."],
      shopping_started: ["Einkauf gestartet", "„Anna ist im Laden – fehlt noch was?“, wenn jemand „Ich gehe einkaufen“ tippt."],
      delivery_day: ["Liefertag", "Am Liefertag der Online-Bestellung, mit Einräumen."],
      monthly_report: ["Monatsbericht", "Der Vormonat im Vergleich."],
      year_review: ["Jahresrückblick", "Am 1. Januar das Vorjahr."],
      fridge_door: ["Ansage am Kühlschrank", "Wenn die Kühlschranktür aufgeht und heute etwas weg muss."],
      compartment_announce: ["Ansage an den Fächern", "Ein Lautsprecher sagt, was in einem Fach liegt, wenn sein Tag oder Etikett gescannt wird."],
      cooking_timer: ["Kochtimer", "Ansage oder Push, wenn ein Timer im Kochmodus abgelaufen ist."],
      warranty_reminder: ["Garantien", "Bevor die Garantie eines Geräts endet."],
      temperature_alert: ["Zu warm", "Gefrierschrank oder Kühlschrank ist zu warm – und wenn er wieder kalt ist. Braucht einen Temperatursensor am Ort."],
      print_label: ["Etikett drucken", "Gibt Etiketten nach dem Einlagern an deinen Etikettendrucker."],
      tag_take: ["Per Tag oder QR-Code entnehmen", "Tag scannen (z. B. am Klopapier) – das Handy fragt „1× Klopapier entnehmen?“, Ja bucht es aus und sagt, wie viel noch da ist."],
      appliance_take: ["Gerät bucht selbst", "Kaffeemaschine, Futterautomat oder Spülmaschine fertig – eine feste Menge (z. B. 18 g Kaffeebohnen) geht aus dem Vorrat, auf Wunsch mit Push und ↩ Rückgängig."],
      after_cooking: ["Nach dem Kochen", "Einige Zeit nach „Gekocht“ eine Erinnerung, z. B. „Lasagne – Spülmaschine starten?“, oder eine eigene Aktion."],
      budget: ["Monatsbudget", "Einmal bei 80 % und einmal bei 100 % des Budgets für Lebensmittel und Haushalt."],
      offer_alerts: ["Angebote, die ihr braucht", "Push, wenn etwas von der Liste, Knappes oder oft Gekauftes im Angebot ist – höchstens einmal pro Woche und Produkt."],
    },
    moreBlueprints: (n) => `Weitere Nachrichten (${n})`,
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
    taken: (name) => `${name || "A pack"}: 1 used.`,
    undo: "↩ Undo",
    wasThrown: "🗑 It was thrown away",
    undone: "Undone.",
    rethrown: "Booked as thrown away.",
    undoFailed: "Undo is no longer possible – the journal (More → 📒 Journal) still can.",
    today: "Today",
    tomorrow: "Tomorrow",
    freeTitle: "Still free",
    freeDay: (label) => `＋ ${label}`,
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
    intro: "Switch on the daily reminder right here. For everything else there are ready-made templates further down.",
    phone: "Your phone",
    noPhone: "No phone found – sign in with the Home Assistant app, then it shows up here.",
    copyHint: "When setting it up, enter at “Push notification”:",
    copy: "Copy",
    copied: "Copied.",
    test: "🧪 Test message",
    testTitle: "Larder",
    testMessage: "This is what a reminder from Larder looks like. 🥫",
    testSent: "Test message sent.",
    testFailed: "The test message could not be sent.",
    import: "Set up",
    adminOnly: "An administrator sets up these messages. “📨 Ask an admin” sends one a ready-made message.",
    selfTitle: "What you can do yourself",
    selfHint: "Sending a test message and watching products works without an administrator, just like the daily reminder above.",
    askAdmin: "📨 Ask an admin",
    askLabel: "ask an administrator",
    askCopied: "Message copied – send it to an administrator.",
    askMessage: (title, url, action) => `Could you import the Larder blueprint “${title}” in Home Assistant and create an automation from it${action ? ` – with my phone ${action}` : ""}? Import: ${url}`,
    steps: "How: tap Set up → Home Assistant opens → “Import blueprint” → “Create automation” → enter your phone → Save.",
    singleBlueprints: (n) => `Single ones instead (${n})`,
    singleHint: "These topics are already part of “Alerts”, “What ends soon” and “Reviews”. If you use them, nothing has to change. Do not use both, or some messages come twice.",
    blueprints: {
      alerts: ["Alerts", "Running low, recalls, batteries, changes, budget, stocktake, too warm – one automation, a switch for each."],
      ending_soon: ["What ends soon", "Medicines, vouchers, warranties and, if you like, opened food in one message."],
      reviews: ["Reviews", "Week, month and year: eaten, rescued, thrown away."],
      morning_briefing: ["Morning announcement", "A speaker says what is for dinner, what has to thaw and what expires."],
      shopping_done: ["Shopping done", "“Anna was at Rewe: 12 items. Still open: 3.” – with Put away."],
      put_away: ["Put away", "One message with everything new, if you like only for one place or only without a date."],
      door_open: ["Door open too long", "When the fridge door stays open, with the temperature if you like."],
      expiry_notification: ["Daily summary", "What expires soon, with buttons Used, Freeze, +2 days – the most important one."],
      battery_alerts: ["Batteries, rechargeables & changes", "When a device runs low on batteries, a rechargeable needs charging or something must be changed – with a button “Changed”."],
      stocktake_due: ["Stocktake of the week", "On Saturdays one compartment to check."],
      medicine_reminder: ["Medicines & vouchers", "What expires in the medicine cabinet and vouchers before they expire."],
      weekly_review: ["Weekly review", "Eaten and thrown away, what expires next week."],
      rescue_list: ["Rescue list", "What has to go this week, with “Into the meal plan”."],
      meal_today: ["What's for dinner?", "The planned dish in the afternoon."],
      stock_alerts: ["Running low, recalls, changes", "When something runs out, is recalled or must be changed."],
      opened_reminder: ["Opened items", "Once a week, what is opened and must go soon."],
      store_reminder: ["Reminder at the store", "When you enter a store, what is still on the list there."],
      shopping_started: ["Shopping started", "“Anna is at the store – anything missing?” when someone taps “I am going shopping”."],
      delivery_day: ["Delivery day", "On the delivery day of the online order, with Put away."],
      monthly_report: ["Monthly report", "The previous month compared."],
      year_review: ["Year review", "On 1 January the previous year."],
      fridge_door: ["Announcement at the fridge", "When the fridge door opens and something must go today."],
      compartment_announce: ["Announcement at the compartments", "A speaker says what is in a compartment when its tag or label is scanned."],
      cooking_timer: ["Cooking timer", "An announcement or push when a timer of the cooking mode is done."],
      warranty_reminder: ["Warranties", "Before the warranty of an appliance ends."],
      temperature_alert: ["Too warm", "Freezer or fridge is too warm – and when it is cold again. Needs a temperature sensor at the place."],
      print_label: ["Print label", "Hands labels to your label printer after putting away."],
      tag_take: ["Take by tag or QR code", "Scan a tag (e.g. at the toilet paper) – the phone asks “Take 1× toilet paper?”, Yes takes it out and says how much is left."],
      appliance_take: ["Appliance books itself", "Coffee machine, pet feeder or dishwasher done – a fixed amount (e.g. 18 g of coffee beans) leaves the stock, with a push and ↩ Undo if you like."],
      after_cooking: ["After cooking", "Some time after “Cooked” a reminder, e.g. “Lasagne – start the dishwasher?”, or an action of your own."],
      budget: ["Monthly budget", "Once at 80 % and once at 100 % of the budget for food and household."],
      offer_alerts: ["Offers you need", "A push when something on the list, running low or bought often is on offer – at most once a week per product."],
    },
    moreBlueprints: (n) => `More messages (${n})`,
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
    taken: (name) => `${name || "Un paquet"} : 1 consommé.`,
    undo: "↩ Annuler",
    wasThrown: "🗑 C'était jeté",
    undone: "Annulé.",
    today: "Aujourd'hui",
    tomorrow: "Demain",
    freeTitle: "Encore libre",
    containersStep: "Contenants réutilisables ?",
    containersHint: "Contenants avec code QR ou tag NFC, p. ex. Zwilling Fresh & Save. Sans eux, Larder n'affiche que paquets et sachets.",
    containersYes: "Oui, avec contenants",
    containersNo: "Non, seulement des paquets",
    containersSaved: (on) => (on ? "Les contenants sont activés." : "Seulement des paquets – les contenants sont masqués (Paramètres → Fonctions)."),
    notifyStep: "Un rappel sur ton téléphone",
    notifyStepHint: "Chaque jour une notification avec ce qui expire bientôt.",
    notifyButton: "🔔 Configurer",
    reminder: "🔔 Configurer un rappel sur le téléphone",
    reminderLater: "Plus tard",
    menu: "🔔 Notifications",
    title: "🔔 Notifications",
    intro: "Active le rappel quotidien ici même. Pour tout le reste, il y a des modèles prêts plus bas.",
    phone: "Ton téléphone",
    noPhone: "Aucun téléphone trouvé – connecte-toi avec l'app Home Assistant.",
    copyHint: "À la configuration, saisir dans « Push notification » :",
    copy: "Copier",
    copied: "Copié.",
    test: "🧪 Message test",
    testMessage: "Voici à quoi ressemble un rappel de Larder. 🥫",
    testSent: "Message test envoyé.",
    testFailed: "Le message test n'a pas pu être envoyé.",
    import: "Configurer",
    adminOnly: "Un administrateur configure ces messages. « 📨 Demander à un admin » lui envoie un message tout prêt.",
    selfTitle: "Ce que tu peux faire toi-même",
    selfHint: "Envoyer un message de test et surveiller des produits fonctionne sans administrateur, comme le rappel quotidien ci-dessus.",
    askAdmin: "📨 Demander à un admin",
    askLabel: "demander à un administrateur",
    askCopied: "Message copié – envoie-le à un administrateur.",
    askMessage: (title, url, action) => `Peux-tu importer le blueprint Larder « ${title} » dans Home Assistant et en créer une automatisation${action ? ` – avec mon téléphone ${action}` : ""} ? Import : ${url}`,
    watch: "👁 Surveiller un produit",
    watchTitle: "Surveiller un produit",
    watchName: "Produit",
    watchNamePlaceholder: "p. ex. café",
    watchMin: "Toujours au moins",
    watchSave: "Surveiller",
    rethrown: "Enregistré comme jeté.",
    undoFailed: "Annuler n'est plus possible – le journal (Plus → 📒 Journal) le peut encore.",
    freeDay: (label) => `＋ ${label}`,
    testTitle: "Larder",
    steps: "Comment : touche Configurer → Home Assistant s’ouvre → « Import blueprint » → « Create automation » → indique ton téléphone → Enregistrer.",
    moreBlueprints: (n) => `Autres messages (${n})`,
    watchIntro: "Pour les produits absents en ce moment : Larder les met sur la liste de courses dès qu'il y en a moins que le minimum – donc tout de suite.",
    watchSaved: (name, min) => `${name} : au moins ${min} – sur la liste de courses.`,
    watchFailed: "Impossible d'enregistrer.",
    singleBlueprints: (n) => `Séparément (${n})`,
    singleHint: "Ces sujets font déjà partie de « Alertes », « Ce qui se termine bientôt » et « Bilans ». Si tu les utilises, rien à changer. N'utilise pas les deux, sinon certains messages arrivent deux fois.",
    blueprints: {
      alerts: ["Alertes", "Bientôt vide, rappels, piles, remplacements, budget, inventaire, trop chaud – une automatisation, un interrupteur par sujet."],
      ending_soon: ["Ce qui se termine bientôt", "Médicaments, bons, garanties et, si tu veux, produits entamés dans un seul message."],
      reviews: ["Bilans", "Semaine, mois et année : consommé, sauvé, jeté."],
      morning_briefing: ["Annonce du matin", "Un haut-parleur dit le plat du jour, ce qui doit décongeler et ce qui expire."],
      shopping_done: ["Courses terminées", "« Anna a fait les courses chez Rewe : 12 articles. Encore sur la liste : 3. » – avec Ranger."],
      put_away: ["Rangé", "Un message avec tout ce qui est nouveau, au choix pour un seul lieu ou seulement sans date."],
      door_open: ["Porte ouverte trop longtemps", "Quand la porte du réfrigérateur reste ouverte, au choix avec la température."],
      expiry_notification: ["Résumé du jour", "Ce qui expire bientôt, avec les boutons Consommé, Congeler, +2 jours – le plus important."],
      battery_alerts: ["Piles, accus & remplacements", "Quand un appareil a des piles presque vides, qu'un accu doit être chargé ou qu'il faut remplacer quelque chose – avec un bouton « Changé »."],
      stocktake_due: ["Inventaire de la semaine", "Le samedi, un compartiment à vérifier."],
      medicine_reminder: ["Médicaments & bons", "Ce qui expire dans l'armoire à pharmacie et les bons avant leur échéance."],
      weekly_review: ["Bilan de la semaine", "Consommé et jeté, ce qui expire la semaine prochaine."],
      rescue_list: ["Liste à sauver", "Ce qui doit partir cette semaine, avec « Au menu »."],
      meal_today: ["Qu'est-ce qu'on mange ?", "Le plat prévu, l'après-midi."],
      stock_alerts: ["Bientôt vide, rappels, remplacements", "Quand quelque chose s'épuise, est rappelé ou doit être remplacé."],
      opened_reminder: ["Produits entamés", "Une fois par semaine, ce qui est entamé et doit partir bientôt."],
      store_reminder: ["Rappel au magasin", "En entrant dans un magasin, ce qui est encore sur la liste."],
      shopping_started: ["Courses commencées", "« Anna est au magasin – il manque quelque chose ? » quand quelqu'un touche « Je fais les courses »."],
      delivery_day: ["Jour de livraison", "Le jour de livraison de la commande en ligne, avec Ranger."],
      monthly_report: ["Bilan mensuel", "Le mois précédent en comparaison."],
      year_review: ["Bilan de l'année", "Le 1er janvier, l'année précédente."],
      fridge_door: ["Annonce au réfrigérateur", "Quand la porte du réfrigérateur s'ouvre et que quelque chose doit partir aujourd'hui."],
      compartment_announce: ["Annonce aux compartiments", "Un haut-parleur dit ce que contient un compartiment quand son tag ou son étiquette est scanné."],
      cooking_timer: ["Minuteur cuisine", "Une annonce ou un push quand un minuteur du mode cuisine est terminé."],
      warranty_reminder: ["Garanties", "Avant la fin de la garantie d'un appareil."],
      temperature_alert: ["Trop chaud", "Congélateur ou réfrigérateur trop chaud – et quand il est de nouveau froid. Nécessite un capteur de température dans le lieu."],
      print_label: ["Imprimer l'étiquette", "Transmet les étiquettes à votre imprimante après le rangement."],
      tag_take: ["Prendre par tag ou QR code", "Scanne un tag (p. ex. au papier toilette) – le téléphone demande « Prendre 1× papier toilette ? », Oui le retire et dit ce qui reste."],
      appliance_take: ["Un appareil enregistre", "Machine à café, distributeur de croquettes ou lave-vaisselle terminé – une quantité fixe (p. ex. 18 g de café) quitte le stock, avec notification et ↩ Annuler si tu veux."],
      after_cooking: ["Après la cuisine", "Quelque temps après « Cuisiné », un rappel, p. ex. « Lasagnes – lancer le lave-vaisselle ? », ou une action à toi."],
      budget: ["Budget mensuel", "Une fois à 80 % et une fois à 100 % du budget pour l'alimentation et la maison."],
      offer_alerts: ["Promotions utiles", "Un push quand un article de la liste, presque épuisé ou souvent acheté est en promotion – au plus une fois par semaine et par produit."],
    },
    cancel: "Annuler",
    close: "Fermer",
  },
  nl: {
    taken: (name) => `${name || "Een verpakking"}: 1 op.`,
    undo: "↩ Ongedaan maken",
    wasThrown: "🗑 Weggegooid",
    undone: "Ongedaan gemaakt.",
    today: "Vandaag",
    tomorrow: "Morgen",
    freeTitle: "Nog vrij",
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
    import: "Instellen",
    watch: "👁 Product volgen",
    watchTitle: "Product volgen",
    watchName: "Product",
    watchMin: "Altijd minstens",
    watchSave: "Volgen",
    containersSaved: (on) => (on ? "Dozen staan aan." : "Alleen verpakkingen – dozen zijn verborgen (Instellingen → Functies)."),
    intro: "Zet de dagelijkse herinnering hier meteen aan. Voor al het andere staan verderop kant-en-klare sjablonen.",
    noPhone: "Geen telefoon gevonden – meld je aan met de Home Assistant-app, dan verschijnt hij hier.",
    copyHint: "Vul bij het importeren in bij „Push notification”:",
    testTitle: "Larder",
    testMessage: "Zo ziet een herinnering van Larder eruit. 🥫",
    testSent: "Testbericht verstuurd.",
    testFailed: "Het testbericht kon niet worden verstuurd.",
    adminOnly: "Een beheerder stelt deze meldingen in. Met „📨 Beheerder vragen” stuur je er een kant-en-klaar bericht.",
    selfTitle: "Dit kun je zelf",
    selfHint: "Een testbericht sturen en producten volgen lukt zonder beheerder, net als de dagelijkse herinnering hierboven.",
    askAdmin: "📨 Beheerder vragen",
    askLabel: "een beheerder vragen",
    askCopied: "Bericht gekopieerd – stuur het naar een beheerder.",
    askMessage: (title, url, action) => `Kun je in Home Assistant de Larder-blueprint „${title}” importeren en er een automatisering van maken${action ? ` – met mijn telefoon ${action}` : ""}? Import: ${url}`,
    rethrown: "Geboekt als weggegooid.",
    undoFailed: "Ongedaan maken kan niet meer – het logboek (Meer → 📒 Logboek) wel.",
    freeDay: (label) => `＋ ${label}`,
    steps: "Zo: tik op Instellen → Home Assistant gaat open → „Import blueprint” → „Create automation” → je telefoon invullen → Opslaan.",
    moreBlueprints: (n) => `Meer meldingen (${n})`,
    watchIntro: "Voor producten die er nu niet zijn: Larder zet ze op de boodschappenlijst zodra er minder dan het minimum is – dus meteen.",
    watchNamePlaceholder: "bijv. koffie",
    watchSaved: (name, min) => `${name}: minstens ${min} – op de boodschappenlijst.`,
    watchFailed: "Kon niet worden opgeslagen.",
    singleBlueprints: (n) => `Los in plaats van samen (${n})`,
    singleHint: "Deze onderwerpen zitten al in „Meldingen”, „Wat binnenkort eindigt” en „Overzichten”. Wie ze gebruikt, hoeft niets te veranderen. Gebruik niet allebei, anders komen sommige berichten dubbel.",
    blueprints: {
      alerts: ["Meldingen", "Bijna op, terugroepacties, batterijen, vervangen, budget, inventaris, te warm – één automatisering, een schakelaar per onderwerp."],
      ending_soon: ["Wat binnenkort eindigt", "Medicijnen, bonnen, garanties en desgewenst aangebroken producten in één bericht."],
      reviews: ["Overzichten", "Week, maand en jaar: opgegeten, gered, weggegooid."],
      morning_briefing: ["Ochtendbericht", "Een speaker zegt wat jullie eten, wat moet ontdooien en wat verloopt."],
      shopping_done: ["Boodschappen klaar", "„Anna was bij Rewe: 12 artikelen. Nog open: 3.” – met Opbergen."],
      put_away: ["Opgeborgen", "Eén bericht met alles wat nieuw is, desgewenst voor één plek of alleen zonder datum."],
      door_open: ["Deur te lang open", "Als de koelkastdeur open blijft staan, desgewenst met temperatuur."],
      expiry_notification: ["Dagelijks overzicht", "Wat binnenkort verloopt, met knoppen Op, Invriezen, +2 dagen – de belangrijkste."],
      battery_alerts: ["Batterijen, accu's & vervangen", "Als een apparaat bijna lege batterijen heeft, een accu opgeladen of iets vervangen moet worden – met een knop „Vervangen”."],
      stocktake_due: ["Inventaris van de week", "Op zaterdag één vak om te controleren."],
      medicine_reminder: ["Medicijnen & bonnen", "Wat in het medicijnkastje verloopt en bonnen voordat ze verlopen."],
      weekly_review: ["Weekoverzicht", "Opgegeten en weggegooid, wat volgende week verloopt."],
      rescue_list: ["Redlijst", "Wat deze week op moet, met „In het weekmenu”."],
      meal_today: ["Wat eten we?", "Het geplande gerecht in de middag."],
      stock_alerts: ["Bijna op, terugroepacties, vervangen", "Als iets opraakt, wordt teruggeroepen of vervangen moet worden."],
      opened_reminder: ["Aangebroken producten", "Eén keer per week wat aangebroken is en binnenkort op moet."],
      store_reminder: ["Herinnering in de winkel", "Bij het binnenlopen van een winkel wat daar nog op de lijst staat."],
      shopping_started: ["Boodschappen gestart", "„Anna is in de winkel – mist er nog iets?” als iemand op „Ik ga boodschappen doen” tikt."],
      delivery_day: ["Bezorgdag", "Op de bezorgdag van de online bestelling, met Opbergen."],
      monthly_report: ["Maandoverzicht", "De vorige maand vergeleken."],
      year_review: ["Jaaroverzicht", "Op 1 januari het vorige jaar."],
      fridge_door: ["Melding bij de koelkast", "Als de koelkastdeur opengaat en er vandaag iets op moet."],
      compartment_announce: ["Melding bij de vakken", "Een speaker zegt wat er in een vak ligt als de tag of het etiket wordt gescand."],
      cooking_timer: ["Kooktimer", "Een melding of push als een timer van de kookmodus klaar is."],
      warranty_reminder: ["Garanties", "Voordat de garantie van een apparaat afloopt."],
      temperature_alert: ["Te warm", "Vriezer of koelkast is te warm – en wanneer hij weer koud is. Vereist een temperatuursensor bij de plek."],
      print_label: ["Etiket afdrukken", "Geeft etiketten na het opbergen aan je etikettenprinter."],
      tag_take: ["Pakken via tag of QR-code", "Scan een tag (bijv. bij het wc-papier) – de telefoon vraagt „1× wc-papier pakken?”, Ja boekt het af en zegt hoeveel er nog is."],
      appliance_take: ["Apparaat boekt zelf", "Koffiemachine, voerautomaat of vaatwasser klaar – een vaste hoeveelheid (bijv. 18 g koffiebonen) gaat uit de voorraad, desgewenst met melding en ↩ Ongedaan maken."],
      after_cooking: ["Na het koken", "Enige tijd na „Gekookt” een herinnering, bijv. „Lasagne – vaatwasser aanzetten?”, of een eigen actie."],
      budget: ["Maandbudget", "Eén keer bij 80 % en één keer bij 100 % van het budget voor eten en huishouden."],
      offer_alerts: ["Aanbiedingen die jullie nodig hebben", "Een melding als iets van de lijst, bijna op of vaak gekocht in de aanbieding is – hoogstens één keer per week per product."],
    },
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

/** Local day as ISO date (not UTC – "today" after 23:00 must stay today). */
export function isoDay(d) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const DONE_KEY = "larder-notify-done";
const PHONE_KEY = "larder-notify-phone";

/** The reminder is set up: the start page does not ask any more (on this device). */
export const setNotifyDone = () => store(DONE_KEY, "1");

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
  /** #324: "Undo" (and for a pack taken out "It was thrown away") in the toast – the user's own last booking. */
  proto.undoAction = function undoAction({ deviceId = null, thrown = false, content = "" } = {}) {
    const hass = this._hass;
    const t = simpleTexts(hass);
    const run = async (redo) => {
      try {
        await hass.callWS({ type: `${DOMAIN}/undo_recent`, ...(deviceId ? { device_id: deviceId } : {}), ...(redo ? { redo } : {}) });
        this.showNotice(redo ? t.rethrown : t.undone, redo ? this.whyActions(content, "thrown") : null);
      } catch {
        this.showNotice(t.undoFailed);
      }
    };
    const actions = [{ label: t.undo, role: "notice-undo", run: () => run(null) }];
    if (thrown) actions.push({ label: t.wasThrown, role: "notice-thrown", run: () => run("thrown") });
    return actions;
  };

  /** #324: −1 on a pack card books "used" right away. */
  proto.onTaken = function onTaken({ deviceId, content, outcome = "eaten" }) {
    const t = simpleTexts(this._hass);
    const thrown = outcome === "thrown"; // 7.22 (#434): then the reasons are offered
    this.showNotice(thrown ? t.rethrown : t.taken(content), [...this.undoAction({ deviceId, thrown: !thrown, content }), ...this.whyActions(content, outcome, deviceId)]);
  };

  /** #325: today, tomorrow and the next five days by name – sets a date field. */
  proto.dayChips = function dayChips(input) {
    const hass = this._hass;
    const t = simpleTexts(hass);
    const lang = String((hass && hass.language) || "en");
    const wrap = el("div", "daychips");
    wrap.dataset.role = "day-chips";
    const chips = [];
    for (let i = 0; i < 7; i += 1) {
      const d = new Date();
      d.setHours(12, 0, 0, 0);
      d.setDate(d.getDate() + i);
      const iso = isoDay(d);
      const label = i === 0 ? t.today : i === 1 ? t.tomorrow : d.toLocaleDateString(lang, { weekday: "short", day: "numeric" });
      const chip = button(input.value === iso ? "chip on" : "chip", label, () => {
        input.value = iso;
        input.dispatchEvent(new Event("change"));
      });
      chip.dataset.day = iso;
      chips.push(chip);
      wrap.append(chip);
    }
    input.addEventListener("change", () => {
      for (const chip of chips) chip.className = chip.dataset.day === input.value ? "chip on" : "chip";
    });
    return wrap;
  };

  /** #325: the days of the coming week without anything planned – one tap plans something there. */
  proto.freeDays = function freeDays() {
    const hass = this._hass;
    const t = simpleTexts(hass);
    const lang = String((hass && hass.language) || "en");
    const planned = new Set(((this._plans && this._plans.plans) || []).map((p) => p.date));
    const box = el("section", "stat freedays");
    box.dataset.role = "free-days";
    box.append(el("h3", "", t.freeTitle));
    const row = el("div", "daychips");
    for (let i = 0; i < 7; i += 1) {
      const d = new Date();
      d.setHours(12, 0, 0, 0);
      d.setDate(d.getDate() + i);
      const iso = isoDay(d);
      if (planned.has(iso)) continue;
      const label = i === 0 ? t.today : i === 1 ? t.tomorrow : d.toLocaleDateString(lang, { weekday: "short", day: "numeric", month: "numeric" });
      const chip = button("chip", t.freeDay(label), () => this.openPlanDialog(null, false, { date: iso }));
      chip.dataset.day = iso;
      chip.dataset.role = "free-day";
      row.append(chip);
    }
    if (!row.childNodes.length) return null;
    box.append(row);
    return box;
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
    if (stored(DONE_KEY) === "1" || !phoneTargets(hass).length) return null; // 7.63 (#517): everyone can set it up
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
    let daily = null; // 7.63 (#517)
    const setUp = []; // at the blueprint: Larder does it already
    const status = el("p", "hint");
    status.dataset.role = "notify-status";
    const parts = [el("h2", "", t.title), el("p", "hint", t.intro)];
    let copyRow = [];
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
        if (daily && current) daily._phone(current.action);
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
      daily = this.dailyBox(current.action, (data) => {
        for (const line of setUp) line.hidden = !data.reminders.length;
      });
      parts.push(label, daily);
      copyRow = [el("p", "hint", t.copyHint), row, status]; // belongs to the blueprints
    } else {
      parts.push(el("p", "hint warn", t.noPhone), status);
    }
    if (!admin) {
      // 6.38 (#344): what a household member can do without an administrator
      const self = el("div", "notifyself");
      self.dataset.role = "notify-self";
      const watch = button("", t.watch, () => this.openWatchProduct());
      watch.dataset.role = "notify-watch";
      self.append(el("h3", "", t.selfTitle), el("p", "hint", t.selfHint), watch);
      parts.push(self);
    }
    if (this.lowAlertList) parts.push(this.lowAlertList()); // 7.55 (#509): without an automation
    const list = el("div", "notifylist");
    const more = el("details", "moreblueprints");
    more.append(el("summary", "", (t.moreBlueprints || TEXT.en.moreBlueprints)(MORE_BLUEPRINTS.length)));
    const single = el("details", "moreblueprints");
    single.dataset.role = "notify-single";
    single.append(el("summary", "", (t.singleBlueprints || TEXT.en.singleBlueprints)(SINGLE_BLUEPRINTS.length)), el("p", "hint", t.singleHint || TEXT.en.singleHint));
    for (const name of [...BLUEPRINTS, ...MORE_BLUEPRINTS, ...SINGLE_BLUEPRINTS]) {
      const [title, sub] = (t.blueprints || TEXT.en.blueprints)[name] || TEXT.en.blueprints[name];
      const row = el("div", "boughtrow");
      row.dataset.blueprint = name;
      const text = el("span", "name");
      text.append(el("span", "", title), el("span", "sub", sub));
      if (name === "expiry_notification" && daily) {
        const line = el("span", "sub", this.dailyTexts().blueprintDone);
        line.dataset.role = "daily-blueprint";
        line.hidden = true;
        setUp.push(line);
        text.append(line);
      }
      row.append(text);
      if (!admin) {
        // 6.38 (#344): household members ask an administrator – with a ready-made message
        const ask = button("", t.askAdmin, () => this._askAdmin(title, name, current, status));
        ask.dataset.role = "notify-ask";
        ask.setAttribute("aria-label", `${title}: ${t.askLabel}`);
        row.append(ask);
      }
      if (admin) {
        const link = el("a", "pdf", t.import);
        link.href = blueprintImportUrl(name);
        link.target = "_blank";
        link.rel = "noopener";
        link.dataset.role = "notify-import";
        link.addEventListener("click", () => store(DONE_KEY, "1"));
        row.append(link);
      }
      (SINGLE_BLUEPRINTS.includes(name) ? single : MORE_BLUEPRINTS.includes(name) ? more : list).append(row);
    }
    list.append(more, single);
    parts.push(el("h3", "", this.dailyTexts().moreTitle), el("p", "hint", admin ? t.steps : t.adminOnly), ...copyRow, list);
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.close, () => this._closeDialog()));
    parts.push(buttons);
    this._form.replaceChildren(...parts);
    this._submit = null;
    this._overlay.hidden = false;
  };

  /** 6.38 (#344): the message for an administrator – shared (phone) or copied; shown when neither works. */
  proto._askAdmin = async function _askAdmin(title, name, phone, status) {
    const t = simpleTexts(this._hass);
    const message = t.askMessage(title, blueprintImportUrl(name), phone ? phone.action : "");
    try {
      if (navigator.share) {
        await navigator.share({ text: message });
        return;
      }
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(message);
      status.textContent = t.askCopied;
    } catch {
      status.textContent = message;
    }
  };

  proto.watchLabel = function watchLabel() {
    return simpleTexts(this._hass).watch;
  };

  /** #323: minimum stock for a product that is not in stock (yet). */
  proto.openWatchProduct = function openWatchProduct(onDone = null, preset = "") {
    const hass = this._hass;
    const t = simpleTexts(hass);
    const name = el("input");
    name.type = "text";
    name.maxLength = 120;
    name.placeholder = t.watchNamePlaceholder;
    name.dataset.f = "watch-name";
    name.value = preset; // 7.63 (#517): from the search
    const min = el("input");
    min.type = "number";
    min.min = "1";
    min.max = "99";
    min.value = "1";
    min.inputMode = "numeric";
    min.dataset.f = "watch-min";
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
          kind: this._opts && ["household", "pets"].includes(this._opts.scope) ? "household" : "pack",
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
