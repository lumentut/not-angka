import type { Accidental } from "../schema/types";

/**
 * How a numbered-notation tradition draws musical meaning (root CLAUDE.md §5.5). The score keeps
 * only meaning; layout and renderers read every convention from a profile, never from
 * `if (notAngka)` branches. Only Not Angka exists today; Jianpu becomes a second object.
 */
/**
 * How an accidental is written: a stroke through the digit (Not Angka: `/` raises, `\` lowers)
 * or a glyph before it (Jianpu style: ♯, ♭). A new way is a new kind with its own renderer.
 */
export type AccidentalMark =
  | { kind: "stroke"; direction: "rising" | "falling" }
  | { kind: "glyph"; text: string };

export type NotationProfile = {
  id: "not_angka";
  /** What a rest is written as. */
  restGlyph: string;
  /** What fills a beat (or part of one) during which the previous note keeps sounding. */
  continuationGlyph: string;
  accidentals: Record<Accidental, AccidentalMark>;
  /** Where duration lines (the numbered-notation beams) go relative to the digits. */
  durationLines: "above" | "below";
  /** Where ties and slurs curve. */
  arcs: "above" | "below";
};

/**
 * Indonesian Not Angka as in the reference score (Datanglah Tuhan): duration lines above the
 * digits, a dot for a held beat, octave dots above/below, ties and slurs under the notes. A
 * sharp is a slash through the digit, a flat a backslash.
 */
export const NOT_ANGKA: NotationProfile = {
  id: "not_angka",
  restGlyph: "0",
  continuationGlyph: ".",
  accidentals: {
    sharp: { kind: "stroke", direction: "rising" },
    flat: { kind: "stroke", direction: "falling" },
  },
  durationLines: "above",
  arcs: "below",
};
