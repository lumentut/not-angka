import type { ScoreEvent } from "../schema/types";

import type { RowMeasure, Row } from "../layout/systemLayout";
import { NOTATION } from "../layout/notationMetrics";
import { preferredSpelling, type Spelling } from "../notation/pitch";
import type { NotationProfile } from "../notation/profile";
import type { PlacedSlice } from "../layout/systemLayout";
import { renderAccidental } from "./accidentalRenderer";
import type { Primitive } from "./primitives";

type SliceKind = "note" | "rest" | "continuation";

type SliceRenderer = (
  slice: PlacedSlice,
  event: ScoreEvent,
  noteY: number,
  profile: NotationProfile,
  octaveShift: number,
) => Primitive[];

const glyph = (
  role: "digit" | "rest" | "continuation",
  text: string,
  slice: PlacedSlice,
  noteY: number,
): Primitive => ({
  kind: "text",
  role,
  owner: slice.eventId,
  x: slice.x,
  y: noteY,
  text,
  size: NOTATION.digitSize,
  anchor: "middle",
  font: "notes",
  tone: "ink",
});

/** Octave dots: stacked above the digit for a higher octave, below it for a lower one. */
function octaveDots(eventId: string, octave: number, x: number, noteY: number): Primitive[] {
  const direction = octave > 0 ? -1 : 1;
  return Array.from({ length: Math.abs(octave) }, (_, i) => ({
    kind: "circle" as const,
    role: "octave-dot" as const,
    owner: eventId,
    cx: x,
    cy: noteY + direction * (NOTATION.octaveDotOffset + i * NOTATION.octaveDotStep),
    r: NOTATION.octaveDotRadius,
    tone: "ink" as const,
  }));
}

/**
 * A written pitch at `x` on a row's digit line: its digit, accidental stroke and octave dots,
 * written the preferred way (a ♯6 saved earlier is drawn as a ♭7, a ♭2 as a ♯1, ...). `octaveShift`
 * moves the octave dots only (a low voice drawn an octave up): the note itself is not changed.
 */
export function renderSpelling(
  spelling: Spelling,
  at: { x: number; noteY: number; owner: string },
  profile: NotationProfile,
  octaveShift = 0,
): Primitive[] {
  const written = preferredSpelling(spelling);
  const digit: Primitive = {
    kind: "text",
    role: "digit",
    owner: at.owner,
    x: at.x,
    y: at.noteY,
    text: String(written.degree),
    size: NOTATION.digitSize,
    anchor: "middle",
    font: "notes",
    tone: "ink",
  };
  const accidental = written.accidental ? renderAccidental(profile.accidentals[written.accidental], at.x, at.noteY, at.owner) : [];
  return [digit, ...accidental, ...octaveDots(at.owner, written.octave + octaveShift, at.x, at.noteY)];
}

/** The "(" and ")" around a bracketed note or rest. */
const renderParens = (slice: PlacedSlice, noteY: number): Primitive[] =>
  ([["(", -1], [")", 1]] as const).map(([text, side]): Primitive => ({
    kind: "text",
    role: "paren",
    owner: slice.eventId,
    x: slice.x + side * NOTATION.bracketedReach,
    y: noteY,
    text,
    size: NOTATION.digitSize,
    anchor: "middle",
    font: "notes",
    tone: "ink",
  }));

/** One renderer per kind of written piece; a new kind is a compile error until it has one. */
const SLICE_RENDERERS: Record<SliceKind, SliceRenderer> = {
  note: (slice, event, noteY, profile, octaveShift) =>
    event.type === "note"
      ? renderSpelling(event, { x: slice.x, noteY, owner: event.id }, profile, octaveShift)
      : [],
  rest: (slice, _event, noteY, profile) => [glyph("rest", profile.restGlyph, slice, noteY)],
  continuation: (slice, _event, noteY, profile) => [
    glyph("continuation", profile.continuationGlyph, slice, noteY),
  ],
};

const kindOf = (slice: PlacedSlice): SliceKind =>
  !slice.head ? "continuation" : slice.type;

/** A rest on each beat of a measure the part has not written yet (see `RowMeasure`). */
export function renderBlankMeasure(
  row: Row,
  measure: RowMeasure,
  profile: NotationProfile,
): Primitive[] {
  return measure.blankBeatXs.map((x) => ({
    kind: "text",
    role: "rest",
    x,
    y: row.noteY,
    text: profile.restGlyph,
    size: NOTATION.digitSize,
    anchor: "middle",
    font: "notes",
    tone: "ink",
  }));
}

/** Digits, rests, continuation dots, accidentals and octave dots of one row's measure. */
export function renderSlices(
  row: Row,
  measure: RowMeasure,
  events: readonly ScoreEvent[],
  profile: NotationProfile,
  octaveShift = 0,
): Primitive[] {
  return measure.slices.flatMap((slice) => [
    ...SLICE_RENDERERS[kindOf(slice)](slice, events[slice.eventIndex], row.noteY, profile, octaveShift),
    ...(slice.head && events[slice.eventIndex].bracketed ? renderParens(slice, row.noteY) : []),
  ]);
}
