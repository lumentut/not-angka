import type { ScoreEvent } from "../schema/types";

/**
 * A tuplet's mark over its notes: from its first note's centre to its last, its number, and
 * whether its notes carry duration lines (a triplet of eighths) or not (a triplet of quarters).
 */
export type TupletMark = { x1: number; x2: number; label: string; lined: boolean };

/**
 * The tuplets of one part's measure: every run of neighbouring notes that share a tuplet id
 * (see `Tuplet`), marked from its first note to its last, numbered by how many it holds ("3").
 */
export function tupletMarks(
  slices: readonly { eventIndex: number; head: boolean; x: number; lines: number }[],
  events: readonly ScoreEvent[],
): TupletMark[] {
  const marks: (TupletMark & { id: string })[] = [];
  for (const slice of slices) {
    const tuplet = slice.head ? events[slice.eventIndex]?.tuplet : null;
    if (!tuplet) continue;
    const open = marks.at(-1);
    const previous = events[slice.eventIndex - 1]?.tuplet?.id;
    if (open && open.id === tuplet.id && previous === tuplet.id) {
      open.x2 = slice.x;
      open.lined ||= slice.lines > 0;
    } else marks.push({ id: tuplet.id, x1: slice.x, x2: slice.x, label: String(tuplet.of), lined: slice.lines > 0 });
  }
  return marks.map(({ x1, x2, label, lined }) => ({ x1, x2, label, lined }));
}

/**
 * The onsets of each tuplet's notes in one part's measure, in time order (one list per tuplet:
 * the run of neighbouring notes that share its id).
 */
export function tupletOnsets(
  slices: readonly { eventIndex: number; head: boolean; onset: number }[],
  events: readonly ScoreEvent[],
): number[][] {
  const runs: { id: string; onsets: number[] }[] = [];
  for (const slice of slices) {
    const id = slice.head ? events[slice.eventIndex]?.tuplet?.id : undefined;
    if (id === undefined) continue;
    const open = runs.at(-1);
    if (open && open.id === id && events[slice.eventIndex - 1]?.tuplet?.id === id) open.onsets.push(slice.onset);
    else runs.push({ id, onsets: [slice.onset] });
  }
  return runs.map((run) => run.onsets);
}
