import type { ElementLayer, PageElement, PageSize } from "../schema/elements";

/**
 * Where an element sits on a page of size `page`. On its own frame it is returned unchanged; on
 * another size its centre keeps the same relative place and it is scaled evenly (so an image
 * never distorts), text size included. Pure.
 */
export function placeElement<E extends PageElement>(element: E, page: PageSize): E {
  const { frame } = element;
  if (frame.width === page.width && frame.height === page.height) return element;
  const sx = page.width / frame.width;
  const sy = page.height / frame.height;
  const scale = Math.min(sx, sy);
  const width = element.width * scale;
  const height = element.height * scale;
  const placed = {
    ...element,
    x: (element.x + element.width / 2) * sx - width / 2,
    y: (element.y + element.height / 2) * sy - height / 2,
    width,
    height,
    frame: { width: page.width, height: page.height },
  };
  return placed.type === "text" ? { ...placed, style: { ...placed.style, size: placed.style.size * scale } } : placed;
}

/** The page (1-based) an element is drawn on when the score has `total` pages. */
export const drawnPageOf = (element: PageElement, total: number): number =>
  Math.min(Math.max(1, element.page), Math.max(1, total));

/** The visible elements of one layer of page `number`, lowest first, placed on that page. */
export function elementsOnPage(
  elements: readonly PageElement[],
  { number, total, size, layer }: { number: number; total: number; size: PageSize; layer: ElementLayer },
): PageElement[] {
  return elements
    .filter((e) => e.visible && e.layer === layer && drawnPageOf(e, total) === number)
    .map((e) => placeElement(e, size));
}
