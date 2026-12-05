import type { Column } from "./measurePlan";
import { NOTATION } from "./notationMetrics";

/**
 * Space every tuplet's notes evenly, so its middle note stands under the number: the empty beat
 * columns between them go (a triplet of quarters runs across a beat line), no beat gap opens
 * inside it, and its notes take one width with the same air (`tupletGap` at least) between each
 * two. A tuplet that another part writes notes inside keeps the shared spacing, since the parts
 * must stay aligned.
 */
export function spaceTuplets(
  columns: readonly Column[],
  tuplets: readonly (readonly number[])[],
  occupied: ReadonlySet<number>,
): Column[] {
  const inside = (onset: number) => tuplets.some((t) => onset > t[0] && onset < t[t.length - 1]);
  const kept = columns.filter((c) => occupied.has(c.onset) || !inside(c.onset));
  for (const onsets of tuplets) evenOut(kept, onsets);
  return kept;
}

/** Give one tuplet's columns the same width and air, when it owns every column it spans. */
function evenOut(columns: Column[], onsets: readonly number[]) {
  const first = columns.findIndex((c) => c.onset === onsets[0]);
  const span = columns.slice(first, first + onsets.length);
  if (first < 0 || span.some((c, i) => c.onset !== onsets[i])) return;
  const width = Math.max(...span.map((c) => c.minWidth));
  const air = Math.max(0, ...span.slice(1).map((c, i) => span[i].padAfter + c.padBefore)) + NOTATION.tupletGap;
  span.forEach((column, i) => {
    column.minWidth = width;
    if (i > 0) {
      column.inTuplet = true;
      column.padBefore = 0;
    }
    if (i < span.length - 1) column.padAfter = air;
  });
}
