/**
 * Larder dashboard (6.19, Block 65): back to the community.
 *
 * #275: a product with its barcode to Open Food Facts (button in the product view).
 * #276: the prices of a receipt to Open Prices, with the photo of the receipt as proof – shown big before it is
 * sent; the user releases it. Online invoices (PDF) are never sent. Everything only for administrators with an
 * account in the settings; while "Test server" is on everything goes to the test servers.
 * `installCommunity` attaches the methods to the dashboard class.
 */

const LANG_CACHE = new WeakMap();
function pickLang(table, hass) {
  const lang = String((hass && hass.language) || "en").toLowerCase().slice(0, 2);
  if (lang === "en" || !table[lang]) return table.en;
  if (lang === "de") return table.de;
  let byLang = LANG_CACHE.get(table);
  if (!byLang) LANG_CACHE.set(table, (byLang = {}));
  return byLang[lang] || (byLang[lang] = { ...table.en, ...table[lang] });
}

const TEXT = {
  de: {
    offButton: "🌍 An Open Food Facts senden",
    offTitle: "🌍 Produkt an Open Food Facts",
    offIntro: (site) => `Hilf anderen: Larder schickt diese Angaben an ${site}. Was dort schon steht, wird nur ergänzt.`,
    code: "Strichcode",
    name: "Name",
    brand: "Marke",
    quantity: "Menge (z. B. 500 g)",
    category: "Kategorie (z. B. Senf)",
    photo: "📷 Foto der Vorderseite (optional)",
    public: "Die Angaben und das Foto werden öffentlich (freie Lizenz).",
    test: "🧪 Testserver – landet nicht in der echten Datenbank.",
    send: "Senden",
    cancel: "Abbrechen",
    sending: "Sende …",
    offDone: (code) => `✓ An Open Food Facts gesendet (${code}).`,
    open: "Ansehen",
    errors: {
      no_account: "In den Einstellungen ist noch kein Open-Food-Facts-Konto eingetragen.",
      login: "Anmeldung bei Open Food Facts fehlgeschlagen – Benutzername und Passwort prüfen.",
      rejected: "Open Food Facts hat die Angaben nicht angenommen.",
      unreachable: "Open Food Facts ist gerade nicht erreichbar.",
      no_code: "Ohne Strichcode geht es nicht.",
      too_large: "Das Foto ist zu groß.",
      no_location: "Bitte zuerst den Laden auf der Karte wählen.",
      not_a_photo: "Nur ein Foto vom Kassenbon geht als Beleg, keine PDF-Rechnung.",
      nothing: "Keine Preise mit Strichcode zum Teilen.",
      no_photo: "Für die Preise fehlt das Foto vom Kassenbon.",
    },
    failed: "Senden fehlgeschlagen.",
    priceButton: "🌍 Preise teilen",
    priceTitle: "🌍 Preise an Open Prices",
    priceIntro: "Teile die Preise dieses Einkaufs mit allen. Als Beleg wird das Foto vom Kassenbon hochgeladen.",
    proofCheck: "⚠️ Prüfe das Foto: Sind persönliche Daten zu sehen (Kartennummer, Name, Adresse)? Dann nicht senden oder neu fotografieren, ohne diese Stellen.",
    proofOk: "Ich habe das Foto geprüft – es darf öffentlich werden.",
    shop: "Laden",
    shopSearch: "Laden suchen (z. B. Rewe Augsburg Haunstetter Str.)",
    shopFind: "Suchen",
    shopNone: "Nichts gefunden.",
    date: "Datum des Einkaufs",
    withoutCode: (n) => `${n} ohne Strichcode bleiben außen vor.`,
    priceDone: (n) => `✓ ${n} Preise an Open Prices gesendet.`,
  },
  en: {
    offButton: "🌍 Send to Open Food Facts",
    offTitle: "🌍 Product to Open Food Facts",
    offIntro: (site) => `Help others: Larder sends these details to ${site}. What is already there is only added to.`,
    code: "Barcode",
    name: "Name",
    brand: "Brand",
    quantity: "Quantity (e.g. 500 g)",
    category: "Category (e.g. mustard)",
    photo: "📷 Photo of the front (optional)",
    public: "The details and the photo become public (free licence).",
    test: "🧪 Test server – does not go into the real database.",
    send: "Send",
    cancel: "Cancel",
    sending: "Sending …",
    offDone: (code) => `✓ Sent to Open Food Facts (${code}).`,
    open: "View",
    errors: {
      no_account: "No Open Food Facts account is set up in the settings yet.",
      login: "Logging in to Open Food Facts failed – check user name and password.",
      rejected: "Open Food Facts did not accept the details.",
      unreachable: "Open Food Facts cannot be reached right now.",
      no_code: "It does not work without a barcode.",
      too_large: "The photo is too large.",
      no_location: "Please choose the shop on the map first.",
      not_a_photo: "Only a photo of the receipt works as proof, no PDF invoice.",
      nothing: "No prices with a barcode to share.",
      no_photo: "The photo of the receipt is missing for the prices.",
    },
    failed: "Sending failed.",
    priceButton: "🌍 Share prices",
    priceTitle: "🌍 Prices to Open Prices",
    priceIntro: "Share the prices of this shopping with everyone. The photo of the receipt is uploaded as proof.",
    proofCheck: "⚠️ Check the photo: is personal data visible (card number, name, address)? Then do not send it, or take a new photo without those parts.",
    proofOk: "I checked the photo – it may become public.",
    shop: "Shop",
    shopSearch: "Search the shop (e.g. Tesco Oxford Street)",
    shopFind: "Search",
    shopNone: "Nothing found.",
    date: "Date of the shopping",
    withoutCode: (n) => `${n} without a barcode are left out.`,
    priceDone: (n) => `✓ ${n} prices sent to Open Prices.`,
  },
  fr: {
    offButton: "🌍 Envoyer à Open Food Facts",
    offTitle: "🌍 Produit vers Open Food Facts",
    offIntro: (site) => `Aide les autres : Larder envoie ces informations à ${site}. Ce qui existe déjà n'est que complété.`,
    code: "Code-barres",
    name: "Nom",
    brand: "Marque",
    quantity: "Quantité (p. ex. 500 g)",
    category: "Catégorie (p. ex. moutarde)",
    photo: "📷 Photo de la face avant (facultatif)",
    public: "Les informations et la photo deviennent publiques (licence libre).",
    test: "🧪 Serveur de test – n'arrive pas dans la vraie base.",
    send: "Envoyer",
    cancel: "Annuler",
    sending: "Envoi …",
    offDone: (code) => `✓ Envoyé à Open Food Facts (${code}).`,
    open: "Voir",
    errors: {
      no_account: "Aucun compte Open Food Facts n'est encore saisi dans les réglages.",
      login: "Connexion à Open Food Facts échouée – vérifiez l'identifiant et le mot de passe.",
      rejected: "Open Food Facts n'a pas accepté les informations.",
      unreachable: "Open Food Facts est injoignable pour le moment.",
      no_code: "Impossible sans code-barres.",
      too_large: "La photo est trop grande.",
      no_location: "Choisissez d'abord le magasin sur la carte.",
      not_a_photo: "Seule une photo du ticket sert de justificatif, pas une facture PDF.",
      nothing: "Aucun prix avec code-barres à partager.",
      no_photo: "Il manque la photo du ticket pour les prix.",
    },
    failed: "Échec de l'envoi.",
    priceButton: "🌍 Partager les prix",
    priceTitle: "🌍 Prix vers Open Prices",
    priceIntro: "Partagez les prix de ces courses avec tout le monde. La photo du ticket est envoyée comme justificatif.",
    proofCheck: "⚠️ Vérifiez la photo : des données personnelles sont-elles visibles (numéro de carte, nom, adresse) ? Alors n'envoyez pas, ou reprenez la photo sans ces parties.",
    proofOk: "J'ai vérifié la photo – elle peut devenir publique.",
    shop: "Magasin",
    shopSearch: "Chercher le magasin (p. ex. Carrefour Lyon Part-Dieu)",
    shopFind: "Chercher",
    shopNone: "Rien trouvé.",
    date: "Date des courses",
    withoutCode: (n) => `${n} sans code-barres sont laissés de côté.`,
    priceDone: (n) => `✓ ${n} prix envoyés à Open Prices.`,
  },
  nl: {
    offButton: "🌍 Naar Open Food Facts sturen",
    offTitle: "🌍 Product naar Open Food Facts",
    offIntro: (site) => `Help anderen: Larder stuurt deze gegevens naar ${site}. Wat er al staat, wordt alleen aangevuld.`,
    code: "Streepjescode",
    name: "Naam",
    brand: "Merk",
    quantity: "Hoeveelheid (bijv. 500 g)",
    category: "Categorie (bijv. mosterd)",
    photo: "📷 Foto van de voorkant (optioneel)",
    public: "De gegevens en de foto worden openbaar (vrije licentie).",
    test: "🧪 Testserver – komt niet in de echte database.",
    send: "Versturen",
    cancel: "Annuleren",
    sending: "Versturen …",
    offDone: (code) => `✓ Naar Open Food Facts gestuurd (${code}).`,
    open: "Bekijken",
    errors: {
      no_account: "In de instellingen is nog geen Open Food Facts-account ingevuld.",
      login: "Aanmelden bij Open Food Facts mislukt – controleer gebruikersnaam en wachtwoord.",
      rejected: "Open Food Facts heeft de gegevens niet aangenomen.",
      unreachable: "Open Food Facts is nu niet bereikbaar.",
      no_code: "Zonder streepjescode gaat het niet.",
      too_large: "De foto is te groot.",
      no_location: "Kies eerst de winkel op de kaart.",
      not_a_photo: "Alleen een foto van de kassabon telt als bewijs, geen pdf-factuur.",
      nothing: "Geen prijzen met streepjescode om te delen.",
      no_photo: "De foto van de kassabon ontbreekt voor de prijzen.",
    },
    failed: "Versturen mislukt.",
    priceButton: "🌍 Prijzen delen",
    priceTitle: "🌍 Prijzen naar Open Prices",
    priceIntro: "Deel de prijzen van deze boodschappen met iedereen. De foto van de kassabon wordt als bewijs geüpload.",
    proofCheck: "⚠️ Controleer de foto: zijn persoonlijke gegevens zichtbaar (kaartnummer, naam, adres)? Verstuur dan niet, of maak een nieuwe foto zonder die delen.",
    proofOk: "Ik heb de foto gecontroleerd – hij mag openbaar worden.",
    shop: "Winkel",
    shopSearch: "Winkel zoeken (bijv. Albert Heijn Utrecht Centraal)",
    shopFind: "Zoeken",
    shopNone: "Niets gevonden.",
    date: "Datum van de boodschappen",
    withoutCode: (n) => `${n} zonder streepjescode blijven buiten beschouwing.`,
    priceDone: (n) => `✓ ${n} prijzen naar Open Prices gestuurd.`,
  },
};

