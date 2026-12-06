import { describe, expect, it } from "vitest";

import type { ChordJson, ScoreJson } from "../schema/scoreJson";
import { normalizeScore } from "../schema/normalize";
import { chordPitches } from "./chordNotes";
import { compilePerformance } from "./compilePerformance";

const BAR = 1920; // a bar of 4/4 in ticks (480 per quarter)

const note = { type: "note", degree: 1, duration: BAR } as const;
const melody = (name: string) => ({ name, measures: [{ events: [note] }, { events: [note] }] });

const scoreOf = (parts: string[], chords: ChordJson[][]): ScoreJson => ({
  title: "T",
  measures: chords.map((c) => ({ chords: c })),
  parts: parts.map(melody),
});

const chordsOf = (json: ScoreJson) => compilePerformance(normalizeScore(json)).notes.filter((n) => n.event_id.startsWith("chord:"));

describe("chordPitches", () => {
  it("stacks a triad above its root, with the root in the bass", () => {
    expect(chordPitches({ root: "C", accidental: null, quality: "", bass: null })).toEqual([36, 48, 52, 55]);
    expect(chordPitches({ root: "A", accidental: null, quality: "m", bass: null })).toEqual([45, 57, 60, 64]);
  });

  it("moves the root with a sharp or flat, and takes the bass from a slash chord", () => {
    expect(chordPitches({ root: "B", accidental: "flat", quality: "", bass: null })[1]).toBe(58);
    expect(chordPitches({ root: "G", accidental: null, quality: "", bass: { root: "B", accidental: null } })[0]).toBe(47);
  });

  it("sounds a quality it does not know as its triad, minor when it starts with m", () => {
    expect(chordPitches({ root: "C", accidental: null, quality: "mystery", bass: null }).slice(1)).toEqual([48, 51, 55]);
    expect(chordPitches({ root: "C", accidental: null, quality: "maj13", bass: null }).slice(1)).toEqual([48, 52, 55]);
  });
});

describe("a score of one part with chords", () => {
  it("sounds each chord from where it is written to the next chord or the end of its bar", () => {
    const notes = chordsOf(scoreOf(["Soprano"], [[{ root: "C" }, { root: "G", at: 960 }], [{ root: "F" }]]));
    const spans = (start: number) => [...new Set(notes.filter((n) => n.start === start).map((n) => n.duration))];
    expect(spans(0)).toEqual([960]);
    expect(spans(960)).toEqual([960]);
    expect(spans(BAR)).toEqual([BAR]);
    expect(notes.filter((n) => n.start === 0).map((n) => n.pitch)).toEqual([36, 48, 52, 55]);
  });

  it("plays them with the melody's part, softer than the melody", () => {
    const performance = compilePerformance(normalizeScore(scoreOf(["Soprano"], [[{ root: "C" }], []])));
    const [sung] = performance.notes.filter((n) => !n.event_id.startsWith("chord:"));
    const chord = performance.notes.find((n) => n.event_id.startsWith("chord:"))!;
    expect(chord.part_id).toBe(sung.part_id);
    expect(chord.level).toBeCloseTo((sung.level as number) * 0.6);
  });

  it("is silent without chords", () => {
    expect(chordsOf(scoreOf(["Soprano"], [[], []]))).toEqual([]);
  });

  it("does not change the cues or the parts", () => {
    const withChords = compilePerformance(normalizeScore(scoreOf(["Soprano"], [[{ root: "C" }], []])));
    const without = compilePerformance(normalizeScore(scoreOf(["Soprano"], [[], []])));
    expect(withChords.cues).toEqual(without.cues);
    expect(withChords.parts).toEqual(without.parts);
    expect(withChords.duration).toBe(without.duration);
  });
});

describe("a score of several parts with chords", () => {
  it("leaves the chords silent: the voices carry the harmony", () => {
    expect(chordsOf(scoreOf(["Soprano", "Alto"], [[{ root: "C" }], []]))).toEqual([]);
  });
});
