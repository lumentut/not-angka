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
const marks = (svg: string) => [...svg.matchAll(/<text[^>]*data-role="tempo-mark"[^>]*x="([\d.]+)"[^>]*>([^<]*)/g)];
const texts = (svg: string) => [...svg.matchAll(/<text[^>]*data-role="tempo-mark"[^>]*>([^<]*)/g)].map((m) => m[1]);

describe("tempo marks", () => {
  it("writes ♩ = n above each bar that names a tempo, bold", () => {
    const svg = renderScoreToSvg(score([{}, { tempo: 60 }, {}, { tempo: 90 }]), { annotate: true });
    expect(texts(svg)).toEqual(["♩ = 60", "♩ = 90"]);
    expect(svg.match(/<text[^>]*data-role="tempo-mark"[^>]*/)![0]).toMatch(/font-weight="(bold|700)"/);
  });

  it("draws nothing for a score without tempo changes, or a null tempo", () => {
    expect(texts(renderScoreToSvg(score([{}, {}]), { annotate: true }))).toEqual([]);
    expect(texts(renderScoreToSvg(score([{ tempo: null }, {}]), { annotate: true }))).toEqual([]);
  });

  it("marks the first bar too, and the marks keep to the bars' order along the line", () => {
    const svg = renderScoreToSvg(score([{ tempo: 72 }, {}, { tempo: 50 }]), { annotate: true });
    const found = marks(svg);
    expect(found.map((m) => m[2])).toEqual(["♩ = 72", "♩ = 50"]);
    expect(Number(found[0][1])).toBeLessThan(Number(found[1][1]));
  });

  it("starts after a section label on the same bar instead of over it", () => {
    const plain = marks(renderScoreToSvg(score([{}, { tempo: 60 }]), { annotate: true }));
    const labelled = marks(renderScoreToSvg(score([{}, { tempo: 60, label: "Refr" }]), { annotate: true }));
    expect(Number(labelled[0][1])).toBeGreaterThan(Number(plain[0][1]));
  });

  it("makes room above the system, so it sits where labels do", () => {
    const heightOf = (svg: string) => Number(/viewBox="0 0 [\d.]+ ([\d.]+)"/.exec(svg)![1]);
    const without = heightOf(renderScoreToSvg(score([{}, {}]), { annotate: true }));
    const withMark = heightOf(renderScoreToSvg(score([{}, { tempo: 60 }]), { annotate: true }));
    expect(withMark).toBeGreaterThanOrEqual(without);
  });
});
