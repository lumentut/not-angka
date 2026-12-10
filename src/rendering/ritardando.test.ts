import { describe, expect, it } from "vitest";

import { compilePerformance } from "../performance/compilePerformance";
import { renderScoreToSvg } from "../player/staticSvg";
import { normalizeScore } from "../schema/normalize";
import type { ScoreJson } from "../schema/scoreJson";
import type { Degree, Direction } from "../schema/types";

const quarters = [1, 2, 3, 4].map((degree) => ({ type: "note" as const, degree: degree as Degree, duration: 480 }));
const rit: Direction = { type: "ritardando", at: 960, end: { measure: "m2", at: 480 } };
const score = (directions: Direction[]): ScoreJson => ({
  title: "T",
  measures: [{ id: "m1", directions }, { id: "m2" }],
  parts: [{ name: "Soprano", abbreviation: "S.", measures: [{ events: quarters }, { events: quarters }] }],
});
const draw = (directions: Direction[]) => renderScoreToSvg(score(directions), { annotate: true });

describe("ritardando", () => {
  it("writes rit. with a dashed line", () => {
    const svg = draw([rit]);
    expect(svg).toMatch(/<text[^>]*data-role="ritardando"[^>]*>rit\.<\/text>/);
    expect(svg.match(/<line[^>]*data-role="ritardando"/g)!.length).toBeGreaterThan(3);
  });

  it("keeps clear of the duration lines under it", () => {
    const eighths = Array.from({ length: 8 }, () => ({ type: "note" as const, degree: 6 as Degree, duration: 240 }));
    const svg = renderScoreToSvg(
      { ...score([]), measures: [{ id: "m1", directions: [{ type: "ritardando", at: 0, end: { measure: "m1", at: 1680 } }] }], parts: [{ name: "S", measures: [{ events: eighths }] }] },
      { annotate: true },
    );
    const y = (pattern: RegExp) => Number(svg.match(pattern)![1]);
    const dashes = y(/<line[^>]*data-role="ritardando"[^>]*y1="(-?[\d.]+)"/);
    const beam = y(/<line[^>]*data-role="duration-line"[^>]*y1="(-?[\d.]+)"/);
    expect(beam - dashes).toBeGreaterThan(8);
  });

  it("draws nothing for a score without one", () => {
    expect(draw([])).not.toContain('data-role="ritardando"');
  });

  it("slows step by step to its last note, then returns to tempo", () => {
    const { tempo, tempo_changes: changes = [] } = compilePerformance(normalizeScore(score([rit])));
    const slowing = changes.slice(0, -1).map((c) => c.tempo);
    expect(slowing).toEqual([...slowing].sort((a, b) => b - a));
    expect(changes.at(-2)).toEqual({ start: 2400, tempo: Number((tempo * 0.7).toFixed(3)) });
    expect(changes.at(-1)).toEqual({ start: 2880, tempo });
  });
});
