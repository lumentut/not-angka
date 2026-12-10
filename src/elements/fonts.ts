import type { ElementFont } from "../schema/elements";
import { DISPLAY_FONTS, FONTS, LYRICS_FONTS } from "../text/fonts";

type Face = { label: string; stack: string };

const scoreFont = (id: "arial" | "times" | "georgia" | "verdana" | "courier"): Face => ({ label: FONTS[id].label, stack: FONTS[id].text });
const faces = <T extends Record<string, { label: string }>>(fonts: T, stackOf: (font: T[keyof T]) => string) =>
  Object.fromEntries(Object.entries(fonts).map(([id, font]) => [id, { label: font.label, stack: stackOf(font as T[keyof T]) }]));

// Times New Roman is already a score font above.
const { times_new_roman: _times, ...lyricsFaces } = LYRICS_FONTS;

/**
 * Every font the app uses, for a text element: the score fonts, the app's own faces, the display
 * faces and the lyrics fonts, each read from where it is defined. A host's web fonts come in as CSS
 * variables.
 */
const FACES: Record<ElementFont, Face> = {
  ...(faces(lyricsFaces, (f) => f.stack) as Record<keyof typeof lyricsFaces, Face>),
  ...(faces(DISPLAY_FONTS, (f) => f.text) as Record<keyof typeof DISPLAY_FONTS, Face>),
  arial: scoreFont("arial"),
  times: scoreFont("times"),
  georgia: scoreFont("georgia"),
  verdana: scoreFont("verdana"),
  courier: scoreFont("courier"),
  jakarta_sans: { label: "Plus Jakarta Sans", stack: FONTS.default.text },
  geist_mono: { label: "Geist Mono", stack: FONTS.default.notes },
  roboto: { label: "Roboto", stack: "var(--font-roboto), Roboto, Arial, sans-serif" },
  inter: { label: "Inter", stack: "var(--font-inter), Inter, Arial, sans-serif" },
};

/** The ids, in the order their names read in a list. */
export const ELEMENT_FONTS = (Object.keys(FACES) as ElementFont[]).sort((a, b) => FACES[a].label.localeCompare(FACES[b].label));

export const ELEMENT_FONT_STACKS = Object.fromEntries(ELEMENT_FONTS.map((id) => [id, FACES[id].stack])) as Record<ElementFont, string>;

export const ELEMENT_FONT_LABELS = Object.fromEntries(ELEMENT_FONTS.map((id) => [id, FACES[id].label])) as Record<ElementFont, string>;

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
