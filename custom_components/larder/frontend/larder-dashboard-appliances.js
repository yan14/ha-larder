/**
 * Larder dashboard (7.34, Block 119): appliances and warranties (#266, #106) – list, one appliance with its receipt and
 * manual, add and change, and the line on the start page before a warranty ends.
 *
 * `installAppliances` attaches the methods to the dashboard class. Nothing here is stock: an appliance has no entities.
 */

const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);
const { isAdmin, navigate } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);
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
    readReceipt: "🧾 Beleg lesen", readPlate: "🏷 Typenschild lesen", reading: "Die KI liest …", readHint: "Die KI füllt leere Felder. Bitte prüfen, gespeichert wird erst mit „Speichern“.",
    readDone: (n) => `Eingetragen: ${n}. Bitte prüfen.`, readSame: "Nichts Neues gelesen.", readOther: (n) => `Anders gelesen, nicht übernommen: ${n}.`, readKeep: "Das Foto wird mit gespeichert.", photoFailed: "Gespeichert, aber das Foto nicht. Bitte am Gerät noch einmal aufnehmen.",
    care: "🔁 Wartung", careNone: "Filter, Entkalken, Reinigen: Larder erinnert, wenn es so weit ist.", careAdd: "＋ Wartung", careDone: "✓ Erledigt", careDoneNote: (n) => `${n} erledigt.`, careLoose: "Nicht mehr hier zeigen", careLooseNote: (n) => `${n} bleibt unter „Batterien, Akkus & Wechsel“.`,
    careWhat: "Was?", careNew: "Neu …", careName: "Name", careNameHint: "z. B. Entkalken", careEvery: "Alle", careWeeks: "Wochen", careMonths: "Monate", careLast: "Zuletzt gemacht", careNeed: "Bitte Name und Abstand eingeben.",
    careDue: (d) => (d < 0 ? `⚠️ seit ${span(-d, DE_IN)} fällig` : d === 0 ? "⚠️ heute fällig" : `in ${span(d, DE_IN)}`), careOn: (d) => `nächstes Mal ${d}`, careBy: "nach Sensor",
    haDevices: "Gerät in Home Assistant", haOpen: (n) => `${n} in Home Assistant öffnen`, haMissing: "gibt es in Home Assistant nicht mehr", haAsk: "Hast du es neu eingerichtet? Dann wähle das neue Gerät. Garantie und Fotos bleiben in jedem Fall.", haPick: "Neues Gerät wählen",
    haLink: "🔗 Mit Home Assistant verknüpfen", haMore: "🔗 Weiteres Gerät verknüpfen", haHint: "Freiwillig. Leere Felder füllt Larder aus Home Assistant, das Gerät dort bleibt unverändert.", haDrop: "Verknüpfung lösen", haSearch: "Gerät suchen", haNone: "Kein passendes Gerät gefunden.", haVia: (n) => `Teil von ${n}`, haTaken: (n) => `schon bei ${n}`, haFilled: (n) => `Übernommen: ${n}.`, haRest: (n) => `${n} weitere – bitte suchen.`,
    haSuggest: "🔎 Aus Home Assistant hinzufügen", haSuggestIntro: "Geräte aus Home Assistant, die hier noch fehlen. Antippen füllt das Formular aus, gespeichert wird erst mit „Speichern“.", haLost: "🔗 Verknüpfung prüfen",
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
    readReceipt: "🧾 Read the receipt", readPlate: "🏷 Read the name plate", reading: "The AI is reading …", readHint: "The AI fills in empty fields. Please check them, nothing is saved before “Save”.",
    readDone: (n) => `Filled in: ${n}. Please check.`, readSame: "Nothing new was read.", readOther: (n) => `Read differently, not taken over: ${n}.`, readKeep: "The photo is saved with it.", photoFailed: "Saved, but not the photo. Please take it again at the appliance.",
    care: "🔁 Maintenance", careNone: "Filter, descaling, cleaning: Larder reminds you when it is time.", careAdd: "＋ Maintenance", careDone: "✓ Done", careDoneNote: (n) => `${n} done.`, careLoose: "Do not show here any more", careLooseNote: (n) => `${n} stays under “Batteries, rechargeables & changes”.`,
    careWhat: "What?", careNew: "New …", careName: "Name", careNameHint: "e.g. descale", careEvery: "Every", careWeeks: "weeks", careMonths: "months", careLast: "Last done", careNeed: "Please enter a name and how often.",
    careDue: (d) => (d < 0 ? `⚠️ due for ${span(-d, EN)}` : d === 0 ? "⚠️ due today" : `in ${span(d, EN)}`), careOn: (d) => `next on ${d}`, careBy: "by sensor",
    haDevices: "Device in Home Assistant", haOpen: (n) => `Open ${n} in Home Assistant`, haMissing: "no longer in Home Assistant", haAsk: "Did you set it up again? Then choose the new device. Warranty and photos stay either way.", haPick: "Choose the new device",
    haLink: "🔗 Link with Home Assistant", haMore: "🔗 Link another device", haHint: "Optional. Larder fills empty fields from Home Assistant; the device there stays as it is.", haDrop: "Remove the link", haSearch: "Search for a device", haNone: "No matching device found.", haVia: (n) => `part of ${n}`, haTaken: (n) => `already with ${n}`, haFilled: (n) => `Taken over: ${n}.`, haRest: (n) => `${n} more – please search.`,
    haSuggest: "🔎 Add from Home Assistant", haSuggestIntro: "Devices of Home Assistant that are still missing here. A tap fills in the form; nothing is saved before “Save”.", haLost: "🔗 Check the link",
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
    readReceipt: "🧾 Lire le ticket", readPlate: "🏷 Lire la plaque", reading: "L'IA lit …", readHint: "L'IA remplit les champs vides. Vérifiez-les, rien n'est enregistré avant « Enregistrer ».",
    readDone: (n) => `Rempli : ${n}. Veuillez vérifier.`, readSame: "Rien de nouveau n'a été lu.", readOther: (n) => `Lu différemment, non repris : ${n}.`, readKeep: "La photo sera enregistrée avec.", photoFailed: "Enregistré, mais pas la photo. Reprenez-la depuis l'appareil.",
    care: "🔁 Entretien", careNone: "Filtre, détartrage, nettoyage : Larder vous le rappelle.", careAdd: "＋ Entretien", careDone: "✓ Fait", careDoneNote: (n) => `${n} : fait.`, careLoose: "Ne plus afficher ici", careLooseNote: (n) => `${n} reste sous « Piles, accus & remplacements ».`,
    careWhat: "Quoi ?", careNew: "Nouveau …", careName: "Nom", careNameHint: "par ex. détartrer", careEvery: "Tous les", careWeeks: "semaines", careMonths: "mois", careLast: "Dernière fois", careNeed: "Veuillez saisir un nom et un intervalle.",
    careDue: (d) => (d < 0 ? `⚠️ en retard de ${span(-d, FR)}` : d === 0 ? "⚠️ aujourd'hui" : `dans ${span(d, FR)}`), careOn: (d) => `prochaine fois le ${d}`, careBy: "selon le capteur",
    haDevices: "Appareil dans Home Assistant", haOpen: (n) => `Ouvrir ${n} dans Home Assistant`, haMissing: "n'existe plus dans Home Assistant", haAsk: "Vous l'avez reconfiguré ? Choisissez alors le nouvel appareil. La garantie et les photos restent dans tous les cas.", haPick: "Choisir le nouvel appareil",
    haLink: "🔗 Associer à Home Assistant", haMore: "🔗 Associer un autre appareil", haHint: "Facultatif. Larder remplit les champs vides depuis Home Assistant ; l'appareil n'y est pas modifié.", haDrop: "Supprimer l'association", haSearch: "Chercher un appareil", haNone: "Aucun appareil correspondant.", haVia: (n) => `fait partie de ${n}`, haTaken: (n) => `déjà associé à ${n}`, haFilled: (n) => `Repris : ${n}.`, haRest: (n) => `${n} de plus – utilisez la recherche.`,
    haSuggest: "🔎 Ajouter depuis Home Assistant", haSuggestIntro: "Appareils de Home Assistant qui manquent encore ici. Un appui remplit le formulaire ; rien n'est enregistré avant « Enregistrer ».", haLost: "🔗 Vérifier l'association",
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
    readReceipt: "🧾 Bon lezen", readPlate: "🏷 Typeplaatje lezen", reading: "De AI leest …", readHint: "De AI vult lege velden in. Controleer ze, er wordt pas opgeslagen met „Opslaan”.",
    readDone: (n) => `Ingevuld: ${n}. Controleer het even.`, readSame: "Niets nieuws gelezen.", readOther: (n) => `Anders gelezen, niet overgenomen: ${n}.`, readKeep: "De foto wordt mee opgeslagen.", photoFailed: "Opgeslagen, maar de foto niet. Maak die opnieuw bij het apparaat.",
    care: "🔁 Onderhoud", careNone: "Filter, ontkalken, schoonmaken: Larder herinnert je eraan.", careAdd: "＋ Onderhoud", careDone: "✓ Gedaan", careDoneNote: (n) => `${n} gedaan.`, careLoose: "Hier niet meer tonen", careLooseNote: (n) => `${n} blijft onder „Batterijen, accu's & vervangen”.`,
    careWhat: "Wat?", careNew: "Nieuw …", careName: "Naam", careNameHint: "bijv. ontkalken", careEvery: "Elke", careWeeks: "weken", careMonths: "maanden", careLast: "Laatst gedaan", careNeed: "Vul een naam en een interval in.",
    careDue: (d) => (d < 0 ? `⚠️ ${span(-d, NL)} te laat` : d === 0 ? "⚠️ vandaag" : `over ${span(d, NL)}`), careOn: (d) => `volgende keer ${d}`, careBy: "via sensor",
    haDevices: "Apparaat in Home Assistant", haOpen: (n) => `${n} openen in Home Assistant`, haMissing: "bestaat niet meer in Home Assistant", haAsk: "Heb je het opnieuw ingesteld? Kies dan het nieuwe apparaat. Garantie en foto's blijven hoe dan ook.", haPick: "Nieuw apparaat kiezen",
    haLink: "🔗 Koppelen met Home Assistant", haMore: "🔗 Nog een apparaat koppelen", haHint: "Vrijwillig. Larder vult lege velden uit Home Assistant; het apparaat daar blijft zoals het is.", haDrop: "Koppeling verwijderen", haSearch: "Apparaat zoeken", haNone: "Geen passend apparaat gevonden.", haVia: (n) => `onderdeel van ${n}`, haTaken: (n) => `al bij ${n}`, haFilled: (n) => `Overgenomen: ${n}.`, haRest: (n) => `nog ${n} – zoek even.`,
    haSuggest: "🔎 Toevoegen vanuit Home Assistant", haSuggestIntro: "Apparaten uit Home Assistant die hier nog ontbreken. Een tik vult het formulier in; er wordt pas opgeslagen met “Opslaan”.", haLost: "🔗 Koppeling controleren",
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

