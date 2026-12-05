import { beatOnsets } from "../notation/time";
import type { KeyMark } from "./keyMarks";
import { widthsOf, type MeasurePlan } from "./measurePlan";
import { NOTATION } from "./notationMetrics";

/**
 * A bar split across two systems (ADR 0008): its first beats end one system with no bar line, the
 * rest start the next one and close with the bar's bar line. Each part is planned as a segment of
 * the bar's plan, so both keep the columns (and so the spacing) the whole bar would have.
 */

/** Whether `tick` lies in the segment's part of the bar. */
export const holdsTick = (segment: Pick<MeasurePlan, "from" | "to">, tick: number): boolean =>
  tick >= segment.from && (segment.to === null || tick < segment.to);

/**
 * Where a bar (or a segment of it) may be split: every beat inside it that no written piece of
 * any part runs across (a tuplet over two beats, for one), in time order.
 */
export function splitPoints(plan: MeasurePlan): number[] {
  // A bar without columns is a text bar: its text is never split.
  if (plan.columns.length === 0) return [];
  const end = plan.to ?? plan.frame.length;
  const crossed = (tick: number) =>
    plan.slices.some((part) => part.some((s) => s.onset < tick && tick < s.onset + s.length));
  return beatOnsets(plan.frame).filter((tick) => tick > plan.from && tick < end && !crossed(tick));
}

/** The beats of the bar from `from` up to `to` (null = its end). */
export const beatsBetween = (plan: MeasurePlan, from: number, to: number | null): number =>
  beatOnsets(plan.frame).filter((tick) => tick >= from && (to === null || tick < to)).length;

/**
 * The part of a whole bar's plan from `from` to `to` (ticks; null = the bar's end). Only the part
 * that starts the bar keeps its opening (a repeat-start sign); only the part that ends it keeps
 * its bar line. A part that goes on on the next system keeps none of the bar's drag either: the
 * drag belongs to the bar line, which the last part draws.
 */
export function segmentOf(plan: MeasurePlan, from: number, to: number | null): MeasurePlan {
  if (from === plan.from && to === plan.to) return plan;
  const segment = { from, to };
  const columns = plan.columns.filter((c) => holdsTick(segment, c.onset));
  // A key change goes with the part of the bar it takes over in (ADR 0017). A part that starts
  // with it opens with its box, so the box takes room in that part's lead.
  // Its box may instead close the part before, at the end of its line (`boxAbove`).
  const keyMark = plan.keyMark && holdsTick(segment, plan.keyMark.at) ? plan.keyMark : null;
  const withBox = (mark: KeyMark | null) => mark !== null && mark.pivots !== null;
  const opensWithBox = from > 0 && keyMark?.at === from && !keyMark.boxAbove && withBox(keyMark);
  const closingKeyMark = to !== null && plan.keyMark?.at === to && plan.keyMark.boxAbove ? plan.keyMark : null;
  const boxRoom = NOTATION.pivotWidth + NOTATION.pivotGap;
  const lead = from === 0 ? plan.lead : NOTATION.measurePad + (opensWithBox ? boxRoom : 0);
  const tail = to === null ? plan.tail : NOTATION.measurePad + (withBox(closingKeyMark) ? boxRoom : 0);
  return {
    ...plan,
    ...segment,
    slices: plan.slices.map((part) => part.filter((s) => holdsTick(segment, s.onset))),
    columns,
    lead,
    tail,
    ...widthsOf(lead, tail, columns),
    adjust: to === null ? plan.adjust : 0,
    keyMark,
    closingKeyMark,
  };
}

/** How a bar is laid out: whole, or in two parts when `splitAt` is a beat it may be split at. */
export function measureSegments(plan: MeasurePlan, splitAt: number | null | undefined): MeasurePlan[] {
  if (splitAt == null || !splitPoints(plan).includes(splitAt)) return [plan];
  return [segmentOf(plan, 0, splitAt), segmentOf(plan, splitAt, null)];
}
