import { expect } from "@playwright/test";

/** Open the demo without its bar; every error of the page is collected. */
export async function open(page, params = {}) {
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  const query = new URLSearchParams({ lang: "de", bar: "0", ...params });
  await page.goto(`/docs/demo/dashboard.html?${query}`);
  await page.addStyleTag({ content: "body { width: auto !important; }" }); // without the bar the demo keeps 390 px for screenshots
  await expect(page.locator("larder-dashboard nav button").first()).toBeVisible({ timeout: 25000 });
  return errors;
}

export const role = (page, name) => page.locator(`larder-dashboard [data-role="${name}"]`);
export const dialog = (page) => page.locator("larder-dashboard form.dialog").filter({ visible: true }).first();

/** Run a function with the dashboard element. */
export const run = (page, fn, arg) => page.locator("larder-dashboard").evaluate(fn, arg);

/** What sticks out of the page or the dialog to the side – parts that scroll sideways on purpose do not count. */
export async function tooWide(page) {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const out = [];
    if (document.scrollingElement.scrollWidth > width + 1) out.push(`page: ${document.scrollingElement.scrollWidth} > ${width}`);
    const walk = (root) => {
      for (const node of root.children || []) {
        const style = getComputedStyle(node);
        if (style.display === "none" || style.visibility === "hidden") continue;
        const box = node.getBoundingClientRect();
        const form = node.matches("form.dialog, .dialog");
        if (form && node.scrollWidth > node.clientWidth + 1) out.push(`dialog: ${node.scrollWidth} > ${node.clientWidth}`);
        if (box.width > 1 && box.height > 1 && (box.right > width + 1 || box.left < -1)) {
          out.push(`${node.localName}.${String(node.className).slice(0, 40)}[${node.dataset.role || node.dataset.f || ""}] ${Math.round(box.left)}–${Math.round(box.right)} „${(node.textContent || "").trim().slice(0, 30)}“`);
          continue;
        }
        if (/(auto|scroll|hidden|clip)/.test(style.overflowX) && !form) continue;
        if (node.shadowRoot) walk(node.shadowRoot);
        walk(node);
      }
    };
    walk(document.body);
    return out.slice(0, 8);
  });
}
