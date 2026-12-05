import { describe, expect, it } from "vitest";

import { DEFAULT_PAGE_LAYOUT } from "../geometry/pageSetup";
import {
  FONT_OPTIONS,
  FONTS,
  LYRICS_FONT_OPTIONS,
  LYRICS_FONTS,
  resolveFonts,
  HEADING_FONT_OPTIONS,
  HEADING_FONTS,
  NOTES_FONT_OPTIONS,
  VOLTA_FONT,
} from "./fonts";

const layout = (font: string, title_font: string, lyrics_font = "sofia_sans_extra_condensed") =>
  resolveFonts({
    ...DEFAULT_PAGE_LAYOUT,
    font,
    title_font,
    lyrics_font,
  } as typeof DEFAULT_PAGE_LAYOUT);

describe("fonts", () => {
  it("offers the same ids as the backend allow-list", () => {
    expect(FONT_OPTIONS).toEqual([
      "default",
      "arial",
      "times",
      "georgia",
      "verdana",
      "courier",
    ]);
    expect(HEADING_FONT_OPTIONS).toEqual(["inherit", ...FONT_OPTIONS, "quintessential", "alegreya_sans_sc", "libre_baskerville", "basic"]);
    expect(NOTES_FONT_OPTIONS).toEqual(["inherit", ...FONT_OPTIONS]);
  });

  it("ends every stack in a generic family, so printing always falls back", () => {
    for (const id of FONT_OPTIONS) {
      expect(FONTS[id].text).toMatch(/(sans-serif|serif|monospace)$/);
      expect(FONTS[id].notes).toMatch(/(sans-serif|serif|monospace)$/);
    }
  });

  it("keeps the app look by default: monospace digits, sans text, title like the text", () => {
    const fonts = layout("default", "inherit");
    expect(fonts.notes).toContain("--font-geist-mono");
    expect(fonts.text).toContain("--font-jakarta-sans");
    expect(fonts.title).toBe(fonts.text);
    expect(fonts.lyrics).toBe(LYRICS_FONTS.sofia_sans_extra_condensed.stack);
  });

  it("applies a chosen score font to digits and text alike", () => {
    const fonts = layout("times", "inherit");
    expect(fonts.notes).toBe(FONTS.times.text);
    expect(fonts.text).toBe(FONTS.times.text);
    expect(fonts.title).toBe(FONTS.times.text);
    expect(fonts.lyrics).toBe(LYRICS_FONTS.sofia_sans_extra_condensed.stack); // lyrics keep their own font
  });

  it("lets the title have its own font while the rest follows the score font", () => {
    const fonts = layout("arial", "georgia");
    expect(fonts.title).toBe(FONTS.georgia.text);
    expect(fonts.text).toBe(FONTS.arial.text);
    expect(fonts.notes).toBe(FONTS.arial.text);
  });

  it("sets title-block text in a display face (its web font, then a generic family) without touching the rest", () => {
    const fonts = layout("arial", "quintessential");
    expect(fonts.title).toBe(HEADING_FONTS.quintessential.text);
    expect(fonts.title).toMatch(/^var\(--font-display-quintessential\), "Quintessential", cursive$/);
    expect(fonts.text).toBe(FONTS.arial.text);
    expect(HEADING_FONTS.alegreya_sans_sc.text).toMatch(/^var\(--font-display-alegreya-sans-sc\), "Alegreya Sans SC", sans-serif$/);
    expect(HEADING_FONTS.basic.text).toMatch(/^var\(--font-lyrics-basic\), "Basic", sans-serif$/); // shared with the lyrics
  });

  it("gives the subtitle, info, credits and notes their own fonts, each following the score font by default", () => {
    const base = { ...DEFAULT_PAGE_LAYOUT, font: "times" as const };
    const same = resolveFonts(base);
    expect([same.subtitle, same.info, same.credits]).toEqual([FONTS.times.text, FONTS.times.text, FONTS.times.text]);
    expect(same.notes).toBe(FONTS.times.notes);

    const own = resolveFonts({
      ...base,
      subtitle_font: "alegreya_sans_sc",
      info_font: "georgia",
      credits_font: "basic",
      notes_font: "courier",
    });
    expect(own.subtitle).toBe(HEADING_FONTS.alegreya_sans_sc.text);
    expect(own.info).toBe(FONTS.georgia.text);
    expect(own.credits).toBe(HEADING_FONTS.basic.text);
    expect(own.notes).toBe(FONTS.courier.notes);
    expect(own.text).toBe(FONTS.times.text); // everything else keeps the score font
  });

  it("keeps the monospace digits of the default font as the notes font", () => {
    expect(resolveFonts({ ...DEFAULT_PAGE_LAYOUT, font: "arial", notes_font: "default" }).notes).toContain("--font-geist-mono");
  });

  it("offers the lyrics fonts the backend allows, each with a fallback", () => {
    expect(LYRICS_FONT_OPTIONS).toEqual([
      "sofia_sans_extra_condensed",
      "sofia_sans_condensed",
      "roboto_condensed",
      "saira_condensed",
      "barlow_condensed",
      "indie_flower",
      "comic_neue",
      "pt_sans_narrow",
      "unbounded",
      "salsa",
      "rosario",
      "basic",
      "baskervville",
      "times_new_roman",
    ]);
    for (const id of LYRICS_FONT_OPTIONS) {
      expect(LYRICS_FONTS[id].stack).toMatch(/^(var\(--font-lyrics-[a-z-]+\), )?"[^"]+", .*(sans-serif|serif|cursive)$/);
      expect(LYRICS_FONTS[id].widthScale).toBeGreaterThan(0);
    }
  });

  it("sets the ending numerals in Times New Roman whatever the score font", () => {
    expect(layout("arial", "inherit").volta).toBe(VOLTA_FONT);
    expect(VOLTA_FONT).toMatch(/^"Times New Roman".*serif$/);
  });

  it("uses the chosen lyrics font whatever the score font", () => {
    expect(layout("times", "inherit", "indie_flower").lyrics).toBe(LYRICS_FONTS.indie_flower.stack);
    expect(layout("default", "inherit", "times_new_roman").lyrics).toBe('"Times New Roman", Times, serif');
  });
});
