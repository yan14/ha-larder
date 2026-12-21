// 6.36 (#341): colours that stay readable in every Home Assistant theme (light, dark, community themes).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const DIR = new URL("../../custom_components/larder/frontend/", import.meta.url);
const STYLES = ["larder-dashboard-style.js", "larder-panel-style.js", "larder-card.js", "larder-more-cards.js"];
// white on purpose: QR codes, barcodes at the checkout (7.3) and product photos need a white background
const WHITE_OK = /^\s*(\.qr|img\.thumb|img\.productpic|\.proofimg|\.checkoutslide img)\b/;

test("6.36: text in error/warning colours is mixed with the text colour, no white backgrounds by accident", () => {
  const problems = [];
  for (const file of STYLES) {
    readFileSync(new URL(file, DIR), "utf8")
      .split("\n")
      .forEach((line, i) => {
        if (/(^|[^-\w])color: var\(--(error|warning)-color/.test(line)) problems.push(`${file}:${i + 1} text in a pure theme colour (unreadable in some themes) – use color-mix with --primary-text-color`);
        if (/background(-color)?: *(#fff\b|#ffffff\b|white\b)/.test(line) && !WHITE_OK.test(line)) problems.push(`${file}:${i + 1} white background – use var(--card-background-color)`);
      });
  }
  assert.deepEqual(problems, []);
});
