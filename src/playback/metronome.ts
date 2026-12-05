import type { PlayedMeasure } from "./types";
import type { PlayRange } from "./start";

/** One metronome click, in ticks; the downbeat (first beat of a measure) is accented. */
export type Click = { start: number; downbeat: boolean };

/**
 * A click on every beat of the played measures inside `range`, in order. Beats count from each
 * measure's start in its own beat length; only a measure that starts on beat one (not a pickup
 * bar, `phase` > 0) accents its first click.
 */
export function clicksIn(measures: readonly PlayedMeasure[], { from, to }: PlayRange): Click[] {
  const clicks: Click[] = [];
  for (const measure of measures) {
    const end = measure.start + measure.duration;
    for (let tick = measure.start; tick < end; tick += measure.beat_duration)
      if (tick >= from && tick < to) clicks.push({ start: tick, downbeat: tick === measure.start && !measure.phase });
  }
  return clicks;
}
