/**
 * Larder dashboard (7.44, #268): print a label when something is put away.
 *
 * Only while the feature "label_print" is on (off by default): the question after putting away, "print label" at an entry
 * and More → 🏷 Set up label printer. Larder hands the label to an automation (blueprint print_label), it knows no printer.
 */

const { button } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);
const { blueprintImportUrl } = await import(`./larder-dashboard-simple.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    menu: "🏷 Etikettendrucker einrichten", title: "🏷 Etikettendrucker einrichten", entry: "🏷 Etikett drucken",
    ask: (name) => `🏷 Etikett für ${name} drucken?`, askMore: (n, names) => `🏷 ${n} Etiketten drucken? ${names}`,
    yes: "Drucken", no: "Nein", close: "Schließen",
    sent: (n) => (n === 1 ? "🏷 Etikett an den Drucker gegeben." : `🏷 ${n} Etiketten an den Drucker gegeben.`),
    nothing: "Kein Etikett nötig: Da ist nichts mehr drin.", already: "Schon auf einem anderen Gerät gedruckt.",
    nobody: "Noch nimmt keine Automation die Etiketten entgegen. Ein Administrator macht das unter „Mehr → 🏷 Etikettendrucker einrichten“.",
    failed: (name, why) => `⚠ Etikett für ${name} nicht gedruckt. ${why} Eingelagert ist trotzdem alles.`,
    why: { timeout: "Der Drucker hat nicht geantwortet.", condition: "Die Bedingung im Blueprint war nicht erfüllt, zum Beispiel weil der Drucker aus ist." }, other: (e) => (e ? `Meldung: ${e}.` : ""),
    intro: "Larder macht aus jedem neuen Eintrag ein fertiges Etikett und gibt es an eine Automation weiter. Die schickt es an deinen Drucker.",
    ready: "✅ Eine Automation nimmt die Etiketten entgegen.", missing: "⚠ Noch nimmt keine Automation die Etiketten entgegen. Importiere den Blueprint und trag deinen Drucker ein.",
    importIt: "Blueprint importieren", docs: "Anleitung mit Beispielen",
    when: "Nach dem Einlagern", modes: { ask: "jedes Mal fragen", auto: "sofort drucken" }, autoHint: "Kommen mehr als 10 Einträge auf einmal, fragt Larder trotzdem.",
    what: "Wofür?", kinds: { container: "Behälter", bag: "Beutel", pack: "Packungen", household: "Haushaltsartikel", medicine: "Arzneimittel" },
    where: "Wo?", everywhere: "überall", areaHint: "Nichts angekreuzt heißt überall.",
    size: "Größe des Etiketts", sizeOf: (w, h) => `${w} × ${h} mm`, preview: "So sieht das Etikett aus",
    save: "Speichern", saved: "Gespeichert.", test: "Testetikett drucken", testSent: "An die Automation gegeben. Warte auf den Drucker …", testOk: "✅ Der Drucker hat bestätigt.", testQuiet: "An die Automation gegeben. Kommt nichts heraus, sieh in der Automation unter „Ablaufverfolgung“ nach.",
    error: "Das hat gerade nicht geklappt.",
  },
  en: {
    menu: "🏷 Set up label printer", title: "🏷 Set up label printer", entry: "🏷 Print label",
    ask: (name) => `🏷 Print a label for ${name}?`, askMore: (n, names) => `🏷 Print ${n} labels? ${names}`,
    yes: "Print", no: "No", close: "Close",
    sent: (n) => (n === 1 ? "🏷 Label handed to the printer." : `🏷 ${n} labels handed to the printer.`),
    nothing: "No label needed: there is nothing in it any more.", already: "Already printed on another device.",
    nobody: "No automation takes the labels yet. An administrator sets it up under More → 🏷 Set up label printer.",
    failed: (name, why) => `⚠ The label for ${name} was not printed. ${why} Everything is put away all the same.`,
    why: { timeout: "The printer did not answer.", condition: "The condition in the blueprint did not hold, for example because the printer is off." }, other: (e) => (e ? `Message: ${e}.` : ""),
    intro: "Larder turns every new entry into a finished label and hands it to an automation, which sends it to your printer.",
    ready: "✅ An automation takes the labels.", missing: "⚠ No automation takes the labels yet. Import the blueprint and enter your printer.",
    importIt: "Import blueprint", docs: "Guide with examples",
    when: "After putting away", modes: { ask: "ask every time", auto: "print right away" }, autoHint: "With more than 10 entries at once Larder asks all the same.",
    what: "What for?", kinds: { container: "Containers", bag: "Bags", pack: "Packages", household: "Household items", medicine: "Medicines" },
    where: "Where?", everywhere: "everywhere", areaHint: "Nothing ticked means everywhere.",
    size: "Size of the label", sizeOf: (w, h) => `${w} × ${h} mm`, preview: "This is what the label looks like",
    save: "Save", saved: "Saved.", test: "Print a test label", testSent: "Handed to the automation. Waiting for the printer …", testOk: "✅ The printer confirmed.", testQuiet: "Handed to the automation. If nothing comes out, look at “Traces” of the automation.",
    error: "That did not work just now.",
  },
  fr: {
    menu: "🏷 Configurer l'imprimante d'étiquettes", title: "🏷 Configurer l'imprimante d'étiquettes", entry: "🏷 Imprimer l'étiquette",
    ask: (name) => `🏷 Imprimer une étiquette pour ${name} ?`, askMore: (n, names) => `🏷 Imprimer ${n} étiquettes ? ${names}`,
    yes: "Imprimer", no: "Non", close: "Fermer",
    sent: (n) => (n === 1 ? "🏷 Étiquette transmise à l'imprimante." : `🏷 ${n} étiquettes transmises à l'imprimante.`),
    nothing: "Pas d'étiquette nécessaire : il n'y a plus rien dedans.", already: "Déjà imprimée sur un autre appareil.",
    nobody: "Aucune automatisation ne prend encore les étiquettes. Un administrateur la configure sous Plus → 🏷 Configurer l'imprimante d'étiquettes.",
    failed: (name, why) => `⚠ L'étiquette pour ${name} n'a pas été imprimée. ${why} Tout est rangé quand même.`,
    why: { timeout: "L'imprimante n'a pas répondu.", condition: "La condition du blueprint n'était pas remplie, par exemple parce que l'imprimante est éteinte." }, other: (e) => (e ? `Message : ${e}.` : ""),
    intro: "Larder fait de chaque nouvelle entrée une étiquette prête et la transmet à une automatisation, qui l'envoie à votre imprimante.",
    ready: "✅ Une automatisation prend les étiquettes.", missing: "⚠ Aucune automatisation ne prend encore les étiquettes. Importez le blueprint et indiquez votre imprimante.",
    importIt: "Importer le blueprint", docs: "Guide avec exemples",
    when: "Après le rangement", modes: { ask: "demander à chaque fois", auto: "imprimer aussitôt" }, autoHint: "Avec plus de 10 entrées à la fois, Larder demande quand même.",
    what: "Pour quoi ?", kinds: { container: "Contenants", bag: "Sachets", pack: "Paquets", household: "Articles ménagers", medicine: "Médicaments" },
    where: "Où ?", everywhere: "partout", areaHint: "Rien de coché signifie partout.",
    size: "Taille de l'étiquette", sizeOf: (w, h) => `${w} × ${h} mm`, preview: "Voici l'étiquette",
    save: "Enregistrer", saved: "Enregistré.", test: "Imprimer une étiquette d'essai", testSent: "Transmise à l'automatisation. En attente de l'imprimante …", testOk: "✅ L'imprimante a confirmé.", testQuiet: "Transmise à l'automatisation. Si rien ne sort, regardez les « Traces » de l'automatisation.",
    error: "Cela n'a pas marché.",
  },
  nl: {
    menu: "🏷 Etikettenprinter instellen", title: "🏷 Etikettenprinter instellen", entry: "🏷 Etiket afdrukken",
    ask: (name) => `🏷 Etiket voor ${name} afdrukken?`, askMore: (n, names) => `🏷 ${n} etiketten afdrukken? ${names}`,
    yes: "Afdrukken", no: "Nee", close: "Sluiten",
    sent: (n) => (n === 1 ? "🏷 Etiket aan de printer gegeven." : `🏷 ${n} etiketten aan de printer gegeven.`),
    nothing: "Geen etiket nodig: er zit niets meer in.", already: "Al op een ander apparaat afgedrukt.",
    nobody: "Nog geen automatisering neemt de etiketten aan. Een beheerder stelt die in onder Meer → 🏷 Etikettenprinter instellen.",
    failed: (name, why) => `⚠ Het etiket voor ${name} is niet afgedrukt. ${why} Alles is toch opgeborgen.`,
    why: { timeout: "De printer heeft niet geantwoord.", condition: "Aan de voorwaarde in de blueprint was niet voldaan, bijvoorbeeld omdat de printer uit staat." }, other: (e) => (e ? `Melding: ${e}.` : ""),
    intro: "Larder maakt van elk nieuw item een kant-en-klaar etiket en geeft het aan een automatisering. Die stuurt het naar je printer.",
    ready: "✅ Een automatisering neemt de etiketten aan.", missing: "⚠ Nog geen automatisering neemt de etiketten aan. Importeer de blueprint en vul je printer in.",
    importIt: "Blueprint importeren", docs: "Handleiding met voorbeelden",
    when: "Na het opbergen", modes: { ask: "elke keer vragen", auto: "meteen afdrukken" }, autoHint: "Bij meer dan 10 items tegelijk vraagt Larder het toch.",
    what: "Waarvoor?", kinds: { container: "Bakjes", bag: "Zakjes", pack: "Verpakkingen", household: "Huishoudelijke artikelen", medicine: "Medicijnen" },
    where: "Waar?", everywhere: "overal", areaHint: "Niets aangevinkt betekent overal.",
    size: "Formaat van het etiket", sizeOf: (w, h) => `${w} × ${h} mm`, preview: "Zo ziet het etiket eruit",
    save: "Opslaan", saved: "Opgeslagen.", test: "Testetiket afdrukken", testSent: "Aan de automatisering gegeven. Wachten op de printer …", testOk: "✅ De printer heeft bevestigd.", testQuiet: "Aan de automatisering gegeven. Komt er niets uit, kijk dan bij ‘Traces’ van de automatisering.",
    error: "Dat lukte nu niet.",
  },
};

