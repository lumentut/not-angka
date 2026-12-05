import type { HiddenPart, ScoreEvent, ScoreMeasure, ScoreMusic } from "../schema/types";

import { coversRange, holdsTickIn, type TickRange } from "./tickRanges";

/**
 * Parts hidden over (part of) a bar (ADR 0013): a part that sings no note there may be left out,
 * so a system where it is hidden throughout has no row for it. Rests are allowed (they are silent).
 */

type Hidden = Pick<ScoreMeasure, "hidden_parts">;

/** The bar's hidden stretches, older plain ids read as the whole bar. */
export const hiddenOf = (measure: Hidden | undefined): HiddenPart[] =>
  (measure?.hidden_parts ?? []).map((entry) =>
    typeof entry === "string" ? { part: entry, from: 0, to: null } : (entry as HiddenPart),
  );

/** Whether the part is hidden over all of `range` in this bar. */
export const hiddenOver = (measure: Hidden | undefined, partId: string, range: TickRange): boolean =>
  hiddenOf(measure).some((h) => h.part === partId && coversRange(h, range));

/** Whether the part is hidden in the whole bar. */
export const hiddenWhole = (measure: Hidden | undefined, partId: string): boolean =>
  hiddenOver(measure, partId, { from: 0, to: null });

/** Whether the part is hidden at a tick of the bar. */
export const hiddenAtTick = (measure: Hidden | undefined, partId: string, tick: number): boolean =>
  hiddenOf(measure).some((h) => h.part === partId && holdsTickIn(h, tick));

/** Whether a note sounds anywhere in `range` (rests are silent). */
export function soundsIn(events: readonly ScoreEvent[], range: TickRange): boolean {
  let tick = 0;
  for (const event of events) {
    const end = tick + event.duration;
    if (event.type === "note" && end > range.from && (range.to === null || tick < range.to)) return true;
    tick = end;
  }
  return false;
}

/**
 * The score without hidden stretches that no longer hold: a part that was removed, or that now
 * sings there (notes were written or pasted), shows again. Same score when all hold.
 */
export function keepValidHiddenParts(music: ScoreMusic): ScoreMusic {
  let changed = false;
  const measures = music.measures.map((measure, measureIndex) => {
    const hidden = hiddenOf(measure);
    const kept = hidden.filter((h) => {
      const part = music.parts.find((p) => p.id === h.part);
      return part !== undefined && !soundsIn(part.measures[measureIndex]?.events ?? [], h);
    });
    if (kept.length === (measure.hidden_parts ?? []).length) return measure;
    changed = true;
    return { ...measure, hidden_parts: kept };
  });
  return changed ? { ...music, measures } : music;
}
