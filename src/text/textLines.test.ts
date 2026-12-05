import { describe, expect, it } from "vitest";

import {
  limitText,
  singleLine,
  textLineCount,
} from "./textLines";

describe("textLineCount", () => {
  it("counts lines, and is 0 for empty text", () => {
    expect(textLineCount("")).toBe(0);
    expect(textLineCount("one")).toBe(1);
    expect(textLineCount("one\ntwo\nthree")).toBe(3);
  });
});

describe("singleLine", () => {
  it("joins lines with a space and trims", () => {
    expect(singleLine("A\nB")).toBe("A B");
    expect(singleLine(" A \n  B \n")).toBe("A B");
    expect(singleLine("plain")).toBe("plain");
  });
});

describe("limitText", () => {
  it("keeps at most the allowed lines and characters", () => {
    expect(limitText("a\nb\nc\nd\ne", 4, 120)).toBe("a\nb\nc\nd");
    expect(limitText("abcdef", 4, 3)).toBe("abc");
    expect(limitText("ok", 4, 120)).toBe("ok");
  });
});
