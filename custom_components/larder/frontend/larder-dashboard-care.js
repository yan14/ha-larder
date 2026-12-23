/**
 * Larder dashboard: looking after the stock – stocktake per compartment and opened packs.
 *
 * `installCare` attaches the methods to the dashboard class (like larder-dashboard-items.js).
 */


/** 6.0: texts in the user's language; French and Dutch fall back to English for anything missing. */
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    title: "Inventur",
    intro: "Wähle einen Bereich und optional ein Fach. Larder zeigt alles, was dort sein sollte; du hakst ab, korrigierst die Anzahl oder trägst aus, was nicht mehr da ist.",
    area: "Bereich",
    noArea: "Kein Bereich",
    compartment: "Fach (leer: ganzer Bereich)",
    compartmentHint: "z. B. Regal oben",
    start: "Inventur starten",
    empty: "Hier sollte laut Larder nichts sein.",
    progress: (done, all) => `${done} von ${all} geprüft`,
    ok: "✓",
    okLabel: "Stimmt",
    gone: "Weg",
    eaten: "Gegessen",
    thrown: "Weggeworfen",
    elsewhere: "Woanders",
    cancel: "Abbrechen",
    count: "Anzahl",
    scan: "📷 Scannen",
    addPack: "＋ Packung, die fehlt",
    finish: "Fertig",
    status: { ok: "✓ stimmt", changed: "✓ korrigiert", gone: "ausgetragen", moved: "verschoben" },
    notHere: (name) => `${name} gehört nicht in dieses Fach.`,
    unknown: "Dieser Code gehört zu nichts in diesem Fach.",
    summaryTitle: "Inventur abgeschlossen",
    summary: (s) => `${s.ok + s.changed} bestätigt (${s.changed} korrigiert), ${s.gone} ausgetragen, ${s.moved} verschoben, ${s.open} nicht geprüft.`,
    done: "OK",
    openTitle: "Packung anbrechen",
    openIntro: (n) => (n > 1 ? `Eine von ${n} Packungen wird als eigener Eintrag abgetrennt und als angebrochen markiert.` : "Die Packung wird als angebrochen markiert."),
    openWhere: "Wohin kommt sie?",
    openHint: "Das MHD wird für angebrochene Ware am neuen Ort geschätzt, höchstens das aufgedruckte Datum.",
    open: "Anbrechen",
    opened: (date) => `Angebrochen, MHD jetzt ${date}.`,
    openFailed: "Anbrechen fehlgeschlagen.",
    openTransferAsk: "In eine Dose umfüllen? Inhalt, MHD und Nährwerte gehen mit.",
    openTransfer: "🥫 In Dose umfüllen",
    openKeep: "In der Packung lassen",
    relocateTitle: "Dose woanders",
    placeEmpty: "Hier liegt laut Larder nichts.",
    placeTake: "−1",
    placeTakeLabel: "Eine entnehmen",
    placeOpen: "Öffnen",
    placeStocktake: "📋 Inventur",
    placeLabel: "🖨 Etikett",
    placeTag: "📡 NFC-Tag",
    placeTagLinked: "📡 NFC-Tag verknüpft",
    placeTagHint: "Halte das Handy an einen schon beschriebenen NFC-Tag, um ihn mit diesem Fach zu verknüpfen.",
    placeTagWrite: "✍ Sticker beschreiben",
    placeTagHold: "Verknüpft. Halte das Handy jetzt an den leeren Sticker, damit die App ihn beschreibt.",
    placeTagDone: "NFC-Tag mit dem Fach verknüpft.",
    placeTagUnlink: "Tag lösen",
    placeTagFailed: "Verknüpfen fehlgeschlagen.",
    writeTitle: "✍ Sticker beschreiben",
    writeHint: "Tippe auf „Jetzt beschreiben“ und halte das Handy an den leeren NFC-Sticker.",
    writeNow: "📡 Jetzt beschreiben",
    writeAgain: "📡 Nochmal beschreiben",
    writeHold: "Halte das Handy an den Sticker. Ging kein Fenster auf? Tippe auf „Nochmal beschreiben“.",
    writeDone: "Fertig",
    assignTitle: "📡 Neuer NFC-Tag",
    assignArea: "Bereich",
    assignHint: "Diesen Tag kennt Larder noch nicht. Wofür ist er?",
    assignPlaceTitle: "📍 Für ein Fach (z. B. Schublade, Box)",
    assignPlace: "Mit diesem Fach verknüpfen",
    assignContainerTitle: "🥡 Für eine Dose",
    assignContainer: "Mit dieser Dose verknüpfen",
    assignContainerDone: (name) => `NFC-Tag mit ${name} verknüpft.`,
    assignIgnore: "Ignorieren",
    assignIgnoreHint: "Der Tag gehört zu etwas anderem – nie wieder fragen.",
    placesTitle: "🏷 Fächer & Tags",
    placesHint: "Alle Fächer mit Inhalt und alle verknüpften. Antippen öffnet das Fach: NFC-Tag verknüpfen oder beschreiben, Etikett, Inventur. Ein neuer Tag lässt sich auch einfach scannen – Larder fragt dann, wofür er ist.",
    placesNone: "Noch keine Fächer – trage auf einer Karte ein Fach ein (z. B. „Schublade 2“).",
    placesCount: (n) => (n === 1 ? "1 Eintrag" : `${n} Einträge`),
    placesLinked: "📡 NFC-Tag ✓",
    placesNoTag: "kein Tag",
    placesPick: "Für Etiketten auswählen",
    placesPrint: (n) => (n ? `🖨 ${n} Etikett${n === 1 ? "" : "en"} drucken` : "🖨 Etiketten drucken"),
    placeTaken: (name) => `${name}: eine verbraucht.`,
    placeThrown: (name) => `${name}: eine weggeworfen.`,
    placeUsed: "Verbraucht",
    placeThrow: "🗑 Weggeworfen",
    placeButton: "🏷 Fach-Tag",
    close: "Schließen",
    noDate: "ohne MHD",
    bestBefore: (d) => `MHD ${d}`,
  },
  en: {
    title: "Stocktake",
    intro: "Choose an area and optionally a compartment. Larder shows everything that should be there; tick it off, correct the count or remove what is gone.",
    area: "Area",
    noArea: "No area",
    compartment: "Compartment (empty: whole area)",
    compartmentHint: "e.g. top shelf",
    start: "Start stocktake",
    empty: "According to Larder there is nothing here.",
    progress: (done, all) => `${done} of ${all} checked`,
    ok: "✓",
    okLabel: "Correct",
    gone: "Gone",
    eaten: "Eaten",
    thrown: "Thrown away",
    elsewhere: "Elsewhere",
    cancel: "Cancel",
    count: "Count",
    scan: "📷 Scan",
    addPack: "＋ Missing pack",
    finish: "Done",
    status: { ok: "✓ correct", changed: "✓ corrected", gone: "removed", moved: "moved" },
    notHere: (name) => `${name} does not belong in this compartment.`,
    unknown: "This code belongs to nothing in this compartment.",
    summaryTitle: "Stocktake finished",
    summary: (s) => `${s.ok + s.changed} confirmed (${s.changed} corrected), ${s.gone} removed, ${s.moved} moved, ${s.open} not checked.`,
    done: "OK",
    openTitle: "Open a pack",
    openIntro: (n) => (n > 1 ? `One of ${n} packs is split off as its own entry and marked as opened.` : "The pack is marked as opened."),
    openWhere: "Where does it go?",
    openHint: "The best-before date is estimated for opened food at the new place, at most the printed date.",
    open: "Open",
    opened: (date) => `Opened, best before now ${date}.`,
    openFailed: "Opening failed.",
    openTransferAsk: "Transfer into a container? Contents, date and nutrition go along.",
    openTransfer: "🥫 Transfer into a container",
    openKeep: "Keep it in the pack",
    relocateTitle: "Container elsewhere",
    placeEmpty: "According to Larder there is nothing here.",
    placeTake: "−1",
    placeTakeLabel: "Take one",
    placeOpen: "Open",
    placeStocktake: "📋 Stocktake",
    placeLabel: "🖨 Label",
    placeTag: "📡 NFC tag",
    placeTagLinked: "📡 NFC tag linked",
    placeTagHint: "Hold your phone to an NFC tag that is already written to link it to this compartment.",
    placeTagWrite: "✍ Write sticker",
    placeTagHold: "Linked. Now hold your phone to the blank sticker so the app writes it.",
    placeTagDone: "NFC tag linked to the compartment.",
    placeTagUnlink: "Unlink tag",
    placeTagFailed: "Linking failed.",
    writeTitle: "✍ Write the sticker",
    writeHint: "Tap “Write now” and hold your phone to the blank NFC sticker.",
    writeNow: "📡 Write now",
    writeAgain: "📡 Write again",
    writeHold: "Hold your phone to the sticker. No window opened? Tap “Write again”.",
    writeDone: "Done",
    assignTitle: "📡 New NFC tag",
    assignArea: "Area",
    assignHint: "Larder does not know this tag yet. What is it for?",
    assignPlaceTitle: "📍 For a compartment (e.g. drawer, box)",
    assignPlace: "Link with this compartment",
    assignContainerTitle: "🥡 For a container",
    assignContainer: "Link with this container",
    assignContainerDone: (name) => `NFC tag linked with ${name}.`,
    assignIgnore: "Ignore",
    assignIgnoreHint: "The tag belongs to something else – never ask again.",
    placesTitle: "🏷 Compartments & tags",
    placesHint: "Every compartment with something in it and every linked one. Tap to open it: link or write an NFC tag, label, stocktake. A new tag can also simply be scanned – Larder then asks what it is for.",
    placesNone: "No compartments yet – enter a compartment on a card (e.g. \"Drawer 2\").",
    placesCount: (n) => (n === 1 ? "1 entry" : `${n} entries`),
    placesLinked: "📡 NFC tag ✓",
    placesNoTag: "no tag",
    placesPick: "Choose for labels",
    placesPrint: (n) => (n ? `🖨 Print ${n} label${n === 1 ? "" : "s"}` : "🖨 Print labels"),
    placeTaken: (name) => `${name}: one used up.`,
    placeThrown: (name) => `${name}: one thrown away.`,
    placeUsed: "Used up",
    placeThrow: "🗑 Thrown away",
    placeButton: "🏷 Compartment tag",
    close: "Close",
    noDate: "no best-before date",
    bestBefore: (d) => `best before ${d}`,
  },
  fr: {
    title: "Inventaire",
    intro: "Choisissez une pièce et éventuellement un compartiment. Larder affiche tout ce qui devrait s'y trouver ; cochez, corrigez la quantité ou retirez ce qui n'y est plus.",
    area: "Pièce",
    noArea: "Sans pièce",
    compartment: "Compartiment (vide : toute la pièce)",
    compartmentHint: "par ex. étagère du haut",
    start: "Commencer l'inventaire",
    empty: "D'après Larder, il n'y a rien ici.",
    progress: (done, all) => `${done} sur ${all} vérifiés`,
    ok: "✓",
    okLabel: "Correct",
    gone: "Disparu",
    eaten: "Mangé",
    thrown: "Jeté",
    elsewhere: "Ailleurs",
    cancel: "Annuler",
    count: "Quantité",
    scan: "📷 Scanner",
    addPack: "＋ Paquet manquant",
    finish: "Terminé",
    status: { ok: "✓ correct", changed: "✓ corrigé", gone: "retiré", moved: "déplacé" },
    notHere: (name) => `${name} n'appartient pas à ce compartiment.`,
    unknown: "Ce code ne correspond à rien dans ce compartiment.",
    summaryTitle: "Inventaire terminé",
    summary: (s) => `${s.ok + s.changed} confirmés (${s.changed} corrigés), ${s.gone} retirés, ${s.moved} déplacés, ${s.open} non vérifiés.`,
    done: "OK",
    openTitle: "Entamer un paquet",
    openIntro: (n) => (n > 1 ? `Un paquet sur ${n} devient une entrée à part, marquée comme entamée.` : "Le paquet est marqué comme entamé."),
    openWhere: "Où va-t-il ?",
    openHint: "La date est estimée pour un aliment entamé au nouvel endroit, au plus la date imprimée.",
    open: "Entamer",
    opened: (date) => `Entamé, à consommer désormais avant le ${date}.`,
    openFailed: "L'ouverture a échoué.",
    openTransferAsk: "Transvaser dans une boîte ? Contenu, date et valeurs nutritives suivent.",
    openTransfer: "🥫 Transvaser dans une boîte",
    openKeep: "Laisser dans le paquet",
    relocateTitle: "Boîte ailleurs",
    placeEmpty: "D'après Larder, il n'y a rien ici.",
    placeTake: "−1",
    placeTakeLabel: "En prendre un",
    placeOpen: "Ouvrir",
    placeStocktake: "📋 Inventaire",
    placeLabel: "🖨 Étiquette",
    placeTag: "📡 Tag NFC",
    placeTagLinked: "📡 Tag NFC lié",
    placeTagHint: "Approchez le téléphone d'un tag NFC déjà écrit pour le lier à ce compartiment.",
    placeTagWrite: "✍ Écrire l'autocollant",
    placeTagHold: "Lié. Approchez maintenant le téléphone de l'autocollant vierge pour que l'application l'écrive.",
    placeTagDone: "Tag NFC lié au compartiment.",
    placeTagUnlink: "Dissocier le tag",
    placeTagFailed: "La liaison a échoué.",
    writeTitle: "✍ Écrire l'autocollant",
    writeHint: "Touchez « Écrire maintenant » et approchez le téléphone de l'autocollant NFC vierge.",
    writeNow: "📡 Écrire maintenant",
    writeAgain: "📡 Écrire à nouveau",
    writeHold: "Approchez le téléphone de l'autocollant. Aucune fenêtre ? Touchez « Écrire à nouveau ».",
    writeDone: "Terminé",
    assignTitle: "📡 Nouveau tag NFC",
    assignArea: "Pièce",
    assignHint: "Larder ne connaît pas encore ce tag. À quoi sert-il ?",
    assignPlaceTitle: "📍 Pour un compartiment (par ex. tiroir, bac)",
    assignPlace: "Lier à ce compartiment",
    assignContainerTitle: "🥡 Pour une boîte",
    assignContainer: "Lier à cette boîte",
    assignContainerDone: (name) => `Tag NFC lié à ${name}.`,
    assignIgnore: "Ignorer",
    assignIgnoreHint: "Le tag sert à autre chose – ne plus demander.",
    placesTitle: "🏷 Compartiments et tags",
    placesHint: "Chaque compartiment contenant quelque chose et chaque compartiment lié. Touchez pour l'ouvrir : lier ou écrire un tag NFC, étiquette, inventaire. Un nouveau tag peut aussi être simplement scanné – Larder demande alors à quoi il sert.",
    placesNone: "Pas encore de compartiments – saisissez un compartiment sur une fiche (par ex. « Tiroir 2 »).",
    placesCount: (n) => (n === 1 ? "1 entrée" : `${n} entrées`),
    placesLinked: "📡 Tag NFC ✓",
    placesNoTag: "pas de tag",
    placesPick: "Choisir pour les étiquettes",
    placesPrint: (n) => (n ? `🖨 Imprimer ${n} étiquette${n === 1 ? "" : "s"}` : "🖨 Imprimer les étiquettes"),
    placeTaken: (name) => `${name} : un consommé.`,
    placeThrown: (name) => `${name} : un jeté.`,
    placeUsed: "Consommé",
    placeThrow: "🗑 Jeté",
    placeButton: "🏷 Tag de compartiment",
    close: "Fermer",
    noDate: "sans date de péremption",
    bestBefore: (d) => `à consommer avant le ${d}`,
  },
  nl: {
    title: "Inventarisatie",
    intro: "Kies een ruimte en eventueel een vak. Larder toont alles wat er zou moeten zijn; vink af, corrigeer het aantal of verwijder wat weg is.",
    area: "Ruimte",
    noArea: "Geen ruimte",
    compartment: "Vak (leeg: hele ruimte)",
    compartmentHint: "bijv. bovenste plank",
    start: "Inventarisatie starten",
    empty: "Volgens Larder ligt hier niets.",
    progress: (done, all) => `${done} van ${all} gecontroleerd`,
    ok: "✓",
    okLabel: "Klopt",
    gone: "Weg",
    eaten: "Opgegeten",
    thrown: "Weggegooid",
    elsewhere: "Ergens anders",
    cancel: "Annuleren",
    count: "Aantal",
    scan: "📷 Scannen",
    addPack: "＋ Ontbrekende verpakking",
    finish: "Klaar",
    status: { ok: "✓ klopt", changed: "✓ gecorrigeerd", gone: "verwijderd", moved: "verplaatst" },
    notHere: (name) => `${name} hoort niet in dit vak.`,
    unknown: "Deze code hoort bij niets in dit vak.",
    summaryTitle: "Inventarisatie klaar",
    summary: (s) => `${s.ok + s.changed} bevestigd (${s.changed} gecorrigeerd), ${s.gone} verwijderd, ${s.moved} verplaatst, ${s.open} niet gecontroleerd.`,
    done: "OK",
    openTitle: "Verpakking openen",
    openIntro: (n) => (n > 1 ? `Eén van ${n} verpakkingen wordt een eigen item en als aangebroken gemarkeerd.` : "De verpakking wordt als aangebroken gemarkeerd."),
    openWhere: "Waar gaat het heen?",
    openHint: "De houdbaarheid wordt geschat voor aangebroken voedsel op de nieuwe plek, hoogstens de gedrukte datum.",
    open: "Openen",
    opened: (date) => `Aangebroken, nu houdbaar tot ${date}.`,
    openFailed: "Openen mislukt.",
    openTransferAsk: "Overdoen in een doos? Inhoud, datum en voedingswaarden gaan mee.",
    openTransfer: "🥫 Overdoen in een doos",
    openKeep: "In de verpakking laten",
    relocateTitle: "Doos ergens anders",
    placeEmpty: "Volgens Larder ligt hier niets.",
    placeTake: "−1",
    placeTakeLabel: "Eén pakken",
    placeOpen: "Openen",
    placeStocktake: "📋 Inventarisatie",
    placeLabel: "🖨 Etiket",
    placeTag: "📡 NFC-tag",
    placeTagLinked: "📡 NFC-tag gekoppeld",
    placeTagHint: "Houd je telefoon bij een al beschreven NFC-tag om hem aan dit vak te koppelen.",
    placeTagWrite: "✍ Sticker schrijven",
    placeTagHold: "Gekoppeld. Houd je telefoon nu bij de lege sticker zodat de app hem beschrijft.",
    placeTagDone: "NFC-tag aan het vak gekoppeld.",
    placeTagUnlink: "Tag ontkoppelen",
    placeTagFailed: "Koppelen mislukt.",
    writeTitle: "✍ Sticker schrijven",
    writeHint: "Tik op „Nu schrijven” en houd je telefoon bij de lege NFC-sticker.",
    writeNow: "📡 Nu schrijven",
    writeAgain: "📡 Opnieuw schrijven",
    writeHold: "Houd je telefoon bij de sticker. Geen venster? Tik op „Opnieuw schrijven”.",
    writeDone: "Klaar",
    assignTitle: "📡 Nieuwe NFC-tag",
    assignArea: "Ruimte",
    assignHint: "Larder kent deze tag nog niet. Waarvoor is hij?",
    assignPlaceTitle: "📍 Voor een vak (bijv. lade, bak)",
    assignPlace: "Aan dit vak koppelen",
    assignContainerTitle: "🥡 Voor een doos",
    assignContainer: "Aan deze doos koppelen",
    assignContainerDone: (name) => `NFC-tag gekoppeld aan ${name}.`,
    assignIgnore: "Negeren",
    assignIgnoreHint: "De tag hoort bij iets anders – nooit meer vragen.",
    placesTitle: "🏷 Vakken en tags",
    placesHint: "Elk vak waar iets in ligt en elk gekoppeld vak. Tik om het te openen: NFC-tag koppelen of schrijven, etiket, inventarisatie. Een nieuwe tag kun je ook gewoon scannen – Larder vraagt dan waarvoor hij is.",
    placesNone: "Nog geen vakken – vul op een kaart een vak in (bijv. „Lade 2”).",
    placesCount: (n) => (n === 1 ? "1 item" : `${n} items`),
    placesLinked: "📡 NFC-tag ✓",
    placesNoTag: "geen tag",
    placesPick: "Kiezen voor etiketten",
    placesPrint: (n) => (n ? `🖨 ${n} ${n === 1 ? "etiket" : "etiketten"} afdrukken` : "🖨 Etiketten afdrukken"),
    placeTaken: (name) => `${name}: één opgemaakt.`,
    placeThrown: (name) => `${name}: één weggegooid.`,
    placeUsed: "Op",
    placeThrow: "🗑 Weggegooid",
    placeButton: "🏷 Vak-tag",
    close: "Sluiten",
    noDate: "geen houdbaarheidsdatum",
    bestBefore: (d) => `houdbaar tot ${d}`,
  },
};

