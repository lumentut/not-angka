/**
 * What a fermata does to the sound (ADR 0085): the longest note or rest any part starts at its
 * tick is held twice as long, which is half the tempo over that stretch, so every part, the
 * metronome and the cursor wait together. A port of `backend/apps/playback/fermata.py`.
 */
import type { PlayedBar } from "./codaCut";

/** How many times as long a held stretch lasts. */
export const FERMATA_HOLD = 2;

/** From, to: ticks from the start of the bar. */
export type Span = readonly [number, number];

/** Where the longest event starting at `tick` ends, or `tick` when no part starts one there. */
function holdEnd(bar: PlayedBar, tick: number): number {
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

/** The held stretches of a played bar, in time order, overlapping ones joined. */
export function heldSpans(fermatas: readonly number[], bar: PlayedBar): Span[] {
  const spans: [number, number][] = [];
  for (const tick of fermatas) {
    const end = holdEnd(bar, tick);
    if (end <= tick) continue;
    const last = spans[spans.length - 1];
    if (last && tick <= last[1]) last[1] = Math.max(last[1], end);
    else spans.push([tick, end]);
  }
  return spans;
}
