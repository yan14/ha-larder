// Larder – dialogs for screen readers (6.33 in the dashboard, 6.37 for the cards and their dialogs, #342).
//
// makeDialogAccessible(overlay, form, close, root): role "dialog", the name from the heading, the focus moves to
// the heading when the dialog opens (not into a field – no keyboard popping up on a phone) and back to where it
// came from when it closes, Escape closes.

export function makeDialogAccessible(overlay, form, close, root) {
  if (!overlay || !form || form.dataset.a11y) return;
  form.dataset.a11y = "1";
  form.setAttribute("role", "dialog");
  form.setAttribute("aria-modal", "true");
  let back = null;
  form.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && !overlay.hidden) {
      ev.preventDefault();
      close();
    }
  });
  const sync = () => {
    if (overlay.hidden) {
      const target = back;
      back = null;
      if (target && target.isConnected && typeof target.focus === "function") target.focus();
      return;
    }
    const heading = form.querySelector("h2");
    if (heading) {
      heading.id = heading.id || `larder-dlg-${Math.random().toString(36).slice(2, 8)}`;
      form.setAttribute("aria-labelledby", heading.id);
    }
    const active = root && root.activeElement;
    if (!back) back = active || null;
    if (heading && !form.contains(active)) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  };
  const Observer = globalThis.MutationObserver || (typeof window !== "undefined" && window.MutationObserver);
  if (Observer) new Observer(sync).observe(overlay, { attributes: true, attributeFilter: ["hidden"] });
}
