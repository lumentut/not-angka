/**
 * Chord symbols as Roman numerals with figured bass, for scores drawn in the Classical style. The
 * same tables as the app's harmonic analysis (`backend/apps/harmony/engine/classical`). Pure.
 */
import type { Chord, ChordNote, ScoreMusic } from "../schema/types";
import { keyReader, type KeyMode } from "./keys";
import { KEY_PITCH_CLASS } from "./pitch";

/** How chords are written above the music: "G7", or "V7" in the key in force. */
export type ChordNotation = "symbol" | "numeral";

/** The styles (`ScoreSettings.style_profile`) whose chords are read as numerals. */
const NUMERAL_STYLES: ReadonlySet<string> = new Set(["classical", "traditional_hymn"]);

export const chordNotationOf = (styleProfile: string | null | undefined): ChordNotation =>
  styleProfile && NUMERAL_STYLES.has(styleProfile) ? "numeral" : "symbol";

const LETTERS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 } as const;
const SHIFT = { sharp: 1, flat: -1 } as const;
const pitchClass = ({ root, accidental }: ChordNote) => (LETTERS[root] + (accidental ? SHIFT[accidental] : 0) + 12) % 12;
const noteText = ({ root, accidental }: ChordNote) => `${root}${accidental === "sharp" ? "#" : accidental === "flat" ? "b" : ""}`;

/** Semitones above the tonic -> numeral, before the chord's quality is applied. */
const DEGREES: Record<KeyMode, readonly string[]> = {
  major: ["I", "♭II", "II", "♭III", "III", "IV", "♯IV", "V", "♭VI", "VI", "♭VII", "VII"],
  minor: ["I", "♭II", "II", "III", "♯III", "IV", "♯IV", "V", "VI", "♯VI", "VII", "VII"],
};
const SCALES: Record<KeyMode, ReadonlySet<number>> = {
  major: new Set([0, 2, 4, 5, 7, 9, 11]),
  minor: new Set([0, 2, 3, 5, 7, 8, 10, 11]), // with the raised leading tone
};
/** The degrees a secondary chord can lead to. */
const TARGETS: Record<KeyMode, Record<number, string>> = {
  major: { 2: "ii", 4: "iii", 5: "IV", 7: "V", 9: "vi" },
  minor: { 3: "III", 5: "iv", 7: "V", 8: "VI", 10: "VII" },
};

/** quality -> written in lower case (which drops the "m"), and what follows the numeral. */
const FORMS: Record<string, readonly [lower: boolean, suffix: string]> = {
  "": [false, ""], m: [true, ""], dim: [true, "°"], aug: [false, "+"], sus4: [false, "sus4"], sus2: [false, "sus2"],
  "7": [false, "7"], maj7: [false, "maj7"], m7: [true, "7"], m7b5: [true, "ø7"], dim7: [true, "°7"], "m(maj7)": [true, "(maj7)"],
  "6": [false, "6"], m6: [true, "6"], add9: [false, "add9"], madd9: [true, "add9"], "69": [false, "69"],
  "9": [false, "9"], maj9: [false, "maj9"], m9: [true, "9"], "7b9": [false, "7♭9"], "7#9": [false, "7♯9"],
  "11": [false, "11"], m11: [true, "11"], "maj7#11": [false, "maj7♯11"], "13": [false, "13"], maj13: [false, "maj13"], m13: [true, "13"],
  "7sus4": [false, "7sus4"], "7b5": [false, "7♭5"], "7#5": [false, "7♯5"], "7alt": [false, "7alt"],
}; // prettier-ignore

