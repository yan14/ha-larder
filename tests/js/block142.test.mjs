// Block 142 (7.57, #511): clearer words – the old ones must not come back
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { test } from "node:test";
import { DOSES, flush, makeHass, mount } from "./dashboard-setup.mjs";

const dir = "../../custom_components/larder/frontend/";
const OLD = {
  de: /\bDosen?\b|Bereich|Lagerart|\bBestand\b|Schnellzugriff|Brüche|^Ausblenden$/,
  en: /\bareas?\b|storage kind|^Stock$|quick access|fractions/i,
  fr: /\bboîtes?\b|type de stockage|accès rapide|\b(une|la|les|sans|aucune) pièces?\b/i,
  nl: /\bruimtes?\b|soort bewaarplek|snelle toegang|breuken/i,
};
// tins, the size of a tin, words of Home Assistant itself
const FINE = {
  de: /Unbeschädigte Dosen|„Bereich“|Bereiche → Bereich bearbeiten/g,
  en: /“area”|Areas → edit the area|area of the tin/g,
  fr: /si la boîte est|perceuse ou boîte 1|« pièce »|Paramètres → Pièces|ou à la pièce|Prix à la pièce|(une|dernière) pièce( prélevée|\))|Une pièce prise/g,
  nl: /„ruimte”|Instellingen → Ruimtes|meeste ruimte/g,
};

function walk(value, path, lang, found) {
  if (typeof value === "string") {
    if (OLD[lang].test(value.replace(FINE[lang], ""))) found.push(`${lang} ${path}: ${value}`);
    return;
  }
  if (typeof value === "function") {
    let result;
    try {
      result = value(2, "X", "Y");
    } catch {
      return;
    }
    walk(result, `${path}()`, lang, found);
    return;
  }
  if (value && typeof value === "object") for (const [key, inner] of Object.entries(value)) walk(inner, `${path}.${key}`, lang, found);
}

test("the old words are gone from every text table", async () => {
  const found = [];
  let tables = 0;
  for (const file of readdirSync(new URL(dir, import.meta.url)).filter((f) => /^larder-(dashboard-|panel-strings|card|more-cards)/.test(f))) {
    const mod = await import(dir + file);
    for (const [name, value] of Object.entries(mod)) {
      for (const lang of Object.keys(OLD)) {
        if (/Texts$/.test(name) && typeof value === "function") walk(value({ language: lang }), `${file}:${name}`, lang, found);
        else if ((name === "TEXTS" || name === "STRINGS") && value[lang]) walk(value[lang], `${file}:${name}`, lang, found);
        else continue;
        tables += 1;
      }
    }
  }
  assert.ok(tables > 100);
  assert.deepEqual(found, []);
});

test("names given by the household stay, the kind and the place have the new words", async () => {
  document.body.innerHTML = "";
  const el = mount(makeHass(DOSES));
  await flush();
  el.setView("containers");
  await flush();
  assert.match(el.shadowRoot.textContent, /Dose \d/);
  el.setView("areas");
  await flush();
  assert.ok([...el.shadowRoot.querySelectorAll("button, h1, h2")].some((n) => /Orte/.test(n.textContent)));
});
