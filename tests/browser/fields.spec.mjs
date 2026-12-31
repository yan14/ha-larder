// 7.56 (#510): date fields, drafts and shopping without a connection
import { expect, test } from "@playwright/test";
import { dialog, open, role, run, tooWide } from "./helpers.mjs";

test("date field: its name stands in the empty field, the date after choosing", async ({ page }) => {
  await open(page);
  await run(page, (el) => el.openVessel({ kind: "container" }));
  const field = page.locator("larder-dashboard form.dialog .datefield").filter({ visible: true }).first();
  await field.scrollIntoViewIfNeeded();
  const name = field.locator("span");
  await expect(name).toBeVisible();
  const look = await field.evaluate((node) => {
    const input = node.querySelector("input").getBoundingClientRect();
    const span = node.querySelector("span");
    const s = span.getBoundingClientRect();
    return { height: input.height, inside: s.top >= input.top - 1 && s.bottom <= input.bottom + 1 && s.left >= input.left - 1 && s.right <= input.right + 1, cut: span.scrollWidth > span.clientWidth + 1 };
  });
  expect(look.height).toBeGreaterThanOrEqual(36);
  expect(look.inside).toBe(true);
  expect(look.cut).toBe(false);
  await field.locator("input").fill("2027-03-14");
  await expect(name).toBeHidden();
  await expect(field.locator("input")).toHaveValue("2027-03-14");
  expect(await tooWide(page)).toEqual([]);
});

test("a started entry is still there after loading the page again", async ({ page }) => {
  await open(page);
  await run(page, (el) => el.openVessel({ kind: "container" }));
  const text = dialog(page).locator('.vesselcontent input[type="text"]').first();
  await text.fill("Kürbissuppe");
  await page.waitForTimeout(700);
  await page.reload();
  await expect(role(page, "draft")).toBeVisible({ timeout: 25000 });
  await role(page, "draft-open").click();
  await expect(dialog(page).locator('.vesselcontent input[type="text"]').first()).toHaveValue("Kürbissuppe");
});

test("no connection: ticking goes on and is made up for", async ({ page, context }) => {
  await open(page);
  await page.locator('larder-dashboard nav button[data-view="shopping"]').click();
  const check = page.locator('larder-dashboard .boughtrow [data-role="shop-check"]');
  await expect(check.first()).toBeVisible();
  await context.setOffline(true);
  await check.first().click();
  await expect(page.locator("larder-dashboard .boughtrow button.waiting").first()).toBeVisible();
  await expect(role(page, "shop-waiting")).toBeVisible();
  await context.setOffline(false);
  await run(page, (el) => { el.hass = { ...el._hass }; }); // Home Assistant is connected again and sends its state
  await expect(page.locator("larder-dashboard .boughtrow button.waiting")).toHaveCount(0, { timeout: 15000 });
});

test("a member of the household moves an entry", async ({ page }) => {
  await open(page, { user: "member", view: "containers" });
  await run(page, (el) => {
    const row = el._rows().find((r) => r.kind === "container" && r.content);
    el.startSelecting([row.id]);
  });
  const move = role(page, "move-selected");
  await expect(move).toBeEnabled();
  await move.click();
  await expect(dialog(page).locator('[data-f="move-area"]')).toBeVisible();
  await dialog(page).locator('[data-f="move-compartment"]').fill("Oben");
  await role(page, "move-save").click();
  await expect(page.locator("larder-dashboard form.dialog").filter({ visible: true })).toHaveCount(0);
});
