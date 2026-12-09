import type { ScoreMeasure, ScoreMusic, ScorePart } from "../schema/types";

import { plays } from "./partSpan";

/**
 * Text bars (ADR 0009): a bar that writes text across every part ("2 bars instr.") instead of
 * notes, and stands for that many bars of rest. Nothing is typed or pasted into one.
 */

export const isTextBar = (measure: Pick<ScoreMeasure, "text_bar"> | undefined): boolean => !!measure?.text_bar;

/** How many bars a measure counts as: a text bar its `bars`, every other measure one. */
export const barsOf = (measure: Pick<ScoreMeasure, "text_bar">): number => measure.text_bar?.bars ?? 1;

/** The bar number each measure starts at, as printed: a text bar of 2 bars takes two numbers. */
export function barNumbers(measures: readonly Pick<ScoreMeasure, "text_bar">[]): number[] {
  let next = 1;
  return measures.map((measure) => {
    const number = next;
    next += barsOf(measure);
    return number;
  });
}

/** The bar number the measure at `index` starts at. */
export const barNumberOf = (measures: readonly Pick<ScoreMeasure, "text_bar">[], index: number): number =>
  barNumbers(measures.slice(0, index + 1))[index] ?? index + 1;

/** Whether notes can be written in a part's measure: a bar it plays that is not a text bar. */
export const takesNotes = (music: Pick<ScoreMusic, "measures">, part: Pick<ScorePart, "span">, measureIndex: number): boolean =>
  plays(music, part, measureIndex) && !isTextBar(music.measures[measureIndex]);
