import { describe, expect, it } from "vitest";

import { renderHeaderFooterText } from "../text/headerFooter";
import { keyMarkText, keyName, keyOfLa, KEYS, laOf } from "./keys";

const context = { page: 1, pages: 1, title: "t", key: "C", time: "4/4", tempo: "90" };

describe("key names by do or la", () => {
  it("names every key by its la and back", () => {
    for (const key of KEYS) expect(keyOfLa(laOf(key))).toBe(key);
    expect(laOf("F")).toBe("D");
  });

  it("writes do = and 1 = for major, la = and 6 = for minor", () => {
    expect([keyName("C"), keyMarkText("C")]).toEqual(["do = C", "1 = C"]);
    expect([keyName("C", "minor"), keyMarkText("C", "minor")]).toEqual(["la = A", "6 = A"]);
  });

  it("fills the info line of a minor score with la", () => {
    const minor = { ...context, keyMode: "minor" as const };
    expect(renderHeaderFooterText("do = {key} · {time}", minor)).toBe("la = A · 4/4");
    expect(renderHeaderFooterText("Do={key}, 1 = {key}", minor)).toBe("La=A, 6 = A");
    expect(renderHeaderFooterText("do = {key}", context)).toBe("do = C");
  });
});
