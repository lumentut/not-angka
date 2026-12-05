import { describe, expect, it } from "vitest";

import { playOrder } from "./playOrder";

type Spec = Partial<{ barline: string; repeatStart: boolean; volta: number | null; navigation: "fine" | "dc_al_fine" | null }>;
const marks = (...specs: Spec[]) => specs.map((s) => ({ barline: "single", repeatStart: false, volta: null, navigation: null, ...s }));

describe("playOrder", () => {
  it("plays a score without marks once, in order", () => {
    expect(playOrder(marks({}, {}, {}))).toEqual([0, 1, 2]);
  });

  it("unrolls a repeat with first and second endings", () => {
    expect(playOrder(marks({ repeatStart: true }, { volta: 1, barline: "repeat_end" }, { volta: 2 }, {}))).toEqual([0, 1, 0, 2, 3]);
  });

  it("does nothing at a Fine on the first pass", () => {
    expect(playOrder(marks({}, { navigation: "fine" }, {}))).toEqual([0, 1, 2]);
  });

  it("goes back at a D.C. al Fine and stops at the Fine", () => {
    expect(playOrder(marks({}, { navigation: "fine" }, {}, { navigation: "dc_al_fine" }))).toEqual([0, 1, 2, 3, 0, 1]);
  });

  it("plays to the D.C. bar again when there is no Fine", () => {
    expect(playOrder(marks({}, {}, { navigation: "dc_al_fine" }))).toEqual([0, 1, 2, 0, 1, 2]);
  });

  it("waits for its own bar's repeat before it goes back", () => {
    expect(playOrder(marks({ repeatStart: true }, { barline: "repeat_end", navigation: "dc_al_fine" }))).toEqual([0, 1, 0, 1, 0, 1]);
  });

  it("takes no repeats after the D.C. and plays only the last ending", () => {
    const order = playOrder(marks({ repeatStart: true }, { volta: 1, barline: "repeat_end" }, { volta: 2 }, { navigation: "dc_al_fine" }));
    expect(order).toEqual([0, 1, 0, 2, 3, 0, 2, 3]);
  });

  it("follows only the first D.C. and does not play what comes after it first", () => {
    expect(playOrder(marks({}, { navigation: "dc_al_fine" }, {}, { navigation: "dc_al_fine" }))).toEqual([0, 1, 0, 1]);
  });

  it("ignores a D.C. in an ending that is never played", () => {
    expect(playOrder(marks({ repeatStart: true }, { barline: "repeat_end" }, { volta: 3, navigation: "dc_al_fine" }))).toEqual([0, 1, 0, 1]);
  });
});
