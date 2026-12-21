// 7.14 (#347): one word for an opened pack (#338) – angebrochen / opened / entamé / aangebroken.
// "offen" / "open" / "ouvert" / "geopend" stay free for open list entries, doors and pages – but not for packs.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import "./dashboard-setup.mjs"; // jsdom for the modules that import the panel

const dir = "../../custom_components/larder/frontend/";
const LANGS = ["de", "en", "fr", "nl"];
// keys that talk about an opened pack
const PACK_KEY = /opened|openIntro|openHint|openedAfter|transferHint|opened_no_date|fieldOpened|opened_reminder/;
const WRONG_FOR_PACK = { de: /geöffnet|\boffen\b/i, en: /\bopen\b/i, fr: /\bouverte?s?\b/i, nl: /\bgeopende?\b|\bopen\b/i };
// never right, whatever the key
const WRONG_ANYWHERE = {
  de: /offen seit|seit \S+ Tag(en)? offen|Tage(n)? offen/i,
  en: /open since|days open/i,
  fr: /ouverte? depuis|aliment ouvert/i,
  nl: /open sinds|geopend sinds|\bgeopende\b/i,
};

function walk(value, path, lang, found) {
  if (typeof value === "string") {
    if (WRONG_ANYWHERE[lang].test(value) || (PACK_KEY.test(path) && WRONG_FOR_PACK[lang].test(value))) found.push(`${lang} ${path}: ${value}`);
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

test("an opened pack has one word per language in every text table (#338, #347)", async () => {
  const files = readdirSync(new URL(dir, import.meta.url)).filter((f) => /^larder-(dashboard-|panel-strings|card|more-cards)/.test(f));
  const found = [];
  let tables = 0;
  for (const file of files) {
    const mod = await import(dir + file);
    for (const [name, value] of Object.entries(mod)) {
      for (const lang of LANGS) {
        if (/Texts$/.test(name) && typeof value === "function") walk(value({ language: lang }), `${file}:${name}`, lang, found);
        else if ((name === "TEXTS" || name === "STRINGS") && value[lang]) walk(value[lang], `${file}:${name}`, lang, found);
        else continue;
        tables += 1;
      }
    }
  }
  assert.ok(tables > 100, `only ${tables} text tables checked`);
  assert.deepEqual(found, [], "use angebrochen / opened / entamé / aangebroken for an opened pack");
});

test("the guard itself catches the old words", () => {
  const found = [];
  walk({ openedMark: "🔓 geöffnet" }, "t", "de", found);
  walk({ note: (n) => `seit ${n} Tagen offen` }, "t", "de", found);
  walk({ openedMark: "🔓 ouvert" }, "t", "fr", found);
  walk({ openedTitle: "🔓 Geopend" }, "t", "nl", found);
  walk({ listOpen: "3 offen" }, "t", "de", found); // a list entry may be open
  assert.equal(found.length, 4);
});
