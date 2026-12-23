/**
 * Larder dashboard (7.15, Block 100): weights and fill level.
 *
 * #428 the three weights of a pack or container – empty weight, weight with the content and the content: two are
 * entered, the third is calculated (marked *calculated*). #404 what is left of an opened pack (¾, ½, ¼, an amount or
 * weighed) and the minimum by amount in the product view, #406 a scale (any weight sensor) for a pack or container,
 * #405 own spoon and piece weights of a product. `installWeights` attaches the methods.
 */

const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    title: "⚖ Gewicht & Füllstand",
    button: "⚖ Gewicht",
    fillTitle: "Wie viel ist noch drin?",
    fillHint: "Ein Antippen reicht – oder den Rest in Gramm eintragen oder die angebrochene Packung wiegen.",
    shares: { 100: "voll", 75: "¾", 50: "½", 25: "¼" },
    left: "Rest (g / ml)",
    weighed: "Jetzt gewogen, mit Packung (g)",
    weighedBox: "Jetzt gewogen, mit Dose (g)",
    content: "Inhalt jetzt (g / ml)",
    weightsTitle: "Gewichte",
    weightsHint: "Zwei von drei Werten reichen, der dritte wird berechnet. Das Leergewicht merkt sich Larder für die nächste Packung (bei Dosen für diese Dose).",
    tare: "Leergewicht (Packung, Dose)",
    gross: "Gewicht mit Inhalt",
    net: "Inhalt einer vollen Packung",
    source: { entered: "eingegeben", calculated: "berechnet", remembered: "gemerkt", package: "Packungsangabe", own: "eigene Angabe", amount: "aktuelle Menge", packs: "aus den Packungen", start: "Anfangsmenge" },
    estimate: "1 ml zählt als 1 g – ein Schätzwert.",
    now: (left, fill) => `Noch ≈ ${left}${fill !== undefined ? ` (${fill} %)` : ""}`,
    scale: "Waage",
    scaleNone: "– keine –",
    scaleHint: "Ein Sensor mit Gewicht (z. B. eine ESPHome-Wägezelle): der Füllstand folgt ihm (Gewicht − Leergewicht).",
    minAmount: "Mindestmenge (g / ml)",
    minAmountHint: "Darunter kommt das Produkt auf die Einkaufsliste – zusätzlich zum Mindestbestand in Packungen.",
    conversions: "Löffel und Stück in Gramm",
    conversionsHint: "Für „Gekocht“: was bei diesem Produkt 1 EL, 1 TL, 1 Tasse oder 1 Stück wiegt. Leer = Larders Tabelle.",
    units: { tbsp: "1 EL", tsp: "1 TL", cup: "1 Tasse", pcs: "1 Stück" },
    save: "Speichern",
    cancel: "Abbrechen",
    saved: (left, fill) => (left !== undefined ? `Gespeichert – noch ≈ ${left}${fill !== undefined ? ` (${fill} %)` : ""}` : "Gespeichert"),
    usedUp: "Aufgebraucht – die Packung ist ausgebucht.",
    failed: "Speichern hat nicht geklappt.",
    nothing: "Nichts geändert.",
    sizeAsk: "Wie groß die volle Packung ist, weiß Larder hier noch nicht. Trag es unten ein – oder:",
    sizeFull: (v) => `Sie ist noch voll (${v})`,
    restAsk: (v, size) => `Die volle Packung hat ${size}. Sind ${v} der Rest in dieser Packung?`,
    restYes: "Ja, das ist der Rest",
    restNo: (v) => `Nein, voll sind es ${v}`,
  },
  en: {
    title: "⚖ Weight & fill level",
    button: "⚖ Weight",
    fillTitle: "How much is left?",
    fillHint: "One tap is enough – or enter what is left in grams or weigh the opened pack.",
    shares: { 100: "full", 75: "¾", 50: "½", 25: "¼" },
    left: "Left (g / ml)",
    weighed: "Weighed now, with the pack (g)",
    weighedBox: "Weighed now, with the container (g)",
    content: "Content now (g / ml)",
    weightsTitle: "Weights",
    weightsHint: "Two of three values are enough, the third is calculated. Larder remembers the empty weight for the next pack (for containers: for this container).",
    tare: "Empty weight (pack, container)",
    gross: "Weight with content",
    net: "Content of a full pack",
    source: { entered: "entered", calculated: "calculated", remembered: "remembered", package: "package size", own: "own value", amount: "current amount", packs: "from the packs", start: "starting amount" },
    estimate: "1 ml counts as 1 g – an estimate.",
    now: (left, fill) => `About ${left} left${fill !== undefined ? ` (${fill} %)` : ""}`,
    scale: "Scale",
    scaleNone: "– none –",
    scaleHint: "A sensor with a weight (e.g. an ESPHome load cell): the fill level follows it (weight − empty weight).",
    minAmount: "Minimum amount (g / ml)",
    minAmountHint: "Below it the product goes onto the shopping list – next to the minimum stock in packs.",
    conversions: "Spoons and pieces in grams",
    conversionsHint: "For “Cooked”: what 1 tbsp, 1 tsp, 1 cup or 1 piece of this product weighs. Empty = Larder's table.",
    units: { tbsp: "1 tbsp", tsp: "1 tsp", cup: "1 cup", pcs: "1 piece" },
    save: "Save",
    cancel: "Cancel",
    saved: (left, fill) => (left !== undefined ? `Saved – about ${left} left${fill !== undefined ? ` (${fill} %)` : ""}` : "Saved"),
    usedUp: "Used up – the pack is booked out.",
    failed: "Saving did not work.",
    nothing: "Nothing changed.",
    sizeAsk: "Larder does not know the size of the full pack yet. Enter it below – or:",
    sizeFull: (v) => `It is still full (${v})`,
    restAsk: (v, size) => `The full pack has ${size}. Is ${v} what is left in this pack?`,
    restYes: "Yes, that is what is left",
    restNo: (v) => `No, a full pack has ${v}`,
  },
  fr: {
    title: "⚖ Poids et niveau",
    button: "⚖ Poids",
    fillTitle: "Combien en reste-t-il ?",
    fillHint: "Un appui suffit – ou indiquez le reste en grammes ou pesez le paquet entamé.",
    shares: { 100: "plein", 75: "¾", 50: "½", 25: "¼" },
    left: "Reste (g / ml)",
    weighed: "Pesé maintenant, avec le paquet (g)",
    weighedBox: "Pesé maintenant, avec la boîte (g)",
    content: "Contenu actuel (g / ml)",
    weightsTitle: "Poids",
    weightsHint: "Deux valeurs sur trois suffisent, la troisième est calculée. Larder retient le poids à vide pour le prochain paquet (pour les boîtes : pour cette boîte).",
    tare: "Poids à vide (paquet, boîte)",
    gross: "Poids avec contenu",
    net: "Contenu d'un paquet plein",
    source: { entered: "saisi", calculated: "calculé", remembered: "retenu", package: "indication du paquet", own: "valeur propre", amount: "quantité actuelle", packs: "d'après les paquets", start: "quantité de départ" },
    estimate: "1 ml compte comme 1 g – une estimation.",
    now: (left, fill) => `Il reste environ ${left}${fill !== undefined ? ` (${fill} %)` : ""}`,
    scale: "Balance",
    scaleNone: "– aucune –",
    scaleHint: "Un capteur de poids (p. ex. une cellule de charge ESPHome) : le niveau le suit (poids − poids à vide).",
    minAmount: "Quantité minimale (g / ml)",
    minAmountHint: "En dessous, le produit va sur la liste de courses – en plus du stock minimum en paquets.",
    conversions: "Cuillères et pièces en grammes",
    conversionsHint: "Pour « Cuisiné » : ce que pèsent 1 c. à s., 1 c. à c., 1 tasse ou 1 pièce de ce produit. Vide = tableau de Larder.",
    units: { tbsp: "1 c. à s.", tsp: "1 c. à c.", cup: "1 tasse", pcs: "1 pièce" },
    save: "Enregistrer",
    cancel: "Annuler",
    saved: (left, fill) => (left !== undefined ? `Enregistré – il reste environ ${left}${fill !== undefined ? ` (${fill} %)` : ""}` : "Enregistré"),
    usedUp: "Terminé – le paquet est sorti du stock.",
    failed: "L'enregistrement a échoué.",
    nothing: "Rien n'a changé.",
    sizeAsk: "Larder ne connaît pas encore la taille du paquet plein. Indique-la plus bas – ou :",
    sizeFull: (v) => `Il est encore plein (${v})`,
    restAsk: (v, size) => `Le paquet plein contient ${size}. Est-ce que ${v} est le reste de ce paquet ?`,
    restYes: "Oui, c'est le reste",
    restNo: (v) => `Non, plein, il contient ${v}`,
  },
  nl: {
    title: "⚖ Gewicht en vulniveau",
    button: "⚖ Gewicht",
    fillTitle: "Hoeveel zit er nog in?",
    fillHint: "Eén tik is genoeg – of vul de rest in gram in of weeg de aangebroken verpakking.",
    shares: { 100: "vol", 75: "¾", 50: "½", 25: "¼" },
    left: "Rest (g / ml)",
    weighed: "Nu gewogen, met verpakking (g)",
    weighedBox: "Nu gewogen, met bak (g)",
    content: "Inhoud nu (g / ml)",
    weightsTitle: "Gewichten",
    weightsHint: "Twee van de drie waarden zijn genoeg, de derde wordt berekend. Larder onthoudt het leeggewicht voor de volgende verpakking (bij bakken: voor deze bak).",
    tare: "Leeggewicht (verpakking, bak)",
    gross: "Gewicht met inhoud",
    net: "Inhoud van een volle verpakking",
    source: { entered: "ingevuld", calculated: "berekend", remembered: "onthouden", package: "verpakkingsgrootte", own: "eigen waarde", amount: "huidige hoeveelheid", packs: "uit de verpakkingen", start: "beginhoeveelheid" },
    estimate: "1 ml telt als 1 g – een schatting.",
    now: (left, fill) => `Nog ongeveer ${left}${fill !== undefined ? ` (${fill} %)` : ""}`,
    scale: "Weegschaal",
    scaleNone: "– geen –",
    scaleHint: "Een sensor met gewicht (bijv. een ESPHome-weegcel): het vulniveau volgt hem (gewicht − leeggewicht).",
    minAmount: "Minimale hoeveelheid (g / ml)",
    minAmountHint: "Daaronder komt het product op de boodschappenlijst – naast de minimale voorraad in verpakkingen.",
    conversions: "Lepels en stuks in gram",
    conversionsHint: "Voor „Gekookt”: wat 1 el, 1 tl, 1 kopje of 1 stuk van dit product weegt. Leeg = tabel van Larder.",
    units: { tbsp: "1 el", tsp: "1 tl", cup: "1 kopje", pcs: "1 stuk" },
    save: "Opslaan",
    cancel: "Annuleren",
    saved: (left, fill) => (left !== undefined ? `Opgeslagen – nog ongeveer ${left}${fill !== undefined ? ` (${fill} %)` : ""}` : "Opgeslagen"),
    usedUp: "Op – de verpakking is uitgeboekt.",
    failed: "Opslaan is mislukt.",
    nothing: "Niets veranderd.",
    sizeAsk: "Larder weet nog niet hoe groot de volle verpakking is. Vul het hieronder in – of:",
    sizeFull: (v) => `Hij is nog vol (${v})`,
    restAsk: (v, size) => `De volle verpakking bevat ${size}. Is ${v} de rest in deze verpakking?`,
    restYes: "Ja, dat is de rest",
    restNo: (v) => `Nee, vol is het ${v}`,
  },
};

