// 7.56 (#510): nothing sticks out, header and navigation stay, dialogs can be reached to the end
import { expect, test } from "@playwright/test";
import { dialog, open, role, run, tooWide } from "./helpers.mjs";

const PAGES = ["start", "containers", "areas", "compartments", "categories", "stock", "shopping", "recipes", "stats", "stocktake", "supply", "kitchen", "estimates", "more"];
const SHOTS = ["start", "containers", "stock", "shopping", "recipes", "stats", "more"];
const VISIBLE = async (page, selector) => page.locator(`larder-dashboard ${selector}`).first().evaluate((node) => {
  const box = node.getBoundingClientRect();
  return { top: Math.round(box.top), bottom: Math.round(box.bottom), height: window.innerHeight };
});

for (const theme of ["", "dark"]) {
  test(`every page fits – ${theme || "light"}`, async ({ page }, info) => {
    const errors = await open(page, theme ? { theme } : {});
    for (const view of PAGES) {
      await run(page, (el, v) => el.setView(v), view);
      await page.waitForTimeout(250);
      expect.soft(await tooWide(page), view).toEqual([]);
      if (SHOTS.includes(view)) await page.screenshot({ path: `shots/${info.project.name}-${theme || "light"}-${view}.png` });
    }
    expect(errors).toEqual([]);
  });
}

// "Larger text" of the app magnifies the page: as much room as a much narrower phone
test("large text: every page fits at 140 %", async ({ page }) => {
  await page.setViewportSize({ width: 279, height: 560 });
  await open(page);
  for (const view of PAGES) {
    await run(page, (el, v) => el.setView(v), view);
    await page.waitForTimeout(200);
    expect.soft(await tooWide(page), view).toEqual([]);
  }
});

const SIZES = { "normal text": null, "large text": { width: 279, height: 560 } };
for (const [text, size] of Object.entries(SIZES)) {
  test(`everything under More opens and fits – ${text}`, async ({ page }) => {
    test.setTimeout(150000);
    if (size) await page.setViewportSize(size);
    const errors = await open(page);
    await run(page, (el) => el.setView("more"));
    const roles = await page.locator("larder-dashboard section.more button[data-role]").evaluateAll((all) => [...new Set(all.map((b) => b.dataset.role))].filter((r) => !/^fav|star/.test(r)));
    expect(roles.length).toBeGreaterThan(20);
    for (const name of roles) {
      await run(page, (el) => { el._closeDialog(); el.setView("more"); });
      const entry = page.locator(`larder-dashboard section.more button[data-role="${name}"]`).first();
      if (!(await entry.count())) continue;
      await entry.click();
      await page.waitForTimeout(200);
      expect.soft(await tooWide(page), name).toEqual([]);
    }
    expect(errors).toEqual([]);
  });

  test(`the dialogs fit – ${text}`, async ({ page }) => {
    test.setTimeout(150000);
    if (size) await page.setViewportSize(size);
    const errors = await open(page);
    const dialogs = {
      add: (el) => el.openAddMenu(),
      container: (el) => el.openVessel({ kind: "container" }),
      bag: (el) => el.openVessel({ kind: "bag" }),
      pack: (el) => el.openItemsDialog("pack"),
      medicine: (el) => el.openItemsDialog("medicine"),
      putaway: (el) => el.openPutAway({ noScan: true }),
      putawayList: (el) => el.openPutAwayList(),
      receipt: (el) => el.openReceipt(),
      leftovers: (el) => el.openLeftovers("Lasagne"),
      take: (el) => el.openTake(),
      search: (el) => el.openSearch("a"),
      empty: (el) => el.openEmptyDialog(el._rows().filter((r) => r.content).slice(0, 2).map((r) => r.id)),
      move: (el) => el.openMovePlaces(el._rows().slice(0, 3).map((r) => r.id)),
      labels: (el) => el.openLabelDialog(el._rows().slice(0, 3).map((r) => r.id)),
      shopMore: (el) => { el.setView("shopping"); el.openShopMore(); },
      order: (el) => { el.setView("shopping"); el.openOrder(); },
      recurring: (el) => { el.setView("shopping"); el.openRecurringDialog(); },
      recipe: (el) => { el.setView("recipes"); el.openRecipeDialog(); },
      recipeText: (el) => { el.setView("recipes"); el.openRecipeText(); },
      voucher: (el) => el.openVoucherDialog(),
      startSetup: (el) => { el.setView("start"); el.openStartSetup(); },
      detail: (el) => el.openContainer(el._rows().find((r) => r.kind === "container" && r.content)),
      detailPack: (el) => el.openContainer(el._rows().find((r) => r.kind === "pack")),
    };
    for (const [name, fn] of Object.entries(dialogs)) {
      await run(page, (el) => el._closeDialog());
      await run(page, fn);
      await page.waitForTimeout(250);
      expect.soft(await tooWide(page), name).toEqual([]);
    }
    expect(errors).toEqual([]);
  });
}

test("scrolling: header and navigation stay, the next page starts at the top", async ({ page }) => {
  await open(page);
  await page.locator('larder-dashboard nav button[data-view="containers"]').click();
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 600));
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
  expect((await VISIBLE(page, "header")).top).toBe(0);
  const nav = await VISIBLE(page, "nav");
  expect(Math.abs(nav.bottom - nav.height)).toBeLessThanOrEqual(1);
  await page.locator('larder-dashboard nav button[data-view="shopping"]').click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test("rotating: header and navigation stay at the edges", async ({ page }) => {
  await open(page);
  const upright = page.viewportSize();
  await run(page, (el) => el.setView("containers"));
  for (const size of [{ width: upright.height, height: upright.width }, upright]) {
    await page.setViewportSize(size);
    await page.waitForTimeout(400);
    expect(await tooWide(page)).toEqual([]);
    const nav = await VISIBLE(page, "nav");
    expect(Math.abs(nav.bottom - nav.height)).toBeLessThanOrEqual(1);
    expect((await VISIBLE(page, "header")).top).toBe(0);
  }
});

test("a long dialog scrolls to its end, ✕ and title stay, the page behind stands still", async ({ page }) => {
  await open(page);
  await page.setViewportSize({ width: page.viewportSize().width, height: 420 });
  await run(page, (el) => el.openVessel({ kind: "container" }));
  const form = dialog(page);
  await expect(form).toBeVisible();
  const before = await page.evaluate(() => window.scrollY);
  await form.evaluate((node) => node.scrollTo(0, node.scrollHeight));
  await page.waitForTimeout(200);
  const last = await form.evaluate((node) => {
    const buttons = [...node.querySelectorAll("button")].filter((b) => b.offsetParent && !b.closest("details:not([open])"));
    const b = buttons.at(-1).getBoundingClientRect();
    const x = node.querySelector(".dialogclose").getBoundingClientRect();
    return { button: b.bottom, close: x.top, height: window.innerHeight };
  });
  expect(last.button).toBeLessThanOrEqual(last.height);
  expect(last.close).toBeGreaterThanOrEqual(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
});

test("a message stands above the navigation", async ({ page }) => {
  await open(page);
  await run(page, (el) => el.showNotice("Probe"));
  const notice = page.locator("larder-dashboard .notice").first();
  await expect(notice).toBeVisible();
  const box = await notice.boundingBox();
  const nav = await page.locator("larder-dashboard nav").boundingBox();
  expect(box.y + box.height).toBeLessThanOrEqual(nav.y + 1);
});
