/**
 * Larder dashboard (7.39.1): move a part – some g / ml out of a pack or container into a container. Reached from
 * "Into a container"; packs keep the way they had (a whole pack), and get "only a part" next to it when Larder knows how
 * much is in them.
 */
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    title: "In Dose umfüllen", part: "⚖️ Nur eine Teilmenge …", there: (n) => `Da sind ${n}.`, amount: (u) => `Menge (${u})`, into: "In welche Dose?", empty: "leer", holds: (n) => `${n} drin`,
    hint: "Die Gesamtmenge bleibt gleich, es zählt nicht als Verbrauch. Zur Wahl stehen leere Dosen und Dosen mit demselben Produkt.",
    none: "Es gibt gerade keine leere Dose und keine mit diesem Produkt.", add: "＋ Neue Dose anlegen", cancel: "Abbrechen", submit: "Umfüllen",
    need: "Bitte eine Menge eingeben.", tooMuch: (n) => `So viel ist nicht da – höchstens ${n}.`, done: (n, name) => `${n} umgefüllt in ${name}.`, failed: "Umfüllen fehlgeschlagen.",
  },
  en: {
    title: "Move into a container", part: "⚖️ Only a part …", there: (n) => `There are ${n}.`, amount: (u) => `Amount (${u})`, into: "Into which container?", empty: "empty", holds: (n) => `holds ${n}`,
    hint: "The total stays the same, it does not count as consumption. Empty containers and those with the same product are offered.",
    none: "There is no empty container right now and none with this product.", add: "＋ New container", cancel: "Cancel", submit: "Move",
    need: "Please enter an amount.", tooMuch: (n) => `There is not that much – at most ${n}.`, done: (n, name) => `${n} moved into ${name}.`, failed: "Moving failed.",
  },
  fr: {
    title: "Transvaser dans une boîte", part: "⚖️ Seulement une partie …", there: (n) => `Il y a ${n}.`, amount: (u) => `Quantité (${u})`, into: "Dans quelle boîte ?", empty: "vide", holds: (n) => `contient ${n}`,
    hint: "La quantité totale reste la même, cela ne compte pas comme consommation. Sont proposées les boîtes vides et celles contenant le même produit.",
    none: "Aucune boîte vide pour le moment, ni avec ce produit.", add: "＋ Nouvelle boîte", cancel: "Annuler", submit: "Transvaser",
    need: "Veuillez saisir une quantité.", tooMuch: (n) => `Il n'y en a pas autant – au plus ${n}.`, done: (n, name) => `${n} transvasés dans ${name}.`, failed: "Le transvasement a échoué.",
  },
  nl: {
    title: "Overdoen in een doos", part: "⚖️ Alleen een deel …", there: (n) => `Er is ${n}.`, amount: (u) => `Hoeveelheid (${u})`, into: "In welke doos?", empty: "leeg", holds: (n) => `${n} erin`,
    hint: "De totale hoeveelheid blijft gelijk, het telt niet als verbruik. Je kunt kiezen uit lege dozen en dozen met hetzelfde product.",
    none: "Er is nu geen lege doos en geen doos met dit product.", add: "＋ Nieuwe doos", cancel: "Annuleren", submit: "Overdoen",
    need: "Vul een hoeveelheid in.", tooMuch: (n) => `Zoveel is er niet – hoogstens ${n}.`, done: (n, name) => `${n} overgedaan in ${name}.`, failed: "Overdoen mislukt.",
  },
};

export function portionTexts(hass) {
  return pickLang(TEXT, hass);
}

/** "12,5" → 12.5 (one decimal, as Larder books); null when it is no amount. */
export function parseAmount(text) {
  const v = String(text || "").trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(v)) return null;
  const n = Math.round(Number(v) * 10) / 10;
  return n > 0 ? n : null;
}

