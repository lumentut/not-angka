import type { ScorePart } from "../schema/types";

/** Voices a numbered score writes an octave above where they sound (the F-clef voices). */
const LOW_VOICE_WORDS = new Set(["tenor", "countertenor", "baritone", "bariton", "bass", "bas"]);
/** Their abbreviations: T, CT, Bar, B, with a number for a divided part (T1, B2). */
const LOW_VOICE_ABBREVIATION = /^(t|ct|bar|b)\d*$/i;

const wordsOf = (text: string): string[] => text.toLowerCase().split(/[^a-z]+/).filter(Boolean);

/**
 * Whether a part is a tenor, countertenor, baritone or bass, by its name ("Tenor 1", "Counter
 * Tenor", "Bariton", "Bas") or, failing that, its abbreviation. The score does not record a part's
 * voice, so the name is what says it.
 */
export function isLowVoicePart(part: Pick<ScorePart, "name" | "abbreviation">): boolean {
  const words = wordsOf(part.name);
  if (words.length > 0) {
    const joined = words.join("");
    return words.some((w) => LOW_VOICE_WORDS.has(w)) || joined.includes("countertenor");
  }
  return LOW_VOICE_ABBREVIATION.test(part.abbreviation.trim());
}

/** How many octaves to draw a part's notes above where they are written. */
export const octaveShiftOf = (part: Pick<ScorePart, "name" | "abbreviation">, lowVoicesUp: boolean | undefined): number =>
  (lowVoicesUp ?? true) && isLowVoicePart(part) ? 1 : 0;
