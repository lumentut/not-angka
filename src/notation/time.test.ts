import { describe, expect, it } from "vitest";

import { clampDuration, isValidTime, metersOf, parseMeter, totalTicks } from "./time";

describe("time", () => {
  it("reads time signatures as beats of a note value, in ticks", () => {
    expect(parseMeter("2/4")).toEqual({ beats: 2, beatUnit: 4, beatTicks: 480, groupTicks: 480, measureTicks: 960 });
    expect(parseMeter("6/8").measureTicks).toBe(1440);
  });

  it("groups compound meters by the dotted quarter and keeps the beat an eighth", () => {
    for (const time of ["6/8", "9/8", "12/8"]) {
      expect(parseMeter(time)).toMatchObject({ beatTicks: 240, groupTicks: 720 });
    }
    expect(parseMeter("3/8")).toMatchObject({ groupTicks: 240 });
    expect(parseMeter("5/8")).toMatchObject({ groupTicks: 240 });
    expect(parseMeter("nonsense")).toEqual(parseMeter("4/4"));
    expect(isValidTime("3/4")).toBe(true);
    expect(isValidTime("3/5")).toBe(false);
  });

  it("keeps a measure's time signature in force until the next change", () => {
    const meters = metersOf([{ time: null }, { time: "3/4" }, { time: null }], "2/4");
    expect(meters.map((m) => m.beats)).toEqual([2, 3, 3]);
  });

  it("snaps durations to the tick grid and range", () => {
    expect(clampDuration(100)).toBe(90);
    expect(clampDuration(0)).toBe(30);
    expect(clampDuration(1e6)).toBe(7680);
    expect(totalTicks([{ duration: 480 }, { duration: 240 }])).toBe(720);
  });
});
