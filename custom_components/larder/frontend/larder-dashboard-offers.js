/**
 * Larder dashboard (7.11, Block 96): offers and coupons of other integrations.
 *
 * #379 a shopping list entry with a matching offer shows "🏷 at Lidl 0.99 € instead of 1.49 €" (✕ dismisses it for
 * the product), the filter "🏷 Only offers", and a box with offers for products running low or bought often.
 * #381 coupons of other integrations in the checkout view. `installOffers` attaches the methods.
 */

const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    at: "bei",
    instead: "statt",
    money: (v) => `${v.toFixed(2).replace(".", ",")} €`,
    until: (d) => `bis ${d}`,
    dismiss: "Passt nicht",
    dismissLabel: (name) => `Angebot passt nicht zu ${name}`,
    dismissed: "Wird für dieses Produkt nicht mehr gezeigt.",
    only: (n) => `🏷 Nur Angebote (${n})`,
    all: "Alle zeigen",
    boxTitle: "🏷 Angebote für euch",
    boxHint: "Aus den Angebots-Sensoren: Produkte, die knapp sind oder oft gekauft werden.",
    reason: { list: "auf der Liste", low: "knapp", often: "oft gekauft" },
    left: (n) => (n ? `noch ${n} da` : "nichts mehr da"),
    stockUp: (s) => `Vorrat lohnt sich: ${s.amount} reichen ~${s.months} Mon.`,
    addList: "＋ Liste",
    added: (name) => `${name} steht auf der Liste.`,
    couponTitle: (title) => `🏷 ${title}`,
    activated: "✓ aktiviert",
    notActivated: "nicht aktiviert – in der App aktivieren",
    couponUntil: (d) => `gültig bis ${d}`,
  },
  en: {
    at: "at",
    instead: "instead of",
    money: (v) => `€${v.toFixed(2)}`,
    until: (d) => `until ${d}`,
    dismiss: "Doesn't fit",
    dismissLabel: (name) => `Offer doesn't fit ${name}`,
    dismissed: "Not shown for this product any more.",
    only: (n) => `🏷 Only offers (${n})`,
    all: "Show all",
    boxTitle: "🏷 Offers for you",
    boxHint: "From the offer sensors: products running low or bought often.",
    reason: { list: "on the list", low: "running low", often: "bought often" },
    left: (n) => (n ? `${n} left` : "none left"),
    stockUp: (s) => `Worth stocking up: ${s.amount} last ~${s.months} mo.`,
    addList: "＋ List",
    added: (name) => `${name} is on the list.`,
    couponTitle: (title) => `🏷 ${title}`,
    activated: "✓ activated",
    notActivated: "not activated – activate it in the app",
    couponUntil: (d) => `valid until ${d}`,
  },
  fr: {
    at: "chez",
    instead: "au lieu de",
    money: (v) => `${v.toFixed(2).replace(".", ",")} €`,
    until: (d) => `jusqu'au ${d}`,
    dismiss: "Ne convient pas",
    dismissLabel: (name) => `La promotion ne convient pas à ${name}`,
    dismissed: "N'est plus affichée pour ce produit.",
    only: (n) => `🏷 Seulement les promos (${n})`,
    all: "Tout afficher",
    boxTitle: "🏷 Promotions pour vous",
    boxHint: "Des capteurs de promotions : produits presque épuisés ou souvent achetés.",
    reason: { list: "sur la liste", low: "presque épuisé", often: "acheté souvent" },
    left: (n) => (n ? `plus que ${n}` : "plus rien"),
    stockUp: (s) => `Réserve utile : ${s.amount} durent ~${s.months} mois`,
    addList: "＋ Liste",
    added: (name) => `${name} est sur la liste.`,
    couponTitle: (title) => `🏷 ${title}`,
    activated: "✓ activé",
    notActivated: "pas activé – à activer dans l'appli",
    couponUntil: (d) => `valable jusqu'au ${d}`,
  },
  nl: {
    at: "bij",
    instead: "i.p.v.",
    money: (v) => `€ ${v.toFixed(2).replace(".", ",")}`,
    until: (d) => `tot ${d}`,
    dismiss: "Past niet",
    dismissLabel: (name) => `Aanbieding past niet bij ${name}`,
    dismissed: "Wordt voor dit product niet meer getoond.",
    only: (n) => `🏷 Alleen aanbiedingen (${n})`,
    all: "Alles tonen",
    boxTitle: "🏷 Aanbiedingen voor jullie",
    boxHint: "Uit de aanbiedingssensoren: producten die bijna op zijn of vaak gekocht worden.",
    reason: { list: "op de lijst", low: "bijna op", often: "vaak gekocht" },
    left: (n) => (n ? `nog ${n}` : "niets meer"),
    stockUp: (s) => `Inslaan loont: ${s.amount} gaan ~${s.months} mnd mee`,
    addList: "＋ Lijst",
    added: (name) => `${name} staat op de lijst.`,
    couponTitle: (title) => `🏷 ${title}`,
    activated: "✓ geactiveerd",
    notActivated: "niet geactiveerd – activeer in de app",
    couponUntil: (d) => `geldig tot ${d}`,
  },
};