export function installPortion(Dashboard, { el, DOMAIN, isAdmin }) {
  const proto = Dashboard.prototype;
  const button = (cls, label, run, role) => {
    const b = el("button", cls, label);
    b.type = "button";
    if (role) b.dataset.role = role;
    if (run) b.addEventListener("click", run);
    return b;
  };
  const shown = (hass, n, unit) => `${new Intl.NumberFormat(String((hass && hass.language) || "en"), { maximumFractionDigits: 1 }).format(n)} ${unit}`;

  /** How much is there and where it may go; null when Larder does not know the amount. */
  const ask = async (dash, deviceId) => {
    try {
      const info = await dash._hass.callWS({ type: `${DOMAIN}/transfer_info`, device_id: deviceId });
      return info && info.amount > 0 && Array.isArray(info.targets) ? info : null;
    } catch {
      return null;
    }
  };

  /** In the dialog for a whole pack: "Only a part …", as soon as it is known that this works. */
  proto.offerPortion = async function offerPortion(deviceId) {
    const heading = this._form.querySelector("h2");
    const info = await ask(this, deviceId);
    if (!info || !heading || !heading.isConnected || this._overlay.hidden) return;
    if (info.counted) {
      this._drawPortion(deviceId, info); // counted in g / ml: there is no "one pack less"
      return;
    }
    heading.after(button("outline", portionTexts(this._hass).part, () => this._drawPortion(deviceId, info), "transfer-part"));
  };

  /** From a container or bag: always an amount. */
  proto.openPortionDialog = async function openPortionDialog(deviceId) {
    const info = await ask(this, deviceId);
    if (info) this._drawPortion(deviceId, info);
    else this.showNotice(portionTexts(this._hass).failed);
  };

  proto._drawPortion = function _drawPortion(deviceId, info) {
    const hass = this._hass;
    const t = portionTexts(hass);
    const error = el("div", "error");
    error.setAttribute("role", "alert");
    const amount = el("input");
    amount.type = "text";
    amount.inputMode = "decimal";
    amount.dataset.f = "transfer-amount";
    const amountField = el("label", "", t.amount(info.unit));
    amountField.append(amount);

    const wanted = () => {
      const n = parseAmount(amount.value);
      error.textContent = n === null ? t.need : n > info.amount ? t.tooMuch(shown(hass, info.amount, info.unit)) : "";
      return error.textContent ? null : n;
    };
    const move = async (target, name, n) => {
      const res = await hass.callWS({ type: `${DOMAIN}/transfer_amount`, device_id: deviceId, target, amount: n });
      this._closeDialog();
      if (res && res.source && res.source.emptied) this._closeDetail();
      this.showNotice(t.done(shown(hass, (res && res.amount) || n, info.unit), name || ""), this.undoAction ? this.undoAction({ deviceId: target }) : null);
    };

    const target = el("select");
    target.dataset.f = "transfer-target";
    for (const d of info.targets) {
      const o = el("option", "", [d.name, d.area, d.compartment, d.held ? t.holds(shown(hass, d.held, info.unit)) : t.empty].filter(Boolean).join(" · "));
      o.value = d.device_id;
      target.append(o);
    }
    const into = el("label", "", t.into);
    into.append(target);

    const add = isAdmin(hass)
      ? button("", t.add, () => {
          const n = wanted();
          if (n === null) return;
          this._closeDialog();
          this._classic.openAddDialog("", {
            onCreated: async (id) => {
              const row = this._rows().find((r) => r.id === id);
              try {
                await move(id, row ? row.name : "", n);
              } catch (err) {
                this.showNotice((err && err.message) || t.failed);
              }
            },
          });
        }, "transfer-new")
      : null;
    const submit = el("button", "submit", t.submit);
    submit.type = "submit";
    submit.disabled = !info.targets.length;
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.cancel, () => this._closeDialog()), submit);
    this._form.replaceChildren(
      el("h2", "", t.title), el("p", "nfcitem", info.product), el("p", "hint", t.there(shown(hass, info.amount, info.unit))), amountField,
      ...(info.targets.length ? [into] : [el("p", "hint", t.none)]), ...(add ? [add] : []), el("p", "hint", t.hint), error, buttons,
    );
    this._submit = async () => {
      const n = wanted();
      const chosen = info.targets.find((d) => d.device_id === target.value);
      if (n === null || !chosen) return;
      submit.disabled = true;
      try {
        await move(chosen.device_id, chosen.name, n);
      } catch (err) {
        error.textContent = (err && err.message) || t.failed;
      } finally {
        submit.disabled = false;
      }
    };
    this._overlay.hidden = false;
    amount.focus();
  };
}
