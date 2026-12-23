/**
 * Larder dashboard (7.23.1): "Genuss / Hobby" as a choice next to food, household and medicine.
 *
 * For Larder "Genuss / Hobby" is a property of the area, not of the pack. So this choice only offers those areas (the
 * only one is chosen right away), and choosing such an area switches the kind along. `value()` is the kind to save.
 */

export const LEISURE_KIND = "leisure";

export function installLeisureKind({ el, kind, area, areas, isLeisureArea, label, noArea, original = "pack", onChange = () => {} }) {
  const own = areas(null).filter((a) => isLeisureArea(a.id));
  const option = (select, value, text) => {
    const o = el("option", "", text);
    o.value = value;
    select.append(o);
  };
  if (own.length) option(kind, LEISURE_KIND, label);
  const wasLeisure = own.length > 0 && isLeisureArea(area.value);
  if (wasLeisure) kind.value = LEISURE_KIND;
  let before = kind.value;

  const fill = () => {
    const leisure = kind.value === LEISURE_KIND;
    let current = area.value;
    if (before === LEISURE_KIND && !leisure) current = ""; // a kitchen thing does not stay there
    const list = leisure ? own : areas(kind.value);
    area.replaceChildren();
    option(area, "", noArea);
    for (const a of list) option(area, a.id, a.name);
    area.value = list.some((a) => a.id === current) ? current : leisure && own.length === 1 ? own[0].id : "";
    before = kind.value;
  };
  kind.addEventListener("change", () => {
    fill();
    onChange();
  });
  area.addEventListener("change", () => {
    if (own.length && isLeisureArea(area.value) && kind.value !== LEISURE_KIND) {
      kind.value = LEISURE_KIND;
      fill();
    }
    onChange();
  });
  fill();
  return {
    isLeisure: () => kind.value === LEISURE_KIND,
    value: () => (kind.value !== LEISURE_KIND ? kind.value : wasLeisure ? original : "pack"),
    /** "Genuss / Hobby" chosen, but not yet where. */
    missingArea: () => kind.value === LEISURE_KIND && !area.value,
  };
}