/** Name, brand, model, room, serial number, shop and note: every word must be somewhere. */
export function applianceMatches(a, query) {
  const text = [a.name, a.brand, a.model, a.area, a.serial, a.shop, a.note, ...(a.devices || []).map((d) => d.name)].filter(Boolean).join(" ").toLowerCase();
  const words = String(query || "").toLowerCase().split(/\s+/).filter(Boolean);
  return words.every((w) => text.includes(w));
}

const blobOf = (dataUrl) => {
  const bytes = atob(dataUrl.split(",")[1] || "");
  return new Blob([Uint8Array.from(bytes, (c) => c.charCodeAt(0))], { type: "image/jpeg" });
};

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
      const shown = sorted.filter((a) => applianceMatches(a, search.value));
      list.replaceChildren(
        ...shown.map((a) => {
          const row = button("barcoderow", "", () => this.openAppliance(a), "appliance-row");
          row.dataset.id = a.id;
          row.append(el("span", "name", `${a.name}${a.photos && a.photos.receipt ? " 🧾" : ""}`));
          if (sub(a)) row.append(el("span", "sub", sub(a)));
          row.append(el("span", `sub warranty ${a.status}`, state(hass, t, a)));
          const due = (a.maintenance || []).find((m) => m.days !== null && m.days <= 14); // the due ones come first
          if (due) row.append(el("span", "sub", `🔁 ${due.name} ${t.careDue(due.days)}`));
          if (this.claimState(a)) row.append(el("span", "sub", this.claimState(a))); // 7.43 (#497)
          if ((a.devices || []).some((d) => d.missing)) row.append(el("span", "sub", t.haLost)); // 7.39 (#493)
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
      el("h2", "", t.title), el("p", "hint", t.intro), status, counts, ...(all.length > 6 ? [this._clearable ? this._clearable(search) : search] : []), list, button("outline", t.haSuggest, () => this.openDeviceSuggestions(), "appliance-suggest"), save, buttons,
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

  /** 7.37 (#492): rows for the search in the header; the list is asked for once per dialog. */
  proto.applianceSearchRows = function applianceSearchRows(query, list) {
    const t = applianceTexts(this._hass);
    const found = (list || []).filter((a) => applianceMatches(a, query)).slice(0, 10);
    if (!found.length) return [];
    return [
      el("h3", "searchhead", t.title),
      ...found.map((a) => {
        const row = button("searchrow", "", () => this.openAppliance(a), "search-appliance");
        row.append(el("span", "name", a.name), el("span", "sub", [sub(a), state(this._hass, t, a)].filter(Boolean).join(" · ")));
        return row;
      }),
    ];
  };

  /** 7.37 (#492): the recurring changes of an appliance – the same ones as in "Batteries, rechargeables & changes". */
  const careBox = (dash, a, status) => {
    const hass = dash._hass;
    const t = applianceTexts(hass);
    const box = el("div", "appliancecare");
    box.dataset.role = "appliance-care";
    const list = a.maintenance || [];
    const send = async (msg, notice) => {
      try {
        await hass.callWS(msg);
        await dash.openAppliances("", a.id);
        if (notice) dash.showNotice(notice);
        if (dash.loadBatteries) dash.loadBatteries();
        if (dash.loadReplaceDue) dash.loadReplaceDue();
      } catch {
        status.textContent = t.failed;
      }
    };
    box.append(el("h3", "", t.care));
    if (!list.length) box.append(el("p", "hint", t.careNone));
    for (const m of list) {
      const row = el("div", `batteryrow${m.days !== null && m.days <= 0 ? " low" : ""}`);
      row.dataset.change = m.key;
      const name = el("div", "name");
      name.append(el("span", "", m.name), el("span", "sub", m.days === null ? t.careBy : [t.careDue(m.days), m.days > 0 ? t.careOn(day(hass, m.due)) : ""].filter(Boolean).join(" · ")));
      const controls = el("div", "batterycontrols");
      const loose = button("outline", "✕", () => send({ type: `${DOMAIN}/change_save`, key: m.key, name: m.name, appliance_id: null }, t.careLooseNote(m.name)), "care-loose");
      loose.title = t.careLoose;
      loose.setAttribute("aria-label", `${t.careLoose}: ${m.name}`);
      controls.append(button(m.days !== null && m.days <= 0 ? "submit" : "outline", t.careDone, () => send({ type: `${DOMAIN}/change_done`, key: m.key }, t.careDoneNote(m.name)), "care-done"), loose);
      row.append(name, controls);
      box.append(row);
    }
    const add = button("outline", t.careAdd, async () => {
      let free = [];
      try {
        free = ((await hass.callWS({ type: `${DOMAIN}/changes` })).changes || []).filter((c) => !c.appliance_id);
      } catch {
        /* only a new one then */
      }
      const form = el("div", "batteryedit");
      form.dataset.role = "care-form";
      const labelled = (label, node, f) => {
        const l = el("label", "field");
        node.dataset.f = f;
        l.append(el("span", "", label), node);
        return l;
      };
      const options = (select, rows) => {
        for (const [value, label] of rows) {
          const o = el("option", "", label);
          o.value = value;
          select.append(o);
        }
        return select;
      };
      const what = options(el("select"), [["", t.careNew], ...free.map((c) => [c.key, c.name])]);
      const name = el("input");
      name.type = "text";
      name.maxLength = 80;
      name.placeholder = t.careNameHint;
      const amount = el("input");
      amount.type = "number";
      amount.min = "1";
      amount.max = "120";
      const unit = options(el("select"), [["months", t.careMonths], ["weeks", t.careWeeks]]);
      unit.dataset.f = "care-unit";
      unit.setAttribute("aria-label", t.careEvery);
      const every = el("div", "everyrow");
      const last = el("input");
      last.type = "date";
      last.max = new Date().toLocaleDateString("sv");
      const everyField = labelled(t.careEvery, amount, "care-amount");
      every.append(amount, unit);
      everyField.append(every);
      const fresh = [labelled(t.careName, name, "care-name"), everyField, labelled(t.careLast, last, "care-last")];
      const show = () => fresh.forEach((f) => (f.hidden = Boolean(what.value)));
      what.addEventListener("change", show);
      const error = el("p", "error");
      error.setAttribute("role", "alert");
      const save = button("outline", t.save, () => {
        const known = free.find((c) => c.key === what.value);
        if (known) {
          send({ type: `${DOMAIN}/change_save`, key: known.key, name: known.name, appliance_id: a.id });
          return;
        }
        const n = Math.round(Number(amount.value) || 0);
        if (!name.value.trim() || n < 1) {
          error.textContent = t.careNeed;
          return;
        }
        send({ type: `${DOMAIN}/change_save`, name: name.value.trim(), [unit.value]: n, ...(last.value ? { last: last.value } : {}), appliance_id: a.id });
      }, "care-save");
      form.append(...(free.length ? [labelled(t.careWhat, what, "care-what")] : []), ...fresh, error, save);
      add.replaceWith(form);
      (free.length ? what : name).focus();
    }, "care-add");
    box.append(add);
    return box;
  };

  // ----- 7.39 (#493): devices of Home Assistant -----

  const loadDevices = async (dash) => {
    const res = await dash._hass.callWS({ type: `${DOMAIN}/appliance_devices` });
    return Array.isArray(res && res.devices) ? res.devices : [];
  };

  /**
   * Search field and rows of devices; `pick(device)` for the one that was tapped. `hide(device)`: not offered;
   * `first`: ids whose parts come first. */
  const deviceList = (dash, devices, pick, hide, { first = [], allowed = [] } = {}) => {
    const t = applianceTexts(dash._hass);
    const byId = new Map(devices.map((d) => [d.id, d]));
    const box = el("div");
    box.dataset.role = "device-picker";
    const search = el("input");
    search.type = "search";
    search.placeholder = t.haSearch;
    search.setAttribute("aria-label", t.haSearch);
    search.dataset.f = "device-search";
    const list = el("div", "devicelist");
    const rank = (d) => (first.includes(d.via) ? 0 : d.via && byId.has(d.via) ? 2 : 1);
    const sorted = devices.filter((d) => !hide(d)).sort((a, b) => rank(a) - rank(b)); // by name already; parts of other devices last
    const draw = () => {
      const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
      const shown = sorted.filter((d) => {
        const text = [d.name, d.brand, d.model, d.area, d.integration].filter(Boolean).join(" ").toLowerCase();
        return words.every((w) => text.includes(w));
      });
      list.replaceChildren(...shown.slice(0, 40).map((d) => {
        const taken = d.appliance && !allowed.includes(d.id) ? d.appliance.name : "";
        const row = button("barcoderow", "", () => pick(d), "device-row");
        row.dataset.id = d.id;
        row.disabled = !!taken;
        const above = byId.get(d.via);
        row.append(el("span", "name", d.name), el("span", "sub", [[d.brand, d.model].filter(Boolean).join(" "), d.area, above ? t.haVia(above.name) : "", d.integration, taken ? t.haTaken(taken) : ""].filter(Boolean).join(" · ")));
        return row;
      }));
      if (!shown.length) list.append(el("p", "note", t.haNone));
      if (shown.length > 40) list.append(el("p", "hint", t.haRest(shown.length - 40)));
    };
    search.addEventListener("input", draw);
    draw();
    box.append(dash._clearable ? dash._clearable(search) : search, list);
    return box;
  };

  /** What is in Home Assistant, but not here yet; a tap opens the form with what is known. */
  proto.openDeviceSuggestions = async function openDeviceSuggestions() {
    const t = applianceTexts(this._hass);
    let devices;
    try {
      devices = await loadDevices(this);
    } catch {
      this.showNotice(t.failed);
      return;
    }
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.back, () => this.openAppliances(), "suggest-back"));
    this._submit = null;
    this._form.replaceChildren(el("h2", "", t.haSuggest), el("p", "hint", t.haSuggestIntro), deviceList(this, devices, (d) => this.editAppliance(null, { device: d }), (d) => d.appliance), buttons);
    this._overlay.hidden = false;
  };

  /** The linked devices of one appliance: jump there, or ask for the new one when it is gone. */
  const deviceBox = (dash, a) => {
    if (!(a.devices || []).length) return [];
    const t = applianceTexts(dash._hass);
    const box = el("div", "appliancedevices");
    box.dataset.role = "appliance-devices";
    box.append(el("h3", "", t.haDevices));
    for (const d of a.devices) {
      if (d.missing) box.append(el("p", "note", `⚠️ ${d.name}: ${t.haMissing}`));
      else if (isAdmin(dash._hass)) {
        // the device page belongs to the settings, which only administrators may open
        const open = button("link", `🔗 ${d.name}`, () => {
          dash._closeDialog();
          navigate(`/config/devices/device/${d.id}`);
        }, "device-open");
        open.setAttribute("aria-label", t.haOpen(d.name));
        box.append(open);
      } else box.append(el("p", "", `🔗 ${d.name}`));
    }
    if (a.devices.some((d) => d.missing)) box.append(el("p", "hint", t.haAsk), button("outline", t.haPick, () => dash.editAppliance(a, { pick: true }), "device-replace"));
    return [box];
  };

  /** One appliance: warranty, details, manual, maintenance, photos. */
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
      const share = slot === "receipt" ? this.receiptShare(a) : null; // 7.43 (#497)
      if (share) box.append(share);
      box.append(file);
      photos.append(box);
    }
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.back, () => this.openAppliances(), "appliance-back"), button("submit", t.edit, () => this.editAppliance(a), "appliance-edit"));
    this._submit = null;
    this._form.replaceChildren(el("h2", "", a.name), info, ...deviceBox(this, a), ...(!this.feature || this.feature("household") ? [careBox(this, a, status)] : []), this.claimBox(a), this.contactBox(a), photos, ...((a.photos || {}).receipt ? [] : [el("p", "hint", t.photoNote)]), status, buttons);
    this._overlay.hidden = false;
  };

  /** Add an appliance (null) or change one. Name, purchase and warranty first, the rest folded. */
  proto.editAppliance = function editAppliance(a, { device = null, pick = false } = {}) {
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
    // 7.37 (#492): the AI reads the receipt or the name plate; only empty fields are filled, saving stays with the person
    const taken = {}; // slot → photo to keep, saved together with the appliance
    const reader = el("div", "appliancereader");
    if (this._aiAllowed && this._aiAllowed() && hass.fetchWithAuth) {
      const says = el("p", "hint", t.readHint);
      says.dataset.role = "appliance-read-status";
      says.setAttribute("role", "status");
      const labels = { name: t.name, brand: t.brand, model: t.model, serial: t.serial, bought: t.bought, shop: t.shop, price: t.price.replace(" (€)", "") };
      const shown = (key, v) => (key === "bought" ? day(hass, v) : key === "price" ? (v % 1 ? v.toFixed(2) : String(v)).replace(".", String(hass.language || "").startsWith("en") ? "." : ",") : String(v));
      const fill = (data) => {
        const set = [];
        const other = [];
        for (const [key, label] of Object.entries(labels)) {
          if (!f[key] || data[key] === undefined) continue;
          const now = f[key].value.trim();
          const value = key === "bought" ? data[key] : shown(key, data[key]);
          if (!now) {
            f[key].value = value;
            set.push(label);
          } else if (key !== "name" && (key === "price" ? parsePrice(now) !== data[key] : now.toLowerCase() !== value.toLowerCase())) other.push(`${label} ${shown(key, data[key])}`);
        }
        if (set.length) more.open = true;
        return [set.length ? t.readDone(set.join(", ")) : other.length ? "" : t.readSame, other.length ? t.readOther(other.join(", ")) : ""];
      };
      const buttons = [];
      const read = async (slot, blob, keep) => {
        for (const b of buttons) b.disabled = true;
        says.textContent = t.reading;
        try {
          const body = new FormData();
          body.append("file", blob, blob.type === "application/pdf" ? "receipt.pdf" : `${slot}.jpg`);
          if (f.name.value.trim()) body.append("name", f.name.value.trim());
          const res = await hass.fetchWithAuth(`/api/${DOMAIN}/appliance_read?slot=${slot}`, { method: "POST", body });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.message || t.failed);
          says.textContent = [...fill(data), keep ? t.readKeep : ""].filter(Boolean).join(" ");
        } catch (err) {
          says.textContent = [(err && err.message) || t.failed, keep ? t.readKeep : ""].filter(Boolean).join(" ");
        } finally {
          for (const b of buttons) b.disabled = false;
        }
      };
      const row = el("div", "readbuttons");
      for (const [slot, label] of [["receipt", t.readReceipt], ["plate", t.readPlate]]) {
        const file = el("input");
        file.type = "file";
        file.accept = slot === "receipt" ? "image/*,application/pdf" : "image/*";
        file.hidden = true;
        file.dataset.f = `appliance-read-${slot}`;
        const saved = (have.photos || {})[slot];
        file.addEventListener("change", async () => {
          const picked = file.files && file.files[0];
          file.value = "";
          if (!picked) return;
          if (picked.type === "application/pdf") {
            await read(slot, picked, false); // a PDF is read, but not kept
            return;
          }
          try {
            taken[slot] = await shrinkPicture(picked, PHOTO_SIZE);
          } catch {
            says.textContent = t.failed;
            return;
          }
          await read(slot, blobOf(taken[slot]), true);
        });
        const b = button("outline", label, async () => {
          if (!saved) {
            file.click();
            return;
          }
          try {
            const res = await fetch(saved); // the photo that is already there
            if (!res.ok) throw new Error();
            await read(slot, await res.blob(), false);
          } catch {
            says.textContent = t.failed;
          }
        }, `appliance-read-${slot}`);
        buttons.push(b);
        row.append(b, file);
      }
      reader.append(row, says);
    }
    // 7.39 (#493): devices of Home Assistant that belong to this purchase
    let links = [...(have.devices || [])];
    let devicesKnown = null; // what can be linked, asked for with the first tap
    const ha = el("div", "appliancedevices");
    ha.dataset.role = "appliance-link";
    const haStatus = el("p", "hint", t.haHint);
    haStatus.setAttribute("role", "status");
    const link = (d) => {
      // "Choose the new device": it takes the place of the one that is gone
      const gone = pick ? links.findIndex((l) => l.missing) : -1;
      links = [...links.filter((l, n) => n !== gone && l.id !== d.id), { id: d.id, name: d.name }];
      const set = [];
      // parts of a device that is linked already say nothing about the purchase
      if (!links.some((l) => l.id === d.via)) {
        for (const [key, label, value] of [["name", t.name, d.name], ["brand", t.brand, d.brand], ["model", t.model, d.model], ["serial", t.serial, d.serial], ["area_id", t.area, d.area_id]]) {
          if (!value || f[key].value.trim()) continue;
          f[key].value = value;
          if (f[key].value) set.push(label);
        }
      }
      if (set.length) more.open = true;
      haStatus.textContent = set.length ? t.haFilled(set.join(", ")) : t.haHint;
      drawLinks();
    };
    const choose = async () => {
      try {
        devicesKnown = devicesKnown || (await loadDevices(this));
      } catch {
        haStatus.textContent = t.failed;
        return;
      }
      const ids = links.map((l) => l.id);
      const own = (have.devices || []).map((l) => l.id);
      const picker = deviceList(this, devicesKnown, link, (d) => ids.includes(d.id), { first: ids, allowed: own });
      const add = ha.querySelector('[data-role="device-add"]');
      if (add) add.replaceWith(picker);
      picker.querySelector("input").focus();
    };
    const drawLinks = () => {
      ha.replaceChildren(
        ...links.map((l) => {
          const row = el("div", "fieldrow");
          const drop = button("fieldmove", "✕", () => {
            links = links.filter((x) => x.id !== l.id);
            drawLinks();
          }, "device-drop");
          drop.setAttribute("aria-label", `${t.haDrop}: ${l.name}`);
          row.append(el("span", "linkname", l.missing ? `⚠️ ${l.name} – ${t.haMissing}` : `🔗 ${l.name}`), drop);
          return row;
        }),
        button("outline", links.length ? t.haMore : t.haLink, choose, "device-add"), haStatus,
      );
    };
    drawLinks();
    if (device) link(device);
    if (pick) choose();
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
          this.setClaimsDue((this._claimsDue || []).filter((c) => c.id !== a.id));
          await this.openAppliances(t.removed(a.name));
        } catch {
          error.textContent = t.failed;
        }
      }, "appliance-remove");
      buttons.append(remove);
    }
    buttons.append(submit);
    this._form.replaceChildren(el("h2", "", a ? t.editTitle : t.newTitle), ...(reader.childElementCount ? [reader] : []), ...head, until, remindBox, ha, more, error, buttons);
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
      const ids = links.map((l) => l.id);
      if (ids.join() !== (have.devices || []).map((l) => l.id).join()) msg.device_ids = ids; // only when something changed
      submit.disabled = true;
      try {
        let saved = (await hass.callWS(msg)).appliance;
        let lost = false;
        for (const [slot, data] of Object.entries(taken)) {
          try {
            saved = (await hass.callWS({ type: `${DOMAIN}/appliance_photo`, appliance_id: saved.id, slot, data })).appliance;
          } catch {
            lost = true;
          }
        }
        const rest = (this._warranties || []).filter((x) => x.id !== saved.id);
        this.setWarranties((saved.status === "soon" ? [...rest, { id: saved.id, name: saved.name, until: saved.until, days_left: saved.days_left }] : rest).sort((x, y) => x.days_left - y.days_left));
        this.openAppliance(saved);
        this.showNotice(lost ? t.photoFailed : t.saved(saved.name));
      } catch (err) {
        error.textContent = (err && err.message) || t.failed;
      } finally {
        submit.disabled = false;
      }
    };
  };
}
