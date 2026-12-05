import { describe, expect, it } from "vitest";

import type { PerformedNote } from "./types";
import { notesIn, playRange, playScope } from "./start";

const performance = {
  duration: 1920,
  cues: [
    { part_id: "p1", event_id: "a", start: 0, duration: 480 },
    { part_id: "p1", event_id: "b", start: 480, duration: 480 },
    { part_id: "p1", event_id: "c", start: 960, duration: 480 },
    { part_id: "p1", event_id: "a", start: 1440, duration: 480 }, // repeated
  ],
  measures: [
    { measure_id: "m1", start: 0, duration: 960, beat_duration: 480 },
    { measure_id: "m2", start: 960, duration: 960, beat_duration: 480 },
  ],
};

const note = (event_id: string, start: number, duration: number): PerformedNote => ({
  part_id: "p1",
  event_id,
  pitch: 60,
  start,
  duration,
});

describe("playRange", () => {
  it("plays from one selected place to the end, on its first pass", () => {
    expect(playRange(performance, [{ eventId: "b" }])).toEqual({ from: 480, to: 1920 });
    expect(playRange(performance, [{ eventId: "a" }])).toEqual({ from: 0, to: 1920 });
    expect(playRange(performance, [{ measureId: "m2" }])).toEqual({ from: 960, to: 1920 });
  });

  it("plays from one selected note to the end of another, in either order", () => {
    expect(playRange(performance, [{ eventId: "c" }, { eventId: "a" }])).toEqual({ from: 0, to: 1440 });
    expect(playRange(performance, [{ eventId: "b" }, { eventId: "c" }])).toEqual({ from: 480, to: 1440 });
  });

  it("plays selected measures whole", () => {
    expect(playRange(performance, [{ measureId: "m1" }, { eventId: "b" }])).toEqual({ from: 0, to: 960 });
  });

  it("counts a note selected twice (with its syllable) as one place", () => {
    expect(playRange(performance, [{ eventId: "b" }, { eventId: "b" }])).toEqual({ from: 480, to: 1920 });
  });

  it("plays everything when nothing selected is played", () => {
    expect(playRange(performance, [])).toEqual({ from: 0, to: 1920 });
    expect(playRange(performance, [{ measureId: "gone" }])).toEqual({ from: 0, to: 1920 });
  });
});

describe("notesIn", () => {
  const notes = [note("held", 0, 1920), note("a", 0, 480), note("b", 480, 480), note("c", 960, 480)];

  it("drops notes outside the range and cuts the ones crossing its edges", () => {
    expect(notesIn(notes, { from: 480, to: 960 })).toEqual([note("held", 480, 480), note("b", 480, 480)]);
  });

  it("keeps everything over the whole performance", () => {
    expect(notesIn(notes, { from: 0, to: 1920 })).toEqual(notes);
  });
});

describe("playScope", () => {
  it("tells everything, from one place and a passage apart", () => {
    expect(playScope([])).toBe("all");
    expect(playScope([{ eventId: "a" }, { eventId: "a" }])).toBe("from");
    expect(playScope([{ eventId: "a" }, { measureId: "m1" }])).toBe("range");
  });
});
