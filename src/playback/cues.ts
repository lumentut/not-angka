import type { TickClock } from "./clock";
import type { Cue, Performance, PlayedMeasure } from "./types";

/**
 * What the cursor follows, ready to look up by time: cues and played measures (both sorted by
 * start), with the longest cue to bound the search.
 */
export type CueTrack = {
  cues: readonly Cue[];
  measures: readonly PlayedMeasure[];
  clock: TickClock;
  longest: number;
};

export function cueTrack(
  { cues, measures }: Pick<Performance, "cues" | "measures">,
  clock: TickClock,
): CueTrack {
  const longest = cues.reduce((most, cue) => Math.max(most, cue.duration), 0);
  return { cues, measures, clock, longest };
}

/** Index of the first item that starts after `tick` (items are sorted by start). */
function firstAfter(items: readonly { start: number }[], tick: number): number {
  let low = 0;
  let high = items.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (items[middle].start <= tick) low = middle + 1;
    else high = middle;
  }
  return low;
}

/**
 * The events playing `seconds` into the performance, earliest start first (so the last one is
 * the note that began most recently). An event repeated by a repeat appears once.
 */
export function playingEventIds(
  track: CueTrack,
  seconds: number,
  /** Keep only the events of parts this accepts (e.g. the parts being heard). */
  ofPart: (partId: string) => boolean = () => true,
): string[] {
  const tick = track.clock.tick(seconds);
  const ids: string[] = [];
  for (let i = firstAfter(track.cues, tick) - 1; i >= 0; i -= 1) {
    const cue = track.cues[i];
    if (cue.start < tick - track.longest) break;
    if (tick < cue.start + cue.duration && ofPart(cue.part_id) && !ids.includes(cue.event_id))
      ids.unshift(cue.event_id);
  }
  return ids;
}

/** The beat being played: which pass through which measure, and which beat of it. */
export type PlayingBeat = {
  /** Index among the played measures (a repeated measure has one per pass). */
  pass: number;
  measureId: string;
  /** Beats from the measure's start (0 = its first beat). */
  beat: number;
  /** The bar's first beat: beat 0 of a measure that starts on beat one (not a pickup bar). */
  downbeat: boolean;
  beatDuration: number;
  measureDuration: number;
};

/** The beat `seconds` into the performance, or null before the start and after the end. */
export function playingBeat(track: CueTrack, seconds: number): PlayingBeat | null {
  const tick = track.clock.tick(seconds);
  const pass = firstAfter(track.measures, tick) - 1;
  const measure = track.measures[pass];
  if (!measure || tick >= measure.start + measure.duration) return null;
  const beat = Math.floor((tick - measure.start) / measure.beat_duration);
  return {
    pass,
    measureId: measure.measure_id,
    beat,
    downbeat: beat === 0 && !measure.phase,
    beatDuration: measure.beat_duration,
    measureDuration: measure.duration,
  };
}
