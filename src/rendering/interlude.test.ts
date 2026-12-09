import { describe, expect, it } from "vitest";

import { renderScoreToSvg } from "../player/staticSvg";
import type { ScoreJson } from "../schema/scoreJson";

const rests = (count: number) => Array.from({ length: count }, () => ({ events: [{ type: "rest" as const, duration: 1920 }] }));
const notes = (count: number) => Array.from({ length: count }, () => ({ events: [{ type: "note" as const, degree: 1 as const, duration: 1920 }] }));

/** An Intro / Interlude of two bars, then two voices that join for the next two. */
const score = (): ScoreJson => ({
  title: "T",
  measures: [{}, { break_after: "line" }, {}, {}],
  parts: [
    { name: "Intro / Interlude", abbreviation: "Intro", interlude: true, measures: [...notes(2), ...rests(2)], span: { from: "m1", to: "m2" } },
    { name: "Soprano", abbreviation: "S.", measures: [...rests(2), ...notes(2)], span: { from: "m3", to: "m4" } },
    { name: "Alto", abbreviation: "A.", measures: [...rests(2), ...notes(2)], span: { from: "m3", to: "m4" } },
  ],
});
const roles = (svg: string, role: string) => [...svg.matchAll(new RegExp(`<(text|path|line)[^>]*data-role="${role}"[^>]*>([^<]*)`, "g"))];

describe("Intro / Interlude part", () => {
  const svg = renderScoreToSvg(score(), { annotate: true });

  it("writes its name once, with no part label", () => {
    expect(roles(svg, "section-label").map((m) => m[2])).toEqual(["Intro / Interlude :"]);
    expect(roles(svg, "part-label").map((m) => m[2])).toEqual(["S.", "A."]);
  });

  it("is written in line with its notes, ahead of the first one", () => {
    const xOf = (tag: string) => Number(/ x="([\d.]+)"/.exec(tag)![1]);
    const label = roles(svg, "section-label")[0][0];
    const firstDigit = roles(svg, "digit")[0][0];
    expect(label).toMatch(/y="([\d.]+)"/);
    expect(label.match(/ y="([\d.]+)"/)![1]).toBe(firstDigit.match(/ y="([\d.]+)"/)![1]);
    expect(xOf(label)).toBeLessThan(xOf(firstDigit) - 60);
  });

  it("is not counted in the bar numbers: they start at 1 with the voices", () => {
    // Intro (2 bars), then 4 voice bars, one system each: the first voice system is bar 1 (no number).
    const song: ScoreJson = {
      title: "T",
      measures: [{}, { break_after: "line" }, { break_after: "line" }, { break_after: "line" }, { break_after: "line" }, {}],
      parts: [
        { name: "Intro / Interlude", abbreviation: "Intro", interlude: true, measures: [...notes(2), ...rests(4)], span: { from: "m1", to: "m2" } },
        { name: "Soprano", abbreviation: "S.", measures: [...rests(2), ...notes(4)], span: { from: "m3", to: "m6" } },
      ],
    };
    expect(roles(renderScoreToSvg(song, { annotate: true }), "measure-number").map((m) => m[2])).toEqual(["2", "3", "4"]);
  });

  it("starts at the same x as the part labels (S., A.)", () => {
    const xOf = (tag: string) => Number(/ x="([\d.]+)"/.exec(tag)![1]);
    expect(xOf(roles(svg, "section-label")[0][0])).toBe(xOf(roles(svg, "part-label")[0][0]));
  });

  it("is set in the same size and style as other section names (Refr, Coda)", () => {
    const withRefr = renderScoreToSvg({ ...score(), measures: [{}, { break_after: "line" }, { label: "Refr" }, {}] }, { annotate: true });
    const [interlude, refr] = roles(withRefr, "section-label").map((m) => m[0]);
    const style = (tag: string) => [/font-size="([\d.]+)"/, /font-weight="(\w+)"/, /font-style="(\w+)"/].map((re) => re.exec(tag)?.[1]);
    expect(style(refr)).toEqual(style(interlude));
  });

  it("starts a Refr that opens a system at the same x as the Intro / Interlude's name", () => {
    const withRefr = renderScoreToSvg({ ...score(), measures: [{}, { break_after: "line" }, { label: "Refr" }, {}] }, { annotate: true });
    const xs = roles(withRefr, "section-label").map((m) => Number(/ x="([\d.]+)"/.exec(m[0])![1]));
    expect(xs[1]).toBe(xs[0]);
  });

  it("is outside the bracket: only the system of voices has one", () => {
    expect(roles(svg, "bracket").length).toBeGreaterThan(0);
    const alone = renderScoreToSvg(
      { title: "T", measures: [{}, {}], parts: [{ name: "Intro / Interlude", interlude: true, measures: notes(2) }, { name: "Soprano", abbreviation: "S.", measures: notes(2) }] },
      { annotate: true },
    );
    expect(roles(alone, "bracket")).toHaveLength(0);
  });
});
