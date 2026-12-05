import { describe, expect, it } from "vitest";

import type { ScoreEvent } from "../schema/types";

import { beamGroups, durationLines, sliceMeasure } from "./rhythm";
import { parseMeter } from "./time";

const note = (id: string, duration: number): ScoreEvent =>
  ({ id, type: "note", degree: 1, octave: 0, accidental: null, duration, tie: false, beam: null, lyrics: [] }) as ScoreEvent;

const EIGHTH = 240;
const six8 = parseMeter("6/8");

const lines = (durations: number[], meter = six8) => sliceMeasure(durations.map((d, i) => note(`e${i}`, d)), meter).map((s) => s.lines);

describe("6/8 is written in two groups of three eighths, each under a line", () => {
  it("gives an eighth one line, like an eighth anywhere else", () => {
    expect(lines([EIGHTH, EIGHTH, EIGHTH, EIGHTH, EIGHTH, EIGHTH])).toEqual([1, 1, 1, 1, 1, 1]);
  });

  it("puts a line over a dotted quarter and over a quarter and an eighth too", () => {
    expect(lines([720, 480, EIGHTH])).toEqual([1, 1, 1, 1, 1, 1]);
  });

  it("gives a sixteenth two lines", () => {
    expect(lines([120, 120, 240, 720])).toEqual([2, 2, 1, 1, 1, 1]);
  });

  it("joins a group's pieces under one line, and keeps the two groups apart", () => {
    const events = [note("a", 720), note("b", 480), note("c", EIGHTH)];
    const slices = sliceMeasure(events, six8);
    expect(beamGroups(slices, events)).toEqual([
      { first: 0, last: 2 },
      { first: 3, last: 5 },
    ]);
    expect(slices.map((s) => s.beat)).toEqual([0, 0, 0, 1, 1, 1]);
    expect(durationLines(slices, { first: 3, last: 5 })).toEqual([{ first: 3, last: 5, level: 1 }]);
  });

  it("leaves simple meters as they were", () => {
    expect(lines([EIGHTH, EIGHTH, 480], parseMeter("2/4"))).toEqual([1, 1, 0]);
    expect(lines([EIGHTH, EIGHTH, EIGHTH], parseMeter("3/8"))).toEqual([0, 0, 0]);
  });
});
