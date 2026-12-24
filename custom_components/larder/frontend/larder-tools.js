/**
 * 7.27: small helpers the panel and several dashboard parts need – in one place instead of a copy in each file.
 */

export const isAdmin = (hass) => !!(hass && hass.user && hass.user.is_admin);

export function navigate(path) {
  window.history.pushState(null, "", path);
  window.dispatchEvent(new Event("location-changed"));
}

/** Lower case with single spaces, for comparing names. */
export const norm = (s) => String(s || "").toLowerCase().split(/\s+/).filter(Boolean).join(" ");

/** "1,49", "1.49 €", "1.234,50" → number with two decimals; empty, 0 or not a number → null. */
export function parsePrice(value) {
  let text = String(value || "").replace(/[^\d.,]/g, "");
  const last = Math.max(text.lastIndexOf(","), text.lastIndexOf("."));
  if (text.includes(",") && text.includes(".")) text = `${text.slice(0, last).replace(/[.,]/g, "")}.${text.slice(last + 1)}`;
  const n = Number(text.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}

/** 7.28 (#481): the methods of `part` become methods of `Dashboard` – so a class can be split over several files. */
export function addMethods(Dashboard, part) {
  for (const name of Object.getOwnPropertyNames(part.prototype)) {
    if (name !== "constructor") Object.defineProperty(Dashboard.prototype, name, Object.getOwnPropertyDescriptor(part.prototype, name));
  }
}
