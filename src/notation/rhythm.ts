import type { ScoreEvent } from "../schema/types";

import { TICK_STEP, writtenDuration, type Meter } from "./time";

/**
 * Musical duration -> the written symbols of numbered notation (PRD FR-029..FR-034).
 *
 * A measure is read beat by beat. Inside a beat, each event is cut into binary-aligned pieces
 * (a half beat, a quarter beat, ...). The first piece of an event is its head (a digit, or the
 * rest glyph); every later piece is a continuation (a dot in Not Angka). A piece shorter than a
 * beat carries duration lines: one for a half beat, two for a quarter, and so on.
 *
 *   dotted eighth + sixteenth in one beat:  3 . 2   lines 1 1 1 / 0 2 2  (as in the reference score)
 *   a two-beat note in 2/4:                 1 .     no lines
 *
 * This is pure: the layout positions these pieces, the renderers draw them.
 */
export type Slice = {
  eventId: string;
  /** Index of the event in its measure. */
  eventIndex: number;
  type: ScoreEvent["type"];
  /** True on the event's first piece (drawn as its digit or rest), false on a continuation. */
  head: boolean;
  /** Ticks from the start of the measure. */
  onset: number;
  length: number;
  /**
   * The beamed group of the bar this piece is in (0-based: a beat, or three eighths in 6/8;
   * counted in the meter, so a pickup bar's pieces start past 0; may pass the meter's last group
   * in an overfull measure).
   */
  beat: number;
  /** Duration lines over this piece: 0 for a beat or more, 1 for half a beat, 2 for a quarter (in a compound meter one more: every group of three eighths has a line). */
  lines: number;
};

/** The largest binary piece of the beat that starts at `offset` and fits in `remaining`. */
function pieceLength(beatTicks: number, offset: number, remaining: number) {
  let piece = beatTicks;
  while (
    piece / 2 >= TICK_STEP &&
    Number.isInteger(piece / 2) &&
    (offset % piece !== 0 || piece > remaining)
  )
    piece /= 2;
  // Lengths that are not binary (tuplets, odd ticks) keep their remainder in one last piece.
  return offset % piece === 0 && piece <= remaining ? piece : remaining;
}

const linesFor = (unitTicks: number, length: number): number =>
  length >= unitTicks ? 0 : Math.max(1, Math.round(Math.log2(unitTicks / length)));

/**
 * The duration lines of a piece `length` ticks long: the notes shorter than a beat as in any meter,
 * plus the one line every group has in a compound meter (an eighth in 6/8 has one, a sixteenth two,
 * and a dotted quarter, which is a whole group, one).
 */
const linesOfPiece = (meter: Meter, length: number): number =>
  linesFor(meter.beatTicks, length) + (meter.groupTicks > meter.beatTicks ? 1 : 0);

/**
 * A tuplet note is one piece, however it falls across beats: it is drawn as its written value
 * (a triplet eighth with an eighth's line), never cut into continuation dots.
 */
function tupletSlice(event: ScoreEvent, eventIndex: number, onset: number, meter: Meter, phase: number): Slice {
  return {
    eventId: event.id,
    eventIndex,
    type: event.type,
    head: true,
    onset,
    length: event.duration,
    beat: Math.floor((onset + phase) / meter.groupTicks),
    lines: linesOfPiece(meter, writtenDuration(event)),
  };
}

/** Cut one event (starting at `onset`, in a bar that starts `phase` ticks in) into its written pieces. */
function sliceEvent(
  event: ScoreEvent,
  eventIndex: number,
  onset: number,
  meter: Meter,
  phase: number,
): Slice[] {
  const slices: Slice[] = [];
  const end = onset + event.duration;
  let at = onset;
  while (at < end) {
    // Beats are counted in the bar's own time, so a pickup's notes group by the real beats.
    const beatStart = Math.floor((at + phase) / meter.beatTicks) * meter.beatTicks - phase;
    const inBeat = Math.min(end, beatStart + meter.beatTicks) - at;
    const length = pieceLength(meter.beatTicks, at - beatStart, inBeat);
    slices.push({
      eventId: event.id,
      eventIndex,
      type: event.type,
      head: at === onset,
      onset: at,
      length,
      beat: Math.floor((at + phase) / meter.groupTicks),
      lines: linesOfPiece(meter, length),
    });
    at += length;
  }
  return slices;
}

/**
 * Every written piece of a measure, in time order. `phase` is how far into its bar the measure
 * starts (a pickup bar's, see `BarFrame`); onsets still count from the measure's start.
 */
export function sliceMeasure(
  events: readonly ScoreEvent[],
  meter: Meter,
  phase = 0,
): Slice[] {
  const slices: Slice[] = [];
  let onset = 0;
  events.forEach((event, index) => {
    slices.push(
      ...(event.tuplet ? [tupletSlice(event, index, onset, meter, phase)] : sliceEvent(event, index, onset, meter, phase)),
    );
    onset += event.duration;
  });
  return slices;
}

/** A run of slices that share duration lines: [first, last] indexes into the measure's slices. */
export type BeamGroup = { first: number; last: number };

/**
 * Which pieces share their duration lines. By default the pieces of one beat that have lines
 * form a group, and so do the notes of one tuplet (even across a beat line); an event's
 * `beam: "break"` starts a new group at its head, `beam: "join"` joins its head to the group
 * before it (across a beat boundary).
 */
export function beamGroups(
  slices: readonly Slice[],
  events: readonly ScoreEvent[],
): BeamGroup[] {
  const groups: BeamGroup[] = [];
  slices.forEach((slice, index) => {
    if (slice.lines === 0) return;
    const previous = groups.at(-1);
    const hint = slice.head ? events[slice.eventIndex]?.beam : null;
    const adjacent = previous !== undefined && previous.last === index - 1;
    const sameBeat = adjacent && slices[index - 1].beat === slice.beat;
    const tuplet = events[slice.eventIndex]?.tuplet?.id;
    const sameTuplet = adjacent && tuplet !== undefined && events[slices[index - 1].eventIndex]?.tuplet?.id === tuplet;
    const extend =
      adjacent && hint !== "break" && (sameBeat || sameTuplet || hint === "join");
    if (extend) previous.last = index;
    else groups.push({ first: index, last: index });
  });
  return groups;
}

/** A duration line: drawn over slices [first, last] at `level` (1 = nearest the digits). */
export type DurationLine = { first: number; last: number; level: number };

/** The duration lines of one group: at each level, every run of pieces with that many lines. */
export function durationLines(
  slices: readonly Slice[],
  group: BeamGroup,
): DurationLine[] {
  const result: DurationLine[] = [];
  let deepest = 0;
  for (let i = group.first; i <= group.last; i++)
    deepest = Math.max(deepest, slices[i].lines);
  for (let level = 1; level <= deepest; level++) {
    let start: number | null = null;
    for (let i = group.first; i <= group.last + 1; i++) {
      const reaches = i <= group.last && slices[i].lines >= level;
      if (reaches && start === null) start = i;
      if (!reaches && start !== null) {
        result.push({ first: start, last: i - 1, level });
        start = null;
      }
    }
  }
  return result;
}
