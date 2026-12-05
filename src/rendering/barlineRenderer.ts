import type { BarlineType } from "../schema/types";

import { BARLINE_SHAPES, REPEAT_START_SHAPES, type BarShape, type RepeatStart } from "../layout/barlineShapes";
import { NOTATION } from "../layout/notationMetrics";
import type { MeasureBounds, Row } from "../layout/systemLayout";
import type { Primitive } from "./primitives";

const DOT_R = 1.4;

/** Top and bottom of a row's bar lines. */
type BarSpan = { top: number; bottom: number };

/**
 * A row's bar lines run from just above its digits to just below them, or, when the row has no
 * lyrics (or the bar runs through lyrics), down to the next row's bar lines, so the parts' bar
 * lines join as in the reference.
 */
function barSpan(rows: readonly Row[], index: number, throughLyrics = false): BarSpan {
  const row = rows[index];
  const next = rows[index + 1];
  const top = row.noteY - NOTATION.barHalfHeight;
  if (next && (throughLyrics || row.lyricLines === 0))
    return { top, bottom: next.noteY - NOTATION.barHalfHeight };
  return { top, bottom: row.noteY + NOTATION.barHalfHeight };
}

function draw(
  shape: BarShape,
  x: number,
  rows: readonly Row[],
  index: number,
  owner: string,
): Primitive[] {
  const { top, bottom } = barSpan(rows, index, shape.throughLyrics);
  const strokes: Primitive[] = shape.strokes.map((s) => ({
    kind: "line",
    role: "barline",
    owner,
    x1: x + s.dx,
    y1: top,
    x2: x + s.dx,
    y2: bottom,
    width: s.width,
    tone: "ink",
  }));
  const dots = shape.dots === undefined || index > 0 ? [] : repeatDots(x + shape.dots, rows, owner);
  return [...strokes, ...dots];
}

/** The repeat sign's two dots, centred on the system's full bar height. */
function repeatDots(cx: number, rows: readonly Row[], owner: string): Primitive[] {
  const top = rows[0].noteY - NOTATION.barHalfHeight;
  const bottom = rows[rows.length - 1].noteY + NOTATION.barHalfHeight;
  const middle = (top + bottom) / 2;
  return [-3.5, 3.5].map((dy) => ({
    kind: "circle",
    role: "repeat-dot",
    owner,
    cx,
    cy: middle + dy,
    r: DOT_R,
    tone: "ink",
  }));
}

/** The closing bar line of a measure on row `index`, and its repeat start if it has one. */
export function renderBarlines(
  rows: readonly Row[],
  index: number,
  bounds: MeasureBounds,
  barline: BarlineType,
  repeatStart: RepeatStart,
  /** Run the closing bar line through lyrics too (it borders a text bar). */
  throughLyrics = false,
): Primitive[] {
  const startShape = REPEAT_START_SHAPES[repeatStart];
  const start = startShape
    ? draw(startShape, bounds.x + NOTATION.repeatStartWidth / 2, rows, index, bounds.measureId)
    : [];
  const shape = BARLINE_SHAPES[barline];
  const closing = throughLyrics ? { ...shape, throughLyrics: true } : shape;
  return [...start, ...draw(closing, bounds.barX, rows, index, bounds.measureId)];
}
