import { describe, expect, it } from "vitest";

import { renderScoreToSvg } from "../player/staticSvg";
import type { ScoreJson } from "../schema/scoreJson";
import type { Degree } from "../schema/types";

const bar = (degree: Degree) => ({ events: [{ type: "note" as const, degree, duration: 1920 }] });

const score = (measures: ScoreJson["measures"]): ScoreJson => ({
  title: "T",
  measures,
  parts: [{ measures: measures.map((_, i) => bar(((i % 7) + 1) as Degree)) }],
});
const roles = (svg: string, role: string) => [...svg.matchAll(new RegExp(`<(text|line)[^>]*data-role="${role}"[^>]*>([^<]*)`, "g"))];

describe("section labels and jump marks", () => {
  it("draws a label as bold italic text with a colon, and a rule when it opens the system", () => {
    const svg = renderScoreToSvg(score([{ label: "Refr" }, {}, {}]), { annotate: true });
    expect(roles(svg, "section-label").map((m) => m[2])).toEqual(["Refr :"]);
    expect(roles(svg, "section-label")[0][0]).toMatch(/font-style="italic"/);
    expect(roles(svg, "section-rule")).toHaveLength(1);
  });

  it("draws no rule for a label in the middle of a system", () => {
    const svg = renderScoreToSvg(score([{}, { label: "Coda" }, {}]), { annotate: true });
    expect(roles(svg, "section-label").map((m) => m[2])).toEqual(["Coda :"]);
    expect(roles(svg, "section-rule")).toHaveLength(0);
  });

  it("writes Fine and D.C. al Fine above the bars that carry them", () => {
    const svg = renderScoreToSvg(score([{}, { navigation: "fine" }, {}, { navigation: "dc_al_fine" }]), { annotate: true });
    expect(roles(svg, "navigation").map((m) => m[2])).toEqual(["Fine", "D.C. al Fine"]);
  });

  it("draws nothing extra for a score without them", () => {
    const svg = renderScoreToSvg(score([{}, {}]), { annotate: true });
    expect(roles(svg, "navigation")).toHaveLength(0);
    expect(roles(svg, "section-label")).toHaveLength(0);
  });
});
