import { isJump, JUMPS } from "../notation/navigation";
import type { MeasureMark } from "./model";

type OrderMark = Pick<MeasureMark, "barline" | "repeatStart" | "volta"> & Partial<Pick<MeasureMark, "navigation" | "segno" | "coda" | "section">>;

/**
 * The order measures are played in, as indexes into `measures`: repeats and 1st/2nd endings
 * unrolled, then the jump mark followed. A `repeat_end` bar line jumps back once to the nearest
 * repeat start before it (or to the start of the score, or to just after the previous repeat that
 * was finished); a measure with an ending number plays only on that pass. Every repeat jumps back
 * at most once, so the order is always finite.
 *
 * A jump (D.C. or D.S., al Fine or al Coda; the first one counts) ends the first pass at its bar,
 * after that bar's own repeat. The music goes back to the start (D.C.) or to the Segno (D.S.; with
 * no Segno before it there is no jump). That second pass takes no repeats and plays only the last
 * ending of a repeated passage; it is the only one, so the order stays finite. Al Fine, it plays to
 * the bar marked "Fine"; al Coda, to the "To Coda" and from there to the Coda. Without the mark it
 * needs, it plays to the jump's own bar. A "Fine" does nothing on the first pass.
 *
 * A "To Coda" jumps to the first Coda bar after it (the Coda sign, or the label "Coda") and plays
 * on to the end: after a jump on the second pass only, without one on the last playing of its bar.
 * Al Fine it is ignored when the score has a Fine to stop at.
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
  const jump = measures.findIndex((m) => isJump(m.navigation));
  const mark = measures[jump]?.navigation;
  const last = order.lastIndexOf(jump);
  // No jump, or one in an ending that is never played, or a D.S. with no Segno to go back to.
  if (!isJump(mark) || last < 0) return toCoda(measures, order);
  const from = JUMPS[mark].from === "start" ? 0 : measures.findIndex((m, i) => m.segno === true && i <= jump);
  if (from < 0) return toCoda(measures, order);
  return [...order.slice(0, last + 1), ...secondPass(measures, from, jump, JUMPS[mark].al)];
}

/** The pass a jump makes, from bar `from`: up to the Fine, or by way of the "To Coda". */
function secondPass(measures: readonly OrderMark[], from: number, jump: number, al: "fine" | "coda"): number[] {
  const fine = al === "fine" ? measures.findIndex((m, i) => m.navigation === "fine" && i >= from) : -1;
  if (fine >= 0) return finalEndingBars(measures, from, fine);
  return toCoda(measures, finalEndingBars(measures, from, jump));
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
