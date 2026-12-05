import { describe, expect, it } from "vitest";

import type { Arc } from "../layout/arcs";
import { NOT_ANGKA } from "../notation/profile";
import { renderArc } from "./arcRenderer";

const arc = (open: Partial<Arc>): Arc => ({
  kind: "tie", owner: "n1", x1: 10, x2: 70, y: 20, openStart: false, openEnd: false, ...open,
});
/** The path's points as [x, y] pairs: start, two control points, end. */
const points = (a: Arc) => {
  const p = renderArc(a, NOT_ANGKA);
  if (p.kind !== "path") throw new Error("not a path");
  const n = p.d.match(/-?[\d.]+/g)!.map(Number);
  return [0, 2, 4, 6].map((i) => [n[i], n[i + 1]]);
};

describe("renderArc", () => {
  it("draws a whole arc symmetric, both ends at the notes", () => {
    const [start, , , end] = points(arc({}));
    expect(start[1]).toBe(end[1]);
  });

  it("runs a first half flat into the system edge at its lowest point", () => {
    const [start, , c2, end] = points(arc({ openEnd: true }));
    expect(end[1]).toBeGreaterThan(start[1]);
    expect(c2[1]).toBe(end[1]);
  });

  it("starts a second half flat at the system edge and rises to its note", () => {
    const [start, c1, , end] = points(arc({ openStart: true }));
    expect(start[1]).toBeGreaterThan(end[1]);
    expect(c1[1]).toBe(start[1]);
  });
});
