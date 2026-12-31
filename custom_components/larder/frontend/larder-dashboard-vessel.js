// Larder – one scan, one dialog (7.48, Block 133, #502): a new container or bag.
//
// Created, linked with its tag or code, filled and weighed in one go (larder/vessel_create). Only the content is needed; an
// empty container is still possible. The dialog listens for a tag while it is open; a blank sticker is written afterwards.

const { button, dateField, field, isAdmin, parsePrice } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    newContainer: "🥡 Neuer Behälter", newContainerHint: "Ein Behälter, den Larder noch nicht kennt – anlegen und gleich befüllen",
    newBag: "🛍 Neuer Beutel", newBagHint: "Beutel anlegen und gleich eintragen, was drin ist",
    titleContainer: "Neuer Behälter", titleBag: "Neuer Beutel",
    content: "Was kommt hinein?", quantity: "Menge", unit: "Einheit", date: "MHD (leer = schätzen)",
    area: "Ort", noArea: "Kein Ort", compartment: "Fach", compartmentHint: "z. B. Schublade 2",
    more: "Mehr: Name, Leergewicht, Vakuum …",
    moreBag: "Mehr: Name, Vakuum …",
    name: "Name", nameHint: "z. B. Glasdose groß – leer: Larder vergibt einen",
    tare: "Leergewicht in g", tareHint: "Was der leere Behälter wiegt. Damit kannst du später den Inhalt wiegen.",
    code: "Code auf dem Behälter", codeHint: "z. B. von Zwilling – leer: Larder vergibt einen",
    vacuum: "Vakuumiert", shopping: "Auf die Einkaufsliste, wenn sie leer ist", flexible: "Steht mal hier, mal dort",
    home: "Leer kommt sie zurück nach", homeNone: "Bleibt, wo sie ist",
    tagWait: "📡 Beschriebenen NFC-Sticker jetzt ans Handy halten – oder ohne weitermachen.",
    tagGot: "✓ NFC-Sticker erkannt, er wird verbunden.", tagUsed: "Dieser Sticker gehört schon zu etwas anderem.",
    codeGot: "✓ Code erkannt, er wird verbunden.", write: "✍ Leeren Sticker beschreiben", writeOn: "✓ Der Sticker wird nach dem Anlegen beschrieben.",
    create: "Anlegen", empty: "Leer anlegen", cancel: "Abbrechen", need: "Bitte eintragen, was hineinkommt.",
    done: (name, content) => (content ? `${name} angelegt: ${content}.` : `${name} angelegt.`), label: "🖨 Etikett", failed: "Anlegen fehlgeschlagen.",
    problem: (text) => `Angelegt, aber: ${text}`, barcode: "Strichcode scannen", photo: "Foto vom Inhalt", photoBusy: "Die KI sieht sich das Foto an …",
    scanNone: "Zu diesem Strichcode wurde nichts gefunden.", first: (n) => `Der Sticker kommt an den ersten Beutel, danach geht es mit den übrigen ${n} weiter.`,
  },
  en: {
    newContainer: "🥡 New container", newContainerHint: "A container Larder does not know yet – add it and fill it right away",
    newBag: "🛍 New bag", newBagHint: "Add a bag and enter what is in it right away",
    titleContainer: "New container", titleBag: "New bag",
    content: "What goes in?", quantity: "Amount", unit: "Unit", date: "Best before (empty = estimate)",
    area: "Place", noArea: "No place", compartment: "Compartment", compartmentHint: "e.g. drawer 2",
    more: "More: name, empty weight, vacuum …",
    moreBag: "More: name, vacuum …",
    name: "Name", nameHint: "e.g. large glass box – empty: Larder chooses one",
    tare: "Empty weight in g", tareHint: "What the empty container weighs. With it you can weigh the content later.",
    code: "Code on the container", codeHint: "e.g. from Zwilling – empty: Larder makes one",
    vacuum: "Vacuum-sealed", shopping: "Onto the shopping list when empty", flexible: "Moves between places",
    home: "Goes back to, when empty", homeNone: "Stays where it is",
    tagWait: "📡 Hold a written NFC sticker to the phone now – or go on without one.",
    tagGot: "✓ NFC sticker recognised, it will be linked.", tagUsed: "This sticker already belongs to something else.",
    codeGot: "✓ Code recognised, it will be linked.", write: "✍ Write a blank sticker", writeOn: "✓ The sticker is written after creating.",
    create: "Create", empty: "Create empty", cancel: "Cancel", need: "Please enter what goes in.",
    done: (name, content) => (content ? `${name} created: ${content}.` : `${name} created.`), label: "🖨 Label", failed: "Creating failed.",
    problem: (text) => `Created, but: ${text}`, barcode: "Scan a barcode", photo: "Photo of the content", photoBusy: "The AI is looking at the photo …",
    scanNone: "Nothing was found for this barcode.", first: (n) => `The sticker goes to the first bag, then the other ${n} follow.`,
  },
  fr: {
    newContainer: "🥡 Nouveau contenant", newContainerHint: "Un contenant que Larder ne connaît pas encore – l'ajouter et le remplir",
    newBag: "🛍 Nouveau sachet", newBagHint: "Ajouter un sachet et noter ce qu'il contient",
    titleContainer: "Nouveau contenant", titleBag: "Nouveau sachet",
    content: "Que contient-elle ?", quantity: "Quantité", unit: "Unité", date: "À consommer avant (vide = estimer)",
    area: "Lieu", noArea: "Aucun lieu", compartment: "Compartiment", compartmentHint: "p. ex. tiroir 2",
    more: "Plus : nom, poids à vide, sous vide …",
    moreBag: "Plus : nom, sous vide …",
    name: "Nom", nameHint: "p. ex. grand bocal en verre – vide : Larder en choisit un",
    tare: "Poids à vide en g", tareHint: "Le poids du contenant vide. Il permet de peser le contenu plus tard.",
    code: "Code sur le contenant", codeHint: "p. ex. de Zwilling – vide : Larder en crée un",
    vacuum: "Sous vide", shopping: "Sur la liste de courses quand elle est vide", flexible: "Change de place",
    home: "Vide, elle retourne à", homeNone: "Reste où elle est",
    tagWait: "📡 Approche un autocollant NFC déjà écrit du téléphone – ou continue sans.",
    tagGot: "✓ Autocollant NFC reconnu, il sera lié.", tagUsed: "Cet autocollant appartient déjà à autre chose.",
    codeGot: "✓ Code reconnu, il sera lié.", write: "✍ Écrire un autocollant vierge", writeOn: "✓ L'autocollant sera écrit après la création.",
    create: "Créer", empty: "Créer vide", cancel: "Annuler", need: "Indique ce qu'elle contient.",
    done: (name, content) => (content ? `${name} créé : ${content}.` : `${name} créé.`), label: "🖨 Étiquette", failed: "La création a échoué.",
    problem: (text) => `Créé, mais : ${text}`, barcode: "Scanner un code-barres", photo: "Photo du contenu", photoBusy: "L'IA regarde la photo …",
    scanNone: "Rien trouvé pour ce code-barres.", first: (n) => `L'autocollant va au premier sachet, puis viennent les ${n} autres.`,
  },
  nl: {
    newContainer: "🥡 Nieuwe doos", newContainerHint: "Een doos die Larder nog niet kent – toevoegen en meteen vullen",
    newBag: "🛍 Nieuw zakje", newBagHint: "Een zakje toevoegen en meteen invullen wat erin zit",
    titleContainer: "Nieuwe doos", titleBag: "Nieuw zakje",
    content: "Wat gaat erin?", quantity: "Hoeveelheid", unit: "Eenheid", date: "Houdbaar tot (leeg = schatten)",
    area: "Plek", noArea: "Geen plek", compartment: "Vak", compartmentHint: "bijv. lade 2",
    more: "Meer: naam, leeggewicht, vacuüm …",
    moreBag: "Meer: naam, vacuüm …",
    name: "Naam", nameHint: "bijv. grote glazen doos – leeg: Larder kiest er een",
    tare: "Leeggewicht in g", tareHint: "Wat de lege doos weegt. Daarmee kun je later de inhoud wegen.",
    code: "Code op de doos", codeHint: "bijv. van Zwilling – leeg: Larder maakt er een",
    vacuum: "Vacuüm", shopping: "Op de boodschappenlijst als hij leeg is", flexible: "Staat steeds ergens anders",
    home: "Gaat leeg terug naar", homeNone: "Blijft waar hij is",
    tagWait: "📡 Houd een beschreven NFC-sticker bij de telefoon – of ga zonder verder.",
    tagGot: "✓ NFC-sticker herkend, hij wordt gekoppeld.", tagUsed: "Deze sticker hoort al bij iets anders.",
    codeGot: "✓ Code herkend, hij wordt gekoppeld.", write: "✍ Lege sticker schrijven", writeOn: "✓ De sticker wordt na het aanmaken geschreven.",
    create: "Aanmaken", empty: "Leeg aanmaken", cancel: "Annuleren", need: "Vul in wat erin gaat.",
    done: (name, content) => (content ? `${name} aangemaakt: ${content}.` : `${name} aangemaakt.`), label: "🖨 Etiket", failed: "Aanmaken mislukt.",
    problem: (text) => `Aangemaakt, maar: ${text}`, barcode: "Barcode scannen", photo: "Foto van de inhoud", photoBusy: "De AI bekijkt de foto …",
    scanNone: "Niets gevonden voor deze barcode.", first: (n) => `De sticker gaat op het eerste zakje, daarna volgen de andere ${n}.`,
  },
};
export const vesselTexts = (hass) => pickLang(TEXT, hass);

