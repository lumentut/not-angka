import type { MeasureMark } from "./model";

type OrderMark = Pick<MeasureMark, "barline" | "repeatStart" | "volta"> & Partial<Pick<MeasureMark, "navigation">>;

/**
 * The order measures are played in, as indexes into `measures`: repeats and 1st/2nd endings
 * unrolled, then any "D.C. al Fine" followed. A `repeat_end` bar line jumps back once to the
 * nearest repeat start before it (or to the start of the score, or to just after the previous
 * repeat that was finished); a measure with an ending number plays only on that pass. Every repeat
 * jumps back at most once, so the order is always finite.
 *
 * A "D.C. al Fine" (the first one counts) ends the first pass at its bar, after that bar's own
 * repeat: the music goes back to the start and plays to the first bar marked "Fine" (to the D.C.
 * bar itself when there is none). That second pass takes no repeats and plays only the last
 * ending of a repeated passage. A "Fine" does nothing on the first pass.
 */
export function playOrder(measures: readonly OrderMark[]): number[] {
  const order = unrolled(measures);
  const dc = measures.findIndex((m) => m.navigation === "dc_al_fine");
  const lastDc = order.lastIndexOf(dc);
  if (lastDc < 0) return order; // the bar is in an ending that is never played: nothing to jump from
  return [...order.slice(0, lastDc + 1), ...againToFine(measures, dc)];
}

/** The second pass of a D.C.: from the first bar to the Fine, or to the D.C. bar without one. */
function againToFine(measures: readonly OrderMark[], dc: number): number[] {
  const fine = measures.findIndex((m) => m.navigation === "fine");
  const last = fine >= 0 ? fine : dc;
  const finalEnding = Math.max(0, ...measures.map((m) => m.volta ?? 0));
  const again: number[] = [];
  for (let index = 0; index <= last; index += 1) {
    const volta = measures[index].volta;
    if (volta === null || volta === finalEnding) again.push(index);
  }
  return again;
}

/** Repeats and endings unrolled; jump marks are not looked at here. */
function unrolled(measures: readonly OrderMark[]): number[] {
  const order: number[] = [];
  const jumped = new Set<number>();
  let sectionStart = 0;
  let passNumber = 1;
  let lastJump = -1;
  let index = 0;
  while (index < measures.length) {
    const measure = measures[index];
    const pastFinishedRepeat = index > lastJump && measure.volta === null && passNumber > 1;
    if ((measure.repeatStart && index !== sectionStart) || pastFinishedRepeat) {
      sectionStart = index;
      passNumber = 1;
    }
    if (measure.volta !== null && measure.volta !== passNumber) {
      index += 1;
      continue;
    }
    order.push(index);
    if (measure.barline === "repeat_end" && !jumped.has(index)) {
      jumped.add(index);
      lastJump = index;
      passNumber += 1;
      index = sectionStart;
      continue;
    }
    index += 1;
  }
  return order;
}
