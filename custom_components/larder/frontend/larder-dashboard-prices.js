/**
 * Larder dashboard (7.41, #495): what your own prices say.
 *
 * * Product view: the prices over time as a curve (with store and size, and all of them as a table), then and now,
 *   less in the package.
 * * "Good price?" in the product view and at an entry of the shopping list; the same verdict at offers.
 * * Statistics: the usual basket today and earlier, store by store, the biggest changes, smaller packages.
 * Only with the feature *Prices*. `installPrices` attaches the methods to the dashboard class.
 */

const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);
const { parsePrice } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    per: { kg: "/kg", l: "/l", piece: "/Stück", pack: " je Packung" },
    chartTitle: { kg: "Preis je kg", l: "Preis je Liter", piece: "Preis je Stück", pack: "Preis je Packung" },
    chartLabel: (name, title, n, from, to) => `${name}: ${title}, ${n} Preise vom ${from} bis ${to}`,
    all: (n) => `Alle ${n} Preise`,
    cols: ["Tag", "Laden", "Packung", "Preis"],
    cheaper: (p, when) => `📉 ${p} % billiger als ${when}`,
    dearer: (p, when) => `📈 ${p} % teurer als ${when}`,
    same: (when) => `So teuer wie ${when}`,
    aYear: "vor einem Jahr",
    onDay: (d) => `am ${d}`,
    nowThen: (now, then, where) => `${now} statt ${then} (${where})`,
    otherStore: "anderer Laden",
    sizeUnknown: "je Packung verglichen, die Größe von damals ist nicht bekannt",
    smaller: (now, then, less) => `🔍 Weniger drin: ${now} statt ${then} (−${less} %)`,
    smallerPrice: (now, then, p) => `Preis ${then} → ${now}, also ${p} % teurer für dieselbe Menge`,
    check: "💶 Guter Preis?",
    checkHint: "Verglichen mit euren eigenen Käufen.",
    checkPrice: "Preis (€)",
    checkSize: "Größe, z. B. 500 g",
    level: { best: "🏆 Bester Preis bisher", good: "👍 Guter Preis", usual: "Üblicher Preis", high: "👎 Teurer als sonst" },
    against: (p, usual) => (p ? `${Math.abs(p)} % ${p < 0 ? "unter" : "über"} eurem üblichen Preis von ${usual}` : `euer üblicher Preis ist ${usual}`),
    lowest: (low, where) => `am billigsten bisher: ${low} (${where})`,
    unknown: {
      none: "Dafür ist noch kein eigener Preis gespeichert.",
      few: "Noch zu wenige Preise für ein Urteil.",
      size: "Nicht vergleichbar, weil eine Packungsgröße fehlt oder anders ist.",
      unread: "Die Größe ist nicht lesbar. Schreib sie zum Beispiel als 500 g, 1,5 l oder 6 Stück.",
    },
    last: (price, where) => `Zuletzt ${price} (${where}).`,
    failed: "Das hat nicht geklappt.",
    boxTitle: "💶 Preise im Vergleich",
    basket: "Euer üblicher Monatseinkauf",
    basketNow: (v, n) => `Heute etwa ${v} für ${n} oft gekaufte Produkte.`,
    basketThen: (n, now, then, when, p) => `${n} davon kosten zusammen ${now}, vor ${when} waren es ${then} (${p > 0 ? "+" : p < 0 ? "−" : "±"}${Math.abs(p)} %).`,
    months: (n) => (n === 12 ? "einem Jahr" : `${n} Monaten`),
    basketSizes: (n) => `Bei ${n} ${n === 1 ? "Produkt" : "Produkten"} ist die Packungsgröße von damals nicht bekannt.`,
    basketNoThen: "Für den Vergleich mit früher gibt es noch zu wenige ältere Preise.",
    missing: (n) => `${n} ohne aktuellen Preis`,
    stores: "Nach Laden",
    store: (r, here, elsewhere) => `${r.compared} gleiche Produkte: ${here}, in euren anderen Läden im Schnitt ${elsewhere}`,
    storeFew: (r) => `erst ${r.known} von ${r.of} Preisen bekannt, zu wenig zum Vergleichen`,
    up: "Am meisten teurer geworden",
    down: "Am meisten billiger geworden",
    less: "Weniger in der Packung",
    since: (d) => `seit ${d}`,
    nothing: "Noch zu wenige Preise. Der Vergleich entsteht mit jedem Preis, den ihr eintragt oder vom Kassenbon übernehmt.",
    hint: "Nur eure eigenen Preise. Verglichen wird je kg, Liter oder Stück, wenn beide Größen bekannt sind, sonst je Packung.",
  },
  en: {
    per: { kg: "/kg", l: "/l", piece: "/piece", pack: " per pack" },
    chartTitle: { kg: "Price per kg", l: "Price per litre", piece: "Price per piece", pack: "Price per pack" },
    chartLabel: (name, title, n, from, to) => `${name}: ${title}, ${n} prices from ${from} to ${to}`,
    all: (n) => `All ${n} prices`,
    cols: ["Day", "Store", "Pack", "Price"],
    cheaper: (p, when) => `📉 ${p}% cheaper than ${when}`,
    dearer: (p, when) => `📈 ${p}% more expensive than ${when}`,
    same: (when) => `Same price as ${when}`,
    aYear: "a year ago",
    onDay: (d) => `on ${d}`,
    nowThen: (now, then, where) => `${now} instead of ${then} (${where})`,
    otherStore: "another store",
    sizeUnknown: "compared per pack, the size back then is not known",
    smaller: (now, then, less) => `🔍 Less in it: ${now} instead of ${then} (−${less}%)`,
    smallerPrice: (now, then, p) => `Price ${then} → ${now}, so ${p}% more for the same amount`,
    check: "💶 Good price?",
    checkHint: "Compared with your own purchases.",
    checkPrice: "Price (€)",
    checkSize: "Size, e.g. 500 g",
    level: { best: "🏆 Best price so far", good: "👍 Good price", usual: "Usual price", high: "👎 More than usual" },
    against: (p, usual) => (p ? `${Math.abs(p)}% ${p < 0 ? "below" : "above"} your usual price of ${usual}` : `your usual price is ${usual}`),
    lowest: (low, where) => `cheapest so far: ${low} (${where})`,
    unknown: {
      none: "No own price of this is stored yet.",
      few: "Too few prices for a verdict yet.",
      size: "Not comparable, because a pack size is missing or different.",
      unread: "The size cannot be read. Write it like 500 g, 1.5 l or 6 pcs.",
    },
    last: (price, where) => `Last ${price} (${where}).`,
    failed: "That did not work.",
    boxTitle: "💶 Prices compared",
    basket: "Your usual month of shopping",
    basketNow: (v, n) => `About ${v} today for ${n} products you buy often.`,
    basketThen: (n, now, then, when, p) => `${n} of them cost ${now} together, ${when} ago it was ${then} (${p > 0 ? "+" : p < 0 ? "−" : "±"}${Math.abs(p)}%).`,
    months: (n) => (n === 12 ? "a year" : `${n} months`),
    basketSizes: (n) => `For ${n} ${n === 1 ? "product" : "products"} the pack size back then is not known.`,
    basketNoThen: "There are too few older prices to compare with earlier.",
    missing: (n) => `${n} without a current price`,
    stores: "By store",
    store: (r, here, elsewhere) => `${r.compared} products in common: ${here}, in your other stores ${elsewhere} on average`,
    storeFew: (r) => `only ${r.known} of ${r.of} prices known, too few to compare`,
    up: "Went up the most",
    down: "Went down the most",
    less: "Less in the package",
    since: (d) => `since ${d}`,
    nothing: "Too few prices yet. The comparison grows with every price you enter or take over from a receipt.",
    hint: "Only your own prices. Compared per kg, litre or piece when both sizes are known, else per pack.",
  },
  fr: {
    per: { kg: "/kg", l: "/l", piece: "/pièce", pack: " par paquet" },
    chartTitle: { kg: "Prix au kg", l: "Prix au litre", piece: "Prix à la pièce", pack: "Prix par paquet" },
    chartLabel: (name, title, n, from, to) => `${name} : ${title}, ${n} prix du ${from} au ${to}`,
    all: (n) => `Les ${n} prix`,
    cols: ["Jour", "Magasin", "Paquet", "Prix"],
    cheaper: (p, when) => `📉 ${p} % moins cher qu'${when}`,
    dearer: (p, when) => `📈 ${p} % plus cher qu'${when}`,
    same: (when) => `Même prix qu'${when}`,
    aYear: "il y a un an",
    onDay: (d) => `au ${d}`,
    nowThen: (now, then, where) => `${now} au lieu de ${then} (${where})`,
    otherStore: "autre magasin",
    sizeUnknown: "comparé par paquet, la taille d'alors n'est pas connue",
    smaller: (now, then, less) => `🔍 Moins dedans : ${now} au lieu de ${then} (−${less} %)`,
    smallerPrice: (now, then, p) => `Prix ${then} → ${now}, donc ${p} % plus cher pour la même quantité`,
    check: "💶 Bon prix ?",
    checkHint: "Comparé à vos propres achats.",
    checkPrice: "Prix (€)",
    checkSize: "Taille, p. ex. 500 g",
    level: { best: "🏆 Meilleur prix jusqu'ici", good: "👍 Bon prix", usual: "Prix habituel", high: "👎 Plus cher que d'habitude" },
    against: (p, usual) => (p ? `${Math.abs(p)} % ${p < 0 ? "sous" : "au-dessus de"} votre prix habituel de ${usual}` : `votre prix habituel est ${usual}`),
    lowest: (low, where) => `le moins cher jusqu'ici : ${low} (${where})`,
    unknown: {
      none: "Aucun prix à vous n'est encore enregistré.",
      few: "Encore trop peu de prix pour juger.",
      size: "Pas comparable : une taille de paquet manque ou diffère.",
      unread: "Taille illisible. Écrivez par exemple 500 g, 1,5 l ou 6 pcs.",
    },
    last: (price, where) => `Dernier prix ${price} (${where}).`,
    failed: "Cela n'a pas fonctionné.",
    boxTitle: "💶 Prix comparés",
    basket: "Vos achats habituels d'un mois",
    basketNow: (v, n) => `Environ ${v} aujourd'hui pour ${n} produits achetés souvent.`,
    basketThen: (n, now, then, when, p) => `${n} d'entre eux coûtent ${now} ensemble, il y a ${when} c'était ${then} (${p > 0 ? "+" : p < 0 ? "−" : "±"}${Math.abs(p)} %).`,
    months: (n) => (n === 12 ? "un an" : `${n} mois`),
    basketSizes: (n) => `Pour ${n} ${n === 1 ? "produit" : "produits"}, la taille d'alors n'est pas connue.`,
    basketNoThen: "Trop peu d'anciens prix pour comparer avec avant.",
    missing: (n) => `${n} sans prix actuel`,
    stores: "Par magasin",
    store: (r, here, elsewhere) => `${r.compared} produits en commun : ${here}, dans vos autres magasins ${elsewhere} en moyenne`,
    storeFew: (r) => `seulement ${r.known} prix sur ${r.of} connus, trop peu pour comparer`,
    up: "Plus fortes hausses",
    down: "Plus fortes baisses",
    less: "Moins dans le paquet",
    since: (d) => `depuis le ${d}`,
    nothing: "Encore trop peu de prix. La comparaison se construit avec chaque prix saisi ou repris d'un ticket.",
    hint: "Seulement vos propres prix. Comparés au kg, au litre ou à la pièce si les deux tailles sont connues, sinon par paquet.",
  },
  nl: {
    per: { kg: "/kg", l: "/l", piece: "/stuk", pack: " per verpakking" },
    chartTitle: { kg: "Prijs per kg", l: "Prijs per liter", piece: "Prijs per stuk", pack: "Prijs per verpakking" },
    chartLabel: (name, title, n, from, to) => `${name}: ${title}, ${n} prijzen van ${from} tot ${to}`,
    all: (n) => `Alle ${n} prijzen`,
    cols: ["Dag", "Winkel", "Verpakking", "Prijs"],
    cheaper: (p, when) => `📉 ${p}% goedkoper dan ${when}`,
    dearer: (p, when) => `📈 ${p}% duurder dan ${when}`,
    same: (when) => `Even duur als ${when}`,
    aYear: "een jaar geleden",
    onDay: (d) => `op ${d}`,
    nowThen: (now, then, where) => `${now} in plaats van ${then} (${where})`,
    otherStore: "andere winkel",
    sizeUnknown: "per verpakking vergeleken, de grootte van toen is niet bekend",
    smaller: (now, then, less) => `🔍 Minder inhoud: ${now} in plaats van ${then} (−${less}%)`,
    smallerPrice: (now, then, p) => `Prijs ${then} → ${now}, dus ${p}% duurder voor dezelfde hoeveelheid`,
    check: "💶 Goede prijs?",
    checkHint: "Vergeleken met jullie eigen aankopen.",
    checkPrice: "Prijs (€)",
    checkSize: "Grootte, bijv. 500 g",
    level: { best: "🏆 Beste prijs tot nu toe", good: "👍 Goede prijs", usual: "Gewone prijs", high: "👎 Duurder dan anders" },
    against: (p, usual) => (p ? `${Math.abs(p)}% ${p < 0 ? "onder" : "boven"} jullie gewone prijs van ${usual}` : `jullie gewone prijs is ${usual}`),
    lowest: (low, where) => `goedkoopst tot nu toe: ${low} (${where})`,
    unknown: {
      none: "Hiervan is nog geen eigen prijs opgeslagen.",
      few: "Nog te weinig prijzen voor een oordeel.",
      size: "Niet te vergelijken, omdat een grootte ontbreekt of anders is.",
      unread: "De grootte is niet leesbaar. Schrijf bijvoorbeeld 500 g, 1,5 l of 6 pcs.",
    },
    last: (price, where) => `Laatst ${price} (${where}).`,
    failed: "Dat is niet gelukt.",
    boxTitle: "💶 Prijzen vergeleken",
    basket: "Jullie gewone maandboodschappen",
    basketNow: (v, n) => `Vandaag ongeveer ${v} voor ${n} vaak gekochte producten.`,
    basketThen: (n, now, then, when, p) => `${n} daarvan kosten samen ${now}, ${when} geleden was dat ${then} (${p > 0 ? "+" : p < 0 ? "−" : "±"}${Math.abs(p)}%).`,
    months: (n) => (n === 12 ? "een jaar" : `${n} maanden`),
    basketSizes: (n) => `Bij ${n} ${n === 1 ? "product" : "producten"} is de grootte van toen niet bekend.`,
    basketNoThen: "Er zijn nog te weinig oudere prijzen om met vroeger te vergelijken.",
    missing: (n) => `${n} zonder actuele prijs`,
    stores: "Per winkel",
    store: (r, here, elsewhere) => `${r.compared} dezelfde producten: ${here}, in jullie andere winkels gemiddeld ${elsewhere}`,
    storeFew: (r) => `pas ${r.known} van ${r.of} prijzen bekend, te weinig om te vergelijken`,
    up: "Het meest duurder geworden",
    down: "Het meest goedkoper geworden",
    less: "Minder in de verpakking",
    since: (d) => `sinds ${d}`,
    nothing: "Nog te weinig prijzen. De vergelijking groeit met elke prijs die jullie invullen of van een kassabon overnemen.",
    hint: "Alleen jullie eigen prijzen. Vergeleken per kg, liter of stuk als beide groottes bekend zijn, anders per verpakking.",
  },
};

