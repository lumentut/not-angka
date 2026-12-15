import { describe, expect, it } from "vitest";

import { loadScore } from "../player/loadScore";
import { parseChord } from "./chords";
import { chordNotationOf, chordNumeral } from "./numerals";

const numeral = (symbol: string, key = "C", mode?: "minor") => chordNumeral(parseChord(symbol)!, key, mode);

describe("chordNumeral", () => {
  it("reads degrees and qualities in the key", () => {
    expect(["C", "Dm", "G7", "Am7", "Bdim", "Fmaj7", "Bb"].map((c) => numeral(c))).toEqual(["I", "ii", "V7", "vi7", "vii°", "IVmaj7", "♭VII"]);
    expect([numeral("D", "D"), numeral("A7", "D")]).toEqual(["I", "V7"]);
  });

  it("figures inversions, and keeps a bass no figure can say", () => {
    expect(["C/E", "C/G", "G7/B", "G7/F", "C/D"].map((c) => numeral(c))).toEqual(["I⁶", "I⁶₄", "V⁶₅", "V⁴₂", "I/D"]);
  });

  it("names chords that lead elsewhere", () => {
    expect(["D7", "E", "F#dim"].map((c) => numeral(c))).toEqual(["V7/V", "V/vi", "vii°/V"]);
  });

  it("counts a minor key from its la", () => {
    expect(["Am", "Dm", "E7", "G"].map((c) => numeral(c, "C", "minor"))).toEqual(["i", "iv", "V7", "VII"]);
  });
});

describe("a score's chords by its style", () => {
  const score = (style_profile?: string) => ({
    settings: { key: "G", time: "4/4", ...(style_profile && { style_profile }) },
    measures: [{ chords: [{ at: 0, root: "D" as const, accidental: null, quality: "7", bass: null }] }],
    parts: [{ name: "S", measures: [{ events: [{ type: "note" as const, degree: 1 as const, duration: 1920 }] }] }],
  });
  const drawn = (style?: string) =>
    loadScore(score(style) as never).pages[0].systems[0].markings.chords.map((c) => c.text);

  it("writes numerals for the Classical style and symbols otherwise", () => {
    expect(drawn("classical")).toEqual(["V7"]);
    expect(drawn("contemporary")).toEqual(["D7"]);
    expect(drawn()).toEqual(["D7"]);
    expect(chordNotationOf("traditional_hymn")).toBe("numeral");
  });

  it("leaves the score itself alone", () => {
    const loaded = loadScore(score("classical") as never);
    expect(loaded.view.music.measures[0].chords?.[0]).not.toHaveProperty("label");
  });
});
