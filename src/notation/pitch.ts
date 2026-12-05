import type { Accidental, Degree } from "../schema/types";

/**
 * Numbered pitch <-> absolute pitch. A score stores the key-relative spelling the user writes
 * (degree, octave, accidental); the sounding pitch is derived from the key here.
 *
 * This is a client-side mirror, not the authority: `backend/apps/notation/pitch.py` (`to_midi`)
 * is authoritative for anything that affects persistence or playback, because the backend cannot
 * trust client-computed pitch (root CLAUDE.md §2). This copy exists only so note entry stays
 * instant and undoable without a round trip per keystroke (§7.2 "ordinary editor operations
 * responsive"). `docs/fixtures/pitch-cases.json` is a shared parity fixture both sides' tests run
 * the same cases through; keep `toMidi` in step with `to_midi` or that test fails here.
 *
 * `1` is the tonic in the octave starting at middle C (C4 = 60).
 */
export type Spelling = {
  degree: Degree;
  octave: number;
  accidental: Accidental | null;
};

/** Semitones above the tonic for degrees 1..7 of the major scale. */
const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11] as const;

const ACCIDENTAL_SHIFT: Record<Accidental, number> = { sharp: 1, flat: -1 };

/** Pitch class of every key the score settings allow (same list as the backend `KEYS`). */
export const KEY_PITCH_CLASS: Record<string, number> = {
  C: 0,
  "C#": 1,
  D: 2,
  Eb: 3,
  E: 4,
  F: 5,
  "F#": 6,
  G: 7,
  Ab: 8,
  A: 9,
  Bb: 10,
  B: 11,
};

/** MIDI note number of middle C (C4). */
export const MIDDLE_C = 60;

/** MIDI note number of a written note in `key` (unknown keys are read as C). */
export function toMidi(note: Spelling, key: string): number {
  const tonic = MIDDLE_C + (KEY_PITCH_CLASS[key] ?? 0);
  const accidental = note.accidental ? ACCIDENTAL_SHIFT[note.accidental] : 0;
  return tonic + MAJOR_STEPS[note.degree - 1] + accidental + 12 * note.octave;
}

type Written = Pick<Spelling, "degree" | "accidental">;

/**
 * Chromatic notes numbered notation writes the other way round (each the same pitch, in the same
 * octave): ♭2 as ♯1, ♭5 as ♯4, ♭6 as ♯5, and ♯6 as ♭7. Between 2 and 3 either is fine.
 */
const PREFERRED: Record<string, Written> = {
  "2:flat": { degree: 1, accidental: "sharp" },
  "5:flat": { degree: 4, accidental: "sharp" },
  "6:flat": { degree: 5, accidental: "sharp" },
  "6:sharp": { degree: 7, accidental: "flat" },
};

/** How numbered notation writes a pitch: as spelled, or the usual way for the notes above. */
export function preferredSpelling(spelling: Spelling): Spelling {
  const preferred = spelling.accidental && PREFERRED[`${spelling.degree}:${spelling.accidental}`];
  return preferred ? { ...preferred, octave: spelling.octave } : spelling;
}

/**
 * The spelling with `accidental` that `written` is the preferred way of writing, or null: ♯1 is
 * how a ♭2 is written, so `spelledWith(♯1, "flat")` is ♭2. Lets a toggle take a ♭ off a ♯1.
 */
export function spelledWith(written: Spelling, accidental: Accidental): Spelling | null {
  for (const [from, to] of Object.entries(PREFERRED)) {
    const [degree, spelled] = from.split(":");
    if (spelled === accidental && to.degree === written.degree && to.accidental === written.accidental)
      return { degree: Number(degree) as Degree, octave: written.octave, accidental };
  }
  return null;
}

/**
 * The spelling of a MIDI note in `key`: a scale note when it is one, otherwise the degree below
 * raised by a sharp, written the preferred way (♭7, not ♯6). MIDI import may offer other flats.
 */
export function fromMidi(midi: number, key: string): Spelling {
  const tonic = MIDDLE_C + (KEY_PITCH_CLASS[key] ?? 0);
  const offset = midi - tonic;
  const octave = Math.floor(offset / 12);
  const step = offset - octave * 12;
  const exact = MAJOR_STEPS.indexOf(step as (typeof MAJOR_STEPS)[number]);
  if (exact >= 0)
    return { degree: (exact + 1) as Degree, octave, accidental: null };
  const below = MAJOR_STEPS.indexOf((step - 1) as (typeof MAJOR_STEPS)[number]);
  return preferredSpelling({ degree: (below + 1) as Degree, octave, accidental: "sharp" });
}

/** The scale degree (1..7) a MIDI note is in `key`, or null when it is not a scale note. */
export function scaleDegreeOf(midi: number, key: string): Degree | null {
  const step = (((midi - (KEY_PITCH_CLASS[key] ?? 0)) % 12) + 12) % 12;
  const index = MAJOR_STEPS.indexOf(step as (typeof MAJOR_STEPS)[number]);
  return index >= 0 ? ((index + 1) as Degree) : null;
}