export function priceTexts(hass) {
  return pickLang(TEXT, hass);
}

const lang = (hass) => String((hass && hass.language) || "de");
const euro = (hass, v) => new Intl.NumberFormat(lang(hass), { style: "currency", currency: "EUR" }).format(v);
const dayText = (hass, day) => new Date(`${day}T12:00:00`).toLocaleDateString(lang(hass) === "en" ? "en-GB" : lang(hass), { day: "numeric", month: "short", year: "numeric" });
const number = (hass, v) => new Intl.NumberFormat(lang(hass), { maximumFractionDigits: 1 }).format(v);

export function sizeText(hass, size) {
  if (size.unit === "pcs") return `${number(hass, size.amount)}×`;
  const big = size.amount >= 1000;
  return `${number(hass, big ? size.amount / 1000 : size.amount)} ${size.unit === "g" ? (big ? "kg" : "g") : big ? "l" : "ml"}`;
}

/** The value a point has in a comparison: per kg, litre or piece, else per pack. */
const valueAt = (p, basis) => (basis === "pack" ? p.price : p.unit_price);
const packText = (p) => [p.pieces > 1 ? `${p.pieces}×` : null, p.package].filter(Boolean).join(" ");

/** Where the marks of the curve are: x by the day, y by the price; the axis does not start at 0 (it is a line). */
export function chartLayout(points, basis, width = 320, height = 130) {
  const box = { left: 8, right: width - 8, top: 18, bottom: height - 22 };
  const days = points.map((p) => Date.parse(`${p.day}T12:00:00Z`));
  const values = points.map((p) => valueAt(p, basis));
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const span = days[days.length - 1] - days[0] || 1;
  const x = days.map((d) => box.left + ((d - days[0]) / span) * (box.right - box.left));
  const y = values.map((v) => (high === low ? (box.top + box.bottom) / 2 : box.bottom - ((v - low) / (high - low)) * (box.bottom - box.top)));
  // a price holds until the next one: a step, not a slope
  const line = x.map((px, i) => (i ? `H${px.toFixed(1)}V${y[i].toFixed(1)}` : `M${px.toFixed(1)} ${y[0].toFixed(1)}`)).join("");
  return { box, x, y, line, low, high };
}

