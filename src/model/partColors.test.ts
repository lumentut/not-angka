import { describe, expect, it } from "vitest";

import { PART_TONES, partToneOf, partTones, storedColor } from "./partColors";

describe("part colors", () => {
  it("plays a part in its own color, or the default light blue when it has none", () => {
    expect(partToneOf({})).toBe("default");
    expect(partToneOf({ color: null })).toBe("default");
    expect(partToneOf({ color: "sage" })).toBe("sage");
  });

  it("gives every part without a color the same default", () => {
    expect(partTones([{ id: "s" }, { id: "a", color: "sky" }, { id: "t" }])).toEqual({
      s: "default",
      a: "sky",
      t: "default",
    });
  });

  it("offers the default first, then the palette", () => {
    expect(PART_TONES).toEqual(["default", "orchid", "periwinkle", "sky", "ivory", "sage"]);
  });

  it("stores the default as no color", () => {
    expect(storedColor("default")).toBeNull();
    expect(storedColor("orchid")).toBe("orchid");
  });
});
