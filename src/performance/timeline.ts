import { parseMeter, TICKS_PER_QUARTER, isValidPickup } from "../notation/time";
import { toMidi } from "../notation/pitch";
import type { Cue, PerformedNote, Performance, PlayedMeasure, TempoChange } from "../playback/types";
import { chordNotes, CHORD_LEVEL_SHARE } from "./chordNotes";
import { levelCurve } from "./dynamics";
import type { PlaybackPart, PlaybackScore, WrittenNote } from "./model";
import { playOrder } from "./playOrder";

/** The time signature in force in each measure (a change holds until the next one). */
function metersOf(score: PlaybackScore): string[] {
  let current = score.time;
  return score.measures.map((m) => (current = m.time ?? current));
}

/** Per measure: the key before its change, the key from it on, and where in the bar it takes over. */
function keysOf(score: PlaybackScore): { before: string; after: string; at: number }[] {
  let current = score.key;
  return score.measures.map((m) => {
    const before = current;
    current = m.key ?? current;
    return { before, after: current, at: m.key ? m.keyAt : 0 };
  });
}

const barTicks = (time: string) => parseMeter(time).measureTicks;

/** The score's pickup when it fits the first bar's meter, else 0. */
const pickupOf = (score: PlaybackScore, meters: string[]) =>
  meters.length > 0 && isValidPickup(score.pickup, parseMeter(meters[0])) ? score.pickup : 0;

/** How long a measure with no events lasts: a full bar, or the pickup and its complement. */
function emptyLength(index: number, count: number, meter: string, pickup: number): number {
  if (pickup && index === 0) return pickup;
  if (pickup && index === count - 1 && count > 1) return barTicks(meter) - pickup;
  return barTicks(meter);
}

function measureLength(score: PlaybackScore, index: number, meter: string, pickup: number): number {
  const { restBars } = score.measures[index];
  if (restBars) return restBars * barTicks(meter);
  const content = Math.max(0, ...score.parts.map((p) => p.measures[index].reduce((sum, e) => sum + e.duration, 0)));
  return content || emptyLength(index, score.measures.length, meter, pickup);
}

const phaseOf = (index: number, meter: string, pickup: number) => (pickup && index === 0 ? barTicks(meter) - pickup : 0);

/** Each written event of a part in playing order, with its start, bar index and onset in the bar. */
function* placed(part: PlaybackPart, played: readonly PlayedMeasure[], indexes: readonly number[]) {
  for (let i = 0; i < played.length; i += 1) {
    let onset = 0;
    for (const event of part.measures[indexes[i]]) {
      yield { event, start: played[i].start + onset, index: indexes[i], onset };
      onset += event.duration;
    }
  }
}

/** Joins a tied note to the next note of its part when it has the same pitch and starts where it ends. */
function* partNotes(
  score: PlaybackScore,
  part: PlaybackPart,
  played: readonly PlayedMeasure[],
  indexes: readonly number[],
): Generator<PerformedNote> {
  const keys = keysOf(score);
  let pending: PerformedNote | null = null;
  let pendingTied = false;
  for (const { event, start, index, onset } of placed(part, played, indexes)) {
    if (event.degree === null) {
      if (pending) yield pending;
      pending = null;
      pendingTied = false;
      continue;
    }
    const key = onset >= keys[index].at ? keys[index].after : keys[index].before;
    const pitch = toMidi({ degree: event.degree as 1, octave: event.octave, accidental: event.accidental }, key);
    let note: PerformedNote = { part_id: part.id, event_id: event.id, pitch, start, duration: event.duration };
    if (pending && pendingTied && note.pitch === pending.pitch && note.start === pending.start + pending.duration) {
      note = { ...pending, duration: pending.duration + note.duration };
    } else if (pending) {
      yield pending;
    }
    pending = note;
    pendingTied = event.tie;
  }
  if (pending) yield pending;
}

