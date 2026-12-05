import { describe, expect, it } from "vitest";

import { constantClock, tickClock } from "./clock";

const base = { tempo: 120, ticks_per_quarter: 480 };

describe("tickClock", () => {
  it("is one steady pace without tempo changes (a quarter note is half a second at 120)", () => {
    const clock = tickClock({ ...base, tempo_changes: [] });
    expect(clock.seconds(480)).toBeCloseTo(0.5);
    expect(clock.tick(2)).toBeCloseTo(1920);
    expect(tickClock(base).seconds(960)).toBeCloseTo(1); // older servers send no changes
  });

  it("changes pace at each change: slower is longer, and time is added up across them", () => {
    // 4 quarters at 120 (2 s), then 4 quarters at 60 (4 s), then at 120 again
    const clock = tickClock({ ...base, tempo_changes: [{ start: 1920, tempo: 60 }, { start: 3840, tempo: 120 }] });
    expect(clock.seconds(1920)).toBeCloseTo(2);
    expect(clock.seconds(2400)).toBeCloseTo(3); // a quarter into the slow bar
    expect(clock.seconds(3840)).toBeCloseTo(6);
    expect(clock.seconds(4320)).toBeCloseTo(6.5);
  });

  it("is the inverse of itself everywhere, including exactly on a change", () => {
    const clock = tickClock({ ...base, tempo_changes: [{ start: 1920, tempo: 60 }, { start: 3840, tempo: 90 }] });
    for (const tick of [0, 1, 960, 1919, 1920, 1921, 3000, 3840, 5000, 9000]) {
      expect(clock.tick(clock.seconds(tick))).toBeCloseTo(tick, 6);
    }
  });

  it("takes a change at tick 0 as the start tempo", () => {
    const clock = tickClock({ ...base, tempo_changes: [{ start: 0, tempo: 60 }] });
    expect(clock.seconds(480)).toBeCloseTo(1);
  });

  it("scales every tempo with the one asked for, so changes keep their proportions", () => {
    const changes = { ...base, tempo_changes: [{ start: 1920, tempo: 60 }] };
    const half = tickClock(changes, 60); // half the score's 120
    expect(half.seconds(1920)).toBeCloseTo(4);
    expect(half.seconds(3840)).toBeCloseTo(12); // the slow bar takes twice as long as the first
    expect(tickClock(changes, null).seconds(1920)).toBeCloseTo(2);
  });

  it("goes on at the nearest pace before the start and past the end", () => {
    const clock = tickClock({ ...base, tempo_changes: [{ start: 1920, tempo: 60 }] });
    expect(clock.seconds(-480)).toBeCloseTo(-0.5);
    expect(clock.seconds(1920 + 960)).toBeCloseTo(2 + 2);
  });
});

describe("constantClock", () => {
  it("is a straight line", () => {
    const clock = constantClock(0.01);
    expect([clock.seconds(50), clock.tick(0.5)]).toEqual([0.5, 50]);
  });
});
