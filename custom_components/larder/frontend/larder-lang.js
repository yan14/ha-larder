/** Larder: the language of a text table – shared by all dashboard modules and the cards (6.30, was copied 20 times). */

const LANG_CACHE = new WeakMap();

/** German and English as they are; other languages fall back to English key by key. */
export function pickLang(table, hass) {
  const lang = String((hass && hass.language) || "en").toLowerCase().slice(0, 2);
  if (lang === "en" || !table[lang]) return table.en;
  if (lang === "de") return table.de;
  let byLang = LANG_CACHE.get(table);
  if (!byLang) LANG_CACHE.set(table, (byLang = {}));
  return byLang[lang] || (byLang[lang] = { ...table.en, ...table[lang] });
}