const partCues = (part: PlaybackPart, played: readonly PlayedMeasure[], indexes: readonly number[]): Cue[] =>
  [...placed(part, played, indexes)].map(({ event, start }: { event: WrittenNote; start: number }) => ({
    part_id: part.id,
    event_id: event.id,
    start,
    duration: event.duration,
  }));

function playedMeasures(score: PlaybackScore, meters: string[], lengths: number[], indexes: number[], pickup: number): PlayedMeasure[] {
  let start = 0;
  return indexes.map((index) => {
    const meter = meters[index];
    const measure: PlayedMeasure = {
      measure_id: score.measures[index].id,
      start,
      duration: lengths[index],
      beat_duration: parseMeter(meter).beatTicks,
      phase: phaseOf(index, meter, pickup),
    };
    start += lengths[index];
    return measure;
  });
}

/**
 * Where the tempo differs from the one before, by played bar. A bar without its own tempo keeps
 * the one in force as it is played, so a repeat that jumps back keeps going at the tempo reached
 * unless the bar it returns to names its own.
 */
function tempoChanges(score: PlaybackScore, played: PlayedMeasure[], indexes: number[]): TempoChange[] {
  const changes: TempoChange[] = [];
  let current = score.tempo;
  played.forEach((measure, i) => {
    const wanted = score.measures[indexes[i]].tempo;
    if (wanted !== null && wanted !== current) {
      changes.push({ start: measure.start, tempo: wanted });
      current = wanted;
    }
  });
  return changes;
}

/**
 * A score of one part has nothing to harmonize the melody but its chord symbols, so they sound
 * under it, softer than the melody. With several parts the voices carry the harmony and chords stay silent.
 */
function accompaniment(
  score: PlaybackScore,
  played: readonly PlayedMeasure[],
  indexes: readonly number[],
  levelAt: (tick: number) => number,
): PerformedNote[] {
  if (score.parts.length !== 1) return [];
  return chordNotes(score.measures, played, indexes, score.parts[0].id).map((note) => ({
    ...note,
    level: levelAt(note.start) * CHORD_LEVEL_SHARE,
  }));
}

const byStartThenPart = (a: { start: number; part_id: string }, b: { start: number; part_id: string }) =>
  a.start - b.start || (a.part_id < b.part_id ? -1 : a.part_id > b.part_id ? 1 : 0);

/**
 * Score -> Performance (a port of `backend/apps/playback/timeline.py`; the shared cases in
 * `docs/fixtures/performance-cases.json` keep the two equal). Measures play in `playOrder`; a
 * measure lasts as long as its longest part; a tied pair sounds as one note; digits are read in
 * the key in force where they start; each note carries the loudness in force when it starts; rests
 * sound nothing, but cues list every written note and rest so a cursor can follow the notation.
 */
export function buildPerformance(score: PlaybackScore): Performance {
  const meters = metersOf(score);
  const pickup = pickupOf(score, meters);
  const lengths = meters.map((meter, i) => measureLength(score, i, meter, pickup));
  const indexes = playOrder(score.measures);
  const played = playedMeasures(score, meters, lengths, indexes, pickup);
  const levelAt = levelCurve(score.measures, played, indexes);
  const sung = score.parts
    .flatMap((part) => [...partNotes(score, part, played, indexes)])
    .map((note) => ({ ...note, level: levelAt(note.start) }));
  const notes = [...sung, ...accompaniment(score, played, indexes, levelAt)].sort(byStartThenPart);
  const cues = score.parts.flatMap((part) => partCues(part, played, indexes)).sort(byStartThenPart);
  return {
    tempo: score.tempo,
    ticks_per_quarter: TICKS_PER_QUARTER,
    duration: played.reduce((sum, m) => sum + m.duration, 0),
    parts: score.parts.map(({ id, name, kind }) => ({ id, name, kind })),
    measures: played,
    notes,
    cues,
    tempo_changes: tempoChanges(score, played, indexes),
  };
}