export function installVessel(Dashboard, { DOMAIN, el, listAreas, itemTexts, attachCompartmentChips, knownCompartments, rememberCompartment, attachPlaceSuggestion }) {
  const proto = Dashboard.prototype;

  /**
   * The line about the sticker in a dialog: it listens for a written tag as long as it is on the page, and offers to write a
   * blank one (app only). `state` = {tag, write}, shared with the dialog.
   */
  proto.stickerLine = function stickerLine(state, onChange = () => {}) {
    const hass = this._hass;
    const t = vesselTexts(hass);
    const classic = this._classic;
    const box = el("div", "stickerline");
    box.dataset.role = "sticker";
    const status = el("p", "hint");
    status.setAttribute("role", "status");
    const write = button("link", t.write, () => {
      state.write = !state.write;
      state.tag = null;
      show();
      onChange();
    });
    write.dataset.role = "sticker-write";
    write.hidden = true;
    const show = (text = null) => {
      status.textContent = text || (state.tag ? t.tagGot : state.write ? t.writeOn : t.tagWait);
      status.classList.toggle("ok", !text && !!(state.tag || state.write));
      write.setAttribute("aria-pressed", String(!!state.write));
    };
    box.append(status, write);
    if (classic.checkWriteSupport) classic.checkWriteSupport().then((can) => (write.hidden = !can), () => {});
    classic.startCapture(async (tag) => {
      if (!box.isConnected) {
        classic.cancelCapture("vessel"); // another dialog took over: a tag like any other
        this.openAssignTag(tag);
        return true;
      }
      if (Object.values(classic._nfcLinks || {}).includes(tag)) {
        show(t.tagUsed);
        return false;
      }
      hass.callWS({ type: `${DOMAIN}/tag_hold`, tag_id: tag }).catch(() => {}); // no question "what is this tag for?"
      Object.assign(state, { tag, write: false });
      show();
      onChange();
      return false; // go on listening: another sticker replaces it
    }, "vessel");
    show();
    return box;
  };

  /** After creating: write the blank sticker (the tag is linked already). */
  proto.writeSticker = async function writeSticker(tagId, name, done = null) {
    try {
      await this._classic._writeNewTag(tagId, name, done);
    } catch (err) {
      this.showNotice((err && err.message) || vesselTexts(this._hass).failed);
    }
  };

  /** Leftovers keep three days in the fridge: this suggested date goes when they are frozen, and comes back. */
  proto.followFreezer = function followFreezer(area, date, guess) {
    if (!guess) return;
    const check = async () => {
      if (!this._areaStorage && this.loadAreaStorage) await this.loadAreaStorage();
      const frozen = this.isFreezerArea(area.value);
      if (frozen && date.value === guess) date.value = "";
      else if (!frozen && !date.value) date.value = guess;
    };
    area.addEventListener("change", check);
    check();
  };

  /**
   * `kind`: container or bag. `tag` / `code`: what was scanned. `preset`: {content, bestBefore, guess}. `values`: a kept draft.
   */
  proto.openVessel = async function openVessel({ kind = "container", tag = null, code = null, preset = {}, values = null } = {}) {
    const hass = this._hass;
    if (kind === "container" && !isAdmin(hass)) return;
    const t = vesselTexts(hass);
    const bag = kind === "bag";
    const state = { tag: (values && values.tag) || tag, code: (values && values.code) || code, write: !!(values && values.write), product: (values && values.product) || null };
    const box = el("div", "vessel");
    const node = (tagName, name, type = null) => {
      const n = el(tagName);
      if (type) n.type = type;
      n.dataset.f = `vessel-${name}`;
      return n;
    };
    const status = el("p", "hint");
    status.setAttribute("role", "status");
    const error = el("div", "error");
    error.setAttribute("role", "alert");

    const content = node("input", "content", "text");
    content.maxLength = 255;
    content.autocomplete = "off";
    content.value = preset.content || "";
    const known = el("datalist");
    known.id = "vessel-contents";
    content.setAttribute("list", known.id);
    hass.callWS({ type: `${DOMAIN}/contents` }).then((res) => {
      known.replaceChildren(...((res && res.contents) || []).slice(0, 100).map((c) => Object.assign(el("option"), { value: c })));
    }, () => {});
    content.addEventListener("input", () => (state.product = null));
    const line = el("div", "vesselcontent");
    line.append(content);
    const filled = (name, product = null) => {
      content.value = name;
      content.dispatchEvent(new Event("input", { bubbles: true }));
      state.product = product;
      content.dispatchEvent(new Event("change", { bubbles: true }));
    };
    if (this._classic._hasBarcodeScanner && this._classic._hasBarcodeScanner()) {
      const scan = button("icon", "▥", () => this._classic.scanBarcodeRaw(async (raw) => {
        const res = await hass.callWS({ type: `${DOMAIN}/product`, code: raw }).catch(() => null);
        status.textContent = res && res.found ? "" : t.scanNone;
        if (res && res.found) filled(res.name, res.product || null);
      }));
      scan.dataset.role = "vessel-barcode";
      scan.title = t.barcode;
      scan.setAttribute("aria-label", t.barcode);
      line.append(scan);
    }
    if (this.canReadDate && this.canReadDate()) {
      const file = el("input");
      file.type = "file";
      file.accept = "image/*";
      file.setAttribute("capture", "environment");
      file.hidden = true;
      const shoot = button("icon", "📷", () => file.click());
      shoot.dataset.role = "vessel-photo";
      shoot.title = t.photo;
      shoot.setAttribute("aria-label", t.photo);
      file.addEventListener("change", async () => {
        const photo = file.files && file.files[0];
        file.value = "";
        if (!photo) return;
        status.textContent = t.photoBusy;
        try {
          const body = new FormData();
          body.append("file", photo, photo.name || "photo.jpg");
          const res = await hass.fetchWithAuth(`/api/${DOMAIN}/content_photo`, { method: "POST", body });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data.content) throw new Error(data.message || t.failed);
          status.textContent = "";
          filled(data.content);
        } catch (err) {
          status.textContent = (err && err.message) || t.failed;
        }
      });
      line.append(shoot, file);
    }

    const quantity = node("input", "quantity", "number");
    quantity.min = "0";
    quantity.max = "9999";
    quantity.inputMode = "numeric";
    quantity.placeholder = t.quantity;
    quantity.setAttribute("aria-label", t.quantity);
    const unit = node("select", "unit");
    unit.setAttribute("aria-label", t.unit);
    for (const [key, label] of Object.entries(itemTexts(hass).units)) unit.append(Object.assign(el("option", "", label), { value: key }));
    unit.value = "portions";
    const date = node("input", "date", "date");
    date.value = preset.bestBefore || "";
    const when = el("div", "vesselrow");
    when.append(quantity, unit);
    const dates = el("div", "vesselrow");
    dates.append(dateField(date, t.date));
    const datePhoto = this._datePhotoButton ? this._datePhotoButton(date, status) : null;
    if (datePhoto) dates.append(datePhoto);

    const area = node("select", "area");
    for (const a of [{ id: "", name: t.noArea }, ...listAreas(hass, this._classic.larderLabel, null, "food")]) area.append(Object.assign(el("option", "", a.name), { value: a.id }));
    const last = (this._opts.itemArea || {})[kind] || "";
    if ([...area.options].some((o) => o.value === last)) area.value = last;
    const compartment = node("input", "compartment", "text");
    compartment.maxLength = 60;
    compartment.placeholder = t.compartmentHint;

    // --- more
    const more = el("details", "vesselmore");
    more.append(el("summary", "", bag ? t.moreBag : t.more));
    const name = node("input", "name", "text");
    name.maxLength = 80;
    name.placeholder = t.nameHint;
    const check = (key, label, on) => {
      const input = node("input", key, "checkbox");
      input.checked = on;
      const wrap = el("label", "check");
      wrap.append(input, el("span", "", label));
      return [input, wrap];
    };
    const [vacuum, vacuumRow] = check("vacuum", t.vacuum, true);
    more.append(field(t.name, name));
    let tare = null;
    let codeInput = null;
    let shopping = null;
    let flexible = null;
    let home = null;
    if (!bag) {
      tare = node("input", "tare", "text");
      tare.inputMode = "decimal";
      codeInput = node("input", "code", "text");
      codeInput.placeholder = t.codeHint;
      codeInput.value = state.code || "";
      const [shop, shopRow] = check("shopping", t.shopping, false);
      shopping = shop;
      shopRow.hidden = true;
      const [flex, flexRow] = check("flexible", t.flexible, false);
      flexible = flex;
      home = node("select", "home");
      for (const o of [{ value: "", textContent: t.homeNone }, ...[...area.options].slice(1)]) home.append(Object.assign(el("option", "", o.textContent), { value: o.value }));
      const homeField = field(t.home, home);
      const syncHome = () => (homeField.hidden = !flexible.checked);
      flexible.addEventListener("change", () => {
        if (flexible.checked && !home.value) home.value = area.value;
        syncHome();
      });
      syncHome();
      more.append(field(t.tare, tare), el("p", "hint", t.tareHint), vacuumRow, flexRow, homeField, shopRow, field(t.code, codeInput));
      hass.callWS({ type: `${DOMAIN}/settings` }).then((res) => {
        if (res && typeof res.vacuum_default === "boolean" && !values) vacuum.checked = res.vacuum_default;
        shopRow.hidden = !(res && res.shopping_list);
      }, () => {});
    } else more.append(vacuumRow);

    const sticker = this.stickerLine(state, () => this.saveDraft());
    if (state.code) sticker.replaceChildren(el("p", "hint ok", t.codeGot));
    const submit = button("submit", t.create, null, "submit");
    const empty = bag ? null : button("link", t.empty, () => create(true));
    if (empty) empty.dataset.role = "vessel-empty";
    box.append(sticker, field(t.content, line), known, when, dates, field(t.area, area), field(t.compartment, compartment), more);
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.cancel, () => this._closeDialog()), submit);
    this._form.replaceChildren(el("h2", "", bag ? t.titleBag : t.titleContainer), box, status, ...(empty ? [empty] : []), error, buttons);

    const inputs = { content, quantity, unit, date, area, compartment, name, tare, code: codeInput, home };
    const checks = { vacuum, shopping, flexible };
    if (values) {
      for (const [key, value] of Object.entries(values.inputs || {})) {
        if (inputs[key] && (!inputs[key].options || [...inputs[key].options].some((o) => o.value === value))) inputs[key].value = value;
      }
      for (const [key, value] of Object.entries(values.checks || {})) if (checks[key]) checks[key].checked = value;
      if (flexible) flexible.dispatchEvent(new Event("change"));
      if (["name", "tare"].some((key) => inputs[key] && inputs[key].value)) more.open = true;
      date.dispatchEvent(new Event("change"));
    }
    const chips = attachCompartmentChips(compartment, () => knownCompartments(hass, this._classic._devices, area.value), () => {});
    let chosen = !!values;
    const suggest = attachPlaceSuggestion(hass, { area, compartment, getContent: () => content.value, getProduct: () => state.product, remembered: () => !chosen });
    area.addEventListener("change", (ev) => {
      chosen = true;
      chips(ev);
      suggest();
    });
    content.addEventListener("change", suggest);
    if (content.value && !values) suggest();
    this.followFreezer(area, date, preset.guess ? preset.bestBefore : null);

    const create = async (asEmpty = false) => {
      const what = asEmpty ? "" : content.value.trim();
      error.textContent = "";
      if (!what && !asEmpty) {
        error.textContent = t.need;
        content.focus();
        return;
      }
      if (state.write && !state.tag) state.tag = this._classic._newTagId();
      const grams = tare ? parsePrice(tare.value) : null;
      const amount = parseInt(quantity.value, 10);
      const ownCode = codeInput ? codeInput.value.trim() : "";
      const msg = {
        type: `${DOMAIN}/vessel_create`, kind, vacuum: vacuum.checked,
        ...(what ? { content: what } : {}),
        ...(what && amount > 0 ? { quantity: amount, unit: unit.value } : {}),
        ...(what && date.value ? { best_before: date.value } : {}),
        ...(what && state.product ? { product: state.product } : {}),
        ...(area.value ? { area_id: area.value } : {}),
        ...(compartment.value.trim() ? { compartment: compartment.value.trim() } : {}),
        ...(name.value.trim() ? { name: name.value.trim() } : {}),
        ...(state.tag ? { tag_id: state.tag } : {}),
        ...(ownCode ? { code: ownCode } : {}),
        ...(grams ? { tare: grams } : {}),
        ...(shopping && !shopping.closest("label").hidden ? { shopping: shopping.checked } : {}),
        ...(flexible ? { flexible: flexible.checked, ...(flexible.checked && home.value ? { home_area: home.value } : {}) } : {}),
      };
      submit.disabled = true;
      if (empty) empty.disabled = true;
      let made;
      try {
        made = await hass.callWS(msg);
      } catch (err) {
        error.textContent = (err && err.message) || t.failed;
        return;
      } finally {
        submit.disabled = false;
        if (empty) empty.disabled = false;
      }
      this.clearDraft();
      rememberCompartment(area.value, compartment.value.trim());
      this._opts.itemArea = { ...(this._opts.itemArea || {}), [kind]: area.value };
      this._saveOptions();
      if (this._classic.loadNfc) this._classic.loadNfc(); // which tags are taken now
      const finish = () => {
        this.setView("containers");
        const problems = made.problems || [];
        const text = [t.done(made.name, what), ...(problems.length ? [t.problem(problems.join(" "))] : [])].join(" ");
        this.showNotice(text, msg.tag_id || ownCode || !made.device_id ? null : { label: t.label, run: () => this.openLabelDialog([made.device_id]) });
      };
      this._closeDialog();
      if (state.write) this.writeSticker(state.tag, `${made.name} ${what}`.trim(), finish);
      else finish();
    };
    this._submit = () => create();
    this._overlay.hidden = false;
    this.keepDraft("vessel", box, () => {
      if (!content.value.trim() && !name.value.trim()) return null;
      return {
        count: 1,
        data: {
          kind, tag: state.tag, code: state.code, write: state.write, product: state.product,
          inputs: Object.fromEntries(Object.entries(inputs).filter(([, n]) => n).map(([k, n]) => [k, n.value])),
          checks: Object.fromEntries(Object.entries(checks).filter(([, n]) => n).map(([k, n]) => [k, n.checked])),
        },
      };
    });
    if (values) this.saveDraft();
    content.focus();
  };
}
