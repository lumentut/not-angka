import { addStyleOnce } from "./styles";

const FONT_ID = "nodelyra-player-fonts";

/**
 * Adds the editor's fonts (Geist Mono digits, Plus Jakarta Sans chords and text, Sofia Sans Extra
 * Condensed lyrics) to the page: document-level `@font-face` rules, because browsers ignore them
 * inside a shadow tree. The ~130 KB of font data is its own module, loaded here and nowhere else, so
 * a bundler puts it in a chunk that a host with its own fonts (`fonts: false`) never fetches, and the
 * lite script build swaps it for nothing. Never rejects: a failed load leaves system fonts.
 */
export async function injectFonts(doc: Document): Promise<void> {
  try {
    const { EMBEDDED_FONT_FACES } = await import("./embeddedFonts");
    if (EMBEDDED_FONT_FACES) addStyleOnce(doc, FONT_ID, EMBEDDED_FONT_FACES);
  } catch (error) {
    console.warn("[not-angka] its fonts could not be loaded; the notation uses system fonts.", error);
  }
}