export function careTexts(hass) {
  return pickLang(TEXT, hass);
}

/** Entries at a place: area (empty = without area) and optionally compartment (case-insensitive). */
export function rowsAtPlace(rows, areaId, compartment) {
  const comp = String(compartment || "").trim().toLowerCase();
  return rows.filter(
    (r) => r.content !== "" && (r.areaId || "") === (areaId || "") && (!comp || String(r.compartment || "").trim().toLowerCase() === comp),
  );
}

export function installCare(Dashboard, { el, isAdmin, listAreas, scopeOfKind, DOMAIN, attachCompartmentChips, knownCompartments, rememberCompartment, CATEGORY_ICONS, iconOf }) {
  const proto = Dashboard.prototype;
  const button = (cls, text, onClick) => {
    const b = el("button", cls, text);
    b.type = "button";
    if (onClick) b.addEventListener("click", onClick);
    return b;
  };
  const field = (label, control) => {
    const wrap = el("label", "", label);
    wrap.append(control);
    return wrap;
  };
  const buttonsRow = (...buttons) => {
    const row = el("div", "buttons");
    row.append(...buttons);
    return row;
  };
  const fmt = (hass, iso) => {
    if (!iso) return "";
    const [y, m, d] = iso.split("-");
    return String((hass && hass.language) || "en").toLowerCase().startsWith("de") ? `${d}.${m}.${y}` : iso;
  };

  // ---------- Opening a pack ----------

  proto.openOpenDialog = function openOpenDialog(deviceId) {
    const hass = this._hass;
    const t = careTexts(hass);
    const row = this._rows().find((r) => r.id === deviceId);
    if (!row) return;
    const states = hass.states || {};
    const qty = Number((states[row.dev.entities.number] || {}).state) || 1;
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
    compartment.value = row.compartment || "";
    const error = el("div", "error");
    error.setAttribute("role", "alert");
    const submit = button("submit", t.open);
    submit.type = "submit";
    this._form.replaceChildren(
      el("h2", "", t.openTitle),
      el("p", "nfcitem", row.content),
      el("p", "hint", t.openIntro(qty)),
      field(t.openWhere, area),
      field(t.compartment.split(" (")[0], compartment),
      el("p", "hint", t.openHint),
      error,
      buttonsRow(button("cancel", t.cancel, () => this._closeDialog()), submit),
    );
    const refresh = attachCompartmentChips(compartment, () => knownCompartments(hass, this._classic._devices, area.value), () => {});
    area.addEventListener("change", refresh);
    this._submit = async () => {
      submit.disabled = true;
      error.textContent = "";
      try {
        const res = await hass.callWS({ type: `${DOMAIN}/pack_open`, device_id: deviceId, area_id: area.value || null, compartment: compartment.value.trim() });
        rememberCompartment(area.value, compartment.value);
        const openedId = (res && res.device_id) || deviceId;
        const done = t.opened(fmt(hass, res && res.best_before));
        if (row.kind === "pack" && this.openTransferDialog) {
          // 5.5 (#144): transferring into a container is offered right away
          const keep = button("cancel", t.openKeep, () => {
            this._closeDialog();
            if (openedId !== deviceId) this.openDetail(openedId);
          });
          keep.dataset.role = "open-keep";
          const transfer = button("submit", t.openTransfer, () => this.openTransferDialog(openedId));
          transfer.dataset.role = "open-transfer";
          this._form.replaceChildren(el("h2", "", row.content), el("p", "lead", done), el("p", "hint", t.openTransferAsk), buttonsRow(keep, transfer));
          this._submit = null;
          return;
        }
        this._closeDialog();
        this.showNotice(done);
        if (openedId !== deviceId) this.openDetail(openedId);
      } catch (err) {
        error.textContent = (err && err.message) || t.openFailed;
      } finally {
        submit.disabled = false;
      }
    };
    this._overlay.hidden = false;
  };

  // ---------- Compartment (NFC tag / QR label) ----------

  proto._placeName = function _placeName(areaId, compartment) {
    const hass = this._hass;
    const area = areaId ? ((hass.areas || {})[areaId] || {}).name || areaId : careTexts(hass).noArea;
    return [area, compartment].filter(Boolean).join(" · ");
  };

  /** Compartment view: what is there (oldest first), −1 or open, stocktake, label, NFC tag. */
  proto.openPlace = async function openPlace(areaId, compartment, message = "") {
    const hass = this._hass;
    const t = careTexts(hass);
    const states = hass.states || {};
    const classic = this._classic;
    areaId = areaId || "";
    compartment = String(compartment || "").trim();
    let links = [];
    try {
      links = ((await hass.callWS({ type: `${DOMAIN}/place_tags` })) || {}).links || [];
    } catch {
      links = [];
    }
    const lower = compartment.toLowerCase();
    const linked = links.find((l) => (l.area_id || "") === areaId && String(l.compartment || "").toLowerCase() === lower);
    const rows = rowsAtPlace(this._rows(), areaId, compartment).sort(
      (a, b) => (b.opened || b.openedRest ? 1 : 0) - (a.opened || a.openedRest ? 1 : 0) || (a.days === null) - (b.days === null) || (a.days || 0) - (b.days || 0),
    );
    const list = el("div", "codelist placelist");
    if (!rows.length) list.append(el("p", "hint", t.placeEmpty));
    for (const row of rows) {
      const line = el("div", "coderow");
      line.dataset.id = row.id;
      const qtyState = states[row.dev.entities.number];
      const unit = (states[row.dev.entities.select] || {}).state;
      const count = qtyState && ["pieces", "portions"].includes(unit) ? Number(qtyState.state) || 1 : 1;
      const best = states[row.dev.entities.date];
      const date = best && best.state && best.state !== "unknown" && best.state !== "unavailable" ? fmt(hass, best.state) : "";
      const text = el("span", "text");
      text.append(
        el("span", "name", `${(iconOf ? iconOf(row) : CATEGORY_ICONS[row.category] || CATEGORY_ICONS.other)} ${row.content}${["pack", "household", "medicine"].includes(row.kind) && count > 1 ? ` · ${count}` : ""}`),
        el("span", "sub", [row.opened || row.openedRest ? "🔓" : null, row.name, date ? t.bestBefore(date) : row.leisure ? null : t.noDate, !compartment && row.compartment ? row.compartment : null].filter(Boolean).join(" · ")),
      );
      line.append(text);
      if (["pack", "household", "medicine"].includes(row.kind)) {
        // 5.0 (#122): −1 asks used up or thrown away, like the barcode dialog and the card
        const takeAs = (outcome) => async (ev) => {
          ev.currentTarget.disabled = true;
          await this._takeOne({ device_id: row.id, count }, outcome);
          this.showNotice(outcome === "thrown" ? t.placeThrown(row.content) : t.placeTaken(row.content), this.whyActions(row.content, outcome, row.id)); // 7.22 (#434)
          setTimeout(() => this.openPlace(areaId, compartment), 300);
        };
        const step = Number(((states[row.dev.entities.text] || {}).attributes || {}).take_step) || 0; // 6.11 (#257)
        const take = button("primary", step > 1 ? `−${step}` : t.placeTake, () => {
          const used = button("primary", t.placeUsed, takeAs("eaten"));
          used.dataset.role = "place-take-used";
          const thrown = button("", t.placeThrow, takeAs("thrown"));
          thrown.dataset.role = "place-take-thrown";
          take.replaceWith(used, thrown);
        });
        take.dataset.role = "place-take";
        take.title = t.placeTakeLabel;
        take.setAttribute("aria-label", t.placeTakeLabel);
        line.append(take);
      } else {
        const open = button("", t.placeOpen, () => {
          this._closeDialog();
          if (this._view !== "containers") this.setView("containers");
          this.openContainer(row);
        });
        open.dataset.role = "place-open";
        line.append(open);
      }
      list.append(line);
    }
    const status = el("p", "hint", message);
    status.dataset.role = "place-status";
    status.setAttribute("role", "status");
    const stocktake = button("", t.placeStocktake, () => {
      this._closeDialog();
      if (this.startStocktake) {
        this.startStocktake(areaId, compartment);
        return;
      }
      this._take = { areaId, compartment, started: true, status: new Map() };
      this._take.items = this._takeRows();
      this.setView("stocktake");
    });
    stocktake.dataset.role = "place-stocktake";
    // 6.26 (#183): the contents of this compartment on paper
    const print = this.openContentsPrint ? button("", this.contentsPrintLabel(), () => this.openContentsPrint(areaId, compartment)) : null;
    if (print) print.dataset.role = "place-print";
    const label = button("", t.placeLabel, () => this.openLabelDialog(null, [{ areaId, compartment, name: this._placeName(areaId, compartment) }]));
    label.dataset.role = "place-label";
    const link = async (tagId) => {
      await hass.callWS({ type: `${DOMAIN}/place_link`, tag_id: tagId, area_id: areaId, compartment });
    };
    const tagRow = el("div", "placetag");
    if (linked) {
      tagRow.append(el("span", "", t.placeTagLinked));
      const unlink = button("", t.placeTagUnlink, async () => {
        await hass.callWS({ type: `${DOMAIN}/place_unlink`, area_id: areaId, compartment }).catch(() => {});
        this.openPlace(areaId, compartment);
      });
      unlink.dataset.role = "place-unlink";
      tagRow.append(unlink);
    } else {
      // scan an existing (already written) tag
      const tag = button("", t.placeTag, () => {
        status.textContent = t.placeTagHint;
        classic.cancelCapture("place");
        classic.startCapture(
          async (tagId) => {
            try {
              await link(tagId);
            } catch (err) {
              status.textContent = (err && err.message) || t.placeTagFailed;
              return false;
            }
            classic.cancelCapture("place");
            this.openPlace(areaId, compartment, t.placeTagDone);
            return true;
          },
          "place",
          null,
        );
      });
      tag.dataset.role = "place-tag";
      tagRow.append(tag);
      // write an empty sticker: link right away, then the app writes the ID onto the sticker
      // 5.3.1 (#149): the same check as everywhere (the app's config may still be loading)
      if (classic.canWriteTags || (classic.checkWriteSupport && (await classic.checkWriteSupport()))) {
        const write = button("", t.placeTagWrite, async () => {
          classic.cancelCapture("place");
          const tagId = classic._newTagId();
          try {
            await link(tagId);
          } catch (err) {
            status.textContent = (err && err.message) || t.placeTagFailed;
            return;
          }
          await classic._writeNewTag(tagId, this._placeName(areaId, compartment), () => this.openPlace(areaId, compartment, t.placeTagDone));
        });
        write.dataset.role = "place-write";
        tagRow.append(write);
      }
    }
    const close = button("cancel", t.close, () => {
      classic.cancelCapture("place");
      this._closeDialog();
    });
    // 7.8 (#403): the photo of the compartment (or the area's picture from Home Assistant)
    const photo = this.placePhotoNodes ? this.placePhotoNodes(areaId, compartment, () => this.openPlace(areaId, compartment)) : [];
    this._form.replaceChildren(
      el("h2", "", this._placeName(areaId, compartment)),
      ...photo,
      tagRow,
      status,
      list,
      buttonsRow(close, label, ...(print ? [print] : []), stocktake),
    );
    this._submit = null;
    this._overlay.hidden = false;
  };


  // ---------- 5.3.1: writing a sticker (#147) ----------

  /** A step of its own: "Write now" opens the app's writer (again if it did not open), "Done" goes on. */
  proto.openWriteStep = function openWriteStep(tagId, name, done = null) {
    const hass = this._hass;
    const t = careTexts(hass);
    const ext = hass.auth && hass.auth.external;
    const status = el("p", "hint", t.writeHint);
    status.dataset.role = "write-status";
    const write = button("primary", t.writeNow, () => {
      if (ext && typeof ext.fireMessage === "function") ext.fireMessage({ type: "tag/write", payload: { name, tag: tagId } });
      write.textContent = t.writeAgain;
      status.textContent = t.writeHold;
    });
    write.dataset.role = "write-now";
    const finish = button("submit", t.writeDone, () => {
      this._closeDialog();
      if (done) done();
    });
    finish.dataset.role = "write-done";
    this._form.replaceChildren(el("h2", "", t.writeTitle), el("p", "nfcitem", name), status, write, buttonsRow(finish));
    this._submit = null;
    this._overlay.hidden = false;
  };

  // ---------- 5.3: assign a new tag, compartments & tags (#133, #134) ----------

  /** A tag Larder does not know yet: a compartment (everyone), a container (administrators) or ignore. */
  proto.openAssignTag = function openAssignTag(tagId) {
    const hass = this._hass;
    const t = careTexts(hass);
    const admin = isAdmin(hass);
    const error = el("div", "error");
    error.setAttribute("role", "alert");
    // compartment: area + compartment, with the compartments already in use as chips
    const area = el("select");
    area.dataset.f = "assign-area";
    for (const a of [{ id: "", name: t.noArea }, ...listAreas(hass, this._classic.larderLabel)]) {
      const o = el("option", "", a.name);
      o.value = a.id;
      area.append(o);
    }
    const compartment = el("input");
    compartment.type = "text";
    compartment.maxLength = 60;
    compartment.dataset.f = "assign-compartment";
    compartment.placeholder = t.compartmentHint;
    const toPlace = button("primary", t.assignPlace, async () => {
      error.textContent = "";
      try {
        await hass.callWS({ type: `${DOMAIN}/place_link`, tag_id: tagId, area_id: area.value, compartment: compartment.value.trim() });
      } catch (err) {
        error.textContent = (err && err.message) || t.placeTagFailed;
        return;
      }
      rememberCompartment(area.value, compartment.value);
      this.openPlace(area.value, compartment.value.trim(), t.placeTagDone);
    });
    toPlace.dataset.role = "assign-place";
    const parts = [el("h2", "", t.assignTitle), el("p", "hint", t.assignHint), el("h3", "", t.assignPlaceTitle), field(t.assignArea, area), field(t.compartment.split(" (")[0], compartment), toPlace];
    if (admin) {
      // container or bag without a tag yet
      const rows = this._rows().filter((r) => ["container", "bag"].includes(r.kind) && !(this._classic._nfcLinks || {})[r.id]);
      if (rows.length) {
        const dose = el("select");
        dose.dataset.f = "assign-container";
        for (const r of rows) {
          const o = el("option", "", [r.name, r.content].filter(Boolean).join(" · "));
          o.value = r.id;
          dose.append(o);
        }
        const toDose = button("outline", t.assignContainer, async () => {
          error.textContent = "";
          try {
            await hass.callWS({ type: `${DOMAIN}/nfc_link`, tag_id: tagId, device_id: dose.value });
          } catch (err) {
            error.textContent = (err && err.message) || t.placeTagFailed;
            return;
          }
          this._closeDialog();
          this.showNotice(t.assignContainerDone(rows.find((r) => r.id === dose.value).name));
        });
        toDose.dataset.role = "assign-container";
        parts.push(el("h3", "", t.assignContainerTitle), dose, toDose);
      }
    }
    // 6.20 (#303): the tag as a shortcut (put away, take out, add, shopping)
    if (this._shortcutChoices) parts.push(this._shortcutChoices(tagId));
    // 6.23 (#314): the tag for a rechargeable (cordless drill, a box of Eneloops)
    if (this._rechargeableChoices && (!this.feature || this.feature("household"))) parts.push(this._rechargeableChoices(tagId));
    const ignore = button("", t.assignIgnore, async () => {
      await hass.callWS({ type: `${DOMAIN}/tag_ignore`, tag_id: tagId }).catch(() => {});
      this._closeDialog();
    });
    ignore.dataset.role = "assign-ignore";
    ignore.title = t.assignIgnoreHint;
    parts.push(error, buttonsRow(button("cancel", t.close, () => this._closeDialog()), ignore));
    this._form.replaceChildren(...parts);
    attachCompartmentChips(compartment, () => knownCompartments(hass, this._classic._devices, area.value), () => {});
    this._submit = null;
    this._overlay.hidden = false;
  };

  /** Every compartment in use (and every linked one) with its tag; tapping opens it, several get labels at once. */
  proto.openPlacesOverview = async function openPlacesOverview() {
    const hass = this._hass;
    const t = careTexts(hass);
    let links = [];
    try {
      links = ((await hass.callWS({ type: `${DOMAIN}/place_tags` })) || {}).links || [];
    } catch {
      links = [];
    }
    const places = new Map();
    const add = (areaId, compartment) => {
      const key = `${areaId || ""}|${String(compartment || "").trim().toLowerCase()}`;
      if (!places.has(key)) places.set(key, { areaId: areaId || "", compartment: String(compartment || "").trim(), count: 0, linked: false });
      return places.get(key);
    };
    for (const row of this._rows()) {
      if (!row.content) continue;
      if (row.compartment) add(row.areaId, row.compartment).count += 1;
    }
    for (const l of links) add(l.area_id, l.compartment).linked = true;
    const list = [...places.values()].sort((a, b) => this._placeName(a.areaId, a.compartment).localeCompare(this._placeName(b.areaId, b.compartment)));
    const box = el("div", "placesoverview");
    box.dataset.role = "places-list";
    const picked = new Set();
    const print = button("", t.placesPrint(0), () => {
      const chosen = list.filter((p) => picked.has(p)).map((p) => ({ areaId: p.areaId, compartment: p.compartment, name: this._placeName(p.areaId, p.compartment) }));
      if (chosen.length) this.openLabelDialog(null, chosen);
    });
    print.dataset.role = "places-print";
    print.disabled = true;
    if (!list.length) box.append(el("p", "hint", t.placesNone));
    for (const p of list) {
      const row = el("div", "placerow");
      const check = el("input");
      check.type = "checkbox";
      check.setAttribute("aria-label", t.placesPick);
      check.addEventListener("change", () => {
        if (check.checked) picked.add(p);
        else picked.delete(p);
        print.textContent = t.placesPrint(picked.size);
        print.disabled = !picked.size;
      });
      const open = button("placename", "", () => this.openPlace(p.areaId, p.compartment));
      open.dataset.role = "places-open";
      open.append(el("span", "name", this._placeName(p.areaId, p.compartment)), el("span", "sub", [t.placesCount(p.count), p.linked ? t.placesLinked : t.placesNoTag].join(" · ")));
      row.append(check, open);
      box.append(row);
    }
    this._form.replaceChildren(el("h2", "", t.placesTitle), el("p", "hint", t.placesHint), box, buttonsRow(button("cancel", t.close, () => this._closeDialog()), print));
    this._submit = null;
    this._overlay.hidden = false;
    return list;
  };

  // ---------- Inventur ----------

  proto.stocktakeTitle = function stocktakeTitle() {
    return careTexts(this._hass).title;
  };

  proto.stocktakeSig = function stocktakeSig() {
    const take = this._take;
    return take ? [take.areaId, take.compartment, take.started, [...take.status.entries()]] : null;
  };

  proto._takeRows = function _takeRows() {
    const take = this._take;
    return take ? rowsAtPlace(this._rows(), take.areaId, take.compartment) : [];
  };

  proto.stocktakeTick = function stocktakeTick(deviceId, status = "ok") {
    const take = this._take;
    if (!take || !take.started) return false;
    const row = this._takeRows().find((r) => r.id === deviceId) || (take.items || []).find((r) => r.id === deviceId);
    if (!row) {
      const any = this._rows().find((r) => r.id === deviceId);
      this.showNotice(any ? careTexts(this._hass).notHere(any.content || any.name) : careTexts(this._hass).unknown);
      return false;
    }
    if (status === "ok" && take.status.get(deviceId) === "changed") return true;
    take.status.set(deviceId, status);
    this._sig = "";
    this._update();
    return true;
  };

  /** Tick off a scanned code (QR of a container, barcode of a pack) in the stocktake. */
  proto.stocktakeScan = async function stocktakeScan(code) {
    const hass = this._hass;
    const take = this._take;
    let res = null;
    try {
      res = await hass.callWS({ type: `${DOMAIN}/resolve_code`, code });
    } catch {
      res = null;
    }
    if (res && res.device_id) {
      this.stocktakeTick(res.device_id);
      return;
    }
    if (/^\d{8,14}$/.test(String(code).trim())) {
      try {
        const found = await hass.callWS({ type: `${DOMAIN}/stock_code`, code: String(code).trim() });
        const here = new Set(this._takeRows().map((r) => r.id));
        const hit = (found.entries || []).find((e) => here.has(e.device_id) && !take.status.has(e.device_id))
          || (found.entries || []).find((e) => here.has(e.device_id));
        if (hit) {
          this.stocktakeTick(hit.device_id);
          return;
        }
      } catch {
        /* below: note */
      }
    }
    this.showNotice(careTexts(hass).unknown);
  };

  proto._renderStocktake = function _renderStocktake() {
    const hass = this._hass;
    const t = careTexts(hass);
    const frag = document.createDocumentFragment();
    if (!this._take) this._take = { areaId: "", compartment: "", started: false, status: new Map() };
    const take = this._take;
    if (!take.started) {
      frag.append(el("p", "note", t.intro));
      const form = el("div", "takeform");
      const area = el("select");
      area.dataset.f = "take-area";
      for (const a of [{ id: "", name: t.noArea }, ...listAreas(hass, this._classic.larderLabel)]) {
        const o = el("option", "", a.name);
        o.value = a.id;
        area.append(o);
      }
      area.value = take.areaId;
      const comp = el("input");
      comp.type = "text";
      comp.maxLength = 60;
      comp.dataset.f = "take-compartment";
      comp.placeholder = t.compartmentHint;
      comp.value = take.compartment;
      const start = button("primary", t.start, () => {
        this._take = { areaId: area.value, compartment: comp.value.trim(), started: true, status: new Map() };
        this._take.items = this._takeRows(); // what should be there at the start (what was removed stays visible)
        this._sig = "";
        this._update();
      });
      start.dataset.role = "take-start";
      form.append(field(t.area, area), field(t.compartment, comp), start);
      frag.append(form);
      this._main.replaceChildren(frag);
      const refresh = attachCompartmentChips(comp, () => knownCompartments(hass, this._classic._devices, area.value), () => {});
      area.addEventListener("change", refresh);
      return;
    }
    // list: what should be there at the start, with the current state
    const current = new Map(this._takeRows().map((r) => [r.id, r]));
    const rows = (take.items || []).map((r) => current.get(r.id) || r);
    for (const r of current.values()) if (!rows.some((x) => x.id === r.id)) rows.push(r);
    const areaName = take.areaId ? ((hass.areas || {})[take.areaId] || {}).name || take.areaId : t.noArea;
    const head = el("div", "bar");
    head.append(el("span", "grow takeplace", [areaName, take.compartment].filter(Boolean).join(" · ")));
    const placeBtn = button("", t.placeButton, () => this.openPlace(take.areaId, take.compartment));
    placeBtn.dataset.role = "take-place";
    head.append(placeBtn);
    if (this._classic._hasBarcodeScanner && this._classic._hasBarcodeScanner()) {
      const scan = button("", t.scan, () => this._classic.scanBarcodeRaw((code) => this.stocktakeScan(code)));
      scan.dataset.role = "take-scan";
      head.append(scan);
    }
    frag.append(head);
    const checked = rows.filter((r) => take.status.has(r.id)).length;
    frag.append(el("p", "count", rows.length ? t.progress(checked, rows.length) : t.empty));
    const list = el("div", "takelist");
    const states = hass.states || {};
    for (const row of rows) {
      const status = take.status.get(row.id);
      const item = el("div", `takerow${status ? ` ${status}` : ""}`);
      item.dataset.id = row.id;
      const text = el("span", "text");
      text.append(
        el("span", "name", row.content),
        el("span", "sub", [row.name, row.compartment && !take.compartment ? row.compartment : null, row.opened || row.openedRest ? "🔓" : null].filter(Boolean).join(" · ")),
      );
      item.append(el("span", "ico", (iconOf ? iconOf(row) : CATEGORY_ICONS[row.category] || CATEGORY_ICONS.other)), text);
      const actions = el("span", "acts");
      if (status && status !== "changed") {
        actions.append(el("span", "state", t.status[status]));
      } else {
        const unit = (states[row.dev.entities.select] || {}).state;
        const qtyState = states[row.dev.entities.number];
        if (qtyState && row.kind !== "container" && ["pieces", "portions"].includes(unit)) {
          const qty = el("input");
          qty.type = "number";
          qty.min = "1";
          qty.max = "9999";
          qty.inputMode = "numeric";
          qty.dataset.role = "take-count";
          qty.value = String(Number(qtyState.state) || 1);
          qty.setAttribute("aria-label", t.count);
          qty.addEventListener("change", () => {
            const n = Math.max(1, Math.min(9999, parseInt(qty.value, 10) || 1));
            hass.callService("number", "set_value", { entity_id: row.dev.entities.number, value: n });
            take.status.set(row.id, "changed");
            this._sig = "";
            this._update();
          });
          actions.append(qty);
        }
        if (status === "changed") actions.append(el("span", "state", t.status.changed));
        else {
          const ok = button("primary", t.ok, () => this.stocktakeTick(row.id));
          ok.dataset.role = "take-ok";
          ok.title = t.okLabel;
          ok.setAttribute("aria-label", t.okLabel);
          actions.append(ok);
        }
        const gone = button("", t.gone, () => {
          actions.replaceChildren(
            ...[["eaten", ["household", "medicine"].includes(row.kind) ? t.placeUsed : t.eaten], ["thrown", t.thrown]].map(([outcome, label]) => {
              const b = button("", label, async () => {
                try {
                  await hass.callWS({ type: `${DOMAIN}/empty`, device_id: row.id, outcome });
                } catch {
                  if (row.dev.entities.button) hass.callService("button", "press", { entity_id: row.dev.entities.button });
                }
                take.status.set(row.id, "gone");
                this._sig = "";
                this._update();
              });
              b.dataset.role = `take-${outcome}`;
              return b;
            }),
            button("", t.cancel, () => {
              this._sig = "";
              this._update();
            }),
          );
        });
        gone.dataset.role = "take-gone";
        actions.append(gone);
        if (row.kind !== "container" || isAdmin(hass)) {
          const away = button("", t.elsewhere, () => {
            const done = () => {
              take.status.set(row.id, "moved");
              this._sig = "";
              this._update();
            };
            if (row.kind === "container") this._relocateContainer(row, done);
            else this.openMoveDialog(row.id, done);
          });
          away.dataset.role = "take-elsewhere";
          actions.append(away);
        }
      }
      item.append(actions);
      list.append(item);
    }
    frag.append(list);
    const foot = el("div", "help");
    const add = button("", t.addPack, () =>
      this.openItemsDialog("pack", { area_id: take.areaId, compartment: take.compartment, rows: [] }),
    );
    add.dataset.role = "take-add";
    const finish = button("primary", t.finish, () => this._finishStocktake(rows));
    finish.dataset.role = "take-finish";
    foot.append(add, finish);
    frag.append(foot);
    this._main.replaceChildren(frag);
  };

  proto._finishStocktake = function _finishStocktake(rows) {
    const t = careTexts(this._hass);
    const take = this._take;
    const counts = { ok: 0, changed: 0, gone: 0, moved: 0, open: 0 };
    for (const row of rows) counts[take.status.get(row.id) || "open"] += 1;
    // 6.26 (#182): remember the day per compartment – the weekly rhythm picks the one checked longest ago
    if (this.stocktakeDone) {
      const places = new Map();
      for (const row of rows) places.set(`${row.areaId || ""}|${String(row.compartment || "").trim().toLowerCase()}`, [row.areaId || "", row.compartment || ""]);
      if (!places.size && (take.areaId || take.compartment)) places.set("take", [take.areaId || "", take.compartment || ""]);
      for (const [areaId, compartment] of places.values()) this.stocktakeDone(areaId, compartment);
    }
    this._take = { areaId: take.areaId, compartment: take.compartment, started: false, status: new Map() };
    this._form.replaceChildren(
      el("h2", "", t.summaryTitle),
      el("p", "", t.summary(counts)),
      buttonsRow(Object.assign(button("submit", t.done, () => this._closeDialog()), { type: "button" })),
    );
    this._submit = null;
    this._overlay.hidden = false;
    this._sig = "";
    this._update();
  };

  /** Put a container into another area/compartment (only administrators may change devices). */
  proto._relocateContainer = function _relocateContainer(row, onDone) {
    const hass = this._hass;
    const t = careTexts(hass);
    const area = el("select");
    for (const a of [{ id: "", name: t.noArea }, ...listAreas(hass, this._classic.larderLabel, row.areaId, scopeOfKind(row.kind))]) {
      const o = el("option", "", a.name);
      o.value = a.id;
      area.append(o);
    }
    area.value = row.areaId || "";
    area.dataset.f = "area";
    const comp = el("input");
    comp.type = "text";
    comp.maxLength = 60;
    comp.dataset.f = "compartment";
    comp.value = row.compartment || "";
    const submit = button("submit", t.done);
    submit.type = "submit";
    this._form.replaceChildren(
      el("h2", "", t.relocateTitle),
      el("p", "nfcitem", `${row.content} · ${row.name}`),
      field(t.area, area),
      field(t.compartment.split(" (")[0], comp),
      buttonsRow(button("cancel", t.cancel, () => this._closeDialog()), submit),
    );
    const refresh = attachCompartmentChips(comp, () => knownCompartments(hass, this._classic._devices, area.value), () => {});
    area.addEventListener("change", refresh);
    this._submit = async () => {
      await hass.callWS({ type: "config/device_registry/update", device_id: row.id, area_id: area.value || null });
      if (row.dev.entities.compartment) hass.callService("text", "set_value", { entity_id: row.dev.entities.compartment, value: comp.value.trim() });
      rememberCompartment(area.value, comp.value);
      this._closeDialog();
      onDone();
    };
    this._overlay.hidden = false;
  };
}
