import { describe, expect, it } from "vitest";

import { compilePerformance } from "../performance/compilePerformance";
import { renderScoreToSvg } from "../player/staticSvg";
import { normalizeScore } from "../schema/normalize";
import type { ScoreJson } from "../schema/scoreJson";
import type { Degree } from "../schema/types";

const note = (degree: number, duration: number, octave = 0) => ({ type: "note" as const, degree: degree as Degree, duration, octave });
const quarters = (octave = 0) => [1, 2, 3, 4].map((degree) => note(degree, 480, octave));
const score = (fermatas: number[] | undefined, soprano = quarters(), alto = [note(1, 960), note(2, 960)]): ScoreJson => ({
  title: "T",
  measures: [{ ...(fermatas ? { fermatas } : {}) }],
  parts: [
    { name: "Soprano", abbreviation: "S.", measures: [{ events: soprano }] },
    { name: "Alto", abbreviation: "A.", measures: [{ events: alto }] },
  ],
});
const arches = (svg: string) =>
  [...svg.matchAll(/<path[^>]*data-role="fermata"[^>]*d="M ([\d.]+) (-?[\d.]+)/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]) }));
const textXs = (svg: string, role: string) =>
  [...svg.matchAll(new RegExp(`<text[^>]*data-role="${role}"[^>]*x="([\\d.]+)"`, "g"))].map((m) => Number(m[1]));
const draw = (input: ScoreJson) => renderScoreToSvg(input, { annotate: true });

describe("fermatas", () => {
  it("draws one only, over the first part's note", () => {
    const svg = draw(score([480]));
    expect(arches(svg)).toHaveLength(1);
    expect(textXs(svg, "digit")[1] - 7.5).toBeCloseTo(arches(svg)[0].x);
  });

  it("draws it over the dot where the first part holds a longer note", () => {
    const svg = draw(score([480], [note(1, 960), note(2, 960)], quarters()));
    expect(arches(svg)).toHaveLength(1);
    expect(textXs(svg, "continuation")[0] - 7.5).toBeCloseTo(arches(svg)[0].x);
  });

  it("stands on the chords' line, and over a chord on the same beat", () => {
    const withChord = (at: number): ScoreJson => ({ ...score([960]), measures: [{ fermatas: [960], chords: [{ at, root: "C" }] }] });
    const chordY = (svg: string) => Number(svg.match(/<text[^>]*data-role="chord"[^>]*y="(-?[\d.]+)"/)![1]);
    const apart = draw(withChord(0));
    expect(arches(apart)[0].y - 7.5 / 2).toBeCloseTo(chordY(apart));
    const met = draw(withChord(960));
    expect(arches(met)[0].y).toBeLessThan(chordY(met) - 13 / 2);
  });

  it("draws none for a bar without them, or past its notes", () => {
    expect(arches(draw(score(undefined)))).toEqual([]);
    expect(arches(draw(score([1920])))).toEqual([]);
  });

  it("plays the longest note starting there at half tempo", () => {
    const performance = compilePerformance(normalizeScore(score([960])));
    expect(performance.tempo_changes).toEqual([{ start: 960, tempo: performance.tempo / 2 }]);
  });
});