export function weightTexts(hass) {
  return pickLang(TEXT, hass);
}

/** "1,6 kg" / "600 g" – the language decides the decimal sign. */
export function grams(value, hass, unit = "g") {
  const comma = /^(de|fr|nl)/.test(String((hass && hass.language) || "").toLowerCase());
  let amount = Number(value);
  let shown = unit;
  if (amount >= 1000) {
    amount = Math.round(amount / 100) / 10;
    shown = unit === "ml" ? "l" : "kg";
  } else amount = Math.round(amount * 10) / 10;
  const text = String(amount);
  return `${comma ? text.replace(".", ",") : text} ${shown}`;
}

export function installWeights(Dashboard, { el, DOMAIN }) {
  const proto = Dashboard.prototype;
  const button = (cls, text, onClick) => {
    const b = el("button", cls, text);
    b.type = "button";
    if (onClick) b.addEventListener("click", onClick);
    return b;
  };
  const numberInput = (role, value, placeholder = "–") => {
    const input = el("input");
    input.type = "number";
    input.min = "0";
    input.step = "any";
    input.inputMode = "decimal";
    input.dataset.role = role;
    input.placeholder = placeholder;
    input.value = value === undefined || value === null ? "" : String(value);
    return input;
  };
  const num = (input) => {
    const value = parseFloat(String(input.value).replace(",", "."));
    return Number.isFinite(value) && value >= 0 ? value : null;
  };

  /** The dialog of one pack or container (from its card or the code dialog). */
  proto.openWeightDialog = async function openWeightDialog(deviceId) {
    const hass = this._hass;
    const t = weightTexts(hass);
    let info;
    try {
      info = await hass.callWS({ type: `${DOMAIN}/pack_weight_info`, device_id: deviceId });
    } catch {
      this.showNotice(t.failed);
      return;
    }
    const box = info.kind === "container" || info.kind === "bag";
    const measured = box || (info.weights_source && info.weights_source.net === "amount");
    const parts = [el("h2", "", t.title), el("p", "nfcitem", info.product)];
    if (info.left_grams !== undefined) {
      const now = el("p", "lead", t.now(grams(info.left_grams, hass), info.fill_level));
      now.dataset.role = "weight-now";
      parts.push(now);
    }
    // what is left: a share, an amount or weighed
    const left = numberInput("weight-left", measured ? info.left_grams : undefined);
    const weighed = numberInput("weight-weighed", undefined);
    let fill = null;
    if (!box) {
      parts.push(el("h3", "", t.fillTitle));
      const shares = el("div", "chips weightshares");
      shares.setAttribute("role", "group");
      shares.setAttribute("aria-label", t.fillTitle);
      for (const share of [100, 75, 50, 25]) {
        const chip = button("chip", t.shares[share], () => {
          fill = share;
          for (const other of shares.querySelectorAll("button")) other.setAttribute("aria-pressed", String(other === chip));
          const whole = info.full_net_grams || info.net_grams;
          if (whole) left.value = String(Math.round((whole * share) / 10) / 10);
        });
        chip.dataset.share = String(share);
        chip.setAttribute("aria-pressed", "false");
        shares.append(chip);
      }
      left.addEventListener("input", () => (fill = null));
      parts.push(shares, el("p", "hint", t.fillHint));
    }
    const leftWrap = el("label", "stockmin", box ? t.content : t.left);
    leftWrap.append(left);
    const weighedWrap = el("label", "stockmin", box ? t.weighedBox : t.weighed);
    weighedWrap.append(weighed);
    parts.push(leftWrap, weighedWrap);
    // the three weights
    parts.push(el("h3", "", t.weightsTitle), el("p", "hint", t.weightsHint));
    // 7.23.1: a pack counted in g / ml – these are the weights of the full pack, not of what is in it now
    const fullPack = !box && measured;
    const src = fullPack ? { tare: (info.weights_source || {}).tare, ...(info.full_source || {}) } : info.weights_source || {};
    const known = fullPack ? { tare: info.tare_grams, gross: info.full_gross_grams, net: info.full_net_grams } : { tare: info.tare_grams, gross: info.gross_grams, net: info.net_grams };
    const fields = {};
    for (const key of box ? ["tare"] : ["tare", "gross", "net"]) {
      const entered = src[key] === "entered" || (key === "tare" && box && src.tare === "remembered");
      const input = numberInput(`weight-${key}`, entered ? known[key] : undefined, known[key] !== undefined ? String(known[key]) : "–");
      const wrap = el("label", "stockmin weightfield", t[key]);
      wrap.append(input);
      if (src[key] && !entered) {
        const tag = el("span", "sub", t.source[src[key]] || src[key]);
        tag.dataset.role = `weight-source-${key}`;
        wrap.append(tag);
      }
      fields[key] = { input, entered, start: input.value };
      parts.push(wrap);
    }
    if (fullPack && !info.full_net_grams) {
      // 7.23.2: packs from before 7.23.1 – asked once, then known
      const ask = el("p", "hint", `${t.sizeAsk} `);
      ask.dataset.role = "weight-size-ask";
      const full = button("link", t.sizeFull(grams(info.net_grams, hass)), () => {
        fields.net.input.value = String(info.net_grams);
        ask.remove();
      });
      full.dataset.role = "weight-size-full";
      ask.append(full);
      parts.push(ask);
    }
    if (info.weights_estimate) parts.push(el("p", "hint", t.estimate));
    // a scale
    const scale = el("select");
    scale.dataset.role = "weight-sensor";
    const none = el("option", "", t.scaleNone);
    none.value = "";
    scale.append(none);
    for (const s of info.sensors || []) {
      const o = el("option", "", s.grams !== null && s.grams !== undefined ? `${s.name} (${grams(s.grams, hass)})` : s.name);
      o.value = s.entity_id;
      scale.append(o);
    }
    scale.value = info.sensor || "";
    const scaleWrap = el("label", "stockmin", t.scale);
    scaleWrap.append(scale);
    parts.push(scaleWrap, el("p", "hint", t.scaleHint));
    // minimum by amount (packs)
    let min = null;
    if (!box) {
      min = numberInput("weight-min-amount", info.min_amount);
      const minWrap = el("label", "stockmin", t.minAmount);
      minWrap.append(min);
      parts.push(minWrap, el("p", "hint", t.minAmountHint));
    }
    const error = el("div", "error");
    error.setAttribute("role", "alert");
    const submit = button("submit", t.save);
    submit.type = "submit";
    parts.push(error, el("div", "buttons"));
    parts[parts.length - 1].append(button("cancel", t.cancel, () => this._closeDialog()), submit);
    this._form.replaceChildren(...parts);
    let answered = null;
    this._form.oninput = () => (answered = null); // another value, another question
    const likelyRest = (msg) => {
      if (box || info.opened || !info.size_grams || ["left", "weighed", "fill"].some((k) => k in msg)) return null;
      const tare = msg.tare ?? info.tare_grams;
      const net = msg.net ?? (msg.gross !== undefined && tare !== undefined ? Math.round((msg.gross - tare) * 10) / 10 : null);
      return net !== null && net > 0 && net < info.size_grams * 0.9 ? net : null;
    };
    this._submit = async () => {
      const msg = { type: `${DOMAIN}/pack_weight`, device_id: deviceId };
      const clear = [];
      for (const [key, f] of Object.entries(fields)) {
        if (f.input.value === f.start) continue;
        const value = num(f.input);
        if (value === null) {
          if (f.entered) clear.push(key);
        } else msg[key] = value;
      }
      if (clear.length) msg.clear = clear;
      if (fullPack && ["gross", "net"].some((key) => key in msg || clear.includes(key))) msg.full = true;
      if (weighed.value !== "" && num(weighed) !== null) msg.weighed = num(weighed);
      else if (fill !== null && !info.net_grams) msg.fill = fill;
      else if (left.value !== "" && num(left) !== null && String(num(left)) !== String(measured ? info.left_grams : "")) msg.left = num(left);
      if (scale.value !== (info.sensor || "")) msg.sensor = scale.value;
      const minValue = min ? num(min) : null;
      const minChanged = min && String(min.value) !== String(info.min_amount ?? "");
      if (Object.keys(msg).length === 2 && !minChanged) {
        this._closeDialog();
        this.showNotice(t.nothing);
        return;
      }
      // 7.23.1: a closed pack with far less than its size – is that what is left?
      const rest = likelyRest(msg);
      if (rest !== null && !answered) {
        const yes = button("submit", t.restYes, () => {
          answered = "rest";
          this._submit();
        });
        yes.dataset.role = "weight-rest-yes";
        const no = button("", t.restNo(grams(rest, hass)), () => {
          answered = "full";
          this._submit();
        });
        no.dataset.role = "weight-rest-no";
        const row = el("div", "buttons");
        row.append(no, yes);
        error.replaceChildren(el("p", "", t.restAsk(grams(rest, hass), grams(info.size_grams, hass))), row);
        return;
      }
      if (rest !== null && answered === "rest") {
        delete msg.net;
        delete msg.gross;
        delete msg.full;
        msg.left = rest;
      }
      submit.disabled = true;
      error.textContent = "";
      try {
        let res = null;
        if (Object.keys(msg).length > 2) res = await hass.callWS(msg);
        if (minChanged) await hass.callWS({ type: `${DOMAIN}/min_amount`, content: info.product, amount: minValue || 0 });
        this._closeDialog();
        if (res && res.used_up) this.showNotice(t.usedUp);
        else this.showNotice(t.saved(res && res.left_grams !== undefined ? grams(res.left_grams, hass) : undefined, res ? res.fill_level : undefined));
        if (this._view === "stock" && this.loadStock) this.loadStock();
      } catch (err) {
        error.textContent = (err && err.message) || t.failed;
      } finally {
        submit.disabled = false;
      }
    };
    this._overlay.hidden = false;
  };

  proto._weightLabel = function _weightLabel() {
    return weightTexts(this._hass).button;
  };

  /** Product view: own spoon / piece weights for cooking (#405). */
  proto._conversionSettings = function _conversionSettings(p, onChanged) {
    const hass = this._hass;
    const t = weightTexts(hass);
    const own = p.conversions || {};
    const row = el("div", "ownstorage weightconversions");
    row.dataset.role = "conversions";
    row.append(el("span", "", t.conversions));
    for (const unit of ["tbsp", "tsp", "cup", "pcs"]) {
      const input = numberInput(`conversion-${unit}`, own[unit]);
      input.addEventListener("change", async () => {
        try {
          await hass.callWS({ type: `${DOMAIN}/conversion_set`, content: p.name, unit, grams: num(input) || 0 });
          onChanged();
        } catch {
          this.showNotice(t.failed);
        }
      });
      const label = el("label", "stockmin", `${t.units[unit]} (g)`);
      label.append(input);
      row.append(label);
    }
    return [row, el("p", "hint", t.conversionsHint)];
  };

  /** Product view: minimum by amount (#404). */
  proto._minAmountSetting = function _minAmountSetting(p, onChanged) {
    const hass = this._hass;
    const t = weightTexts(hass);
    const input = numberInput("min-amount", p.min_amount);
    input.addEventListener("change", async () => {
      try {
        await hass.callWS({ type: `${DOMAIN}/min_amount`, content: p.name, amount: num(input) || 0, ...(p.size && ["g", "ml"].includes(p.size.unit) ? { unit: p.size.unit } : {}) });
        onChanged();
      } catch {
        this.showNotice(t.failed);
      }
    });
    const wrap = el("label", "stockmin minamount", t.minAmount);
    wrap.append(input);
    return [wrap, el("p", "hint", t.minAmountHint)];
  };
}
