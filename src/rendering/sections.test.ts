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
  it("draws a label as bold italic text with a colon, and no rule after it", () => {
    const svg = renderScoreToSvg(score([{ label: "Refr" }, {}, {}]), { annotate: true });
    expect(roles(svg, "section-label").map((m) => m[2])).toEqual(["Refr :"]);
    expect(roles(svg, "section-label")[0][0]).toMatch(/font-style="italic"/);
    expect(svg).not.toMatch(/section-rule/);
  });

  it("writes Fine and D.C. al Fine above the bars that carry them", () => {
    const svg = renderScoreToSvg(score([{}, { navigation: "fine" }, {}, { navigation: "dc_al_fine" }]), { annotate: true });
    expect(roles(svg, "navigation").map((m) => m[2])).toEqual(["Fine", "D.C. al Fine"]);
  });

  it("draws the Segno and Coda signs over their bars", () => {
    const svg = renderScoreToSvg(score([{ segno: true }, { navigation: "ds_al_coda" }, { coda: true }]), { annotate: true });
    expect(roles(svg, "navigation").map((m) => m[2])).toEqual(["D.S. al Coda"]);
    expect(svg).toMatch(/data-role="segno"/);
    expect(svg).toMatch(/data-role="coda"/);
  });

  it("draws nothing extra for a score without them", () => {
    const svg = renderScoreToSvg(score([{}, {}]), { annotate: true });
    expect(roles(svg, "navigation")).toHaveLength(0);
    expect(roles(svg, "section-label")).toHaveLength(0);
  });
});
