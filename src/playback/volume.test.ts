import { describe, expect, it } from "vitest";

import { clampVolume, gainOf, partLevel } from "./volume";

describe("volume", () => {
  it("keeps levels within 0..1", () => {
    expect(clampVolume(1.5)).toBe(1);
    expect(clampVolume(-0.2)).toBe(0);
    expect(clampVolume(Number.NaN)).toBe(0);
    expect(clampVolume(0.4)).toBe(0.4);
  });

  it("maps a level to a gain that sounds even across the slider", () => {
    expect(gainOf(0)).toBe(0);
    expect(gainOf(0.5)).toBe(0.25);
    expect(gainOf(1)).toBe(1);
  });

  it("plays a part never set at full", () => {
    expect(partLevel({ alto: 0.5 }, "alto")).toBe(0.5);
    expect(partLevel({ alto: 0.5 }, "tenor")).toBe(1);
  });
});
