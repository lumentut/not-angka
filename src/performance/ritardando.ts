/**
 * What a ritardando does to the sound (ADR 0086): the tempo falls step by step from where it starts
 * to its last note, which is the slowest, and returns when that note ends. A port of
 * `backend/apps/playback/ritardando.py`.
 */
import type { PlayedMeasure } from "../playback/types";
import { endOf, type PlayedBar } from "./codaCut";
import type { MeasureMark } from "./model";

/** The share of the tempo reached at the last note, and the ticks between two steps. */
const SLOWEST = 0.7;
const STEP = 240;

/** From `start` the tempo steps down, is slowest from `last`, and returns at `end`. */
export type Slowing = { start: number; last: number; end: number };

/** The ticks where the tempo changes, the return included. */
export function stepsOf({ start, last, end }: Slowing): number[] {
  const steps: number[] = [];
  for (let tick = start; tick < last; tick += STEP) steps.push(tick);
  return [...steps, last, end];
}

/** The share of the tempo in force at `tick`; 1 outside the ritardando. */
export function shareAt({ start, last, end }: Slowing, tick: number): number {
  if (tick < start || tick >= end) return 1;
  const reached = Math.min(tick, last) - start + STEP;
  return 1 - ((1 - SLOWEST) * reached) / (last - start + STEP);
}

/** Every ritardando in playing order, so a repeated bar slows again on each pass. */
export function slowings(measures: readonly MeasureMark[], played: readonly PlayedMeasure[], bars: readonly PlayedBar[]): Slowing[] {
  return played.flatMap((measure, position) =>
    measures[bars[position].index].ritardandos.flatMap((mark) => {
      const start = measure.start + mark.at;
      const ending = played.findIndex((p, i) => i >= position && p.measure_id === mark.endMeasure);
      if (ending < 0) return [];
      const last = played[ending].start + mark.endAt;
      const end = played[ending].start + endOf(bars[ending], mark.endAt);
      return last > start ? [{ start, last, end }] : [];
    }),
  );
}
