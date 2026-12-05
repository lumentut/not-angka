import type { PlayedMeasure } from "../playback/types";
import type { MeasureMark } from "./model";

/** Loudness of each dynamic, 0..1 (the output scales its note level by it). */
export const LEVELS: Readonly<Record<string, number>> = {
  ppp: 0.25, pp: 0.35, p: 0.45, mp: 0.6, mf: 0.72, f: 0.85, ff: 0.95, fff: 1.0,
};
const DEFAULT_LEVEL = LEVELS.mf;
const ORDER = Object.values(LEVELS);

/** From `start` on, the level is `level`, or ramps to `target` until `end` (a hairpin). */
type Segment = { start: number; level: number; end?: number; target?: number };

function levelOf(segment: Segment, tick: number): number {
  const { end, target, level, start } = segment;
  if (end === undefined || target === undefined || tick >= end) return target ?? level;
  return level + (target - level) * ((tick - start) / (end - start));
}

/** One dynamic step louder (crescendo) or softer (diminuendo) than `level`. */
const step = (level: number, shape: string): number =>
  shape === "cresc"
    ? (ORDER.find((v) => v > level + 1e-9) ?? ORDER[ORDER.length - 1])
    : ([...ORDER].reverse().find((v) => v < level - 1e-9) ?? ORDER[0]);

type Dynamics = [tick: number, level: number][];
type Hairpins = [start: number, end: number, shape: string][];

/** Every dynamic and hairpin in playing order: a repeated bar's marks apply again each pass. */
function placedMarks(measures: readonly MeasureMark[], played: readonly PlayedMeasure[], indexes: readonly number[]) {
  const dynamics: Dynamics = [];
  const hairpins: Hairpins = [];
  played.forEach((measure, position) => {
    const mark = measures[indexes[position]];
    for (const d of mark.dynamics) dynamics.push([measure.start + d.at, LEVELS[d.level]]);
    for (const h of mark.hairpins) {
      const endBar = played.slice(position).find((p) => p.measure_id === h.endMeasure);
      const end = endBar ? endBar.start + h.endAt : null;
      if (end !== null && end > measure.start + h.at) hairpins.push([measure.start + h.at, end, h.shape]);
    }
  });
  return { dynamics: dynamics.sort((a, b) => a[0] - b[0] || a[1] - b[1]), hairpins: hairpins.sort((a, b) => a[0] - b[0] || a[1] - b[1] || (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0)) };
}

/** The level's course: a step at each dynamic, a ramp over each hairpin, in time order. */
function segmentsOf(dynamics: Dynamics, hairpins: Hairpins): Segment[] {
  const written = new Map(dynamics);
  // Dynamics before hairpins at the same tick: a hairpin starts from the mark written there.
  const events = [
    ...dynamics.map(([tick, level]) => ({ tick, order: 0 as const, level })),
    ...hairpins.map(([start, end, shape]) => ({ tick: start, order: 1 as const, end, shape })),
  ].sort((a, b) => a.tick - b.tick || a.order - b.order);
  const segments: Segment[] = [{ start: -1, level: DEFAULT_LEVEL }];
  let current = DEFAULT_LEVEL;
  for (const event of events) {
    if (event.order === 0) {
      current = event.level;
      segments.push({ start: event.tick, level: current });
    } else {
      const target = written.get(event.end) ?? step(current, event.shape);
      segments.push({ start: event.tick, level: current, end: event.end, target });
      current = target;
    }
  }
  return segments;
}

/**
 * Python's `round(x, 3)`: both round the exact value of the double, unlike `Math.round(x * 1000)`,
 * which rounds a product that may already have drifted past a half.
 */
const round3 = (x: number) => Number(x.toFixed(3));

/** The loudness at any tick of the performance, from its dynamics and hairpins (ADR 0011). */
export function levelCurve(measures: readonly MeasureMark[], played: readonly PlayedMeasure[], indexes: readonly number[]) {
  const { dynamics, hairpins } = placedMarks(measures, played, indexes);
  const segments = segmentsOf(dynamics, hairpins);
  return (tick: number): number => {
    let low = 0;
    let high = segments.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (segments[middle].start <= tick) low = middle + 1;
      else high = middle;
    }
    return round3(levelOf(segments[low - 1], tick));
  };
}
