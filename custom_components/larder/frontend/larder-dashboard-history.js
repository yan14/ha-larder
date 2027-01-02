/**
 * Larder dashboard (5.1): product history, recently used products and the best-before date from a photo.
 *
 * * **Product history** (#126): every container, bag and pack with the same contents over time, with figures
 *   and a hint. Opened from the card, the stock view, the barcode dialog and the search.
 * * **Recently used** (#125): chips in ＋ and in the search; one tap adds one pack again at its usual place.
 * * **📷 next to the date** (#123): the AI reads the printed best-before date.
 * `installHistory` attaches the methods to the dashboard class (like larder-dashboard-items.js).
 */


/** 6.0: texts in the user's language; French and Dutch fall back to English for anything missing. */
const { inplaceTexts } = await import(`./larder-dashboard-inplace.js${new URL(import.meta.url).search}`); // 7.58 (#512)
const { button } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    title: (name) => `Verlauf: ${name}`,
    none: "Noch kein Verlauf – er entsteht, sobald etwas davon geleert, verbraucht oder weggeworfen wird.",
    perYear: (n) => (n === 1 ? "1× im letzten Jahr" : `${n}× im letzten Jahr`),
    avgDays: (n) => `hält im Schnitt ${n} ${n === 1 ? "Tag" : "Tage"}`,
    thrown: (n, of) => `${n} von ${of} weggeworfen`,
    thrownValue: (v) => `ca. ${v} weggeworfen`,
    since: (d) => `seit ${d}`,
    prices: "Preise",
    hints: {
      thrown_often: (h) => `💡 ${h.thrown} von ${h.of} Mal weggeworfen – lieber kleinere Mengen kaufen oder einfrieren?`,
      usually_days: (h) => `💡 Wird meist nach etwa ${h.days} Tagen aufgebraucht.`,
    },
    outcome: { eaten: "😋 gegessen", thrown: "🗑 weggeworfen" },
    emptied: "geleert",
    stored: (n) => `${n} ${n === 1 ? "Tag" : "Tage"} gelagert`,
    close: "Schließen",
    link: "📦 Produkt & Verlauf",
    historyHead: "📜 Verlauf",
    recent: "Zuletzt verwendet",
    noArea: "ohne Ort",
    datePhoto: "MHD vom Foto lesen",
    dateBusy: "MHD wird gelesen …",
    dateFailed: "Kein MHD auf dem Foto erkannt.",
  },
  en: {
    title: (name) => `History: ${name}`,
    none: "No history yet – it starts once some of it is emptied, used up or thrown away.",
    perYear: (n) => `${n}× in the last year`,
    avgDays: (n) => `lasts ${n} ${n === 1 ? "day" : "days"} on average`,
    thrown: (n, of) => `${n} of ${of} thrown away`,
    thrownValue: (v) => `about ${v} thrown away`,
    since: (d) => `since ${d}`,
    prices: "Prices",
    hints: {
      thrown_often: (h) => `💡 Thrown away ${h.thrown} of ${h.of} times – buy smaller amounts or freeze some?`,
      usually_days: (h) => `💡 Usually used up after about ${h.days} days.`,
    },
    outcome: { eaten: "😋 eaten", thrown: "🗑 thrown away" },
    emptied: "emptied",
    stored: (n) => `stored ${n} ${n === 1 ? "day" : "days"}`,
    close: "Close",
    link: "📦 Product & history",
    historyHead: "📜 History",
    recent: "Recently used",
    noArea: "no place",
    datePhoto: "Read the date from a photo",
    dateBusy: "Reading the date …",
    dateFailed: "No best-before date recognised in the photo.",
  },
  fr: {
    title: (name) => `Historique : ${name}`,
    none: "Pas encore d'historique – il commence dès que quelque chose est vidé, consommé ou jeté.",
    perYear: (n) => `${n}× l'an dernier`,
    avgDays: (n) => `tient ${n} ${n === 1 ? "jour" : "jours"} en moyenne`,
    thrown: (n, of) => `${n} sur ${of} jetés`,
    thrownValue: (v) => `environ ${v} jetés`,
    since: (d) => `depuis le ${d}`,
    prices: "Prix",
    hints: {
      thrown_often: (h) => `💡 Jeté ${h.thrown} fois sur ${h.of} – acheter moins ou en congeler une partie ?`,
      usually_days: (h) => `💡 Généralement consommé en environ ${h.days} jours.`,
    },
    outcome: { eaten: "😋 mangé", thrown: "🗑 jeté" },
    emptied: "vidé",
    stored: (n) => `conservé ${n} ${n === 1 ? "jour" : "jours"}`,
    close: "Fermer",
    link: "📦 Produit et historique",
    historyHead: "📜 Historique",
    recent: "Utilisé récemment",
    noArea: "sans lieu",
    datePhoto: "Lire la date sur une photo",
    dateBusy: "Lecture de la date …",
    dateFailed: "Aucune date reconnue sur la photo.",
  },
  nl: {
    title: (name) => `Geschiedenis: ${name}`,
    none: "Nog geen geschiedenis – die begint zodra iets geleegd, opgemaakt of weggegooid wordt.",
    perYear: (n) => `${n}× in het afgelopen jaar`,
    avgDays: (n) => `gaat gemiddeld ${n} ${n === 1 ? "dag" : "dagen"} mee`,
    thrown: (n, of) => `${n} van ${of} weggegooid`,
    thrownValue: (v) => `ongeveer ${v} weggegooid`,
    since: (d) => `sinds ${d}`,
    prices: "Prijzen",
    hints: {
      thrown_often: (h) => `💡 ${h.thrown} van de ${h.of} keer weggegooid – kleinere hoeveelheden kopen of een deel invriezen?`,
      usually_days: (h) => `💡 Meestal na ongeveer ${h.days} dagen op.`,
    },
    outcome: { eaten: "😋 opgegeten", thrown: "🗑 weggegooid" },
    emptied: "geleegd",
    stored: (n) => `${n} ${n === 1 ? "dag" : "dagen"} bewaard`,
    close: "Sluiten",
    link: "📦 Product en geschiedenis",
    historyHead: "📜 Geschiedenis",
    recent: "Onlangs gebruikt",
    noArea: "geen plek",
    datePhoto: "Datum van een foto lezen",
    dateBusy: "Datum wordt gelezen …",
    dateFailed: "Geen houdbaarheidsdatum op de foto herkend.",
  },
};

