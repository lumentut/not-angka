import { describe, expect, it } from "vitest";

import type { Lyric } from "../schema/types";

import { joinedWords } from "./lyricWords";

const syl = (text: string, join = false): Lyric => ({ text, hyphen: false, extender: false, join });
const inMeasure = (measureIndex: number, ...lyrics: (Lyric | null)[]) =>
  lyrics.map((lyric) => ({ lyric, measureIndex }));

describe("joinedWords", () => {
  it("finds runs of joined syllables, two or more notes long", () => {
    const sung = inMeasure(0, syl("ting", true), syl("gal"), syl("di"), syl("se", true), syl("la", true), syl("lu"));
    expect(joinedWords(sung)).toEqual([[0, 1], [3, 4, 5]]);
  });

  it("drops a word left open: at the end, at a gap, or across a bar line", () => {
    expect(joinedWords(inMeasure(0, syl("ting", true)))).toEqual([]);
    expect(joinedWords(inMeasure(0, syl("ting", true), null, syl("gal")))).toEqual([]);
    expect(joinedWords([...inMeasure(0, syl("ting", true)), ...inMeasure(1, syl("gal"))])).toEqual([]);
  });

  it("lets a syllable that breaks an open word start a word of its own", () => {
    const sung = [...inMeasure(0, syl("a", true)), ...inMeasure(1, syl("ha", true), syl("ti"))];
    expect(joinedWords(sung)).toEqual([[1, 2]]);
  });
});
