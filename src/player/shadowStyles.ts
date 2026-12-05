import { el } from "./dom";

/** One stylesheet per document and text: every excerpt on a page adopts the same object. */
const shared = new WeakMap<Document, { css: string; sheet: CSSStyleSheet }>();

const canAdopt = (shadow: ShadowRoot, view: (Window & typeof globalThis) | null): boolean =>
  "adoptedStyleSheets" in shadow && typeof view?.CSSStyleSheet?.prototype?.replaceSync === "function";

/**
 * Styles a shadow tree. Browsers with constructable stylesheets share one parsed sheet between every
 * excerpt on the page (twenty excerpts cost one sheet, not twenty copies); the others get a `<style>`.
 */
export function applyShadowStyles(doc: Document, shadow: ShadowRoot, css: string): void {
  const view = doc.defaultView as (Window & typeof globalThis) | null;
  if (!canAdopt(shadow, view)) {
    shadow.append(el(doc, "style", {}, css));
    return;
  }
  let entry = shared.get(doc);
  if (!entry || entry.css !== css) {
    const sheet = new view!.CSSStyleSheet();
    sheet.replaceSync(css);
    entry = { css, sheet };
    shared.set(doc, entry);
  }
  shadow.adoptedStyleSheets = [entry.sheet];
}
