import type { Performance } from "./types";

/** Between ticks and seconds at the pace the music goes: one tempo, or the tempo changing by bar. */
export type TickClock = {
  /** Seconds from the start of the performance to `tick`. */
  seconds: (tick: number) => number;
  /** The tick playing `seconds` from the start (the inverse of `seconds`). */
  tick: (seconds: number) => number;
};

type Segment = { from: number; at: number; perTick: number };

/** The clock of one tempo, for tests and for performances that never change tempo. */
export const constantClock = (secondsPerTick: number): TickClock => ({
  seconds: (tick) => tick * secondsPerTick,
  tick: (seconds) => seconds / secondsPerTick,
});

/**
 * The clock of a performance. `tempo` replaces the score's tempo (the rehearsal tempo); the score's
 * changes keep their proportion to it, so playing at half speed halves every tempo. A change at
 * tick 0 is the start tempo; ticks before the start or past the end go on at the nearest pace.
 */
export function tickClock(
  { tempo, ticks_per_quarter, tempo_changes }: Pick<Performance, "tempo" | "ticks_per_quarter" | "tempo_changes">,
  override: number | null = null,
): TickClock {
  const scale = (override ?? tempo) / tempo;
  const perTick = (bpm: number) => 60 / (bpm * scale * ticks_per_quarter);
  const changes = (tempo_changes ?? []).filter((change) => change.start > 0);
  const first = (tempo_changes ?? []).find((change) => change.start <= 0);
  const segments: Segment[] = [{ from: 0, at: 0, perTick: perTick(first?.tempo ?? tempo) }];
  for (const change of changes) {
    const last = segments[segments.length - 1];
    segments.push({ from: change.start, at: last.at + (change.start - last.from) * last.perTick, perTick: perTick(change.tempo) });
  }
  /** The last segment that starts at or before `value` (by `key`), or the first. */
  const find = (value: number, key: "from" | "at") => {
    let low = 0;
    let high = segments.length - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (segments[middle][key] <= value) low = middle;
      else high = middle - 1;
    }
    return segments[low];
  };
  return {
    seconds: (tick) => {
      const segment = find(tick, "from");
      return segment.at + (tick - segment.from) * segment.perTick;
    },
    tick: (seconds) => {
      const segment = find(seconds, "at");
      return segment.from + (seconds - segment.at) / segment.perTick;
    },
  };
}
