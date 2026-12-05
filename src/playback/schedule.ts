import type { PerformedNote } from "./types";

import { isAudible, type Mix } from "./mix";

/** The notes that start before `untilTick`, from `from` on, and the index to continue from. */
export function dueNotes(
  notes: readonly PerformedNote[],
  from: number,
  untilTick: number,
  mix: Mix,
): { due: PerformedNote[]; next: number } {
  let next = from;
  const due: PerformedNote[] = [];
  while (next < notes.length && notes[next].start < untilTick) {
    if (isAudible(notes[next].part_id, mix)) due.push(notes[next]);
    next += 1;
  }
  return { due, next };
}
