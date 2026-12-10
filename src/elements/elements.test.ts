import { ELEMENT_FONT_LABELS, ELEMENT_FONT_STACKS, ELEMENT_FONTS } from "./fonts";
import { describe, expect, it } from "vitest";

import { renderScoreToSvg } from "../render";
import type { ImageElement, TextElement } from "../schema/elements";
import type { ScoreJson } from "../schema/scoreJson";
import { elementsOnPage, placeElement } from "./placement";
import { approximateMeasure, layoutText, wrapText } from "./textLayout";

const base = { page: 1, x: 100, y: 50, width: 200, height: 40, frame: { width: 800, height: 1000 }, rotation: 0, opacity: 1, layer: "front" as const, locked: false, visible: true };
const text: TextElement = {
  ...base,
  id: "t1",
  type: "text",
  content: "Copyright <me>",
  style: { font: "georgia", size: 20, bold: true, italic: false, underline: false, color: "#000000", align: "center", valign: "top" },
};
const image: ImageElement = { ...base, id: "i1", type: "image", keep_ratio: true, image: { asset_id: "a1", width: 400, height: 80, mime: "image/png" } };
const score: ScoreJson = {
  measures: [{}],
  parts: [{ measures: [{ events: [{ type: "note", degree: 1, duration: 480 }] }] }],
  elements: [text, { ...image, layer: "back" }],
};

describe("placeElement", () => {
  it("leaves an element on its own page size alone", () => {
    expect(placeElement(text, text.frame)).toBe(text);
  });

  it("keeps the relative centre and scales evenly on another size", () => {
    const placed = placeElement(text, { width: 1600, height: 1000 });
    expect([placed.width, placed.height]).toEqual([200, 40]);
    expect(placed.x + placed.width / 2).toBe(400);
    expect(placed.y + placed.height / 2).toBe(70);
    expect(placeElement(text, { width: 400, height: 500 }).style.size).toBe(10);
  });
});

describe("elementsOnPage", () => {
  const size = text.frame;
  it("draws an element of a missing page on the last one, and hidden ones nowhere", () => {
    const far = { ...text, page: 9 };
    expect(elementsOnPage([far], { number: 2, total: 2, size, layer: "front" })).toHaveLength(1);
    expect(elementsOnPage([far], { number: 1, total: 2, size, layer: "front" })).toHaveLength(0);
    expect(elementsOnPage([{ ...text, visible: false }], { number: 1, total: 1, size, layer: "front" })).toHaveLength(0);
  });
});

describe("text layout", () => {
  it("wraps by words, keeps written line breaks and cuts a word that does not fit", () => {
    const measure = (t: string) => t.length;
    expect(wrapText("one two\nabcdefgh", 3, measure)).toEqual(["one", "two", "abc", "def", "gh"]);
  });

  it("says how tall the whole text is", () => {
    const block = layoutText({ ...text, content: "a\nb" }, approximateMeasure);
    expect(block.lines).toHaveLength(2);
    expect(block.height).toBeCloseTo(2 * 26 + 8);
  });
});

describe("rendering", () => {
  it("draws text and images, back layer under the notation and front over it", () => {
    const svg = renderScoreToSvg(score, { imageHref: (id) => `/images/${id}` });
    expect(svg).toContain("Copyright &#60;me&#62;");
    expect(svg).toContain('href="/images/a1"');
    expect(svg.indexOf('data-element="i1"')).toBeLessThan(svg.indexOf('data-element="t1"'));
  });

  it("leaves an image out when the host cannot say where it is", () => {
    expect(renderScoreToSvg(score)).not.toContain("<image");
  });
});

describe("element fonts", () => {
  it("offers every font the app uses, as the backend allows them", () => {
    // The same list as backend/tests/test_images.py.
    expect([...ELEMENT_FONTS].sort()).toEqual([
      "alegreya_sans_sc",
      "arial",
      "barlow_condensed",
      "basic",
      "baskervville",
      "comic_neue",
      "courier",
      "geist_mono",
      "georgia",
      "indie_flower",
      "inter",
      "jakarta_sans",
      "libre_baskerville",
      "pt_sans_narrow",
      "quintessential",
      "roboto",
      "roboto_condensed",
      "rosario",
      "saira_condensed",
      "salsa",
      "sofia_sans_condensed",
      "sofia_sans_extra_condensed",
      "times",
      "unbounded",
      "verdana",
    ]);
  });

  it("names each once and ends every stack in a generic family", () => {
    expect(new Set(Object.values(ELEMENT_FONT_LABELS)).size).toBe(ELEMENT_FONTS.length);
    for (const id of ELEMENT_FONTS) expect(ELEMENT_FONT_STACKS[id]).toMatch(/(sans-serif|serif|monospace|cursive)$/);
  });
});