const TRIADS: ReadonlySet<string> = new Set(["", "m", "dim", "aug"]);
const SEVENTHS: ReadonlySet<string> = new Set(["7", "maj7", "m7", "m7b5", "dim7"]);
const DOMINANTS: ReadonlySet<string> = new Set(["7", "9", "13", "7b9", "7#9", "7b5", "7#5", "7alt"]);
const LEADING: Record<string, readonly number[]> = { dim: [0, 3, 6], dim7: [0, 3, 6, 9], m7b5: [0, 3, 6, 10] };
/** The bass above the root -> which chord tone it is. */
const INVERSIONS: Record<number, number> = { 3: 1, 4: 1, 6: 2, 7: 2, 8: 2, 9: 3, 10: 3, 11: 3 };
const TRIAD_FIGURES: Record<number, string> = { 1: "⁶", 2: "⁶₄" };
const SEVENTH_FIGURES: Record<number, string> = { 1: "⁶₅", 2: "⁴₃", 3: "⁴₂" };

/** The suffix in the inversion the bass makes (a seventh's figure replaces its "7"); a bass no figure can say stays a letter. */
function inverted(suffix: string, chord: Omit<Chord, "at">): string {
  if (!chord.bass) return suffix;
  const above = (pitchClass(chord.bass) - pitchClass(chord) + 12) % 12;
  if (above === 0) return suffix;
  const inversion = above === 9 && chord.quality !== "dim7" ? 0 : (INVERSIONS[above] ?? 0);
  const figure = TRIADS.has(chord.quality) ? TRIAD_FIGURES[inversion] : SEVENTHS.has(chord.quality) ? SEVENTH_FIGURES[inversion] : undefined;
  if (!figure) return `${suffix}/${noteText(chord.bass)}`;
  return TRIADS.has(chord.quality) ? suffix + figure : suffix.replace(/7$/, "") + figure;
}

/** ("V", "IV") for a chord that leads to another degree than the tonic; null otherwise. */
function applied(quality: string, offset: number, mode: KeyMode): readonly [head: string, target: string] | null {
  const inKey = (intervals: readonly number[]) => intervals.every((i) => SCALES[mode].has((offset + i) % 12));
  const below = TARGETS[mode][(offset + 1) % 12];
  if (quality in LEADING && below && !inKey(LEADING[quality])) return ["vii", below];
  const target = TARGETS[mode][(offset + 5) % 12];
  const leads = DOMINANTS.has(quality) ? offset !== 7 : quality === "" && !inKey([0, 4, 7]);
  return leads && target ? ["V", target] : null;
}

/** The chord as a numeral in the key: `key` is its "do", and a minor key counts from its "la". */
export function chordNumeral(chord: Omit<Chord, "at">, key: string, mode: KeyMode = "major"): string {
  const tonic = ((KEY_PITCH_CLASS[key] ?? 0) + (mode === "minor" ? 9 : 0)) % 12;
  const offset = (pitchClass(chord) - tonic + 12) % 12;
  // A quality not in the table keeps its own spelling; "m…" (not "maj…") is a minor chord.
  const [lower, suffix] = FORMS[chord.quality] ?? (/^m(?!aj)/.test(chord.quality) ? [true, chord.quality.slice(1)] : [false, chord.quality]);
  const leads = applied(chord.quality, offset, mode);
  if (leads) return `${leads[0]}${inverted(suffix, chord)}/${leads[1]}`;
  const degree = DEGREES[mode][offset];
  return `${lower ? degree.toLowerCase() : degree}${inverted(suffix, chord)}`;
}

/**
 * The music as it is drawn in `notation`: with numerals, each chord carries its label. Only for
 * laying out; the score itself is never changed.
 */
export function labelledChords(music: ScoreMusic, notation: ChordNotation, key: string, mode?: KeyMode): ScoreMusic {
  if (notation === "symbol") return music;
  const keyAt = keyReader(music.measures, key);
  return {
    ...music,
    measures: music.measures.map((measure, i) =>
      measure.chords?.length
        ? { ...measure, chords: measure.chords.map((chord) => ({ ...chord, label: chordNumeral(chord, keyAt(i, chord.at), mode) })) }
        : measure,
    ),
  };
}
