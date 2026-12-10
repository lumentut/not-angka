import { describe, expect, it } from "vitest";

import type { Navigation } from "../schema/types";
import { playOrder } from "./playOrder";

type Spec = Partial<{ barline: string; repeatStart: boolean; volta: number | null; navigation: Navigation | null; segno: boolean; coda: boolean }>;
const marks = (...specs: Spec[]) => specs.map((s) => ({ barline: "single", repeatStart: false, volta: null, navigation: null, segno: false, coda: false, ...s }));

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

  it("jumps from a To Coda to the Coda on the second pass of a D.C.", () => {
    const order = playOrder(marks({}, { navigation: "to_coda" }, { navigation: "dc_al_fine" }, {}, { coda: true }, {}));
    expect(order).toEqual([0, 1, 2, 0, 1, 4, 5]);
  });

  it("jumps at its only playing without a D.C., and does nothing without a Coda bar", () => {
    expect(playOrder(marks({}, { navigation: "to_coda" }, {}, { coda: true }))).toEqual([0, 1, 3]);
    expect(playOrder(marks({}, { navigation: "to_coda" }, {}))).toEqual([0, 1, 2]);
  });

  // The PRD's scenarios, bars counted from 0.
  it("goes back to the Segno at a D.S. al Fine and stops at the Fine", () => {
    const order = playOrder(marks({}, {}, { segno: true }, {}, { navigation: "fine" }, {}, { navigation: "ds_al_fine" }));
    expect(order).toEqual([0, 1, 2, 3, 4, 5, 6, 2, 3, 4]);
  });

  it("goes back to the Segno at a D.S. al Coda and leaves for the Coda at the To Coda", () => {
    const order = playOrder(marks({}, {}, { segno: true }, {}, { navigation: "to_coda" }, {}, { navigation: "ds_al_coda" }, { coda: true }, {}));
    expect(order).toEqual([0, 1, 2, 3, 4, 5, 6, 2, 3, 4, 7, 8]);
  });

  it("goes back to the start at a D.C. al Coda", () => {
    const order = playOrder(marks({}, {}, { navigation: "to_coda" }, {}, { navigation: "dc_al_coda" }, { coda: true }, {}));
    expect(order).toEqual([0, 1, 2, 3, 4, 0, 1, 2, 5, 6]);
  });

  it("does not jump at a D.S. with no Segno before it", () => {
    expect(playOrder(marks({}, { navigation: "ds_al_fine" }, { segno: true }))).toEqual([0, 1, 2]);
  });

  it("ignores a To Coda al Fine, and a Fine al Coda", () => {
    expect(playOrder(marks({ navigation: "to_coda" }, { navigation: "fine" }, { navigation: "dc_al_fine" }, { coda: true }))).toEqual([0, 1, 2, 0, 1]);
    expect(playOrder(marks({ navigation: "to_coda" }, { navigation: "fine" }, { navigation: "dc_al_coda" }, { coda: true }))).toEqual([0, 1, 2, 0, 3]);
  });
});
