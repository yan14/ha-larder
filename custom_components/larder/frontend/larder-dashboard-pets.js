/**
 * Larder dashboard (7.24, #103): pet supplies as a side of their own (🐾), next to household and pharmacy.
 * A pet product is a household item; its name or what the household said about it decides (the backend sends both
 * with the settings while the feature "pets" is on). `installPets` attaches the methods to the dashboard class.
 */

const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);
const { norm } = await import(`./larder-tools.js${new URL(import.meta.url).search}`); // 7.27

const TEXT = {
  de: {
    add: "Für Haustiere",
    addHint: "Futter, Streu und Leckerlis – mit Verbrauch und Vorhersage",
    toggle: "🐾 Für Haustiere",
    failed: "Das konnte nicht gespeichert werden.",
    statsNone: "Noch nichts verbraucht. Sobald Futter oder Streu entnommen wird, stehen hier Verbrauch und Kosten pro Monat.",
  },
  en: {
    add: "For pets",
    addHint: "Food, litter and treats – with consumption and forecast",
    toggle: "🐾 For pets",
    failed: "That could not be saved.",
    statsNone: "Nothing used yet. As soon as food or litter is taken out, use and cost per month appear here.",
  },
  fr: {
    add: "Pour animaux",
    addHint: "Nourriture, litière et friandises – avec consommation et prévision",
    toggle: "🐾 Pour animaux",
    failed: "Impossible d'enregistrer cela.",
    statsNone: "Rien de consommé encore. Dès que nourriture ou litière est prise, la consommation et le coût par mois apparaissent ici.",
  },
  nl: {
    add: "Voor huisdieren",
    addHint: "Voer, strooisel en snacks – met verbruik en voorspelling",
    toggle: "🐾 Voor huisdieren",
    failed: "Dat kon niet worden opgeslagen.",
    statsNone: "Nog niets verbruikt. Zodra voer of strooisel wordt gepakt, staan hier verbruik en kosten per maand.",
  },
};

export function petTexts(hass) {
  return pickLang(TEXT, hass);
}

const PETS = { re: null, own: {} };

/** From the settings; null = the feature is off. True when something changed. */
export function setPets(info) {
  const before = JSON.stringify([PETS.re && PETS.re.source, PETS.own]);
  PETS.re = null;
  PETS.own = {};
  if (info && info.pattern) {
    try {
      PETS.re = new RegExp(info.pattern);
      PETS.own = info.own || {};
    } catch {
      PETS.re = null; // an old browser: they stay with the household items
    }
  }
  return before !== JSON.stringify([PETS.re && PETS.re.source, PETS.own]);
}

export function petsOn() {
  return !!PETS.re;
}

/** An entry, product or item of a list: is it on the pets side? */
export function isPet(item) {
  if (!PETS.re || !item || item.kind !== "household") return false;
  const key = norm(item.content || item.name);
  return key in PETS.own ? PETS.own[key] : PETS.re.test(key);
}

export function installPets(Dashboard, { el, DOMAIN }) {
  const proto = Dashboard.prototype;

  /** Say that products are (not) for pets. */
  proto.setPet = async function setPet(contents, pet) {
    try {
      const res = await this._hass.callWS({ type: `${DOMAIN}/pet_set`, contents, pet });
      setPets(res && res.pets);
      this._devicesCache = null;
      this._sig = "";
      this._update();
      return true;
    } catch {
      this.showNotice(petTexts(this._hass).failed);
      return false;
    }
  };

  /** Product view of a household item: "🐾 For pets". */
  proto.petToggle = function petToggle(p) {
    if (!petsOn() || p.kind !== "household") return null;
    const label = el("label", "check");
    const box = el("input");
    box.type = "checkbox";
    box.checked = isPet(p);
    box.dataset.role = "pet-toggle";
    box.addEventListener("change", async () => {
      if (!(await this.setPet([p.name], box.checked))) box.checked = !box.checked;
    });
    label.append(box, el("span", "", petTexts(this._hass).toggle));
    return label;
  };
}
