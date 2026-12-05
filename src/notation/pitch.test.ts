import { describe, expect, it } from "vitest";

import { sharedFixture } from "../testing/sharedFixtures";

import { fromMidi, toMidi } from "./pitch";
import { pitchName } from "./pitchName";

type PitchCase = {
  degree: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  octave: number;
  accidental: "sharp" | "flat" | null;
  key: string;
  midi: number;
};

// The shared parity fixture (see its own `$comment`): the same cases run against the backend's
// `apps/notation/pitch.py` (authoritative) in `backend/tests/test_notation_pitch.py`, so this
// file's `toMidi` cannot silently drift from it.
const pitchFixtureCases: PitchCase[] = sharedFixture<{ cases: PitchCase[] }>("pitch-cases.json")?.cases ?? [];

describe("numbered pitch <-> absolute pitch", () => {
  it("maps degrees of the major scale from the key's tonic", () => {
    expect(toMidi({ degree: 1, octave: 0, accidental: null }, "C")).toBe(60);
    expect(toMidi({ degree: 1, octave: 0, accidental: null }, "Eb")).toBe(63);
    expect(toMidi({ degree: 5, octave: -1, accidental: null }, "Eb")).toBe(58);
    expect(toMidi({ degree: 4, octave: 0, accidental: "sharp" }, "C")).toBe(66);
    expect(toMidi({ degree: 7, octave: 1, accidental: "flat" }, "C")).toBe(82);
  });

  it("round-trips every scale note of every key", () => {
    for (const key of ["C", "Eb", "F#", "Bb"])
      for (let degree = 1; degree <= 7; degree++)
        for (const octave of [-2, 0, 1]) {
          const note = { degree: degree as 1, octave, accidental: null };
          expect(fromMidi(toMidi(note, key), key)).toEqual(note);
        }
  });

  it("spells a note outside the scale as the degree below with a sharp", () => {
    expect(fromMidi(61, "C")).toEqual({ degree: 1, octave: 0, accidental: "sharp" });
  });

  it("matches the shared fixture (parity with the backend's authoritative toMidi)", () => {
    for (const c of pitchFixtureCases)
      expect(toMidi({ degree: c.degree, octave: c.octave, accidental: c.accidental }, c.key)).toBe(
        c.midi,
      );
  });

  it("names pitches with their octave", () => {
    expect(pitchName(60)).toBe("C4");
    expect(pitchName(63)).toBe("E♭4");
  });
});
