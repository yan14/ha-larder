/**
 * Larder dashboard (7.55, #509): set it where you need it – goal and budget in the statistics, the lists on the
 * shopping page, "expiring soon" at the dates, "tell me when it runs low" at the product, a dish on any day.
 */
const { button, field, isAdmin } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);
const { choicesTexts } = await import(`./larder-dashboard-choices.js${new URL(import.meta.url).search}`); // 7.59 (#513)
const { phoneTargets } = await import(`./larder-dashboard-simple.js${new URL(import.meta.url).search}`);
const { SECTION_NAMES, ownSections } = await import(`./larder-dashboard-supply.js${new URL(import.meta.url).search}`);
const { startFor } = await import(`./larder-dashboard-dishes.js${new URL(import.meta.url).search}`);

const sectionNames = (hass) => ({ ...SECTION_NAMES.en, ...(SECTION_NAMES[String((hass && hass.language) || "en").toLowerCase().slice(0, 2)] || {}) });

const TEXT = {
  de: {
    planned: (title, day) => `Eingeplant: ${title}, ${day}.`, recipeSaved: (title) => `Rezept gespeichert: ${title}.`, section: "Abteilung im Laden", sectionAuto: (name) => (name ? `Vorschlag: ${name}` : "Vorschlag"), addFailed: "Das Produkt konnte nicht hinzugefügt werden.",
    groups: { money: "⚙ Ziel und Budget", shopping: "⚙ Einkaufslisten", dates: "⚙ Ab wann „bald ablaufend“" },
    intro: {
      money: "Gilt für den ganzen Haushalt und sofort. 0 heißt: ausgeschaltet.",
      shopping: "Gilt für den ganzen Haushalt und sofort. Was schon auf einer Liste steht, bleibt dort.",
      dates: "Gilt für den ganzen Haushalt und sofort. Daten, die schon eingetragen sind, bleiben.",
    },
    fields: {
      waste_goal: "Höchstens weggeworfen (%)", monthly_budget: (cur) => `Budget im Monat (${cur}, Lebensmittel und Haushalt)`,
      todo_entity: "Lebensmittel", todo_household: "Haushalt", todo_pharmacy: "Apotheke", todo_pets: "Haustiere", todo_leisure: "Genuss / Hobby",
      stock_lead_days: "Tage bis zum nächsten Einkauf", shopping_details: "Marke und Packung dazuschreiben", reorder_shopping: "„Bald leer“ gleich auf die Liste setzen",
      soon_days: "Lebensmittel: Tage vorher", long_soon_days: "Medikamente, Haushalt, Gutscheine: Tage vorher",
      opened_days: "Angebrochenes hält (Tage, wenn nichts Genaueres bekannt ist)", thawed_days: "Aufgetautes hält (Tage)",
    },
    noList: "keine", likeFood: "wie Lebensmittel", save: "Speichern", cancel: "Abbrechen", saved: "Gespeichert.", failed: "Das hat nicht geklappt. Bitte noch einmal versuchen.",
    lowTitle: "🔔 Bescheid sagen, wenn es knapp wird",
    lowHint: (min, days) => `Eine Push nur für dieses Produkt: ${min ? `wenn weniger als ${min} da sind` : "wenn nur noch eins da ist"} oder es laut Verbrauch höchstens noch ${days} Tage reicht.`,
    lowNow: "Es ist schon knapp. Die nächste Nachricht kommt, wenn es wieder genug war.",
    lowOn: (phone) => `${phone} bekommt Bescheid.`, lowOff: "Keine Nachricht mehr für dieses Produkt.",
    lowNoPhone: "Dafür braucht es die Home Assistant App auf dem Handy.",
    lowList: "Einzelne Produkte", lowListHint: "Öffne ein Produkt und hake dort „Bescheid sagen“ an. Das geht ohne Administrator.", lowFind: "🔍 Produkt suchen",
    lowRemove: (name) => `Keine Nachricht mehr: ${name}`,
    minimum: "🎯 Mindestbestand",
    minimumIntro: "Sind weniger da, setzt Larder das Produkt auf die Einkaufsliste. 0 heißt: kein Mindestbestand.",
    minimumLabel: "Immer mindestens", minimumSaved: (name, n) => (n ? `${name}: mindestens ${n}.` : `${name}: kein Mindestbestand.`),
    otherDay: "📅 Anderer Tag", otherDayTitle: (title) => `${title}: wann?`, otherDayLabel: "Oder am", move: "Verschieben", moved: (day) => `Verschoben auf ${day}.`,
    readyAt: "⏰ Fertig um …", readyAtTitle: "Wann soll es fertig sein?", readyAtLabel: "Essen um",
    readyStart: (day, time) => `Fang ${day} um ${time} Uhr an.`, readyDays: (d) => (d === 0 ? "heute" : d === -1 ? "gestern" : d === 1 ? "morgen" : `in ${d} Tagen`),
    readyLate: "Dafür ist es heute schon zu spät.", readyUnknown: "Die Dauer fehlt – trag sie im Rezept unter „Bearbeiten“ ein.",
    readyHint: "Larder rechnet mit der Gesamtzeit im Rezept. Mit „Einplanen“ steht es auch im Wochenplan.",
    backupAll: "Alles sichern", backupHint: "Das Backup von Home Assistant enthält alles von Larder: Vorrat, Rezepte, Fotos, Verlauf und Einstellungen. Die Dateien hier sind nur Teile davon.",
    backupOpen: "Backups öffnen",
    swapMenu: "↔ Eigener Ersatz", swapSame: (line) => `Gab es schon, jetzt gilt: ${line}`, place: "Wohin?", placeKeep: "bleibt, wo es steht",
    already: (name) => `${name} steht schon auf der Einkaufsliste.`,
  },
  en: {
    planned: (title, day) => `Planned: ${title}, ${day}.`, recipeSaved: (title) => `Recipe saved: ${title}.`, section: "Section in the shop", sectionAuto: (name) => (name ? `Suggestion: ${name}` : "Suggestion"), addFailed: "The product could not be added.",
    groups: { money: "⚙ Goal and budget", shopping: "⚙ Shopping lists", dates: "⚙ When something is “expiring soon”" },
    intro: {
      money: "For the whole household, at once. 0 means: switched off.",
      shopping: "For the whole household, at once. What is on a list already stays there.",
      dates: "For the whole household, at once. Dates that are entered already stay.",
    },
    fields: {
      waste_goal: "Thrown away at most (%)", monthly_budget: (cur) => `Budget per month (${cur}, food and household)`,
      todo_entity: "Food", todo_household: "Household", todo_pharmacy: "Pharmacy", todo_pets: "Pets", todo_leisure: "Leisure / hobby",
      stock_lead_days: "Days until the next shopping trip", shopping_details: "Add brand and package", reorder_shopping: "Put “running low” onto the list right away",
      soon_days: "Food: days before", long_soon_days: "Medicines, household, vouchers: days before",
      opened_days: "Opened food keeps (days, if nothing better is known)", thawed_days: "Thawed food keeps (days)",
    },
    noList: "none", likeFood: "same as food", save: "Save", cancel: "Cancel", saved: "Saved.", failed: "That did not work. Please try again.",
    lowTitle: "🔔 Tell me when it runs low",
    lowHint: (min, days) => `A push only for this product: ${min ? `when there are fewer than ${min}` : "when only one is left"}, or when by consumption it lasts ${days} days at most.`,
    lowNow: "It is low already. The next message comes after there was enough again.",
    lowOn: (phone) => `${phone} will be told.`, lowOff: "No more messages for this product.",
    lowNoPhone: "This needs the Home Assistant app on the phone.",
    lowList: "Single products", lowListHint: "Open a product and tick “Tell me” there. No administrator needed.", lowFind: "🔍 Find a product",
    lowRemove: (name) => `No more messages: ${name}`,
    minimum: "🎯 Minimum stock",
    minimumIntro: "With fewer than that, Larder puts the product onto the shopping list. 0 means: no minimum.",
    minimumLabel: "Always at least", minimumSaved: (name, n) => (n ? `${name}: at least ${n}.` : `${name}: no minimum stock.`),
    otherDay: "📅 Another day", otherDayTitle: (title) => `${title}: when?`, otherDayLabel: "Or on", move: "Move", moved: (day) => `Moved to ${day}.`,
    readyAt: "⏰ Ready at …", readyAtTitle: "When should it be ready?", readyAtLabel: "Eat at",
    readyStart: (day, time) => `Start ${day} at ${time}.`, readyDays: (d) => (d === 0 ? "today" : d === -1 ? "yesterday" : d === 1 ? "tomorrow" : `in ${d} days`),
    readyLate: "It is too late for that today.", readyUnknown: "The duration is missing – enter it in the recipe under “Edit”.",
    readyHint: "Larder uses the total time of the recipe. With “Plan” it is in the week plan as well.",
    backupAll: "Back up everything", backupHint: "The backup of Home Assistant contains all of Larder: stock, recipes, photos, history and settings. The files here are only parts of it.",
    backupOpen: "Open backups",
    swapMenu: "↔ Own substitutes", swapSame: (line) => `It was there already, now: ${line}`, place: "Where to?", placeKeep: "stays where it is",
    already: (name) => `${name} is already on the shopping list.`,
  },
  fr: {
    planned: (title, day) => `Planifié : ${title}, ${day}.`, recipeSaved: (title) => `Recette enregistrée : ${title}.`, section: "Rayon au magasin", sectionAuto: (name) => (name ? `Suggestion: ${name}` : "Suggestion"), addFailed: "Le produit n'a pas pu être ajouté.",
    groups: { money: "⚙ Objectif et budget", shopping: "⚙ Listes de courses", dates: "⚙ À partir de quand « bientôt périmé »" },
    intro: {
      money: "Pour tout le foyer, tout de suite. 0 veut dire : désactivé.",
      shopping: "Pour tout le foyer, tout de suite. Ce qui est déjà sur une liste y reste.",
      dates: "Pour tout le foyer, tout de suite. Les dates déjà saisies restent.",
    },
    fields: {
      waste_goal: "Jeté au maximum (%)", monthly_budget: (cur) => `Budget par mois (${cur}, alimentation et ménage)`,
      todo_entity: "Alimentation", todo_household: "Ménage", todo_pharmacy: "Pharmacie", todo_pets: "Animaux", todo_leisure: "Plaisir / loisir",
      stock_lead_days: "Jours jusqu’aux prochaines courses", shopping_details: "Ajouter la marque et le paquet", reorder_shopping: "Mettre « bientôt vide » aussitôt sur la liste",
      soon_days: "Aliments : jours avant", long_soon_days: "Médicaments, ménage, bons : jours avant",
      opened_days: "Un aliment entamé se garde (jours, faute de mieux)", thawed_days: "Un aliment décongelé se garde (jours)",
    },
    noList: "aucune", likeFood: "comme l’alimentation", save: "Enregistrer", cancel: "Annuler", saved: "Enregistré.", failed: "Cela n’a pas fonctionné. Veuillez réessayer.",
    lowTitle: "🔔 Me prévenir quand il en reste peu",
    lowHint: (min, days) => `Une notification pour ce produit seulement : ${min ? `quand il y en a moins de ${min}` : "quand il n’en reste qu’un"}, ou quand il suffit au plus pour ${days} jours.`,
    lowNow: "Il en reste déjà peu. Le prochain message viendra après un réassort.",
    lowOn: (phone) => `${phone} sera prévenu.`, lowOff: "Plus de message pour ce produit.",
    lowNoPhone: "Il faut l’app Home Assistant sur le téléphone.",
    lowList: "Produits choisis", lowListHint: "Ouvrez un produit et cochez « Me prévenir ». Sans administrateur.", lowFind: "🔍 Chercher un produit",
    lowRemove: (name) => `Plus de message : ${name}`,
    minimum: "🎯 Stock minimum",
    minimumIntro: "S’il y en a moins, Larder met le produit sur la liste de courses. 0 veut dire : pas de minimum.",
    minimumLabel: "Toujours au moins", minimumSaved: (name, n) => (n ? `${name} : au moins ${n}.` : `${name} : pas de minimum.`),
    otherDay: "📅 Autre jour", otherDayTitle: (title) => `${title} : quand ?`, otherDayLabel: "Ou le", move: "Déplacer", moved: (day) => `Déplacé à ${day}.`,
    readyAt: "⏰ Prêt à …", readyAtTitle: "Pour quelle heure ?", readyAtLabel: "Manger à",
    readyStart: (day, time) => `Commencez ${day} à ${time}.`, readyDays: (d) => (d === 0 ? "aujourd’hui" : d === -1 ? "hier" : d === 1 ? "demain" : `dans ${d} jours`),
    readyLate: "C’est trop tard pour aujourd’hui.", readyUnknown: "La durée manque – à saisir dans la recette sous « Modifier ».",
    readyHint: "Larder compte avec la durée totale de la recette. Avec « Prévoir », elle est aussi dans le menu de la semaine.",
    backupAll: "Tout sauvegarder", backupHint: "La sauvegarde de Home Assistant contient tout Larder : stock, recettes, photos, historique et réglages. Les fichiers ici n’en sont que des parties.",
    backupOpen: "Ouvrir les sauvegardes",
    swapMenu: "↔ Mes substituts", swapSame: (line) => `Cela existait déjà, maintenant : ${line}`, place: "Où ?", placeKeep: "reste à sa place",
    already: (name) => `${name} est déjà sur la liste de courses.`,
  },
  nl: {
    planned: (title, day) => `Ingepland: ${title}, ${day}.`, recipeSaved: (title) => `Recept opgeslagen: ${title}.`, section: "Afdeling in de winkel", sectionAuto: (name) => (name ? `Voorstel: ${name}` : "Voorstel"), addFailed: "Het product kon niet worden toegevoegd.",
    groups: { money: "⚙ Doel en budget", shopping: "⚙ Boodschappenlijsten", dates: "⚙ Vanaf wanneer „verloopt binnenkort”" },
    intro: {
      money: "Geldt voor het hele huishouden en meteen. 0 betekent: uit.",
      shopping: "Geldt voor het hele huishouden en meteen. Wat al op een lijst staat, blijft daar.",
      dates: "Geldt voor het hele huishouden en meteen. Datums die al zijn ingevuld, blijven.",
    },
    fields: {
      waste_goal: "Hoogstens weggegooid (%)", monthly_budget: (cur) => `Budget per maand (${cur}, eten en huishouden)`,
      todo_entity: "Eten", todo_household: "Huishouden", todo_pharmacy: "Apotheek", todo_pets: "Huisdieren", todo_leisure: "Genot / hobby",
      stock_lead_days: "Dagen tot de volgende boodschappen", shopping_details: "Merk en verpakking erbij zetten", reorder_shopping: "„Bijna op” meteen op de lijst zetten",
      soon_days: "Eten: dagen vooraf", long_soon_days: "Medicijnen, huishouden, bonnen: dagen vooraf",
      opened_days: "Aangebroken eten blijft goed (dagen, als niets beters bekend is)", thawed_days: "Ontdooid eten blijft goed (dagen)",
    },
    noList: "geen", likeFood: "zelfde als eten", save: "Opslaan", cancel: "Annuleren", saved: "Opgeslagen.", failed: "Dat is niet gelukt. Probeer het nog eens.",
    lowTitle: "🔔 Meld het als het bijna op is",
    lowHint: (min, days) => `Een melding alleen voor dit product: ${min ? `als er minder dan ${min} zijn` : "als er nog maar één is"}, of als het naar verbruik hoogstens ${days} dagen meegaat.`,
    lowNow: "Het is al bijna op. De volgende melding komt als er weer genoeg was.",
    lowOn: (phone) => `${phone} krijgt een melding.`, lowOff: "Geen melding meer voor dit product.",
    lowNoPhone: "Hiervoor is de Home Assistant-app op de telefoon nodig.",
    lowList: "Losse producten", lowListHint: "Open een product en vink daar „Meld het” aan. Zonder beheerder.", lowFind: "🔍 Product zoeken",
    lowRemove: (name) => `Geen melding meer: ${name}`,
    minimum: "🎯 Minimumvoorraad",
    minimumIntro: "Zijn er minder, dan zet Larder het product op de boodschappenlijst. 0 betekent: geen minimum.",
    minimumLabel: "Altijd minstens", minimumSaved: (name, n) => (n ? `${name}: minstens ${n}.` : `${name}: geen minimum.`),
    otherDay: "📅 Andere dag", otherDayTitle: (title) => `${title}: wanneer?`, otherDayLabel: "Of op", move: "Verplaatsen", moved: (day) => `Verplaatst naar ${day}.`,
    readyAt: "⏰ Klaar om …", readyAtTitle: "Wanneer moet het klaar zijn?", readyAtLabel: "Eten om",
    readyStart: (day, time) => `Begin ${day} om ${time}.`, readyDays: (d) => (d === 0 ? "vandaag" : d === -1 ? "gisteren" : d === 1 ? "morgen" : `over ${d} dagen`),
    readyLate: "Daarvoor is het vandaag te laat.", readyUnknown: "De duur ontbreekt – vul die in bij het recept onder „Bewerken”.",
    readyHint: "Larder rekent met de totale tijd van het recept. Met „Plannen” staat het ook in het weekmenu.",
    backupAll: "Alles back-uppen", backupHint: "De back-up van Home Assistant bevat alles van Larder: voorraad, recepten, foto’s, geschiedenis en instellingen. De bestanden hier zijn maar delen daarvan.",
    backupOpen: "Back-ups openen",
    swapMenu: "↔ Eigen vervanging", swapSame: (line) => `Dat was er al, nu geldt: ${line}`, place: "Waarheen?", placeKeep: "blijft waar het staat",
    already: (name) => `${name} staat al op de boodschappenlijst.`,
  },
};

