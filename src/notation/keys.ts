import type { ScoreMeasure } from "../schema/types";

import { fromMidi, KEY_PITCH_CLASS, toMidi, type Spelling } from "./pitch";

/**
 * Key changes (ADR 0010): a measure's `key` sets "1 =" from that bar on, until the next change,
 * as `time` does for the meter. It may take over partway through the bar, at `key_at` (ADR 0017).
 * Digits are always read in the key in force where they start.
 */

/**
 * How a key signature is named: by its "do" (major) or by its "la" (minor, the relative minor).
 * Only the name changes: digits and pitches are read from the "do" either way.
 */
export type KeyMode = "major" | "minor";

/** The "la" of each "do". */
const LA_OF: Record<string, string> = {
  C: "A", "C#": "A#", D: "B", Eb: "C", E: "C#", F: "D", "F#": "D#", G: "E", Ab: "F", A: "F#", Bb: "G", B: "G#",
};

export const laOf = (key: string): string => LA_OF[key] ?? key;

/** The key ("do") whose "la" is `la`, or null. */
export const keyOfLa = (la: string): string | null => Object.keys(LA_OF).find((key) => LA_OF[key] === la) ?? null;

/** The key as the title block and the status line name it: "do = C" or "la = A". */
export const keyName = (key: string, mode?: KeyMode): string =>
  mode === "minor" ? `la = ${laOf(key)}` : `do = ${key}`;

/** The key as a change above the music writes it: "1 = C" or "6 = A". */
export const keyMarkText = (key: string, mode?: KeyMode): string =>
  mode === "minor" ? `6 = ${laOf(key)}` : `1 = ${key}`;

/** What the key rules read of a measure. */
type KeyedMeasure = { key?: string | null; key_at?: number };

/** Every key a score may be in, in chromatic order (the backend's `KEYS`). */
export const KEYS: readonly string[] = Object.keys(KEY_PITCH_CLASS);

/** Whether the score settings allow this key (the backend's `KEYS`). */
export const isKey = (key: string): boolean => key in KEY_PITCH_CLASS;

/**
 * The key in force in every measure from its change on (its end): a measure's own `key` holds
 * until the next change. Before a change partway through a bar (`key_at`) the old key goes on.
 */
export function keysOf(measures: readonly KeyedMeasure[], scoreKey: string): string[] {
  let current = scoreKey;
  return measures.map((m) => {
    if (m.key && isKey(m.key)) current = m.key;
    return current;
  });
}

/** Where a measure's key change takes over: ticks from the bar's start (0 = the whole bar). */
export const keyChangeAt = (measure: KeyedMeasure): number => Math.max(0, measure.key_at ?? 0);

/**
 * The key a note starting `tick` ticks into bar `index` is read in: the bar's new key from its
 * `key_at` on, the key before the bar until then.
 */
export function keyReader(measures: readonly KeyedMeasure[], scoreKey: string): (index: number, tick: number) => string {
  const keys = keysOf(measures, scoreKey);
  return (index, tick) => {
    const before = index === 0 ? scoreKey : (keys[index - 1] ?? scoreKey);
    const measure = measures[index];
    return measure && tick >= keyChangeAt(measure) ? (keys[index] ?? before) : before;
  };
}

/** A change of key written at a bar: the key before it, the key from it on, and where it takes over. */
export type KeyChange = { from: string; to: string; at: number };

/**
 * The key change at each measure, or null where the key goes on. A change at the start of the
 * first bar is the score's key (the title block shows it), so it is not one; partway through the
 * first bar it is.
 */
export function keyChanges(measures: readonly KeyedMeasure[], scoreKey: string): (KeyChange | null)[] {
  const keys = keysOf(measures, scoreKey);
  return keys.map((to, i) => {
    const from = i === 0 ? scoreKey : keys[i - 1];
    const at = keyChangeAt(measures[i]);
    return (i > 0 || at > 0) && to !== from ? { from, to, at } : null;
  });
}

/** The same sounding pitch written in another key (5 in D is 3 in F). */
export const respell = (note: Spelling, from: string, to: string): Spelling => fromMidi(toMidi(note, from), to);

/**
 * The fields to change for a bar's key change to take over `at` ticks into the bar (0 = from its
 * start). Partway through, the bar also goes on to the next line there (`split_at`), so the
 * new key opens that line with "1 =" and its box (ADR 0017). Back at the start, a line break that
 * went with the old place is taken away; any other split of the bar is left as it is.
 */
export function keyStartPatch(measure: Pick<ScoreMeasure, "key_at" | "split_at">, at: number): Pick<ScoreMeasure, "key_at" | "split_at"> {
  if (at > 0) return { key_at: at, split_at: at };
  const previous = keyChangeAt(measure);
  const wentWithChange = previous > 0 && measure.split_at === previous;
  return { key_at: 0, split_at: wentWithChange ? null : (measure.split_at ?? null) };
}
