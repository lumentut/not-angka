import type { ScoreMeasure, ScoreMusic, ScorePart } from "../schema/types";

import { hiddenAtTick, hiddenOver, hiddenWhole } from "./hiddenParts";
import { plays } from "./partSpan";
import { follows, hiddenAt, mergedOver } from "./unisons";

/**
 * Whether a part's bar is drawn on its row: it plays the bar, does not sing another part's notes
 * over all of it (ADR 0012), and is not hidden in all of it (ADR 0013). Otherwise its row is blank there
 * (no rests, bar lines or hit areas), like a part outside the bars it plays.
 */
export const drawnIn = (music: Pick<ScoreMusic, "measures">, part: Pick<ScorePart, "id" | "span">, measureIndex: number): boolean => {
  const measure = music.measures[measureIndex];
  return plays(music, part, measureIndex) && !follows(measure, part.id) && !hiddenWhole(measure, part.id);
};

/** Whether a part has nothing of its own over ticks `from`..`to` of a bar: merged into the row above, or hidden. */
export const absentOver = (
  measure: Pick<ScoreMeasure, "unisons" | "hidden_parts"> | undefined,
  partId: string,
  from: number,
  to: number | null,
): boolean => hiddenOver(measure, partId, { from, to }) || mergedOver(measure, partId, from, to);

/**
 * Whether the part's own notes at a tick of the bar are drawn on its row: not sung in the row of a
 * part above (ADR 0012) and not hidden (ADR 0013) there.
 */
export const shownAt = (measure: Pick<ScoreMeasure, "unisons" | "hidden_parts"> | undefined, partId: string, tick: number): boolean =>
  !hiddenAt(measure, partId, tick) && !hiddenAtTick(measure, partId, tick);
