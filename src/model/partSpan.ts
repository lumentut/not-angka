import type { PartSpan, ScoreMeasure, ScoreMusic, ScorePart } from "../schema/types";

/**
 * The bars a part plays. A part with a span (one that joins later or leaves early) is blank
 * outside it: no row on systems it does not reach, nothing drawn and nothing written in its
 * other measures. A part without one plays the whole score.
 */

/** First and last measure index a part plays (the whole score when it has no span). */
export function spanIndices(
  measures: readonly Pick<ScoreMeasure, "id">[],
  part: Pick<ScorePart, "span">,
): { first: number; last: number } {
  const whole = { first: 0, last: measures.length - 1 };
  if (!part.span) return whole;
  const first = measures.findIndex((m) => m.id === part.span!.from);
  const last = measures.findIndex((m) => m.id === part.span!.to);
  return first >= 0 && last >= first ? { first, last } : whole;
}

/** Whether a part plays the measure at `measureIndex`. */
export function plays(music: Pick<ScoreMusic, "measures">, part: Pick<ScorePart, "span">, measureIndex: number): boolean {
  const { first, last } = spanIndices(music.measures, part);
  return measureIndex >= first && measureIndex <= last;
}

/** Whether a part plays any of the measures at these indices (it has a row on that system). */
export const playsAny = (music: Pick<ScoreMusic, "measures">, part: Pick<ScorePart, "span">, indices: readonly number[]) =>
  indices.some((i) => plays(music, part, i));

/**
 * The span for bars `fromBar` to `toBar` (1-based, either may be left out: from the first, to the
 * last bar). Null when the range is the whole score; undefined when it is not a valid range.
 */
export function spanOfBars(
  measures: readonly Pick<ScoreMeasure, "id">[],
  fromBar: number | null,
  toBar: number | null,
): PartSpan | null | undefined {
  const first = (fromBar ?? 1) - 1;
  const last = (toBar ?? measures.length) - 1;
  if (!Number.isInteger(first) || !Number.isInteger(last)) return undefined;
  if (first < 0 || last >= measures.length || first > last) return undefined;
  if (first === 0 && last === measures.length - 1) return null;
  return { from: measures[first].id, to: measures[last].id };
}

/**
 * A part's span once the measures where `keep` is false are deleted: it shrinks to the measures
 * of its range that remain. Undefined when none remain (the part has no bars left).
 */
export function spanAfterDelete(
  music: Pick<ScoreMusic, "measures">,
  part: Pick<ScorePart, "span">,
  keep: readonly boolean[],
): PartSpan | null | undefined {
  if (!part.span) return null;
  const { first, last } = spanIndices(music.measures, part);
  const kept = music.measures.slice(first, last + 1).filter((_, i) => keep[first + i]);
  if (!kept.length) return undefined;
  return { from: kept[0].id, to: kept[kept.length - 1].id };
}
