import type { MeasureMark, PlaybackScore, WrittenNote } from "./model";

export type PlayedBar = {
  /** Into the score's measures. */
  index: number;
  /** In ticks. */
  length: number;
  /** By part id. */
  events: ReadonlyMap<string, readonly WrittenNote[]>;
};

/** Where the longest event any part starts at `tick` ends; `tick` when none starts there. */
export function endOf(bar: PlayedBar, tick: number): number {
  let end = tick;
  for (const events of bar.events.values()) {
    let onset = 0;
    for (const event of events) {
      if (onset === tick) end = Math.max(end, tick + event.duration);
      onset += event.duration;
    }
  }
  return Math.min(end, bar.length);
}

const inCoda = (measure: MeasureMark) => measure.coda || measure.section === "coda";
const entersCoda = (measure: MeasureMark, following: MeasureMark) => inCoda(following) && !inCoda(measure);

function withoutClosingBrackets(events: readonly WrittenNote[]): readonly WrittenNote[] {
  let end = events.length;
  while (end > 0 && events[end - 1].bracketed) end -= 1;
  return events.slice(0, end);
}

const ticksOf = (events: readonly WrittenNote[]) => events.reduce((sum, e) => sum + e.duration, 0);

/**
 * What each played bar holds. Notes and rests in parentheses, "(0)", at the end of a bar are given
 * up to the Coda (ADR 0079): on the playing that goes on to the Coda they take no time and are not
 * sounded, so the Coda's short bar stands in their place; on every other playing they count as
 * written. `lengths` is each score bar's length as written; a bar that is nothing but "(0)" before
 * the Coda is left out. A port of `backend/apps/playback/coda_cut.py`.
 */
export function playedBars(score: PlaybackScore, indexes: readonly number[], lengths: readonly number[]): PlayedBar[] {
  return indexes.flatMap((index, position) => {
    const written = new Map(score.parts.map((p) => [p.id, p.measures[index]]));
    const following = indexes[position + 1];
    if (following === undefined || !entersCoda(score.measures[index], score.measures[following]))
      return [{ index, length: lengths[index], events: written }];
    const kept = new Map([...written].map(([id, events]) => [id, withoutClosingBrackets(events)]));
    const cut = [...kept].some(([id, events]) => events.length < written.get(id)!.length);
    const length = cut ? Math.max(0, ...[...kept.values()].map(ticksOf)) : lengths[index];
    return length ? [{ index, length, events: kept }] : [];
  });
}
