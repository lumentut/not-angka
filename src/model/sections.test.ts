import { describe, expect, it } from "vitest";

import { sectionKinds, sectionsOf } from "./sections";


const bars = (...labels: string[]) => labels.map((label, i) => ({ id: `m${i + 1}`, label }));

describe("sections written as bar labels", () => {
  it("run from the label to the next one, and a last Coda to the end", () => {
    const measures = bars("", "Refr", "", "Coda", "");
    expect(sectionKinds({ measures })).toEqual([null, "refrain", "refrain", "coda", "coda"]);
    expect(sectionsOf({ measures })).toEqual([
      { id: "Lm2", kind: "refrain", from: "m2", to: "m3" },
      { id: "Lm4", kind: "coda", from: "m4", to: "m5" },
    ]);
  });

  it("stop at a stored section", () => {
    const sections = [{ id: "s", kind: "interlude" as const, from: "m3", to: "m3" }];
    expect(sectionKinds({ measures: bars("", "Refr", "", ""), sections })).toEqual([null, "refrain", "interlude", null]);
  });

  it("need a verse before them, so a song opening with its refrain keeps its verses", () => {
    expect(sectionKinds({ measures: bars("Refr", "", "") })).toEqual([null, null, null]);
  });

  it("take only the last Coda, with nothing after it, as the coda", () => {
    expect(sectionKinds({ measures: bars("", "Coda", "", "Coda") })).toEqual([null, null, null, "coda"]);
    expect(sectionKinds({ measures: bars("", "Coda", "Refr") })).toEqual([null, null, "refrain"]);
  });
});
