/**
 * Where the tempo changes in a performance (a port of `backend/apps/playback/tempo.py`).
 *
 * The tempo at a tick is the one in force by bar (a bar without its own keeps the one in force as it
 * is played, so a repeat that jumps back keeps going at the tempo reached unless the bar it returns
 * to names its own), slowed by a ritardando (ADR 0086) and halved under a fermata (ADR 0085).
 */
import type { PlayedMeasure, TempoChange } from "../playback/types";
import type { PlayedBar } from "./codaCut";
import { FERMATA_HOLD, heldSpans, type Span } from "./fermata";
import type { PlaybackScore } from "./model";
import { shareAt, slowings, stepsOf } from "./ritardando";

/** Python's `round(x, 3)` (see `dynamics.ts`). */
const round3 = (x: number) => Number(x.toFixed(3));

/** Where the tempo differs from the one before, starting from the score's. */
export function tempoChanges(score: PlaybackScore, played: readonly PlayedMeasure[], bars: readonly PlayedBar[]): TempoChange[] {
  let current = score.tempo;
  const byBar: { start: number; tempo: number }[] = [];
  const holds: Span[] = [];
  played.forEach((measure, i) => {
    const mark = score.measures[bars[i].index];
    current = mark.tempo ?? current;
    byBar.push({ start: measure.start, tempo: current });
    for (const [from, to] of heldSpans(mark.fermatas, bars[i])) holds.push([measure.start + from, measure.start + to]);
  });
  const slowed = slowings(score.measures, played, bars);
  const ticks = new Set([...byBar.map((bar) => bar.start), ...holds.flat(), ...slowed.flatMap(stepsOf)]);
  const end = played.reduce((sum, m) => sum + m.duration, 0);
  const changes: TempoChange[] = [];
  let sounding = score.tempo;
  for (const tick of [...ticks].filter((t) => t < end).sort((a, b) => a - b)) {
    const base = byBar.filter((bar) => bar.start <= tick).at(-1)!.tempo;
    const share = Math.min(1, ...slowed.map((s) => shareAt(s, tick)));
    const hold = holds.some(([from, to]) => from <= tick && tick < to) ? FERMATA_HOLD : 1;
    const tempo = share === 1 && hold === 1 ? base : round3((base * share) / hold);
    if (tempo !== sounding) {
      changes.push({ start: tick, tempo });
      sounding = tempo;
    }
  }
  return changes;
}
