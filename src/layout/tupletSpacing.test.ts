import { describe, expect, it } from "vitest";

import type { Column } from "./measurePlan";
import { NOTATION } from "./notationMetrics";
import { spaceTuplets } from "./tupletSpacing";

const column = (onset: number, beat: number, minWidth: number = NOTATION.slot, pads = { before: 0, after: 0 }): Column => ({
  onset,
  beat,
  minWidth,
  joinsNext: false,
  joinedFromPrevious: false,
  padBefore: pads.before,
  padAfter: pads.after,
});

// A triplet of quarters from tick 0: notes at 0, 320 and 640; the beat line (480) falls inside it.
const TRIPLET = [0, 320, 640];

describe("spaceTuplets", () => {
  it("drops the empty beat column inside a tuplet and the beat gap before its later notes", () => {
    const spaced = spaceTuplets([column(0, 0), column(320, 0), column(480, 1), column(640, 1)], [TRIPLET], new Set(TRIPLET));
    expect(spaced.map((c) => c.onset)).toEqual(TRIPLET);
    expect(spaced.map((c) => !!c.inTuplet)).toEqual([false, true, true]);
  });

  it("gives its notes one width and the same air between each two, whatever their syllables take", () => {
    const spaced = spaceTuplets(
      [column(0, 0, 20, { before: 0, after: 3 }), column(320, 0, 11), column(640, 1, 30)],
      [TRIPLET],
      new Set(TRIPLET),
    );
    expect(spaced.map((c) => c.minWidth)).toEqual([30, 30, 30]);
    expect(spaced.map((c) => c.padAfter)).toEqual([3 + NOTATION.tupletGap, 3 + NOTATION.tupletGap, 0]);
    expect(spaced.slice(1).map((c) => c.padBefore)).toEqual([0, 0]);
  });

  it("keeps the shared spacing where another part writes a note inside the tuplet", () => {
    const columns = [column(0, 0), column(320, 0), column(480, 1), column(640, 1)];
    const spaced = spaceTuplets(columns, [TRIPLET], new Set([...TRIPLET, 480]));
    expect(spaced.map((c) => c.onset)).toEqual([0, 320, 480, 640]);
    expect(spaced.some((c) => c.inTuplet)).toBe(false);
  });
});
