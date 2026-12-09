import { describe, expect, it } from "vitest";

import { renderScoreToSvg } from "../player/staticSvg";
import type { ScoreJson } from "../schema/scoreJson";

const note = (text: string, verse2?: string) => ({
  type: "note" as const,
  degree: 1 as const,
  duration: 1920,
  lyrics: [{ text, hyphen: false, extender: false }, ...(verse2 ? [{ text: verse2, hyphen: false, extender: false }] : [])],
});

const score = (verses: 1 | 2): ScoreJson => ({
  title: "T",
  measures: [{ break_after: "line" }, {}],
  parts: [{ name: "Soprano", abbreviation: "S.", measures: [{ events: [note("La", verses === 2 ? "Na" : undefined)] }, { events: [note("Li", verses === 2 ? "Ni" : undefined)] }] }],
});
const verseNumbers = (svg: string) => [...svg.matchAll(/<text[^>]*data-role="verse-number"[^>]*>([^<]*)/g)].map((m) => m[1]);

describe("verse numbers", () => {
  it("opens each lyric line of every system with its number", () => {
    expect(verseNumbers(renderScoreToSvg(score(2), { annotate: true }))).toEqual(["1.", "2.", "1.", "2."]);
  });

  it("draws none where a score has no lyrics", () => {
    const bare: ScoreJson = { title: "T", measures: [{}], parts: [{ measures: [{ events: [{ type: "note", degree: 1, duration: 1920 }] }] }] };
    expect(verseNumbers(renderScoreToSvg(bare, { annotate: true }))).toEqual([]);
  });
});
