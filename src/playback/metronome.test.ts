import { describe, expect, it } from "vitest";

import { clicksIn } from "./metronome";

const measures = [
  { measure_id: "m1", start: 0, duration: 960, beat_duration: 480 }, // 2/4
  { measure_id: "m2", start: 960, duration: 720, beat_duration: 240 }, // 3/8
];

describe("clicksIn", () => {
  it("clicks every beat, accenting each measure's first", () => {
    expect(clicksIn(measures, { from: 0, to: 1680 })).toEqual([
      { start: 0, downbeat: true },
      { start: 480, downbeat: false },
      { start: 960, downbeat: true },
      { start: 1200, downbeat: false },
      { start: 1440, downbeat: false },
    ]);
  });

  it("clicks only inside the range played", () => {
    expect(clicksIn(measures, { from: 480, to: 1200 }).map((c) => c.start)).toEqual([480, 960]);
  });

  it("accents a short measure that starts on beat one (no pickup set)", () => {
    const short = [{ measure_id: "m0", start: 0, duration: 480, beat_duration: 480 }];
    expect(clicksIn(short, { from: 0, to: 480 })).toEqual([{ start: 0, downbeat: true }]);
  });

  it("does not accent a pickup bar: its first beat is not beat one", () => {
    const pickup = [
      { measure_id: "m0", start: 0, duration: 480, beat_duration: 480, phase: 1440 },
      { measure_id: "m1", start: 480, duration: 1920, beat_duration: 480, phase: 0 },
    ];
    expect(clicksIn(pickup, { from: 0, to: 960 })).toEqual([
      { start: 0, downbeat: false },
      { start: 480, downbeat: true },
    ]);
  });
});