export const inplaceTexts = (hass) => pickLang(TEXT, hass);

const LIMITS = { waste_goal: [0, 50], monthly_budget: [0, 100000], stock_lead_days: [1, 60], soon_days: [0, 30], long_soon_days: [1, 365], opened_days: [1, 30], thawed_days: [1, 30] };
const pad = (n) => String(n).padStart(2, "0");
const isoOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** Whole days from one ISO date to another (noon, so a change of the clocks does not matter). */
export const daysBetween = (from, to) => Math.round((new Date(`${to}T12:00:00`) - new Date(`${from}T12:00:00`)) / 86400000);

export function installInplace(Dashboard, { el, DOMAIN, navigate }) {
  const proto = Dashboard.prototype;
  const show = (self, submit, ...parts) => {
    self._editing = null;
    self._form.replaceChildren(...parts.filter(Boolean));
    self._submit = submit;
    self._overlay.hidden = false;
  };
  const buttonsRow = (self, label) => {
    const t = inplaceTexts(self._hass);
    const row = el("div", "buttons");
    const save = el("button", "submit", label || t.save);
    save.type = "submit";
    row.append(button("cancel", t.cancel, () => self._closeDialog()), save);
    return row;
  };
  const errorLine = () => {
    const line = el("p", "error");
    line.setAttribute("role", "alert");
    return line;
  };

  // ----- settings on the page they belong to -----

  /** The ⚙ line of a group; only for administrators, like the dialog of the integration. */
  proto.settingsLink = function settingsLink(group) {
    if (!isAdmin(this._hass)) return group === "dates" ? this.adminNote("Settings") : null; // 7.63 (#517): said in the fold, no line on every page
    return button("link settingslink", inplaceTexts(this._hass).groups[group], () => this.openPageSettings(group), `settings-${group}`);
  };

  proto.openPageSettings = async function openPageSettings(group) {
    const hass = this._hass;
    const t = inplaceTexts(hass);
    let data;
    try {
      data = await hass.callWS({ type: `${DOMAIN}/page_settings`, group });
    } catch {
      this.showNotice(t.failed);
      return;
    }
    const inputs = {};
    const hidden = { monthly_budget: "prices", todo_pharmacy: "pharmacy", todo_household: "household", todo_pets: "pets" };
    const parts = [];
    for (const [key, value] of Object.entries(data.values)) {
      if (hidden[key] && !this.feature(hidden[key])) continue; // of a function that is switched off
      if (key === "todo_leisure" && !(this.scopesInUse().includes("leisure") || value)) continue;
      const label = typeof t.fields[key] === "function" ? t.fields[key](data.currency || "€") : t.fields[key];
      let input;
      if (key.startsWith("todo_")) {
        input = el("select");
        const lists = [...(data.lists || [])];
        if (value && !lists.some((l) => l.entity_id === value)) lists.push({ entity_id: value, name: value });
        for (const [id, name] of [["", key === "todo_entity" ? t.noList : t.likeFood], ...lists.map((l) => [l.entity_id, l.name])]) {
          const option = el("option", "", name);
          option.value = id;
          input.append(option);
        }
        input.value = value || "";
        inputs[key] = () => input.value || null;
      } else if (typeof value === "boolean") {
        input = el("input");
        input.type = "checkbox";
        input.checked = value;
        inputs[key] = () => input.checked;
      } else {
        input = el("input");
        input.type = "number";
        input.inputMode = "numeric";
        [input.min, input.max] = LIMITS[key].map(String);
        input.value = String(value);
        inputs[key] = () => Math.max(LIMITS[key][0], Math.min(LIMITS[key][1], Math.round(Number(input.value)) || 0));
      }
      input.dataset.f = `set-${key}`;
      if (input.type === "checkbox") {
        const wrap = el("label", "check");
        wrap.append(input, el("span", "", label));
        parts.push(wrap);
      } else parts.push(field(label, input));
    }
    if (group === "shopping") parts.push(this.newListHint()); // 7.61 (#515)
    const error = errorLine();
    show(this, async () => {
      const values = Object.fromEntries(Object.entries(inputs).map(([key, read]) => [key, read()]));
      try {
        await hass.callWS({ type: `${DOMAIN}/page_settings_save`, group, values });
      } catch (err) {
        error.textContent = (err && err.message) || t.failed;
        return;
      }
      this._closeDialog();
      this.showNotice(t.saved);
      this.loadSettings();
      if (group === "money") {
        this.loadMonth();
        this.loadSpending();
        if (this._view === "stats") this.loadStats();
      }
      if (group === "shopping" && this._view === "shopping") this.loadShopping({ keep: true });
    }, el("h2", "", t.groups[group]), el("p", "hint", t.intro[group]), ...parts, error, buttonsRow(this));
  };

  // ----- tell me when it runs low -----

  proto._saveLowAlert = async function _saveLowAlert(content, phones) {
    try {
      return await this._hass.callWS({ type: `${DOMAIN}/low_alert_set`, content, phones });
    } catch {
      return null;
    }
  };

  /** In the product view: one tick per phone. */
  proto.lowAlertBox = function lowAlertBox(name, res) {
    const t = inplaceTexts(this._hass);
    if (!res.low_alert || (!res.product && !res.low_alert.length)) return null;
    const targets = phoneTargets(this._hass);
    let chosen = [...res.low_alert];
    for (const action of chosen) if (!targets.some((p) => p.action === action)) targets.push({ action, name: action.replace(/^notify\.mobile_app_/, "").replace(/_/g, " ") });
    const box = el("section", "stockitem lowalert");
    box.dataset.role = "low-alert";
    box.append(el("strong", "", t.lowTitle));
    if (!targets.length) {
      box.append(el("p", "hint", t.lowNoPhone));
      return box;
    }
    const status = el("p", "hint", t.lowHint((res.product && res.product.min) || 0, res.lead_days || 7));
    status.setAttribute("role", "status");
    for (const phone of targets) {
      const label = el("label", "check");
      const tick = el("input");
      tick.type = "checkbox";
      tick.checked = chosen.includes(phone.action);
      tick.dataset.phone = phone.action;
      tick.addEventListener("change", async () => {
        const next = tick.checked ? [...chosen, phone.action] : chosen.filter((a) => a !== phone.action);
        const saved = await this._saveLowAlert(name, next);
        if (!saved) {
          tick.checked = !tick.checked;
          status.textContent = t.failed;
          return;
        }
        chosen = saved.phones;
        status.textContent = tick.checked ? `${t.lowOn(phone.name)}${saved.low ? ` ${t.lowNow}` : ""}` : chosen.length ? t.saved : t.lowOff;
      });
      label.append(tick, el("span", "", phone.name));
      box.append(label);
    }
    box.append(status);
    return box;
  };

  /** In the dialog of the notifications: which products, and the way to more of them. */
  proto.lowAlertList = function lowAlertList() {
    const hass = this._hass;
    const t = inplaceTexts(hass);
    const box = el("div", "notifyself");
    box.dataset.role = "low-alert-list";
    const list = el("div");
    const names = new Map(phoneTargets(hass).map((p) => [p.action, p.name]));
    const draw = (alerts) =>
      list.replaceChildren(...alerts.map((a) => {
        const row = el("div", "boughtrow");
        const open = button("link name", a.name, () => this.openProduct(a.name), "low-alert-open");
        open.append(el("span", "sub", a.phones.map((p) => names.get(p) || p).join(", ")));
        const off = button("", "✕", async () => {
          const saved = await this._saveLowAlert(a.name, []);
          if (saved) draw(saved.alerts);
          else this.showNotice(t.failed);
        }, "low-alert-off");
        off.setAttribute("aria-label", t.lowRemove(a.name));
        row.append(open, off);
        return row;
      }));
    box.append(el("h3", "", t.lowList), el("p", "hint", t.lowListHint), list, button("", t.lowFind, () => this.openSearch(), "low-alert-find"));
    Promise.resolve(hass.callWS({ type: `${DOMAIN}/low_alerts` })).then((res) => draw((res && res.alerts) || [])).catch(() => {});
    return box;
  };

  // ----- minimum stock, from the search and the shopping list -----

  /** 7.58 (#512): the section of the shop, right at the entry of the list. */
  proto.sectionPick = function sectionPick(item, name) {
    const hass = this._hass;
    const t = inplaceTexts(hass);
    const names = { ...sectionNames(hass), ...Object.fromEntries(Object.entries(ownSections()).map(([k, v]) => [k, `🏷️ ${v}`])) };
    const select = el("select");
    select.dataset.f = "shop-section";
    for (const [value, label] of [["", t.sectionAuto(names[item.section])], ...Object.entries(names)]) {
      const o = el("option", "", label);
      o.value = value;
      select.append(o);
    }
    select.addEventListener("change", async () => {
      try {
        await hass.callWS({ type: `${DOMAIN}/product_section`, content: name, section: select.value || null });
        this.showNotice(t.saved);
        this.loadShopping({ keep: true });
      } catch {
        this.showNotice(t.failed);
      }
    });
    return field(t.section, select);
  };

  proto.minimumButton = function minimumButton(name) {
    return button("link", inplaceTexts(this._hass).minimum, () => this.openMinimum(name), "set-minimum");
  };

  proto.openMinimum = async function openMinimum(name) {
    const hass = this._hass;
    const t = inplaceTexts(hass);
    const input = el("input");
    input.type = "number";
    input.min = "0";
    input.max = "999";
    input.inputMode = "numeric";
    input.dataset.f = "minimum";
    let product = null;
    try {
      product = ((await hass.callWS({ type: `${DOMAIN}/product_history`, content: name })) || {}).product;
    } catch {
      /* then without the value so far */
    }
    input.value = String((product && product.min) || 1);
    const fill = this.fillField(product, name); // 7.59 (#513)
    const error = errorLine();
    show(this, async () => {
      const min = Math.max(0, Math.min(999, parseInt(input.value, 10) || 0));
      try {
        const target = this.fillValue(fill.input);
        await hass.callWS({ type: `${DOMAIN}/stock_min`, content: name, min, ...(target || (product && product.fill) ? { fill: target } : {}) });
      } catch (err) {
        error.textContent = (err && err.message) || t.failed;
        return;
      }
      this._closeDialog();
      const target = this.fillValue(fill.input);
      this.showNotice(min && target > min ? choicesTexts(hass).fillSaved(name, min, target) : t.minimumSaved(name, min));
      if (this._view === "stock") this.loadStock();
      if (this._view === "shopping") this.loadShopping({ keep: true });
    }, el("h2", "", `${name}: ${t.minimum.replace(/^\S+ /, "")}`), el("p", "hint", t.minimumIntro), field(t.minimumLabel, input), ...fill.parts, ...(product ? [button("link", t.lowTitle, () => this.openProduct(name), "minimum-tell")] : []), error, buttonsRow(this));
    input.focus();
  };

  // ----- a planned dish on any day -----

  proto.openPlanDay = function openPlanDay(plan) {
    const hass = this._hass;
    const t = inplaceTexts(hass);
    const lang = this._lang();
    const today = isoOf(new Date());
    const long = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "numeric" });
    const error = errorLine();
    const move = async (iso) => {
      const days = daysBetween(plan.date, iso);
      if (!days) {
        this._closeDialog();
        return;
      }
      try {
        await hass.callWS({ type: `${DOMAIN}/plan_move`, plan_id: plan.id, days });
      } catch {
        error.textContent = t.failed;
        return;
      }
      this._closeDialog();
      this.showNotice(t.moved(long(iso).replace(/\.$/, "")));
      this.loadPlans();
    };
    const chips = el("div", "chips");
    for (let i = 0; i < 7; i += 1) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      const iso = isoOf(d);
      const chip = button(`chip${iso === plan.date ? " active" : ""}`, d.toLocaleDateString(lang, { weekday: "short", day: "numeric", month: "numeric" }), () => move(iso), "plan-day");
      chip.dataset.day = iso;
      chips.append(chip);
    }
    const input = el("input");
    input.type = "date";
    input.dataset.f = "plan-day";
    input.min = today;
    const last = new Date(`${plan.date}T12:00:00`);
    last.setDate(last.getDate() + 14); // what plan_move takes
    input.max = isoOf(last);
    input.value = plan.date;
    show(this, () => {
      if (!input.value || input.value < input.min || input.value > input.max) {
        input.focus();
        return undefined;
      }
      return move(input.value);
    }, el("h2", "", t.otherDayTitle(plan.title)), chips, field(t.otherDayLabel, input), error, buttonsRow(this, t.move));
  };

  // ----- "ready at", right at the recipe -----

  proto.openReadyAt = function openReadyAt(recipe) {
    const t = inplaceTexts(this._hass);
    const today = isoOf(new Date());
    const input = el("input");
    input.type = "time";
    input.value = "18:00";
    input.dataset.f = "ready-at";
    const line = el("p", "lead");
    line.dataset.role = "ready-start";
    line.setAttribute("aria-live", "polite");
    const draw = () => {
      const minutes = recipe.total_minutes || recipe.minutes;
      const at = startFor(today, input.value, minutes);
      if (!minutes || !at) {
        line.textContent = minutes ? "" : t.readyUnknown;
        return;
      }
      const now = new Date();
      const late = `${at.day}T${at.time}` < `${today}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
      const next = late && startFor(isoOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)), input.value, minutes);
      line.textContent = late ? `${t.readyLate} ${t.readyDays(1).replace(/^./, (c) => c.toUpperCase())}: ${t.readyStart(t.readyDays(daysBetween(today, next.day)), next.time)}` : t.readyStart(t.readyDays(daysBetween(today, at.day)), at.time);
    };
    input.addEventListener("input", draw);
    draw();
    const row = el("div", "buttons");
    row.append(button("submit", "OK", () => this._closeDialog()));
    show(this, null, el("h2", "", t.readyAtTitle), field(t.readyAtLabel, input), line, el("p", "hint", t.readyHint), row);
  };

  // ----- back up everything -----

  proto.backupAllRow = function backupAllRow() {
    const t = inplaceTexts(this._hass);
    const box = el("div", "notifyself");
    box.dataset.role = "backup-all";
    box.append(el("h3", "", t.backupAll), el("p", "hint", t.backupHint), button("", t.backupOpen, () => {
      this._closeDialog();
      navigate("/config/backup");
    }, "backup-open"));
    return box;
  };
}
