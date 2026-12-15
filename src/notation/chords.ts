import type { Accidental, Chord, ChordNote, NoteLetter } from "../schema/types";

/** A chord as typed, without its position: what the chord editor reads and writes. */
export type ChordSpelling = Omit<Chord, "at">;

const NOTE = "([A-Ga-g])([#b♯♭]?)";
/** Root, quality as written (no "/"), optional "/bass". Same quality rule as the backend. */
const CHORD_PATTERN = new RegExp(`^${NOTE}([A-Za-z0-9#+()\\-]{0,12})(?:/${NOTE})?$`);

const ACCIDENTALS: Record<string, Accidental | null> = { "": null, "#": "sharp", "♯": "sharp", b: "flat", "♭": "flat" };
const ACCIDENTAL_TEXT: Record<Accidental, string> = { sharp: "#", flat: "b" };

const noteOf = (letter: string, accidental: string): ChordNote => ({
  root: letter.toUpperCase() as NoteLetter,
  accidental: ACCIDENTALS[accidental],
});

/**
 * Read a typed chord symbol ("C", "Am", "G/B", "Bbm7b5", "F#7", "Csus4", "E7/G#"), or null when
 * it is not one. Spaces around it are ignored; the root letter may be lower case.
 */
export function parseChord(text: string): ChordSpelling | null {
  const match = CHORD_PATTERN.exec(text.trim().replace(/\s+/g, ""));
  if (!match) return null;
  const [, letter, accidental, quality, bassLetter, bassAccidental] = match;
  return {
    ...noteOf(letter, accidental),
    quality,
    bass: bassLetter ? noteOf(bassLetter, bassAccidental ?? "") : null,
  };
}

const noteText = ({ root, accidental }: ChordNote): string =>
  `${root}${accidental ? ACCIDENTAL_TEXT[accidental] : ""}`;

/** How a chord is written above the music: "G/B", "Bbm7b5", or the `label` given for drawing it. */
export const chordText = (chord: ChordSpelling & { label?: string }): string =>
  chord.label ?? `${noteText(chord)}${chord.quality}${chord.bass ? `/${noteText(chord.bass)}` : ""}`;

/** The bar's chord at `at`, if any. */
export const chordAt = (chords: readonly Chord[] | undefined, at: number): Chord | undefined =>
  chords?.find((c) => c.at === at);
