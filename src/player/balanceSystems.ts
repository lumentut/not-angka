import type { MeasureJson } from "../schema/scoreJson";

/**
 * How many measures each of `lines` lines should hold so that `total` measures are spread evenly,
 * the earlier lines taking the extra one: 5 measures on 2 lines are 3 and 2, not 4 and 1.
 */
export function evenLineSizes(total: number, lines: number): number[] {
  const base = Math.floor(total / lines);
  const extra = total % lines;
  return Array.from({ length: lines }, (_, i) => base + (i < extra ? 1 : 0));
}

/** `measures` with a line break after the last measure of every line but the final one. */
export function withLineBreaks(measures: readonly MeasureJson[], sizes: readonly number[]): MeasureJson[] {
  const breaksAfter = new Set<number>();
  sizes.slice(0, -1).reduce((end, size) => {
    breaksAfter.add(end + size - 1);
    return end + size;
  }, 0);
  return measures.map((measure, index) => (breaksAfter.has(index) ? { ...measure, break_after: "line" } : measure));
}
