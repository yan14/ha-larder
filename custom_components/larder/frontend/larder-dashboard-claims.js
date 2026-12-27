/**
 * Larder dashboard (7.43, #497): when an appliance breaks – claims, contacts of maker and shop, one receipt for several.
 *
 * Parts of the page of one appliance (larder-dashboard-appliances.js) and the line on the start page when it is time to
 * ask again. Contacts are only what somebody typed in or what is printed on the receipt; nothing is sent by itself.
 */

const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    head: "🛠 Reklamation",
    none: "Kaputt? Halte fest, wem du es wann gemeldet hast.",
    add: "＋ Reklamation",
    history: (n) => `Erledigt (${n})`,
    status: { reported: "gemeldet", sent: "eingeschickt", done: "erledigt" },
    result: { "": "noch offen lassen", repaired: "repariert", replaced: "ersetzt", refunded: "Geld zurück", refused: "abgelehnt" },
    to: "Gemeldet bei", tos: { "": "nicht angegeben", shop: "Laden", maker: "Hersteller" },
    problem: "Was ist kaputt?", number: "Vorgangsnummer", note: "Notiz",
    reported: "Gemeldet am", sent: "Eingeschickt am", done: "Erledigt am", remind: "Nachfragen am (freiwillig)", stand: "Stand", outcome: "Ergebnis",
    newSerial: "Neue Seriennummer", newUntil: "Neue Garantie bis", newHint: "Ob mit dem Ersatz eine neue Garantie beginnt, steht in deinen Unterlagen. Leer bleibt alles, wie es ist.",
    oldSerial: (s) => `alte Seriennummer ${s}`,
    edit: "Bearbeiten", save: "Speichern", cancel: "Abbrechen", remove: "Löschen", removeSure: "Wirklich löschen?", needResult: "Bitte ein Ergebnis wählen.",
    due: (n) => `🛠 ${n}: bei der Reklamation nachfragen`, dueMore: (n) => ` und ${n} weitere`, askAgain: (d) => `nachfragen am ${d}`,
    text: "📋 Text für die Reklamation", copy: "Kopieren", copied: "Kopiert.", copyByHand: "Bitte von Hand markieren und kopieren.", mail: "✉️ Als E-Mail öffnen", textHint: "Gesendet wird nichts von selbst.",
    subject: (a) => `Reklamation: ${a}`,
    letter: (a) => `Guten Tag,\n\nmein Gerät ist defekt:\n${a.lines.join("\n")}\n\nWas nicht geht: ${a.problem || "…"}\n\nBitte teilen Sie mir mit, wie es weitergeht.\n\nMit freundlichen Grüßen`,
    parts: { device: "Gerät", serial: "Seriennummer", bought: "Gekauft am", number: "Vorgangsnummer" },
    contacts: "📞 Kontakt", kinds: { maker: "Hersteller", shop: "Laden" }, contactAdd: (n) => `＋ Kontakt ${n}`, contactFor: (n) => `Gilt für alle Geräte von ${n}.`, contactNone: "Trag Marke oder Laden ein, dann kannst du hier Kontakte hinterlegen.",
    fields: { url: "Support-Seite", phone: "Telefon", email: "E-Mail", address: "Adresse", hours: "Öffnungszeiten", note: "Notiz" },
    page: "🌐 Support-Seite", map: (x) => `📍 ${x}`,
    safe: "Nimm die Nummer von der Rechnung, der Anleitung oder der Seite des Herstellers. Bei der Suche im Netz tauchen falsche Support-Nummern auf.",
    read: "🧾 Vom Beleg lesen", reading: "Die KI liest …", readDone: "Gelesen. Bitte mit dem Beleg vergleichen, dann speichern.", readNone: "Nichts Neues gelesen.",
    bad: { bad_url: "Die Seite muss mit https:// beginnen.", bad_phone: "Die Telefonnummer enthält unerlaubte Zeichen.", bad_email: "Die E-Mail-Adresse ist nicht gültig." }, failed: "Das hat gerade nicht geklappt.",
    share: "🧾 Beleg eines anderen Geräts nehmen", shareIntro: "Beides auf einer Rechnung? Das Foto wird nur einmal gespeichert. Fehlen Kaufdatum oder Laden, kommen sie mit.", shareNone: "Noch kein anderes Gerät hat ein Foto vom Beleg.", shared: (names) => `Derselbe Beleg wie bei ${names}.`, back: "Zurück",
  },
  en: {
    head: "🛠 Claim",
    none: "Broken? Note whom you told and when.",
    add: "＋ Claim",
    history: (n) => `Done (${n})`,
    status: { reported: "reported", sent: "sent in", done: "done" },
    result: { "": "leave open", repaired: "repaired", replaced: "replaced", refunded: "refunded", refused: "refused" },
    to: "Reported to", tos: { "": "not given", shop: "shop", maker: "maker" },
    problem: "What is broken?", number: "Case number", note: "Note",
    reported: "Reported on", sent: "Sent in on", done: "Done on", remind: "Ask again on (optional)", stand: "Status", outcome: "Result",
    newSerial: "New serial number", newUntil: "New warranty until", newHint: "Whether a new warranty starts with the replacement is in your papers. Left empty, everything stays as it is.",
    oldSerial: (s) => `old serial number ${s}`,
    edit: "Edit", save: "Save", cancel: "Cancel", remove: "Delete", removeSure: "Really delete?", needResult: "Please choose a result.",
    due: (n) => `🛠 ${n}: ask about the claim`, dueMore: (n) => ` and ${n} more`, askAgain: (d) => `ask again on ${d}`,
    text: "📋 Text for the claim", copy: "Copy", copied: "Copied.", copyByHand: "Please select and copy it by hand.", mail: "✉️ Open as e-mail", textHint: "Nothing is sent by itself.",
    subject: (a) => `Claim: ${a}`,
    letter: (a) => `Hello,\n\nmy appliance is faulty:\n${a.lines.join("\n")}\n\nWhat does not work: ${a.problem || "…"}\n\nPlease let me know how to proceed.\n\nKind regards`,
    parts: { device: "Appliance", serial: "Serial number", bought: "Bought on", number: "Case number" },
    contacts: "📞 Contact", kinds: { maker: "Maker", shop: "Shop" }, contactAdd: (n) => `＋ Contact ${n}`, contactFor: (n) => `Counts for all appliances of ${n}.`, contactNone: "Enter a brand or shop, then you can keep contacts here.",
    fields: { url: "Support page", phone: "Phone", email: "E-mail", address: "Address", hours: "Opening hours", note: "Note" },
    page: "🌐 Support page", map: (x) => `📍 ${x}`,
    safe: "Take the number from the invoice, the manual or the maker's own page. Searching the web can turn up fake support numbers.",
    read: "🧾 Read from the receipt", reading: "The AI is reading …", readDone: "Read. Please compare with the receipt, then save.", readNone: "Nothing new was read.",
    bad: { bad_url: "The page must start with https://.", bad_phone: "The phone number has characters that are not allowed.", bad_email: "The e-mail address is not valid." }, failed: "That did not work just now.",
    share: "🧾 Use the receipt of another appliance", shareIntro: "Both on one invoice? The photo is stored only once. A missing purchase date or shop comes along.", shareNone: "No other appliance has a photo of its receipt yet.", shared: (names) => `The same receipt as ${names}.`, back: "Back",
  },
  fr: {
    head: "🛠 Réclamation",
    none: "En panne ? Notez à qui vous l'avez signalé et quand.",
    add: "＋ Réclamation",
    history: (n) => `Terminé (${n})`,
    status: { reported: "signalé", sent: "envoyé", done: "terminé" },
    result: { "": "laisser ouvert", repaired: "réparé", replaced: "remplacé", refunded: "remboursé", refused: "refusé" },
    to: "Signalé à", tos: { "": "non indiqué", shop: "magasin", maker: "fabricant" },
    problem: "Qu'est-ce qui est en panne ?", number: "Numéro de dossier", note: "Note",
    reported: "Signalé le", sent: "Envoyé le", done: "Terminé le", remind: "Relancer le (facultatif)", stand: "État", outcome: "Résultat",
    newSerial: "Nouveau numéro de série", newUntil: "Nouvelle garantie jusqu'au", newHint: "Vos documents indiquent si une nouvelle garantie commence avec le remplacement. Vide, rien ne change.",
    oldSerial: (s) => `ancien numéro de série ${s}`,
    edit: "Modifier", save: "Enregistrer", cancel: "Annuler", remove: "Supprimer", removeSure: "Vraiment supprimer ?", needResult: "Veuillez choisir un résultat.",
    due: (n) => `🛠 ${n} : relancer la réclamation`, dueMore: (n) => ` et ${n} de plus`, askAgain: (d) => `relancer le ${d}`,
    text: "📋 Texte pour la réclamation", copy: "Copier", copied: "Copié.", copyByHand: "Veuillez sélectionner et copier à la main.", mail: "✉️ Ouvrir comme e-mail", textHint: "Rien n'est envoyé automatiquement.",
    subject: (a) => `Réclamation : ${a}`,
    letter: (a) => `Bonjour,\n\nmon appareil est en panne :\n${a.lines.join("\n")}\n\nCe qui ne marche pas : ${a.problem || "…"}\n\nMerci de m'indiquer la suite à donner.\n\nCordialement`,
    parts: { device: "Appareil", serial: "Numéro de série", bought: "Acheté le", number: "Numéro de dossier" },
    contacts: "📞 Contact", kinds: { maker: "Fabricant", shop: "Magasin" }, contactAdd: (n) => `＋ Contact ${n}`, contactFor: (n) => `Valable pour tous les appareils de ${n}.`, contactNone: "Indiquez la marque ou le magasin pour enregistrer des contacts ici.",
    fields: { url: "Page d'assistance", phone: "Téléphone", email: "E-mail", address: "Adresse", hours: "Horaires", note: "Note" },
    page: "🌐 Page d'assistance", map: (x) => `📍 ${x}`,
    safe: "Prenez le numéro sur la facture, dans la notice ou sur le site du fabricant. Une recherche sur le web peut donner de faux numéros d'assistance.",
    read: "🧾 Lire sur le ticket", reading: "L'IA lit …", readDone: "Lu. Comparez avec le ticket, puis enregistrez.", readNone: "Rien de nouveau n'a été lu.",
    bad: { bad_url: "La page doit commencer par https://.", bad_phone: "Le numéro contient des caractères non autorisés.", bad_email: "L'adresse e-mail n'est pas valide." }, failed: "Cela n'a pas marché.",
    share: "🧾 Prendre le ticket d'un autre appareil", shareIntro: "Les deux sur une facture ? La photo n'est enregistrée qu'une fois. La date d'achat et le magasin manquants sont repris.", shareNone: "Aucun autre appareil n'a de photo du ticket.", shared: (names) => `Le même ticket que ${names}.`, back: "Retour",
  },
  nl: {
    head: "🛠 Klacht",
    none: "Kapot? Noteer bij wie en wanneer je het hebt gemeld.",
    add: "＋ Klacht",
    history: (n) => `Afgehandeld (${n})`,
    status: { reported: "gemeld", sent: "opgestuurd", done: "afgehandeld" },
    result: { "": "open laten", repaired: "gerepareerd", replaced: "vervangen", refunded: "geld terug", refused: "afgewezen" },
    to: "Gemeld bij", tos: { "": "niet ingevuld", shop: "winkel", maker: "fabrikant" },
    problem: "Wat is er kapot?", number: "Zaaknummer", note: "Notitie",
    reported: "Gemeld op", sent: "Opgestuurd op", done: "Afgehandeld op", remind: "Navragen op (vrijwillig)", stand: "Stand", outcome: "Resultaat",
    newSerial: "Nieuw serienummer", newUntil: "Nieuwe garantie tot", newHint: "Of er met de vervanging een nieuwe garantie begint, staat in je papieren. Leeg blijft alles zoals het is.",
    oldSerial: (s) => `oud serienummer ${s}`,
    edit: "Bewerken", save: "Opslaan", cancel: "Annuleren", remove: "Verwijderen", removeSure: "Echt verwijderen?", needResult: "Kies een resultaat.",
    due: (n) => `🛠 ${n}: navragen over de klacht`, dueMore: (n) => ` en nog ${n}`, askAgain: (d) => `navragen op ${d}`,
    text: "📋 Tekst voor de klacht", copy: "Kopiëren", copied: "Gekopieerd.", copyByHand: "Selecteer en kopieer de tekst zelf.", mail: "✉️ Als e-mail openen", textHint: "Er wordt niets vanzelf verstuurd.",
    subject: (a) => `Klacht: ${a}`,
    letter: (a) => `Goedendag,\n\nmijn apparaat is defect:\n${a.lines.join("\n")}\n\nWat niet werkt: ${a.problem || "…"}\n\nLaat me alstublieft weten hoe het verder gaat.\n\nMet vriendelijke groet`,
    parts: { device: "Apparaat", serial: "Serienummer", bought: "Gekocht op", number: "Zaaknummer" },
    contacts: "📞 Contact", kinds: { maker: "Fabrikant", shop: "Winkel" }, contactAdd: (n) => `＋ Contact ${n}`, contactFor: (n) => `Geldt voor alle apparaten van ${n}.`, contactNone: "Vul een merk of winkel in, dan kun je hier contacten bewaren.",
    fields: { url: "Supportpagina", phone: "Telefoon", email: "E-mail", address: "Adres", hours: "Openingstijden", note: "Notitie" },
    page: "🌐 Supportpagina", map: (x) => `📍 ${x}`,
    safe: "Neem het nummer van de factuur, de handleiding of de site van de fabrikant. Bij zoeken op internet duiken valse supportnummers op.",
    read: "🧾 Van de bon lezen", reading: "De AI leest …", readDone: "Gelezen. Vergelijk met de bon en sla dan op.", readNone: "Niets nieuws gelezen.",
    bad: { bad_url: "De pagina moet met https:// beginnen.", bad_phone: "Het telefoonnummer bevat tekens die niet mogen.", bad_email: "Het e-mailadres is niet geldig." }, failed: "Dat lukte nu niet.",
    share: "🧾 Bon van een ander apparaat gebruiken", shareIntro: "Allebei op één factuur? De foto wordt maar één keer opgeslagen. Ontbrekende aankoopdatum of winkel komt mee.", shareNone: "Nog geen ander apparaat heeft een foto van de bon.", shared: (names) => `Dezelfde bon als bij ${names}.`, back: "Terug",
  },
};

