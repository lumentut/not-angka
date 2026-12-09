import type { MeasureMark } from "./model";

type OrderMark = Pick<MeasureMark, "barline" | "repeatStart" | "volta"> & Partial<Pick<MeasureMark, "navigation" | "coda" | "section">>;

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
 *
 * A "To Coda" jumps, on the last playing, to the first bar labelled "Coda" after it and plays on
 * from there to the end. With a D.C. the last playing is the second pass (a To Coda after the Fine
 * is never reached then); without one it is the last time the bar is played.
 *
 * Sections (ADR 0080): when bars are in sections, each group (intro, verse, refrain, interlude,
 * coda) is ordered by the rules above on its own bars, and the groups play as: the intro once;
 * then for each verse the verse bars, the refrain, and (before the next verse only) the interlude;
 * then the coda once. An "Intro / Interlude" bar is in both the intro and the interlude group.
 * `verses` is how often the verse bars are sung.
 */
export function playOrder(measures: readonly OrderMark[], verses = 1): number[] {
  if (measures.some((m) => m.section)) return sectioned(measures, verses);
  return plainOrder(measures);
}

type SectionKindOrNull = OrderMark["section"];
const INTRO_KINDS: SectionKindOrNull[] = ["intro", "intro_interlude"];
const INTERLUDE_KINDS: SectionKindOrNull[] = ["interlude", "intro_interlude"];

/** The bars of one group, ordered by the plain rules among themselves. */
function group(measures: readonly OrderMark[], kinds: SectionKindOrNull[]): number[] {
  const indexes = measures.flatMap((m, i) => (kinds.includes(m.section ?? null) ? [i] : []));
  return plainOrder(indexes.map((i) => measures[i])).map((j) => indexes[j]);
}

function sectioned(measures: readonly OrderMark[], verses: number): number[] {
  const intro = group(measures, INTRO_KINDS);
  const verse = group(measures, [null]);
  const refrain = group(measures, ["refrain"]);
  const interlude = group(measures, INTERLUDE_KINDS);
  const coda = group(measures, ["coda"]);
  const order = [...intro];
  const total = Math.max(verses, 1);
  for (let number = 1; number <= total; number += 1) {
    order.push(...verse, ...refrain);
    if (number < total) order.push(...interlude);
  }
  return [...order, ...coda];
}

/** Repeats, endings and jump marks, without sections. */
function plainOrder(measures: readonly OrderMark[]): number[] {
  const order = unrolled(measures);
  const dc = measures.findIndex((m) => m.navigation === "dc_al_fine");
  const lastDc = order.lastIndexOf(dc);
  if (lastDc < 0) return toCoda(measures, order); // not in a played ending: nothing to jump from
  return [...order.slice(0, lastDc + 1), ...toCoda(measures, againToFine(measures, dc))];
}

/** `played` with its last "To Coda" followed: the bars after it are replaced by the Coda's. */
function toCoda(measures: readonly OrderMark[], played: number[]): number[] {
  const mark = measures.findIndex((m) => m.navigation === "to_coda");
  const coda = measures.findIndex((m, i) => m.coda === true && i > mark);
  const at = played.lastIndexOf(mark);
  if (mark < 0 || coda < 0 || at < 0) return played;
  return [...played.slice(0, at + 1), ...finalEndingBars(measures, coda, measures.length - 1)];
}

/** The bars from `first` to `last` a pass without repeats plays: the last ending of a repeated passage. */
function finalEndingBars(measures: readonly OrderMark[], first: number, last: number): number[] {
  const finalEnding = Math.max(0, ...measures.map((m) => m.volta ?? 0));
  const bars: number[] = [];
  for (let index = first; index <= last; index += 1) {
    const volta = measures[index].volta;
    if (volta === null || volta === finalEnding) bars.push(index);
  }
  return bars;
}

/** The second pass of a D.C.: from the first bar to the Fine, or to the D.C. bar without one. */
function againToFine(measures: readonly OrderMark[], dc: number): number[] {
  const fine = measures.findIndex((m) => m.navigation === "fine");
  return finalEndingBars(measures, 0, fine >= 0 ? fine : dc);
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
