import { describe, expect, it } from "vitest";

import { renderScoreToSvg } from "./staticSvg";
import type { ScoreJson } from "../schema/scoreJson";

const score: ScoreJson = {
  title: "Rain & <Sun>",
  measures: [{ barline: "final" }],
  parts: [{ measures: [{ events: [{ type: "note", degree: 5, duration: 960, lyrics: ["la"] }, { type: "note", degree: 3, duration: 960 }] }] }],
};

describe("renderScoreToSvg", () => {
  it("draws the score as one standalone SVG, black on white, with the title escaped", () => {
    const svg = renderScoreToSvg(score);
    expect(svg).toMatch(/^<\?xml[^>]*\?>\n<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/);
    expect(svg).toContain("<title>Rain &#38; &#60;Sun&#62;</title>");
    expect(svg).toContain('fill="#000"');
    expect(svg).toContain(">5</text>");
    expect(svg).toContain(">la</text>");
    expect(() => new DOMParser().parseFromString(svg, "image/svg+xml")).not.toThrow();
    expect(new DOMParser().parseFromString(svg, "image/svg+xml").querySelector("parsererror")).toBeNull();
  });

  it("takes a style and can tell which score element each shape draws", () => {
    const svg = renderScoreToSvg(score, { style: { ink: "#abcdef", rule: "#123456", page: "#fedcba" }, annotate: true });
    expect(svg).toContain('fill="#abcdef"');
    expect(svg).toContain('fill="#fedcba"');
    expect(svg).toMatch(/data-role="digit" data-owner="p1_1_1"/);
  });

  it("is deterministic", () => {
    expect(renderScoreToSvg(score)).toBe(renderScoreToSvg(score));
  });
});
