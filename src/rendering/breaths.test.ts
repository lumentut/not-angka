import { describe, expect, it } from "vitest";

import { renderScoreToSvg } from "../player/staticSvg";
import type { ScoreJson } from "../schema/scoreJson";
import type { Degree } from "../schema/types";

const quarters = [1, 2, 3, 4].map((degree) => ({ type: "note" as const, degree: degree as Degree, duration: 480 }));
const score = (breaths: number[] | undefined): ScoreJson => ({
  title: "T",
  measures: [{ ...(breaths ? { breaths } : {}) }],
  parts: [
    { name: "Soprano", abbreviation: "S.", measures: [{ events: quarters }] },
    { name: "Alto", abbreviation: "A.", measures: [{ events: quarters }] },
  ],
});
const breathXs = (svg: string) => [...svg.matchAll(/<path[^>]*data-role="breath"[^>]*d="M ([\d.]+)/g)].map((m) => Number(m[1]));
const digitXs = (svg: string) => [...svg.matchAll(/<text[^>]*data-role="digit"[^>]*x="([\d.]+)"/g)].map((m) => Number(m[1]));

describe("breath marks", () => {
  it("draws a comma above every part between the notes either side of the tick", () => {
    const svg = renderScoreToSvg(score([960]), { annotate: true });
    const xs = breathXs(svg);
    expect(xs).toHaveLength(2); // one per part
    const [, second, third] = digitXs(svg);
    expect(xs[0]).toBeGreaterThan(second);
    expect(xs[0]).toBeLessThan(third);
  });

  it("draws one at the end of the bar, before the bar line", () => {
    expect(breathXs(renderScoreToSvg(score([1920]), { annotate: true }))).toHaveLength(2);
  });

  it("draws none for a bar without them", () => {
    expect(breathXs(renderScoreToSvg(score(undefined), { annotate: true }))).toEqual([]);
  });
});
