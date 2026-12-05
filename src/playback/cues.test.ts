import { describe, expect, it } from "vitest";

import type { Cue, PlayedMeasure } from "./types";
import { constantClock, tickClock } from "./clock";
import { cueTrack, playingBeat, playingEventIds } from "./cues";

const cue = (event_id: string, start: number, duration: number, part_id = "p1"): Cue => ({
  part_id,
  event_id,
  start,
  duration,
});

// one tick per second, so seconds read as ticks
const measure = (measure_id: string, start: number, duration: number, beat_duration = 2): PlayedMeasure => ({
  measure_id,
  start,
  duration,
  beat_duration,
});

const track = cueTrack(
  {
    cues: [cue("long", 0, 8, "p2"), cue("a", 0, 2), cue("b", 2, 2), cue("r", 4, 4), cue("a", 8, 2)],
    measures: [measure("m1", 0, 8), measure("m1", 8, 2), measure("m2", 10, 3, 1)],
  },
  constantClock(1),
);

describe("playingEventIds", () => {
  it("lists what is sounding, the most recent start last", () => {
    expect(playingEventIds(track, 0)).toEqual(["long", "a"]);
    expect(playingEventIds(track, 2.5)).toEqual(["long", "b"]);
    expect(playingEventIds(track, 5)).toEqual(["long", "r"]);
  });

  it("includes rests and lets an event end exactly where the next begins", () => {
    expect(playingEventIds(track, 4)).toEqual(["long", "r"]);
  });

  it("keeps only the events of the parts asked for", () => {
    expect(playingEventIds(track, 0, (part) => part === "p2")).toEqual(["long"]);
    expect(playingEventIds(track, 0, (part) => part === "p1")).toEqual(["a"]);
  });

  it("finds an event again on its repeat", () => {
    expect(playingEventIds(track, 9)).toEqual(["a"]);
  });

  it("is empty before the start and after the end", () => {
    expect(playingEventIds(track, -1)).toEqual([]);
    expect(playingEventIds(track, 10)).toEqual([]);
  });

  it("knows the longest cue", () => {
    expect(track.longest).toBe(8);
    expect(cueTrack({ cues: [], measures: [] }, constantClock(1)).longest).toBe(0);
  });
});

describe("playingBeat", () => {
  it("finds the measure and the beat within it", () => {
    expect(playingBeat(track, 0)).toEqual({
      pass: 0,
      measureId: "m1",
      beat: 0,
      downbeat: true,
      beatDuration: 2,
      measureDuration: 8,
    });
    expect(playingBeat(track, 5.9)).toMatchObject({ pass: 0, beat: 2 });
  });

  it("has no downbeat in a pickup bar, which starts inside its bar", () => {
    const pickup = cueTrack(
      { cues: [], measures: [{ ...measure("m0", 0, 2), phase: 6 }, measure("m1", 2, 8)] },
      constantClock(1),
    );
    expect(playingBeat(pickup, 0)).toMatchObject({ measureId: "m0", beat: 0, downbeat: false });
    expect(playingBeat(pickup, 2)).toMatchObject({ measureId: "m1", beat: 0, downbeat: true });
  });

  it("tells passes through a repeated measure apart", () => {
    expect(playingBeat(track, 8)).toMatchObject({ pass: 1, measureId: "m1", beat: 0 });
  });

  it("counts beats of each measure's own length", () => {
    expect(playingBeat(track, 12)).toMatchObject({ pass: 2, measureId: "m2", beat: 2 });
  });

  it("is null before the start and after the end", () => {
    expect(playingBeat(track, -0.5)).toBeNull();
    expect(playingBeat(track, 13)).toBeNull();
  });
});