export function offerTexts(hass) {
  return pickLang(TEXT, hass);
}

/** "🏷 bei Lidl 0,99 € statt 1,49 €" */
export function offerLine(hass, offer) {
  const t = offerTexts(hass);
  const parts = [`🏷 ${t.at} ${offer.shop}`];
  if (offer.price) {
    parts.push(t.money(offer.price));
    if (offer.regular) parts.push(`${t.instead} ${t.money(offer.regular)}`);
  }
  return parts.join(" ");
}

export function installOffers(Dashboard, { el, DOMAIN }) {
  const proto = Dashboard.prototype;
  const button = (cls, label, onClick, role) => {
    const b = el("button", cls, label);
    b.type = "button";
    if (role) b.dataset.role = role;
    if (onClick) b.addEventListener("click", onClick);
    return b;
  };

  /** The offer under a shopping list entry, with ✕ "doesn't fit". */
  proto.offerNode = function offerNode(item) {
    const hass = this._hass;
    const t = offerTexts(hass);
    const offer = item.offer;
    const line = el("span", "sub offerline");
    line.dataset.role = "shop-offer";
    line.append(el("span", "", offerLine(hass, offer)));
    line.title = [offer.title, offer.valid_until ? t.until(offer.valid_until) : null].filter(Boolean).join(" · ");
    const no = button("link", "✕", async (ev) => {
      ev.stopPropagation(); // the entry's name opens its note
      no.disabled = true;
      try {
        await hass.callWS({ type: `${DOMAIN}/offer_dismiss`, product: item.summary, shop: offer.shop, title: offer.title });
        this.showNotice(t.dismissed);
        await this.loadShopping({ keep: true });
      } catch {
        no.disabled = false;
      }
    }, "shop-offer-dismiss");
    no.title = t.dismiss;
    no.setAttribute("aria-label", t.dismissLabel(item.summary));
    line.append(no);
    const rating = this.priceRating(offer); // 7.41 (#495)
    if (rating) line.append(rating);
    return line;
  };

  /** "🏷 Only offers (n)" – shown when at least one entry has an offer. */
  proto.offerFilter = function offerFilter(items) {
    const n = items.filter((i) => i.offer).length;
    if (!n) {
      this._onlyOffers = false;
      return null;
    }
    const t = offerTexts(this._hass);
    const toggle = button(this._onlyOffers ? "on" : "", this._onlyOffers ? t.all : t.only(n), () => {
      this._onlyOffers = !this._onlyOffers;
      this._sig = "";
      this._update();
    }, "shop-only-offers");
    toggle.setAttribute("aria-pressed", this._onlyOffers ? "true" : "false");
    const bar = el("div", "bar");
    bar.append(toggle);
    return bar;
  };

  /** Offers for products running low or bought often (not on the list) – loaded with the shopping view. */
  proto.loadOfferMatches = async function loadOfferMatches(data) {
    this._offerMatches = null;
    if (!data || !data.offers) return;
    try {
      this._offerMatches = ((await this._hass.callWS({ type: `${DOMAIN}/offers` })) || {}).matches || [];
    } catch {
      this._offerMatches = null;
    }
  };

  proto.offerBox = function offerBox() {
    const matches = (this._offerMatches || []).filter((m) => m.reason !== "list");
    if (!matches.length) return null;
    const hass = this._hass;
    const t = offerTexts(hass);
    const box = el("section", "stat shop");
    box.dataset.role = "shop-offers";
    box.append(el("h3", "", t.boxTitle), el("p", "hint", t.boxHint));
    for (const match of matches) {
      const row = el("div", "boughtrow");
      const text = el("span", "name");
      text.append(el("span", "", match.name));
      const sub = [offerLine(hass, match.offer), `${t.reason[match.reason] || ""} · ${t.left(match.count)}`, match.stock_up ? t.stockUp(match.stock_up) : null];
      text.append(el("span", "sub", sub.filter(Boolean).join(" · ")));
      const rating = this.priceRating(match.offer);
      if (rating) text.append(rating);
      const add = button("link", t.addList, async () => {
        add.disabled = true;
        try {
          await hass.callWS({ type: `${DOMAIN}/shopping_add`, item: match.name });
          this.showNotice(t.added(match.name));
          await this.loadShopping({ keep: true });
        } catch {
          add.disabled = false;
        }
      }, "shop-offer-add");
      row.append(text, add);
      box.append(row);
    }
    return box;
  };

  /** #381: coupons of other integrations as slides in the checkout view. */
  proto.couponSlides = function couponSlides(coupons) {
    const t = offerTexts(this._hass);
    return (coupons || []).map((c) => {
      const slide = el("section", "checkoutslide voucherslide");
      slide.dataset.role = "checkout-coupon";
      slide.append(el("h3", "", t.couponTitle(c.title)));
      const facts = [c.description, c.valid_until ? t.couponUntil(c.valid_until) : null, c.activated === true ? t.activated : c.activated === false ? t.notActivated : null];
      slide.append(el("p", "", facts.filter(Boolean).join(" · ")));
      return slide;
    });
  };
}
