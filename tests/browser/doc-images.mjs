// 7.57 (#511): the pictures of the docs, from the demo with its invented data: node doc-images.mjs [name …]
// Needs a server in the root of the repository (python3 -m http.server 8790) and LARDER_CHROME or the Chromium of Playwright.
import { chromium } from "@playwright/test";

const more = (role) => `el.setView("more"); el.shadowRoot.querySelector('section.more [data-role="${role}"]').click();`;
const row = (kind, extra = "true") => `el._rows().find((r) => r.kind === "${kind}" && ${extra})`;
export const IMAGES = {
  start: "", dark: "DARK", containers: 'el.setView("containers");', "dark-stock": 'DARK; el.setView("containers");', more: 'el.setView("more");',
  recipes: 'el.setView("recipes");', shopping: 'el.setView("shopping");', stock: 'el.setView("stock");', stats: 'el.setView("stats");',
  add: "el.openAddMenu();", vessel: 'el.openVessel({ kind: "container" });', bags: 'el.setView("containers"); el.openItemsDialog("bag");', packs: 'el.setView("containers"); el.openItemsDialog("pack");',
  areas: 'el.setView("areas");', "area-scope": 'el.setView("areas"); EDITAREA',
  "household-areas": 'el._opts.scope = "household"; el.setView("areas");', "household-add": 'el.setView("containers"); el.openItemsDialog("household");',
  batch: more("menu-batch"), sizes: more("menu-sizes"), quick: more("menu-quick"), places: more("menu-places"), journal: more("menu-journal"), datacare: more("menu-datacare"),
  holiday: `(async () => { const d = (n) => { const x = new Date(); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); }; await el._hass.callWS({ type: 'larder/holiday_set', start: d(2), back: d(14) }); await el.openHoliday(); })()`,
  notify: `el.openNotifySetup(); setTimeout(() => el._form.querySelector('[data-f="daily-on"]').click(), 200);`,
  estimates: 'el.setView("estimates");', labels: 'el.setView("containers"); el.openLabelDialog();',
  select: `el.setView("containers"); el.startSelecting(el._rows().filter((r) => r.kind === "container").slice(0, 4).map((r) => r.id));`,
  pack: `el.openContainer(${row("pack")});`, nutrition: `el.openContainer(${row("container", "r.content")});`,
  search: 'el.openSearch(LANG === "de" ? "Lachs" : "Salmon");',
  getstarted: "?empty=1", assign: 'el.openAssignTag("04-A1-B2");', history: 'el.openProductHistory(LANG === "de" ? "Schinken" : "Ham"); setTimeout(() => { const f = [...el.shadowRoot.querySelectorAll("form.dialog")].find((n) => n.offsetParent); const h = [...f.querySelectorAll("h3, summary")].find((n) => /📜/.test(n.textContent)); if (h) f.scrollTo(0, h.offsetTop - 60); }, 350);',
  place: `const r = ${row("pack", "r.compartment")}; el.openPlace(r.areaId, r.compartment);`, stocktake: `const r = ${row("pack", "r.compartment")}; el.startStocktake(r.areaId, null);`,
  lent: `const r = ${row("container", "/^(Gulasch|Goulash)$/.test(r.content)")}; el.openLentRow({ ...r, lent: { to: LANG === "de" ? "Oma" : "Grandma", since: new Date(Date.now() - 4 * 86400000).toISOString().slice(0, 10), until: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10) } });`,
  putaway: "el.openPutAway({ noScan: true });", putlist: "el.openPutAwayList();",
  transfer: `const r = ${row("pack")}; el.openContainer(r); el.openTransferDialog(r.id);`, move: `const r = ${row("pack")}; el.openContainer(r); el.openMoveDialog(r.id);`, open: `const r = ${row("pack")}; el.openContainer(r); el.openOpenDialog(r.id);`,
};

const DARK = `for (const [k, v] of Object.entries({"--primary-text-color":"#e1e1e1","--secondary-text-color":"#9b9b9b","--card-background-color":"#1c1c1c","--secondary-background-color":"#282828","--primary-background-color":"#111111","--divider-color":"#444444"})) { document.documentElement.style.setProperty(k, v); el.style.setProperty(k, v); }`;
const EDITAREA = `const s = el.shadowRoot; s.querySelector('[data-role="edit-areas"], [data-role="area-edit"]').click(); [...s.querySelectorAll(".tile, .areatile, [data-area]")].find((n) => n.offsetParent).click();`;

const only = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.LARDER_CHROME, args: ["--no-sandbox"] });
for (const lang of ["de", "en"]) {
  for (const [name, js] of Object.entries(IMAGES)) {
    if (only.length && !only.includes(name)) continue;
    const page = await browser.newPage({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 1.5, locale: lang === "de" ? "de-DE" : "en-GB", timezoneId: "Europe/Berlin" });
    try {
      await page.goto(`http://127.0.0.1:8790/docs/demo/dashboard.html?lang=${lang}&bar=0${js.startsWith("?") ? `&${js.slice(1)}` : ""}`);
      await page.locator("larder-dashboard nav button").first().waitFor();
      await page.waitForTimeout(400);
      await page.locator("larder-dashboard").evaluate((el, code) => new Function("el", "LANG", code[0])(el, code[1]), [js.startsWith("?") ? "" : js.replace("DARK", () => DARK).replace("EDITAREA", () => EDITAREA), lang]);
      await page.waitForTimeout(700);
      await page.screenshot({ path: `../../docs/images/dashboard-${name}-${lang}.png` });
    } catch (err) {
      console.log(name, lang, String(err).split("\n")[0]);
    }
    await page.close();
  }
}
if (!only.length || only.includes("fill-dialog")) {
  for (const lang of ["de", "en"]) {
    const page = await browser.newPage({ viewport: { width: 1100, height: 720 } });
    await page.goto(`http://127.0.0.1:8790/docs/demo/index.html?lang=${lang}&dialog=fill`);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `../../docs/images/fill-dialog-${lang}.png` });
    await page.close();
  }
}
await browser.close();
