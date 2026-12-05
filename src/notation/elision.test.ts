import { describe, expect, it } from "vitest";

import { ELISION, elisionGaps, readElisions, toggleElisionGap, withElisions } from "./elision";

describe("elisions", () => {
  it("reads the letters to slur and the text to draw", () => {
    expect(readElisions(`li${ELISION}a`)).toEqual({ plain: "lia", spans: [{ from: 1, to: 2 }] });
    expect(readElisions(`a${ELISION}e${ELISION}u`).spans).toEqual([{ from: 0, to: 2 }]);
    expect(readElisions(`${ELISION}ab${ELISION}`)).toEqual({ plain: "ab", spans: [] });
  });

  it("types ~ as the undertie", () => {
    expect(withElisions("li~a")).toBe(`li${ELISION}a`);
  });

  it("toggles the slur between two letters", () => {
    const on = toggleElisionGap("lia", 1);
    expect(on).toBe(`li${ELISION}a`);
    expect(elisionGaps(on)).toEqual(new Set([1]));
    expect(toggleElisionGap(on, 1)).toBe("lia");
  });
});
