import type { ScoreMeasure } from "../schema/types";
import { holdsTick } from "./measureSegments";
import type { MeasurePlan } from "./measurePlan";

/**
 * Where the breath marks of a bar (ADR 0079) are drawn: x of each, midway between the column
 * before its tick and the one after it, or between the last column and the bar line when it falls
 * at the bar's end. A bar split across systems draws the marks that fall in its piece; one at the
 * very end belongs to the piece that holds the bar line. A mark with no column before it is left out.
 */
export function breathXsOf(
  measure: Pick<ScoreMeasure, "breaths">,
  plan: Pick<MeasurePlan, "from" | "to" | "frame">,
  columns: { centers: ReadonlyMap<number, number>; barX: number },
): number[] {
  const onsets = [...columns.centers.keys()].sort((a, b) => a - b);
  const end = plan.frame.length;
  return (measure.breaths ?? []).flatMap((tick) => {
    const atEnd = tick >= end;
    if (atEnd ? plan.to !== null : !holdsTick(plan, tick)) return [];
    const before = onsets.filter((onset) => onset < tick).at(-1);
    if (before === undefined) return [];
    const after = atEnd ? columns.barX : columns.centers.get(tick);
    return after === undefined ? [] : [((columns.centers.get(before) ?? after) + after) / 2];
  });
}
