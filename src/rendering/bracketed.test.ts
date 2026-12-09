import { describe, expect, it } from "vitest";

import { renderScoreToSvg } from "../player/staticSvg";
import type { ScoreJson } from "../schema/scoreJson";

const score = (bracketed: boolean): ScoreJson => ({
  title: "T",
  measures: [{}],
  parts: [{ measures: [{ events: [{ type: "note", degree: 1, duration: 960 }, { type: "rest", duration: 960, ...(bracketed ? { bracketed } : {}) }] }] }],
});
const parens = (svg: string) => [...svg.matchAll(/<text[^>]*data-role="paren"[^>]*>([^<]*)/g)].map((m) => m[1]);

describe("a bracketed note or rest", () => {
  it("is drawn in parentheses", () => {
    expect(parens(renderScoreToSvg(score(true), { annotate: true }))).toEqual(["(", ")"]);
  });

  it("is plain otherwise", () => {
    expect(parens(renderScoreToSvg(score(false), { annotate: true }))).toEqual([]);
  });
});