export function historyTexts(hass) {
  return pickLang(TEXT, hass);
}

export function installHistory(Dashboard, { el, DOMAIN, money }) {
  const proto = Dashboard.prototype;
  const isDe = (hass) => String((hass && hass.language) || "").toLowerCase().startsWith("de");
  const fmtDay = (hass, value) => {
    if (!value) return "";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return String(value);
    return d.toLocaleDateString(isDe(hass) ? "de-DE" : "en-GB", { day: "numeric", month: "short", year: "numeric" });
  };

  /** A link "📜 History" for a product (stock view, barcode dialog). */
  proto._historyLink = function _historyLink(content, role) {
    const link = button("link", historyTexts(this._hass).link, () => this.openProductHistory(content));
    link.dataset.role = role;
    return link;
  };

  /**
   * Product view (5.5, #142): one place for a product – stock and places with −1, minimum stock,
   * 🔁 buy again by consumption, price and history. Opened by tapping a product name.
   */
  proto.openProduct = async function openProduct(content) {
    const hass = this._hass;
    const t = historyTexts(hass);
    let res;
    try {
      const fields = this.loadFields && this.loadFields(true); // 7.38 (#267)
      res = await hass.callWS({ type: `${DOMAIN}/product_history`, content });
      await fields;
    } catch {
      res = { name: content, records: [], summary: { count: 0 } };
    }
    const de = isDe(hass);
    const name = (res.product && res.product.name) || res.name || content;
    const parts = [el("h2", "", name)];
    if (this.fieldsHead) parts.push(this.fieldsHead(name)); // 7.38 (#267)
    // 6.24 (#309): the picture of the product, with an own photo
    const picture = res.product && this._pictureBox ? this._pictureBox(res.product, () => this.openProduct(name)) : null;
    if (picture) parts.push(picture);
    // 6.25 (#250): use-by or best-before date for this product
    const useBy = res.product && this._useByBox ? this._useByBox(res.product, () => this.openProduct(name)) : null;
    if (useBy) parts.push(useBy);
    const alert = this.lowAlertBox ? this.lowAlertBox(name, res) : null; // 7.55 (#509)
    if (alert) parts.push(alert); // 7.58 (#512): above the rarely used values
    if (res.product && this._stockItem) {
      const item = this._stockItem(res.product, () => this.openProduct(name), true);
      item.dataset.role = "product-stock";
      parts.push(item);
    } else if (this._ownValues) {
      // 5.8: nothing in stock as packs (e.g. homemade jam in containers) – the own values anyway
      const own = res.own || {};
      const box = el("section", "stockitem");
      box.dataset.role = "product-own";
      const values = { name, kind: "pack", opened_after: own.opened_after, storage_days: own.storage_days };
      box.append(this.rareFold(values, this._ownValues(values, () => this.openProduct(name)))); // 7.63 (#517)
      parts.push(box);
    }
    if (this.productStore && !(res.product && res.product.leisure)) parts.push(await this.productStore(name, res.always_store)); // 7.61 (#515)
    if (this.fieldInputs) parts.push(...this.fieldInputs(name));
    parts.push(el("h3", "", t.historyHead));
    const s = res.summary || {};
    if (!s.count) {
      parts.push(el("p", "hint", t.none));
    } else {
      const answered = (s.eaten || 0) + (s.thrown || 0);
      const facts = [
        t.perYear(s.per_year || 0),
        s.avg_days !== null && s.avg_days !== undefined ? t.avgDays(s.avg_days) : null,
        answered ? t.thrown(s.thrown || 0, answered) : null,
        s.thrown_value && (!this.feature || this.feature("prices")) ? t.thrownValue(money(s.thrown_value, de)) : null,
      ].filter(Boolean);
      const box = el("div", "historyfacts");
      box.dataset.role = "history-facts";
      for (const fact of facts) box.append(el("span", "fact", fact));
      parts.push(box);
      if (res.hint && t.hints[res.hint.key]) {
        const hint = el("p", "note", t.hints[res.hint.key](res.hint));
        hint.dataset.role = "history-hint";
        parts.push(hint);
      }
    }
    const dishes = this.usedInLine ? this.usedInLine(res.used_in) : null; // 7.22 (#435)
    if (dishes) parts.push(dishes);
    const trend = this.priceTrend ? this.priceTrend(name, res.trend) : null; // 7.41 (#495)
    if (trend && res.trend.points.length > 1) {
      // the curve says it better than the short lines
      for (const part of parts) for (const line of part.querySelectorAll('[data-role="stock-price-history"]')) line.remove();
    }
    if (trend) parts.push(trend);
    if (res.price_history && res.price_history.length > 1 && !(trend && res.trend.points.length > 1)) {
      const line = el("p", "sub", `${t.prices}: ${res.price_history.map((p) => `${money(p.price, de)}${p.store ? ` (${p.store})` : ""}`).join(" → ")}`);
      line.dataset.role = "history-prices";
      line.classList.add("priceinfo");
      parts.push(line);
    }
    if (res.records && res.records.length) {
      const list = el("ul", "historylist");
      list.dataset.role = "history-records";
      for (const r of res.records) {
        const item = el("li");
        const place = [r.area, r.compartment].filter(Boolean).join(" · ") || t.noArea;
        const what = r.outcome ? t.outcome[r.outcome] : t.emptied;
        item.append(
          el("span", "name", `${fmtDay(hass, r.emptied)} · ${what}`),
          el("span", "sub", [r.name, place, r.days_stored !== null && r.days_stored !== undefined ? t.stored(r.days_stored) : null].filter(Boolean).join(" · ")),
        );
        list.append(item);
      }
      parts.push(list);
    }
    const who = this.peopleOfProduct ? await this.peopleOfProduct(name) : null; // 7.45 (#53)
    if (who) parts.push(who);
    // 6.19 (#275): help others – the product with its barcode to Open Food Facts
    if (res.product && this.offButton) {
      const off = await this.offButton(res.product);
      if (off) parts.push(off);
    }
    const close = button("cancel", t.close, () => this._closeDialog());
    const row = el("div", "buttons");
    row.append(close);
    parts.push(row);
    this._form.replaceChildren(...parts);
    this._submit = null;
    this._overlay.hidden = false;
    return res;
  };

  proto.openProductHistory = function openProductHistory(content) {
    return this.openProduct(content);
  };

  /** Chips of the recently used products; one tap adds one pack at its usual place. */
  proto._recentChips = async function _recentChips(box) {
    const hass = this._hass;
    const t = historyTexts(hass);
    let items = [];
    try {
      items = ((await hass.callWS({ type: `${DOMAIN}/recent_products` })) || {}).items || [];
    } catch {
      items = [];
    }
    if (!items.length || !box.isConnected) return [];
    const chips = el("div", "recentchips");
    for (const item of items) {
      const chip = button("chip", `＋ ${item.content}`, async () => {
        chip.disabled = true;
        let res;
        try {
          res = await hass.callWS({ type: `${DOMAIN}/recent_add`, content: item.content });
        } catch {
          res = null;
        }
        chip.disabled = false;
        if (res && res.status === "added") this._codeAdded(res);
        else this.showNotice(inplaceTexts(hass).addFailed); // 7.58 (#512): never silent
      });
      chip.dataset.role = "recent-chip";
      chip.title = [item.area, item.compartment].filter(Boolean).join(" · ");
      chips.append(chip);
    }
    box.replaceChildren(el("h3", "", t.recent), chips);
    return items;
  };

  /** Whether the AI can read a date from a photo (like the receipt: AI Task and, since 6.38, "AI for everyone" or an administrator). */
  proto.canReadDate = function canReadDate() {
    return !!(this.canReadReceipt && this.canReadReceipt());
  };

  /** 📷 next to a date field: the AI reads the printed date, the field is filled in (a "change" follows). */
  proto._datePhotoButton = function _datePhotoButton(input, status = null, read = "date") {
    if (!this.canReadDate()) return null;
    const hass = this._hass;
    const t = historyTexts(hass);
    const file = el("input");
    file.type = "file";
    file.accept = "image/*";
    file.setAttribute("capture", "environment");
    file.hidden = true;
    file.dataset.role = "date-photo-file";
    const btn = button("icon", "📷", () => file.click());
    btn.dataset.role = "date-photo";
    btn.title = t.datePhoto;
    btn.setAttribute("aria-label", t.datePhoto);
    const say = (text) => {
      if (status) status.textContent = text;
      else if (text) this.showNotice(text);
    };
    file.addEventListener("change", async () => {
      const photo = file.files && file.files[0];
      file.value = "";
      if (!photo) return;
      btn.disabled = true;
      say(t.dateBusy);
      try {
        const body = new FormData();
        body.append("file", photo, photo.name || "date.jpg");
        const opened = read === "opened"; // 5.7 (#154): "use within … after opening"
        const res = await hass.fetchWithAuth(`/api/${DOMAIN}/date_photo${opened ? "?read=opened" : ""}`, { method: "POST", body });
        const data = await res.json();
        const value = opened ? data.opened_days : data.date;
        if (!res.ok || !value) throw new Error(data.message || t.dateFailed);
        input.value = String(value);
        input.dispatchEvent(new Event("change", { bubbles: true }));
        say("");
      } catch (err) {
        say((err && err.message) || t.dateFailed);
      } finally {
        btn.disabled = false;
      }
    });
    const wrap = el("span", "datephoto");
    wrap.append(btn, file);
    return wrap;
  };
}
