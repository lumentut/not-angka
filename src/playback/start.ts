import type { Performance, PerformedNote } from "./types";

/** A place playing can start or stop at: a written note or rest, or a measure. */
export type StartPoint = { eventId: string } | { measureId: string };

/** The part of the performance to play, in ticks: from `from` up to (not including) `to`. */
export type PlayRange = { from: number; to: number };

type Placed = { start: number; duration: number };
type Starts = Pick<Performance, "cues" | "measures" | "duration">;

/** Where a point is first played (its first pass through a repeat), or null. */
function placeOf(performance: Starts, point: StartPoint): Placed | null {
  const found =
    "eventId" in point
      ? performance.cues.find((cue) => cue.event_id === point.eventId)
      : performance.measures.find((measure) => measure.measure_id === point.measureId);
  return found ?? null;
}

/**
 * What to play for the selected points: from the earliest to the end of the latest when two or
 * more places are selected; from the one place to the end; or everything when none is played.
 */
export function playRange(performance: Starts, points: readonly StartPoint[]): PlayRange {
  const places = points.map((p) => placeOf(performance, p)).filter((p): p is Placed => p !== null);
  const whole = { from: 0, to: performance.duration };
  if (places.length === 0) return whole;
  const from = Math.min(...places.map((p) => p.start));
  const distinct = new Set(places.map((p) => `${p.start}:${p.duration}`)).size;
  if (distinct < 2) return { ...whole, from };
  return { from, to: Math.max(...places.map((p) => p.start + p.duration)) };
}

/**
 * The notes heard in `range`: notes outside it are dropped, and a note crossing either edge (a
 * held note in another part) is cut to the range. Stays sorted by start.
 */
export function notesIn(notes: readonly PerformedNote[], { from, to }: PlayRange): PerformedNote[] {
  return notes.flatMap((note) => {
    const start = Math.max(note.start, from);
    const end = Math.min(note.start + note.duration, to);
    return end > start ? [{ ...note, start, duration: end - start }] : [];
  });
}

/** What Play will do with the selection: play everything, from one place, or a passage. */
export type PlayScope = "all" | "from" | "range";

/** The scope for the selected points, before the score is compiled (for the Play button). */
export function playScope(points: readonly StartPoint[]): PlayScope {
  const places = new Set(points.map((p) => ("eventId" in p ? `e:${p.eventId}` : `m:${p.measureId}`)));
  return places.size === 0 ? "all" : places.size === 1 ? "from" : "range";
}
