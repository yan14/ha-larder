// 6.33 (#331): every text table of the frontend has the same keys in de, en, fr and nl (nested objects included).
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

const DIR = new URL("../../custom_components/larder/frontend/", import.meta.url);
const LANGS = ["de", "en", "fr", "nl"];

function blockEnd(lines, start, indent) {
  const close = new RegExp(`^ {${indent}}\\},?$`);
  let j = start + 1;
  while (!close.test(lines[j])) j += 1;
  return j;
}

function keysOf(lines, start, end, indent) {
  const out = {};
  const key = new RegExp(`^ {${indent + 2}}(\\w+|"[^"]+"):(.*)$`);
  for (let i = start + 1; i < end; i += 1) {
    const m = key.exec(lines[i]);
    if (!m) continue;
    const name = m[1].replace(/"/g, "");
    if (m[2].trim() === "{") {
      const j = blockEnd(lines, i, indent + 2);
      out[name] = keysOf(lines, i, j, indent + 2);
      i = j;
    } else out[name] = null;
  }
  return out;
}

function missing(en, other, path = "") {
  const out = [];
  for (const [k, v] of Object.entries(en)) {
    if (!(k in other)) out.push(path + k);
    else if (v && other[k]) out.push(...missing(v, other[k], `${path}${k}.`));
  }
  return out;
}

/** The text tables of a file: blocks "  de: {" … per indentation, a new table starts with a repeated language. */
function tables(source) {
  const lines = source.split("\n");
  const byIndent = new Map();
  lines.forEach((line, i) => {
    const m = /^(\s*)(de|en|fr|nl): \{$/.exec(line);
    if (!m) return;
    const indent = m[1].length;
    if (!byIndent.has(indent)) byIndent.set(indent, [{}]);
    const list = byIndent.get(indent);
    if (m[2] in list[list.length - 1]) list.push({});
    list[list.length - 1][m[2]] = keysOf(lines, i, blockEnd(lines, i, indent), indent);
  });
  return [...byIndent.values()].flat().filter((t) => t.en);
}

test("6.33: no text is missing in a language", () => {
  const problems = [];
  let count = 0;
  for (const file of readdirSync(DIR).filter((f) => f.endsWith(".js"))) {
    for (const table of tables(readFileSync(new URL(file, DIR), "utf8"))) {
      count += 1;
      for (const lang of LANGS) {
        if (!table[lang]) problems.push(`${file}: table without ${lang}`);
        else for (const key of missing(table.en, table[lang])) problems.push(`${file} ${lang}: ${key}`);
      }
    }
  }
  assert.ok(count >= 24, `only ${count} text tables found – is the pattern still right?`);
  assert.deepEqual(problems, []);
});
