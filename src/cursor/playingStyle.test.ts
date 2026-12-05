import { describe, expect, it } from "vitest";

import { PLAYING_GLYPH_SCALE, playingChordCss, playingNoteCss } from "./playingStyle";

const SCOPE = ".nlp";

describe("playingNoteCss", () => {
  it("draws the digits and rests of the playing events bold and bigger, under the scope", () => {
    const css = playingNoteCss(["e1"], SCOPE);
    expect(css).toContain('.nlp [data-role="digit"][data-owner="e1"]');
    expect(css).toContain('.nlp [data-role="rest"][data-owner="e1"]');
    expect(css).toContain("font-weight:700");
    expect(css).toContain(`transform:scale(${PLAYING_GLYPH_SCALE})`);
    expect(css).toContain("transform-origin:center");
    expect(PLAYING_GLYPH_SCALE).toBeGreaterThanOrEqual(1);
  });

  it("is empty when nothing plays, and drops an id that is not safe in a selector", () => {
    expect(playingNoteCss([], SCOPE)).toBe("");
    expect(playingNoteCss(['x"]{color:red}'], SCOPE)).toBe("");
  });
});

describe("playingChordCss", () => {
  it("draws the chord in effect bold, under the scope", () => {
    expect(playingChordCss("c:m1:960", SCOPE)).toBe('.nlp [data-role="chord"][data-owner="c:m1:960"]{font-weight:700}');
  });

  it("is empty without a chord, and drops a key that is not safe in a selector", () => {
    expect(playingChordCss(null, SCOPE)).toBe("");
    expect(playingChordCss('c:m1"]{color:red}:0', SCOPE)).toBe("");
  });
});
