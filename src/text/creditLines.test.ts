import { describe, expect, it } from "vitest";

import {
  creditLineCount,
  creditLines,
} from "./creditLines";

describe("creditLines", () => {
  it("joins label and value, or shows the value alone without a label", () => {
    expect(
      creditLines([
        { label: "Lagu", value: "A" },
        { label: "", value: "B" },
      ]),
    ).toEqual(["Lagu : A", "B"]);
  });

  it("shows the label on the first line of a multi-line value only", () => {
    expect(
      creditLines([
        { label: "Syair", value: "Line one\nLine two\nLine three" },
      ]),
    ).toEqual(["Syair : Line one", "Line two", "Line three"]);
  });

  it("counts every drawn line, and an empty value still takes one", () => {
    expect(creditLineCount([])).toBe(0);
    expect(
      creditLineCount([
        { label: "a", value: "1\n2" },
        { label: "b", value: "" },
      ]),
    ).toBe(3);
  });
});
