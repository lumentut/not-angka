type Attributes = Record<string, string | number | boolean | undefined>;

/** A small element builder: the player is plain DOM, so it works in any framework or none. */
export function el<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  tag: K,
  attributes: Attributes = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = doc.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value === undefined || value === false) continue;
    node.setAttribute(name, value === true ? "" : String(value));
  }
  node.append(...children);
  return node;
}

/** Replaces what an element holds with an SVG string (our own output: never user markup). */
export const setSvg = (target: Element, svg: string): void => {
  target.innerHTML = svg;
};