export function claimTexts(hass) {
  return pickLang(TEXT, hass);
}

const FIELDS = ["url", "phone", "email", "address", "hours", "note"];

/** A phone number as a link: digits and a leading plus; "(0)" after a country code is not dialled. */
export function phoneLink(phone) {
  const text = String(phone || "").trim();
  const digits = text.replace(/^(\+\d+\s*)\(0\)/, "$1").replace(/[^\d]/g, "");
  return digits.length >= 3 ? `tel:${text.startsWith("+") ? "+" : ""}${digits}` : null;
}

export function installClaims(Dashboard, { el, DOMAIN }) {
  const proto = Dashboard.prototype;
  const button = (cls, label, run, role) => {
    const b = el("button", cls, label);
    b.type = "button";
    if (role) b.dataset.role = role;
    b.addEventListener("click", run);
    return b;
  };
  const day = (hass, iso) => {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(String(hass.language || "en"), { day: "numeric", month: "short", year: "numeric" });
  };
  const today = () => new Date().toLocaleDateString("sv");
  const labelled = (label, control, f) => {
    control.dataset.f = f;
    const l = el("label", "", label);
    l.append(control);
    return l;
  };
  const text = (value, max, area = false) => {
    const i = el(area ? "textarea" : "input");
    if (!area) i.type = "text";
    else i.rows = 2;
    i.maxLength = max;
    i.value = value || "";
    return i;
  };
  const date = (value) => {
    const i = el("input");
    i.type = "date";
    i.value = value || "";
    return i;
  };
  const select = (options, value) => {
    const s = el("select");
    for (const [v, label] of Object.entries(options)) {
      const o = el("option", "", label);
      o.value = v;
      s.append(o);
    }
    s.value = value || "";
    return s;
  };
  const alertLine = () => {
    const p = el("p", "error");
    p.setAttribute("role", "alert");
    return p;
  };
  const link = (label, href, role, outside = false) => {
    const a = el("a", "contactlink", label);
    a.href = href;
    a.dataset.role = role;
    if (outside) {
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    }
    return a;
  };

  // ----- start page -----

  proto.setClaimsDue = function setClaimsDue(list) {
    const next = Array.isArray(list) ? list : [];
    if (JSON.stringify(next) === JSON.stringify(this._claimsDue || [])) return;
    this._claimsDue = next;
    this._sig = "";
    this._update();
  };

  proto.claimLine = function claimLine() {
    const list = this._claimsDue || [];
    if (!list.length || !this.feature("appliances")) return null;
    const t = claimTexts(this._hass);
    const p = el("p", "goalline");
    p.append(button("link", t.due(list[0].name) + (list.length > 1 ? t.dueMore(list.length - 1) : ""), () => this.openAppliances("", list[0].id), "claim-line"));
    return p;
  };

  /** For the list of appliances: the open claim in a few words. */
  proto.claimState = function claimState(a) {
    const open = (a.claims || []).find((c) => c.status !== "done");
    const t = claimTexts(this._hass);
    return open ? `🛠 ${t.status[open.status]}${open[open.status] ? ` · ${day(this._hass, open[open.status])}` : ""}` : "";
  };

  const send = async (dash, a, command, values) => {
    const res = await dash._hass.callWS({ type: `${DOMAIN}/appliance_${command}`, appliance_id: a.id, ...values });
    if (res.claims_due) dash.setClaimsDue(res.claims_due);
    dash.openAppliance(res.appliance);
  };

  // ----- claims -----

  const claimForm = (dash, a, c) => {
    const t = claimTexts(dash._hass);
    const have = c || { status: "reported", reported: today() };
    const form = el("div", "claimform");
    form.dataset.role = "claim-form";
    const f = {
      problem: text(have.problem, 500, true), to: select(t.tos, have.to), number: text(have.number, 60), status: select(t.status, have.status),
      reported: date(have.reported), sent: date(have.sent), done: date(have.done), result: select(t.result, have.result),
      new_serial: text("", 80), new_until: date(""), remind_on: date(have.remind_on), note: text(have.note, 1000, true),
    };
    const labels = { problem: t.problem, to: t.to, number: t.number, status: t.stand, reported: t.reported, sent: t.sent, done: t.done, result: t.outcome, new_serial: t.newSerial, new_until: t.newUntil, remind_on: t.remind, note: t.note };
    const rows = Object.fromEntries(Object.entries(f).map(([k, control]) => [k, labelled(labels[k], control, `claim-${k}`)]));
    const hint = el("p", "hint", t.newHint);
    const show = () => {
      const s = f.status.value;
      rows.sent.hidden = s === "reported" || (s === "done" && !f.sent.value);
      rows.done.hidden = rows.result.hidden = s !== "done";
      rows.remind_on.hidden = s === "done";
      // only when it is replaced now, not when an old claim is corrected
      rows.new_serial.hidden = rows.new_until.hidden = hint.hidden = !(s === "done" && f.result.value === "replaced" && have.result !== "replaced");
      if (s !== "reported" && !f[s].value) f[s].value = today();
    };
    f.status.addEventListener("change", show);
    f.result.addEventListener("change", show);
    show();
    const error = alertLine();
    const save = button("submit", t.save, async () => {
      if (f.status.value === "done" && !f.result.value) {
        error.textContent = t.needResult;
        return;
      }
      const values = { status: f.status.value };
      for (const k of ["problem", "to", "number", "note", "reported"]) values[k] = f[k].value.trim() || null;
      for (const k of ["sent", "done", "result", "remind_on"]) values[k] = rows[k].hidden ? null : f[k].value || null;
      if (!rows.new_serial.hidden) for (const k of ["new_serial", "new_until"]) values[k] = f[k].value.trim() || null;
      save.disabled = true;
      try {
        await send(dash, a, "claim_save", { ...(c ? { claim_id: c.id } : {}), ...values });
      } catch {
        error.textContent = t.failed;
        save.disabled = false;
      }
    }, "claim-save");
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.cancel, () => dash.openAppliance(a), "claim-cancel"));
    if (c) {
      let sure = false;
      const remove = button("remove", t.remove, async () => {
        if (!sure) {
          sure = true;
          remove.textContent = t.removeSure;
          return;
        }
        try {
          await send(dash, a, "claim_remove", { claim_id: c.id });
        } catch {
          error.textContent = t.failed;
        }
      }, "claim-remove");
      buttons.append(remove);
    }
    buttons.append(save);
    form.append(...["problem", "to", "number", "status", "reported", "sent", "done", "result", "new_serial", "new_until"].map((k) => rows[k]), hint, rows.remind_on, rows.note, error, buttons);
    return form;
  };

  /** The text to send: only what is entered, nothing goes out by itself. */
  const letterBox = (dash, a, c) => {
    const hass = dash._hass;
    const t = claimTexts(hass);
    const box = el("details", "claimtext");
    box.dataset.role = "claim-text";
    const lines = [
      [t.parts.device, [a.name, a.brand, a.model].filter(Boolean).join(", ")], [t.parts.serial, a.serial],
      [t.parts.bought, a.bought ? [day(hass, a.bought), a.shop].filter(Boolean).join(", ") : null], [t.parts.number, c.number],
    ].filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`);
    const area = el("textarea");
    area.rows = 9;
    area.setAttribute("aria-label", t.text);
    area.value = t.letter({ lines, problem: c.problem });
    const says = el("p", "hint", t.textHint);
    says.setAttribute("role", "status");
    const row = el("div", "readbuttons");
    row.append(button("outline", t.copy, async () => {
      try {
        await navigator.clipboard.writeText(area.value);
        says.textContent = t.copied;
      } catch {
        area.select(); // no clipboard without https
        says.textContent = t.copyByHand;
      }
    }, "claim-copy"));
    const to = (a.contacts || {})[c.to] || {};
    if (to.email) {
      const mail = link(t.mail, "#", "claim-mail");
      const fill = () => {
        mail.href = `mailto:${to.email}?subject=${encodeURIComponent(t.subject([a.name, a.model].filter(Boolean).join(" ")))}&body=${encodeURIComponent(area.value.replace(/\n/g, "\r\n"))}`;
      };
      area.addEventListener("input", fill);
      fill();
      row.append(mail);
    }
    box.append(el("summary", "", t.text), area, row, says);
    return box;
  };

  const claimRow = (dash, a, c) => {
    const hass = dash._hass;
    const t = claimTexts(hass);
    const row = el("div", `claim ${c.status}`);
    row.dataset.claim = c.id;
    const head = el("p", "claimhead", c.status === "done" && c.result ? `${t.status.done}: ${t.result[c.result]}` : t.status[c.status]);
    row.append(head);
    if (c.problem) row.append(el("p", "claimproblem", c.problem));
    const facts = [
      ...["reported", "sent", "done"].filter((k) => c[k]).map((k) => `${t.status[k]} ${day(hass, c[k])}`),
      c.to ? t.tos[c.to] : null, c.number ? `${t.number} ${c.number}` : null, c.old_serial ? t.oldSerial(c.old_serial) : null, c.remind_on ? t.askAgain(day(hass, c.remind_on)) : null,
    ];
    row.append(el("p", "sub", facts.filter(Boolean).join(" · ")));
    if (c.note) row.append(el("p", "sub claimproblem", c.note));
    if (c.status !== "done") row.append(letterBox(dash, a, c));
    row.append(button("link", t.edit, () => row.replaceWith(claimForm(dash, a, c)), "claim-edit"));
    return row;
  };

  proto.claimBox = function claimBox(a) {
    const t = claimTexts(this._hass);
    const box = el("div", "applianceclaims");
    box.dataset.role = "appliance-claims";
    const all = [...(a.claims || [])].reverse(); // the newest first
    const open = all.filter((c) => c.status !== "done");
    const done = all.filter((c) => c.status === "done");
    box.append(el("h3", "", t.head));
    if (!all.length) box.append(el("p", "hint", t.none));
    box.append(...open.map((c) => claimRow(this, a, c)));
    const add = button("outline", t.add, () => add.replaceWith(claimForm(this, a, null)), "claim-add");
    box.append(add);
    if (done.length) {
      const past = el("details");
      past.dataset.role = "claim-history";
      past.append(el("summary", "", t.history(done.length)), ...done.map((c) => claimRow(this, a, c)));
      box.append(past);
    }
    return box;
  };

  // ----- contacts -----

  const contactForm = (dash, a, kind, name) => {
    const hass = dash._hass;
    const t = claimTexts(hass);
    const have = (a.contacts || {})[kind] || {};
    const form = el("div", "claimform");
    form.dataset.role = "contact-form";
    const max = { url: 500, phone: 40, email: 120, address: 300, hours: 200, note: 500 };
    const f = Object.fromEntries(FIELDS.map((k) => [k, text(have[k], max[k], k === "address" || k === "note")]));
    f.url.placeholder = "https://…";
    f.phone.inputMode = "tel";
    f.email.inputMode = "email";
    const error = alertLine();
    const says = el("p", "hint", t.safe);
    says.setAttribute("role", "status");
    form.append(el("h4", "", `${t.kinds[kind]}: ${name}`), el("p", "hint", t.contactFor(name)));
    const receipt = (a.photos || {}).receipt;
    if (kind === "shop" && receipt && dash._aiAllowed && dash._aiAllowed() && hass.fetchWithAuth) {
      const read = button("outline", t.read, async () => {
        read.disabled = true;
        says.textContent = t.reading;
        try {
          const photo = await fetch(receipt);
          if (!photo.ok) throw new Error(t.failed);
          const body = new FormData();
          body.append("file", await photo.blob(), "receipt.jpg");
          const res = await hass.fetchWithAuth(`/api/${DOMAIN}/appliance_read?slot=shop`, { method: "POST", body });
          const found = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(found.message || t.failed);
          const fresh = FIELDS.filter((k) => found[k] && !f[k].value.trim()); // what is typed in stays
          for (const k of fresh) f[k].value = found[k];
          says.textContent = fresh.length ? t.readDone : t.readNone;
        } catch (err) {
          says.textContent = (err && err.message) || t.failed;
        } finally {
          read.disabled = false;
        }
      }, "contact-read");
      form.append(read);
    }
    const save = button("submit", t.save, async () => {
      save.disabled = true;
      try {
        await send(dash, a, "contact_save", { kind, ...Object.fromEntries(FIELDS.map((k) => [k, f[k].value.trim() || null])) });
      } catch (err) {
        error.textContent = (err && t.bad[err.code]) || t.failed;
        save.disabled = false;
      }
    }, "contact-save");
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.cancel, () => dash.openAppliance(a), "contact-cancel"), save);
    form.append(...FIELDS.map((k) => labelled(t.fields[k], f[k], `contact-${k}`)), says, error, buttons);
    return form;
  };

  proto.contactBox = function contactBox(a) {
    const t = claimTexts(this._hass);
    const box = el("div", "applianceclaims");
    box.dataset.role = "appliance-contacts";
    box.append(el("h3", "", t.contacts));
    const names = [["maker", a.brand], ["shop", a.shop]].filter(([, name]) => name);
    if (!names.length) box.append(el("p", "hint", t.contactNone));
    for (const [kind, name] of names) {
      const c = (a.contacts || {})[kind];
      const edit = () => part.replaceWith(contactForm(this, a, kind, name));
      const part = el("div", "contact");
      part.dataset.kind = kind;
      if (!c) part.append(button("outline", t.contactAdd(name), edit, "contact-add"));
      else {
        part.append(el("p", "claimhead", `${t.kinds[kind]}: ${name}`));
        const phone = phoneLink(c.phone);
        if (phone) part.append(link(`📞 ${c.phone}`, phone, "contact-phone"));
        if (c.email) part.append(link(`✉️ ${c.email}`, `mailto:${c.email}`, "contact-email"));
        if (/^https?:\/\//.test(c.url || "")) part.append(link(t.page, c.url, "contact-url", true));
        if (c.address) part.append(link(t.map(c.address.split("\n").join(", ")), `https://www.openstreetmap.org/search?query=${encodeURIComponent(c.address.split("\n").join(", "))}`, "contact-map", true));
        for (const v of [c.hours ? `🕐 ${c.hours}` : null, c.note]) if (v) part.append(el("p", "sub claimproblem", v));
        part.append(button("link", t.edit, edit, "contact-edit"));
      }
      box.append(part);
    }
    return box;
  };

  // ----- one receipt for several appliances -----

  proto.receiptShare = function receiptShare(a) {
    const t = claimTexts(this._hass);
    if ((a.photos || {}).receipt) return a.receipt_shared ? el("p", "sub", t.shared(a.receipt_shared.join(", "))) : null;
    return button("link", t.share, async () => {
      const says = alertLine();
      const list = el("div");
      let others = [];
      try {
        others = ((await this._hass.callWS({ type: `${DOMAIN}/appliances` })).appliances || []).filter((x) => x.id !== a.id && (x.photos || {}).receipt);
      } catch {
        says.textContent = t.failed;
      }
      others.sort((x, y) => String(y.bought || "").localeCompare(String(x.bought || ""))); // bought last first
      for (const x of others) {
        const row = button("barcoderow", "", async () => {
          try {
            await send(this, a, "receipt_share", { from_id: x.id });
          } catch {
            says.textContent = t.failed;
          }
        }, "receipt-from");
        row.append(el("span", "name", x.name), el("span", "sub", [x.bought ? day(this._hass, x.bought) : null, x.shop].filter(Boolean).join(" · ")));
        list.append(row);
      }
      if (!others.length && !says.textContent) list.append(el("p", "note", t.shareNone));
      const buttons = el("div", "buttons");
      buttons.append(button("cancel", t.back, () => this.openAppliance(a), "share-back"));
      this._submit = null;
      this._form.replaceChildren(el("h2", "", a.name), el("p", "hint", t.shareIntro), list, says, buttons);
    }, "receipt-share");
  };
}
