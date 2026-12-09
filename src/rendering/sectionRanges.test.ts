import { describe, expect, it } from "vitest";

import { renderScoreToSvg } from "../player/staticSvg";
import type { ScoreJson } from "../schema/scoreJson";

const sung = (verses: string[]) => ({
  events: [{ type: "note" as const, degree: 1 as const, duration: 1920, lyrics: verses }],
});
const notes = (count: number) => Array.from({ length: count }, () => ({ events: [{ type: "note" as const, degree: 1 as const, duration: 1920 }] }));
const rests = (count: number) => Array.from({ length: count }, () => ({ events: [{ type: "rest" as const, duration: 1920 }] }));
const roles = (svg: string, role: string) => [...svg.matchAll(new RegExp(`<(text|path|line)[^>]*data-role="${role}"[^>]*>([^<]*)`, "g"))];

/** An intro (m1), a verse of two verses (m2), a refrain (m3) that carries two verses of words too. */
const score = (): ScoreJson => ({
  title: "T",
  measures: [{ break_after: "line" }, { break_after: "line" }, {}],
  sections: [
    { id: "s1", kind: "interlude", from: "m1", to: "m1" },
    { id: "s2", kind: "refrain", from: "m3", to: "m3" },
  ],
  parts: [
    { name: "Intro", abbreviation: "Intro", interlude: true, measures: [...notes(1), ...rests(2)], span: { from: "m1", to: "m1" } },
    { name: "Soprano", abbreviation: "S.", measures: [...rests(1), sung(["a", "b"]), sung(["c", "d"])], span: { from: "m2", to: "m3" } },
  ],
});

describe("sections", () => {
  const svg = renderScoreToSvg(score(), { annotate: true });

  it("names an instrument run by its kind, not by the part's own name", () => {
    expect(roles(svg, "section-label").map((m) => m[2])).toContain("Interlude :");
  });

  it("numbers the verses of verse bars only, and draws one verse in a section", () => {
    expect(roles(svg, "verse-number").map((m) => m[2])).toEqual(["1.", "2."]);
    // The refrain's second verse is kept in the score but not drawn.
    expect(roles(svg, "lyric").map((m) => m[2])).toEqual(["a", "b", "c"]);
  });
});