export function installPrices(Dashboard, { el, DOMAIN }) {
  const proto = Dashboard.prototype;
  const svgEl = (name, attrs, text) => {
    const node = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const note = (text, role, cls = "note") => {
    const p = el("p", cls, text);
    if (role) p.dataset.role = role;
    return p;
  };
  const on = (page) => !page.feature || page.feature("prices");
  const priceText = (hass, value, basis) => `${euro(hass, value)}${priceTexts(hass).per[basis] || ""}`;
  const where = (hass, p) => [dayText(hass, p.day), p.store].filter(Boolean).join(", ");

  /** The curve with a line of text for the point last touched (at first the newest). */
  const chart = (hass, name, points, basis) => {
    const t = priceTexts(hass);
    const [width, height] = [320, 130];
    const { box, x, y, line, low, high } = chartLayout(points, basis, width, height);
    const wrap = el("figure", "pricechart");
    wrap.dataset.role = "price-chart";
    const svg = svgEl("svg", { viewBox: `0 0 ${width} ${height}`, role: "img" });
    svg.setAttribute("aria-label", t.chartLabel(name, t.chartTitle[basis], points.length, dayText(hass, points[0].day), dayText(hass, points[points.length - 1].day)));
    const grid = (at, value) => {
      svg.append(svgEl("line", { class: "grid", x1: box.left, x2: box.right, y1: at, y2: at }));
      svg.append(svgEl("text", { x: box.left, y: at - 5 }, euro(hass, value)));
    };
    if (high !== low) {
      grid(box.top, high);
      grid(box.bottom, low);
    } else grid(y[0], high);
    svg.append(svgEl("path", { class: "curve", d: line }));
    const cross = svgEl("line", { class: "cross", y1: box.top, y2: box.bottom });
    svg.append(cross);
    const dots = points.map((_, i) => svgEl("circle", { cx: x[i].toFixed(1), cy: y[i].toFixed(1), r: 4 }));
    svg.append(...dots);
    svg.append(svgEl("text", { x: box.left, y: height - 5 }, dayText(hass, points[0].day)));
    svg.append(svgEl("text", { x: box.right, y: height - 5, "text-anchor": "end" }, dayText(hass, points[points.length - 1].day)));
    const said = el("p", "sub pricepoint");
    said.dataset.role = "price-point";
    const choose = (i) => {
      const p = points[i];
      dots.forEach((d, n) => d.classList.toggle("on", n === i));
      cross.setAttribute("x1", x[i].toFixed(1));
      cross.setAttribute("x2", x[i].toFixed(1));
      said.textContent = [where(hass, p), packText(p), euro(hass, p.price), basis === "pack" ? null : priceText(hass, p.unit_price, basis)].filter(Boolean).join(" · ");
    };
    const near = (ev) => {
      const rect = svg.getBoundingClientRect();
      if (!rect.width) return;
      const at = ((ev.clientX - rect.left) / rect.width) * width;
      choose(x.reduce((best, px, i) => (Math.abs(px - at) <= Math.abs(x[best] - at) ? i : best), 0));
    };
    svg.addEventListener("pointermove", near);
    svg.addEventListener("pointerdown", near);
    choose(points.length - 1);
    wrap.append(el("figcaption", "", t.chartTitle[basis]), svg, said);
    return wrap;
  };

  const table = (hass, points) => {
    const t = priceTexts(hass);
    const box = el("details", "pricetable");
    box.dataset.role = "price-table";
    const grid = el("table");
    const head = el("tr");
    for (const col of t.cols) {
      const th = el("th", "", col);
      th.scope = "col";
      head.append(th);
    }
    grid.append(head);
    for (const p of [...points].reverse()) {
      const row = el("tr");
      const price = el("td", "", euro(hass, p.price));
      if (p.unit_price) price.append(el("span", "sub", priceText(hass, p.unit_price, p.per)));
      row.append(el("td", "", dayText(hass, p.day)), el("td", "", p.store || "–"), el("td", "", packText(p) || "–"), price);
      grid.append(row);
    }
    box.append(el("summary", "", t.all(points.length)), grid);
    return box;
  };

  /** "12 % cheaper than a year ago" and, as a second line, the two prices. */
  const changeTexts = (hass, c) => {
    const t = priceTexts(hass);
    const when = c.year ? t.aYear : t.onDay(dayText(hass, c.then.day));
    const head = c.percent < 0 ? t.cheaper(-c.percent, when) : c.percent > 0 ? t.dearer(c.percent, when) : t.same(when);
    const facts = [t.nowThen(priceText(hass, valueAt(c.now, c.basis), c.basis), priceText(hass, valueAt(c.then, c.basis), c.basis), where(hass, c.then)),
      c.store_differs ? t.otherStore : null, c.size_unknown ? t.sizeUnknown : null];
    return [head, facts.filter(Boolean).join(" · ")];
  };
  const smallerTexts = (hass, s) => {
    const t = priceTexts(hass);
    return [
      t.smaller(sizeText(hass, s.now), sizeText(hass, s.then), s.less),
      `${t.smallerPrice(euro(hass, s.now.price), euro(hass, s.then.price), s.percent)} · ${t.since(where(hass, s.now))}`,
    ];
  };

  /** For the product view: curve, table, then and now, smaller package, "Good price?". */
  proto.priceTrend = function priceTrend(name, trend) {
    if (!trend || !on(this)) return null;
    const hass = this._hass;
    const box = el("section", "pricetrend priceinfo");
    box.dataset.role = "price-trend";
    if (trend.points.length > 1) box.append(chart(hass, name, trend.points, trend.basis));
    for (const [data, texts, role] of [[trend.compare, changeTexts, "price-change"], [trend.smaller, smallerTexts, "price-smaller"]]) {
      if (!data) continue;
      const [head, facts] = texts(hass, data);
      const line = note(head, role, "pricechange");
      line.append(el("span", "sub", facts));
      box.append(line);
    }
    if (trend.points.length > 1) box.append(table(hass, trend.points));
    box.append(this.priceCheck(name));
    return box;
  };

  /** The verdict as [headline, facts]. */
  const verdict = (hass, r) => {
    const t = priceTexts(hass);
    const last = r.last ? t.last(euro(hass, r.last.price), [where(hass, r.last), packText(r.last)].filter(Boolean).join(", ")) : "";
    if (r.level === "unknown") return [t.unknown[r.reason] || t.unknown.few, last];
    return [t.level[r.level], [t.against(r.percent, priceText(hass, r.usual, r.basis)), r.level === "best" ? null : t.lowest(priceText(hass, r.low, r.basis), where(hass, r.lowest))].filter(Boolean).join(" · ")];
  };

  /** "Good price?": type the price (and the size when it is another one), the answer comes by itself. */
  proto.priceCheck = function priceCheck(content) {
    if (!on(this)) return null;
    const hass = this._hass;
    const t = priceTexts(hass);
    const box = el("details", "pricecheck priceinfo");
    box.dataset.role = "price-check";
    const field = (role, label, mode) => {
      const input = el("input");
      input.type = "text";
      input.inputMode = mode;
      input.maxLength = 40;
      input.placeholder = label;
      input.setAttribute("aria-label", label);
      input.dataset.f = role;
      return input;
    };
    const price = field("price-check-price", t.checkPrice, "decimal");
    const size = field("price-check-size", t.checkSize, "text");
    const out = el("p", "pricechange");
    out.dataset.role = "price-verdict";
    out.setAttribute("role", "status");
    let asked = 0;
    let timer = null;
    const ask = async () => {
      const value = parsePrice(price.value);
      const mine = (asked += 1);
      if (!value) {
        out.replaceChildren();
        return;
      }
      try {
        const res = await hass.callWS({ type: `${DOMAIN}/price_check`, content, price: value, ...(size.value.trim() ? { package: size.value.trim() } : {}) });
        if (mine !== asked) return; // typed on meanwhile
        const [head, facts] = verdict(hass, res);
        out.replaceChildren(head, el("span", "sub", facts));
        out.dataset.level = res.level;
      } catch {
        if (mine === asked) out.replaceChildren(t.failed);
      }
    };
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(ask, 300);
    };
    price.addEventListener("input", soon);
    size.addEventListener("input", soon);
    // Enter answers instead of sending the dialog
    for (const input of [price, size]) {
      input.addEventListener("keydown", (ev) => {
        if (ev.key !== "Enter") return;
        ev.preventDefault();
        clearTimeout(timer);
        ask();
      });
    }
    box.addEventListener("toggle", async () => {
      if (!box.open || box.dataset.ready) return;
      box.dataset.ready = "1";
      try {
        const res = await hass.callWS({ type: `${DOMAIN}/price_check`, content });
        if (res.size && !size.value) size.value = sizeText(hass, res.size).replace("×", " pcs");
        if (!res.known) out.replaceChildren(t.unknown.none);
      } catch {
        // the size stays empty, asking works all the same
      }
    });
    const row = el("div", "pricecheckrow");
    row.append(price, size);
    box.append(el("summary", "", t.check), el("p", "hint", t.checkHint), row, out);
    return box;
  };

  /** Behind an offer: "👍 good price", the facts as its title. */
  proto.priceRating = function priceRating(offer) {
    const r = offer && offer.rating;
    if (!r || r.level === "unknown" || !on(this)) return null;
    const [head, facts] = verdict(this._hass, r);
    const badge = el("span", "pricerating priceinfo", head);
    badge.dataset.role = "offer-rating";
    badge.title = facts;
    return badge;
  };

  // ----- statistics -----

  proto.loadPriceOverview = async function loadPriceOverview() {
    const hass = this._hass;
    if (!hass || !hass.callWS || !on(this)) return;
    try {
      this._priceOverview = await hass.callWS({ type: `${DOMAIN}/price_overview` });
    } catch {
      this._priceOverview = null;
    }
    this._sig = "";
    this._update();
  };

  proto.priceBox = function priceBox(data = this._priceOverview) {
    if (!data || !data.known || !on(this)) return null;
    const hass = this._hass;
    const t = priceTexts(hass);
    const box = el("section", "stat pricebox priceinfo");
    box.dataset.role = "price-overview";
    box.append(el("h3", "", t.boxTitle));
    const list = (title, items, texts, role) => {
      if (!items || !items.length) return;
      const ul = el("ul", "pricelist");
      ul.dataset.role = role;
      for (const item of items) {
        const [head, facts] = texts(hass, item);
        const li = el("li");
        const name = el("button", "link name", item.name);
        name.type = "button";
        name.addEventListener("click", () => this.openProduct(item.name));
        li.append(name, el("span", "", head), el("span", "sub", facts));
        ul.append(li);
      }
      box.append(el("h4", "", title), ul);
    };
    const b = data.basket;
    if (b) {
      box.append(el("h4", "", t.basket), note(t.basketNow(euro(hass, b.total), b.priced), "price-basket", ""));
      const e = b.earlier;
      if (e) {
        box.append(note(t.basketThen(e.count, euro(hass, e.now), euro(hass, e.then), t.months(e.months), e.percent), "price-basket-then", ""));
        if (e.size_unknown) box.append(note(t.basketSizes(e.size_unknown)));
      } else box.append(note(t.basketNoThen));
      if (b.missing.length) {
        const names = el("details", "note");
        names.dataset.role = "price-missing";
        names.append(el("summary", "", t.missing(b.missing.length)), el("p", "hint", b.missing.join(", ")));
        box.append(names);
      }
      if (b.stores.length > 1) {
        const ul = el("ul", "pricelist");
        ul.dataset.role = "price-stores";
        for (const r of b.stores) {
          const li = el("li");
          li.append(el("span", "name", r.store));
          if (r.compared) li.append(el("span", "", `${r.percent > 0 ? "+" : r.percent < 0 ? "−" : "±"}${Math.abs(r.percent)} %`));
          li.append(el("span", "sub", r.compared ? t.store(r, euro(hass, r.here), euro(hass, r.elsewhere)) : t.storeFew(r)));
          ul.append(li);
        }
        box.append(el("h4", "", t.stores), ul);
      }
    }
    list(t.up, data.up, changeTexts, "price-up");
    list(t.down, data.down, changeTexts, "price-down");
    list(t.less, data.smaller, smallerTexts, "price-less");
    box.append(note(b || data.up.length || data.down.length || data.smaller.length ? t.hint : t.nothing));
    return box;
  };
}
