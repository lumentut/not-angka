import type { ElementFont } from "../schema/elements";

/** The font list of a text element, each with its fallbacks. A host's web fonts come in as CSS variables. */
export const ELEMENT_FONT_STACKS: Record<ElementFont, string> = {
  arial: "Arial, Helvetica, sans-serif",
  times: '"Times New Roman", Times, serif',
  georgia: 'Georgia, "Times New Roman", serif',
  roboto: 'var(--font-roboto), Roboto, Arial, sans-serif',
  inter: 'var(--font-inter), Inter, Arial, sans-serif',
};

export const ELEMENT_FONTS = Object.keys(ELEMENT_FONT_STACKS) as ElementFont[];

/** The stack without the host's CSS variables, which mean nothing outside the host's page. */
export const standaloneStack = (stack: string): string => stack.replace(/var\([^)]*\),\s*/g, "");

/** The stack with the host's CSS variables replaced by their values in `doc` (empty ones dropped). */
export function resolveStack(stack: string, doc: Document): string {
  const view = doc.defaultView;
  if (!view) return standaloneStack(stack);
  const read = (name: string) =>
    [doc.body, doc.documentElement]
      .map((el) => (el ? view.getComputedStyle(el).getPropertyValue(name).trim() : ""))
      .find(Boolean) ?? "";
  return stack.replace(/var\((--[^),]+)\)(,\s*)?/g, (_all, name: string, comma = "") => {
    const value = read(name);
    return value ? value + comma : "";
  });
}