export function communityTexts(hass) {
  return pickLang(TEXT, hass);
}

const digits = (value) => String(value || "").replace(/\D/g, "");

export function installCommunity(Dashboard, { el, DOMAIN, isAdmin }) {
  const proto = Dashboard.prototype;
  const button = (cls, text, onClick) => {
    const b = el("button", cls, text);
    b.type = "button";
    if (onClick) b.addEventListener("click", onClick);
    return b;
  };
  const field = (label, value = "", role = "") => {
    const wrap = el("label", "field");
    const input = el("input");
    input.type = "text";
    input.value = value || "";
    if (role) input.dataset.f = role;
    wrap.append(el("span", "", label), input);
    return [wrap, input];
  };
  const errorText = (t, data) => (data && t.errors[data.error]) || t.failed;

  /** Account set up? (cached; reloaded when the settings were saved) */
  proto.loadCommunity = async function loadCommunity() {
    try {
      this._community = await this._hass.callWS({ type: `${DOMAIN}/community_status` });
    } catch {
      this._community = { account: false };
    }
    return this._community;
  };

  proto._post = async function _post(what, fields, photo) {
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) if (v !== undefined && v !== null) form.append(k, typeof v === "string" ? v : JSON.stringify(v));
    if (photo) form.append("photo", photo, photo.name || "photo.jpg");
    const res = await this._hass.fetchWithAuth(`/api/${DOMAIN}/community/${what}`, { method: "POST", body: form });
    let data = {};
    try {
      data = await res.json();
    } catch {
      data = {};
    }
    return { ok: res.ok, data };
  };

  /** #275: the button for the product view – only with a barcode, an account and as administrator. */
  proto.offButton = async function offButton(product) {
    const hass = this._hass;
    if (!product || !isAdmin(hass) || !hass.fetchWithAuth) return null;
    const code = digits(product.ean);
    if (code.length < 8 || code.length > 14) return null;
    const status = this._community || (await this.loadCommunity());
    if (!status || !status.account) return null;
    const b = button("", communityTexts(hass).offButton, () => this.openOffSend(product));
    b.dataset.role = "off-send";
    return b;
  };

  proto.openOffSend = function openOffSend(product) {
    const hass = this._hass;
    const t = communityTexts(hass);
    const status = this._community || {};
    const type = product.kind === "household" || product.kind === "medicine" ? "product" : product.product_type === "beauty" ? "beauty" : "food";
    const site = status.test ? "world.openfoodfacts.net" : { food: "Open Food Facts", beauty: "Open Beauty Facts", product: "Open Products Facts" }[type];
    const [codeWrap, code] = field(t.code, digits(product.ean), "off-code");
    code.readOnly = true;
    const [nameWrap, name] = field(t.name, product.name || product.content, "off-name");
    const [brandWrap, brand] = field(t.brand, product.brand, "off-brand");
    const [qtyWrap, qty] = field(t.quantity, product.package, "off-quantity");
    const [catWrap, cat] = field(t.category, "", "off-category");
    const photoWrap = el("label", "field");
    const photo = el("input");
    photo.type = "file";
    photo.accept = "image/*";
    photo.dataset.f = "off-photo";
    photoWrap.append(el("span", "", t.photo), photo);
    const status_ = el("p", "hint");
    status_.setAttribute("role", "status");
    const notes = [el("p", "note", t.public)];
    if (status.test) notes.push(el("p", "note", t.test));
    const send = button("submit", t.send, async () => {
      send.disabled = true;
      status_.textContent = t.sending;
      let res;
      try {
        res = await this._post(
          "product",
          { code: code.value, name: name.value, brand: brand.value, quantity: qty.value, category: cat.value, product_type: type },
          photo.files && photo.files[0],
        );
      } catch {
        res = { ok: false, data: {} };
      }
      send.disabled = false;
      if (!res.ok) {
        status_.textContent = errorText(t, res.data);
        return;
      }
      this._closeDialog();
      if (this.showNotice) this.showNotice(t.offDone(res.data.code));
    });
    send.dataset.role = "off-submit";
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.cancel, () => this._closeDialog()), send);
    this._form.replaceChildren(el("h2", "", t.offTitle), el("p", "hint", t.offIntro(site)), codeWrap, nameWrap, brandWrap, qtyWrap, catWrap, photoWrap, ...notes, status_, buttons);
    this._submit = null;
    this._overlay.hidden = false;
  };

  /** #276: the button in the list after a receipt – with a photo (not a PDF), an account, as administrator. */
  proto.pricesButton = async function pricesButton(rows) {
    const hass = this._hass;
    const proof = this._receiptProof;
    if (!proof || !proof.file || !/^image\//.test(proof.file.type || "") || !isAdmin(hass) || !hass.fetchWithAuth) return null;
    const status = this._community || (await this.loadCommunity());
    if (!status || !status.account) return null;
    const b = button("", communityTexts(hass).priceButton, () => this.openPricesShare(rows));
    b.dataset.role = "prices-share";
    return b;
  };

  proto.openPricesShare = function openPricesShare(rows) {
    const hass = this._hass;
    const t = communityTexts(hass);
    const proof = this._receiptProof || {};
    const status = this._community || {};
    const priced = (rows || []).filter((r) => r.price > 0);
    const withCode = priced.filter((r) => digits(r.ean).length >= 8);
    const storeName = String(proof.store || "").trim();
    const known = (status.shops || {})[storeName.toLowerCase()] || null;
    let location = known;
    // the photo – big, to check it before it becomes public
    const img = el("img", "proofimg");
    img.alt = "";
    try {
      img.src = URL.createObjectURL(proof.file);
    } catch {
      /* no preview in this browser */
    }
    const check = el("label", "check");
    const ok = el("input");
    ok.type = "checkbox";
    ok.dataset.f = "proof-ok";
    check.append(ok, el("span", "", t.proofOk));
    // the shop: remembered by its name, else search once
    const shopLine = el("p", "lead", `${t.shop}: ${known ? known.name || storeName : storeName || "?"}`);
    const search = el("div", "shopsearch");
    const [qWrap, q] = field(t.shopSearch, storeName, "shop-query");
    const results = el("div", "shopresults");
    const find = button("", t.shopFind, async () => {
      results.replaceChildren();
      let places = [];
      try {
        places = (await hass.callWS({ type: `${DOMAIN}/shop_search`, query: q.value })).places || [];
      } catch {
        places = [];
      }
      if (!places.length) results.append(el("p", "hint", t.shopNone));
      for (const p of places) {
        const pick = button("choice", "", async () => {
          location = { osm_id: p.osm_id, osm_type: p.osm_type, name: p.name || p.address };
          shopLine.textContent = `${t.shop}: ${location.name}`;
          results.replaceChildren();
          if (storeName) {
            try {
              const res = await hass.callWS({ type: `${DOMAIN}/shop_location`, store: storeName, ...location });
              status.shops = res.shops;
            } catch {
              /* remembered next time then */
            }
          }
        });
        pick.dataset.role = "shop-pick";
        pick.append(el("span", "name", p.name || p.address.split(",")[0]), el("span", "sub", p.address));
        results.append(pick);
      }
    });
    find.dataset.role = "shop-find";
    search.append(qWrap, find, results);
    const [dateWrap, day] = field(t.date, proof.date || new Date().toISOString().slice(0, 10), "prices-date");
    day.type = "date";
    const list = el("ul", "pricelist");
    for (const r of withCode) list.append(el("li", "", `${r.content} · ${r.price.toFixed(2)} €`));
    const status_ = el("p", "hint");
    status_.setAttribute("role", "status");
    const notes = [];
    if (priced.length > withCode.length) notes.push(el("p", "note", t.withoutCode(priced.length - withCode.length)));
    if (status.test) notes.push(el("p", "note", t.test));
    const send = button("submit", t.send, async () => {
      if (!ok.checked) {
        status_.textContent = t.proofCheck;
        return;
      }
      if (!location) {
        status_.textContent = t.errors.no_location;
        return;
      }
      send.disabled = true;
      status_.textContent = t.sending;
      let res;
      try {
        res = await this._post(
          "prices",
          { location, date: day.value, prices: withCode.map((r) => ({ product_code: digits(r.ean), price: r.price })) },
          proof.file,
        );
      } catch {
        res = { ok: false, data: {} };
      }
      send.disabled = false;
      if (!res.ok) {
        status_.textContent = errorText(t, res.data);
        return;
      }
      this._receiptProof = null; // shared once
      this._closeDialog();
      if (this.showNotice) this.showNotice(t.priceDone(res.data.sent || 0));
    });
    send.dataset.role = "prices-submit";
    send.disabled = !withCode.length;
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.cancel, () => this._closeDialog()), send);
    this._form.replaceChildren(
      el("h2", "", t.priceTitle),
      el("p", "hint", t.priceIntro),
      img,
      el("p", "note warn", t.proofCheck),
      check,
      shopLine,
      search,
      dateWrap,
      list,
      ...notes,
      status_,
      buttons,
    );
    this._submit = null;
    this._overlay.hidden = false;
  };
}