const DOCS = "https://github.com/yan14/ha-larder/blob/main/docs/";

export function labelPrintTexts(hass) {
  return pickLang(TEXT, hass);
}

export function installLabelPrint(Dashboard, { el, DOMAIN }) {
  const proto = Dashboard.prototype;
  proto.labelPrintOn = function labelPrintOn() {
    return !!this._features && this._features.label_print === true;
  };

  proto.labelEntryText = function labelEntryText() {
    return labelPrintTexts(this._hass).entry;
  };

  /** The feature was switched (or the page is back): listen for questions, or forget all about it. */
  proto.labelPrintSync = async function labelPrintSync() {
    const on = this.labelPrintOn();
    this._classic.toggleAttribute("label-print", on);
    const hass = this._hass;
    if (!on || !this.isConnected) {
      if (typeof this._labelSub === "function") Promise.resolve(this._labelSub()).catch(() => {});
      this._labelSub = null;
      if (!on) this._labelOffers = [];
      this._labelBar.hidden = true;
      return;
    }
    if (this._labelSub || !hass || !hass.connection || !hass.connection.subscribeMessage) return;
    this._labelSub = "pending";
    try {
      const unsub = await hass.connection.subscribeMessage((ev) => this.labelPrintEvent(ev || {}), { type: `${DOMAIN}/label_print_subscribe` });
      if (this._labelSub === "pending" && this.isConnected && this.labelPrintOn()) this._labelSub = unsub;
      else unsub();
    } catch {
      this._labelSub = null;
    }
  };

  proto.labelPrintEvent = function labelPrintEvent(ev) {
    const t = labelPrintTexts(this._hass);
    if (ev.event === "offer") {
      this._labelOffers = [...(this._labelOffers || []), ev];
      this._labelAsk();
    } else if (ev.event === "offer_done") {
      const before = (this._labelOffers || []).length;
      this._labelOffers = (this._labelOffers || []).filter((o) => o.offer_id !== ev.offer_id);
      if (this._labelOffers.length !== before) this._labelAsk();
    } else if (ev.event === "auto") {
      if (ev.count) this._labelSay(ev.listening ? t.sent(ev.count) : t.nobody, ev.listening);
    } else if (ev.event === "result") {
      const status = this._labelTest === ev.print_id && this._form.querySelector('[data-role="label-status"]');
      if (ev.ok) {
        if (status) status.textContent = t.testOk;
        return;
      }
      const why = t.why[ev.error] || t.other(ev.error);
      if (status) status.textContent = `⚠ ${why}`;
      else this._labelSay(t.failed(ev.product, why));
    }
  };

  const bar = (dash, text, ...buttons) => {
    dash._labelBar.replaceChildren(el("span", "", text), ...buttons);
    dash._labelBar.classList.toggle("ask", buttons.length > 1);
    dash._labelBar.hidden = false;
    clearTimeout(dash._labelTimer);
  };

  proto._labelSay = function _labelSay(text, brief = false) {
    bar(this, text, button("", labelPrintTexts(this._hass).close, () => (this._labelBar.hidden = true), "label-close"));
    if (brief) {
      this._labelTimer = setTimeout(() => {
        this._labelBar.hidden = true;
        this._labelAsk();
      }, 4000);
    }
  };

  /** One question for everything that is waiting. */
  proto._labelAsk = function _labelAsk() {
    const offers = this._labelOffers || [];
    if (!offers.length) {
      this._labelBar.hidden = true;
      return;
    }
    const t = labelPrintTexts(this._hass);
    const count = offers.reduce((n, o) => n + o.count, 0);
    const names = offers.flatMap((o) => o.items.map((i) => i.product));
    const few = `${names.slice(0, 3).join(", ")}${count > 3 ? " …" : ""}`;
    bar(
      this,
      count === 1 ? t.ask(names[0]) : t.askMore(count, few),
      button("submit", t.yes, () => this._labelPrintOffers(), "label-yes"),
      button("", t.no, () => {
        this._labelOffers = [];
        this._labelBar.hidden = true;
      }, "label-no"),
    );
  };

  proto._labelPrintOffers = async function _labelPrintOffers() {
    const offers = this._labelOffers || [];
    this._labelOffers = [];
    const t = labelPrintTexts(this._hass);
    for (const b of this._labelBar.querySelectorAll("button")) b.disabled = true;
    const got = { sent: 0, already: false, listening: true };
    try {
      for (const offer of offers) {
        const res = await this._hass.callWS({ type: `${DOMAIN}/label_print_now`, offer_id: offer.offer_id });
        got.sent += res.sent.length;
        got.already = got.already || res.already;
        got.listening = res.listening;
      }
      this._labelTold(got);
    } catch {
      this._labelSay(t.error);
    }
  };

  proto._labelTold = function _labelTold({ sent, already, listening }) {
    const t = labelPrintTexts(this._hass);
    if (!sent) this._labelSay(already ? t.already : t.nothing, true);
    else this._labelSay(listening ? t.sent(sent) : t.nobody, listening);
  };

  /** "🏷 Print label" at an entry: once more, or for the first time. */
  proto.printLabel = async function printLabel(deviceId) {
    try {
      const res = await this._hass.callWS({ type: `${DOMAIN}/label_print_now`, device_ids: [deviceId] });
      this._labelTold({ ...res, sent: res.sent.length });
    } catch {
      this._labelSay(labelPrintTexts(this._hass).error);
    }
  };

  // ----- More → 🏷 Set up label printer (administrators) -----

  proto.openLabelPrint = async function openLabelPrint() {
    const hass = this._hass;
    const t = labelPrintTexts(hass);
    const foot = el("div", "buttons");
    foot.append(button("cancel", t.close, () => this._closeDialog(), "label-cancel"));
    const status = el("p", "hint");
    status.dataset.role = "label-status";
    status.setAttribute("role", "status");
    this._submit = null;
    this._form.replaceChildren(el("h2", "", t.title), status, foot);
    this._overlay.hidden = false;
    let info;
    try {
      info = await hass.callWS({ type: `${DOMAIN}/label_print_info` });
    } catch {
      status.textContent = t.error;
      return;
    }
    const s = info.settings;
    const check = (value, label, on, group) => {
      const box = el("input");
      box.type = "checkbox";
      box.value = value;
      box.checked = on;
      box.dataset.f = group;
      const l = el("label", "check");
      l.append(box, el("span", "", label));
      return l;
    };
    const pick = (options, value, f) => {
      const select = el("select");
      select.dataset.f = f;
      for (const [v, label] of options) {
        const o = el("option", "", label);
        o.value = v;
        select.append(o);
      }
      select.value = value;
      return select;
    };
    const labelled = (label, control) => {
      const l = el("label", "", label);
      l.append(control);
      return l;
    };
    const group = (label, hint, checks) => {
      const box = el("fieldset", "labelgroup");
      box.append(el("legend", "", label), ...checks);
      if (hint) box.append(el("p", "hint", hint));
      return box;
    };
    const setup = el("p", info.listening ? "hint" : "hint warn", info.listening ? t.ready : t.missing);
    setup.dataset.role = "label-listening";
    const links = el("p", "labellinks");
    const link = (label, href, role) => {
      const a = el("a", "", label);
      a.href = href;
      a.target = "_blank";
      a.rel = "noopener";
      a.dataset.role = role;
      return a;
    };
    const german = String(hass.language || "").startsWith("de");
    links.append(link(t.importIt, blueprintImportUrl("print_label"), "label-import"), " ", link(t.docs, `${DOCS}${german ? "de" : "en"}/scanning.md#${german ? "etikett-gleich-mitdrucken" : "print-a-label-right-away"}`, "label-docs"));
    const mode = pick(Object.entries(t.modes), s.mode, "label-mode");
    const autoHint = el("p", "hint", t.autoHint);
    const size = pick(info.sizes.map((x) => [x.key, t.sizeOf(x.width_mm, x.height_mm)]), s.size, "label-size");
    const image = el("img", "labelpreview");
    image.alt = t.preview;
    const show = () => {
      autoHint.hidden = mode.value !== "auto";
      const chosen = info.sizes.find((x) => x.key === size.value);
      if (chosen) image.src = hass.hassUrl ? hass.hassUrl(chosen.preview) : chosen.preview;
    };
    mode.addEventListener("change", show);
    size.addEventListener("change", show);
    show();
    const ticked = (f) => [...this._form.querySelectorAll(`[data-f="${f}"]:checked`)].map((b) => b.value);
    const save = () => hass.callWS({ type: `${DOMAIN}/label_print_set`, mode: mode.value, size: size.value, kinds: ticked("label-kind"), areas: ticked("label-area") });
    const run = async (b, what) => {
      b.disabled = true;
      try {
        await what();
      } catch {
        status.textContent = t.error;
      } finally {
        b.disabled = false;
      }
    };
    const test = button("", t.test, () => run(test, async () => {
      await save(); // the test shows what is chosen here
      const res = await hass.callWS({ type: `${DOMAIN}/label_print_now`, test: true });
      this._labelTest = res.sent.length ? res.sent[0].print_id : null;
      status.textContent = !res.listening ? t.missing : info.answers ? t.testSent : t.testQuiet;
    }), "label-test");
    const store = button("submit", t.save, () => run(store, async () => {
      await save();
      status.textContent = t.saved;
    }), "label-save");
    foot.append(test, store);
    this._form.replaceChildren(
      el("h2", "", t.title), el("p", "hint", t.intro), setup, links, labelled(t.when, mode), autoHint,
      group(t.what, "", info.kinds.map((k) => check(k, t.kinds[k] || k, s.kinds.includes(k), "label-kind"))),
      ...(info.areas.length ? [group(t.where, t.areaHint, info.areas.map((a) => check(a.id, a.name, s.areas.includes(a.id), "label-area")))] : []),
      labelled(t.size, size), image, status, foot,
    );
  };
}
