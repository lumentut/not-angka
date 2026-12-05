import type { BarlineType, ScoreMusic } from "../schema/types";

/**
 * The geometry of bar lines, shared by the layout (what a measure's interior is) and the renderer
 * (what is drawn). Pure data and arithmetic: no drawing here.
 */

const THIN = 1;
const THICK = 2.6;

export type Stroke = { dx: number; width: number };
/**
 * `throughLyrics`: joins the next part's bar line even across lyrics (final and repeat bars).
 * Repeat dots are drawn once per system, in the middle of the whole bar (the reference's `:`).
 */
export type BarShape = { strokes: Stroke[]; dots?: number; throughLyrics?: boolean };

/**
 * Every kind of bar line as data (PRD FR-044..FR-046): strokes relative to the bar centre, and
 * repeat dots to the left (negative) or right (positive). A new kind is a new entry.
 */
export const BARLINE_SHAPES: Record<BarlineType, BarShape> = {
  single: { strokes: [{ dx: 0, width: THIN }] },
  double: { strokes: [{ dx: -1.8, width: THIN }, { dx: 1.8, width: THIN }] },
  final: {
    strokes: [{ dx: -2.4, width: THIN }, { dx: 1.6, width: THICK }],
    throughLyrics: true,
  },
  repeat_end: {
    strokes: [{ dx: -1.2, width: THIN }, { dx: 2.4, width: THICK }],
    dots: -5,
    throughLyrics: true,
  },
  none: { strokes: [] },
};

/**
 * How a measure's repeat start is written: `sign` is the thick + thin bar with its dots; at the
 * start of a system, where the system bracket already opens the music, only the dots (`dots`).
 */
export type RepeatStart = "none" | "sign" | "dots";

export const REPEAT_START_SHAPES: Record<RepeatStart, BarShape | null> = {
  none: null,
  sign: {
    strokes: [{ dx: -2.4, width: THICK }, { dx: 1.6, width: THIN }],
    dots: 5,
    throughLyrics: true,
  },
  dots: { strokes: [], dots: 0 },
};

/** The repeat start a measure gets, given whether it opens its system. */
export function repeatStartOf(repeatStart: boolean, opensSystem: boolean): RepeatStart {
  if (!repeatStart) return "none";
  return opensSystem ? "dots" : "sign";
}

/**
 * The bar line actually drawn at the end of a measure: a plain single bar line gives way to a
 * repeat-start sign that follows it on the same system (the sign is the bar line there), so the
 * two never stack into a triple line. Any other kind is kept (`:||:` keeps both signs).
 */
export function closingBarline(barline: BarlineType, nextStartsRepeat: boolean): BarlineType {
  return barline === "single" && nextStartsRepeat ? "none" : barline;
}

/** How far a bar line's strokes reach left and right of its centre (px). */
export function barlineEdges(barline: BarlineType): { left: number; right: number } {
  const strokes = BARLINE_SHAPES[barline].strokes;
  if (strokes.length === 0) return { left: 0, right: 0 };
  return {
    left: Math.min(...strokes.map((s) => s.dx - s.width / 2)),
    right: Math.max(...strokes.map((s) => s.dx + s.width / 2)),
  };
}

/** A measure (or part of a split bar, ADR 0008) on a system, as the bar lines around it see it. */
type PlacedBar = { measureIndex: number; from: number; to: number | null };

/**
 * The bar line drawn after the system's measure `i`: none after a bar's first part (the bar goes
 * on on the next system), else its own, which gives way to a repeat start right after it.
 */
export function drawnBarline(music: ScoreMusic, measures: readonly PlacedBar[], i: number): BarlineType {
  const bar = measures[i];
  if (bar.to !== null) return "none";
  const next = measures[i + 1];
  const nextStartsRepeat = next ? next.from === 0 && music.measures[next.measureIndex].repeat_start : false;
  return closingBarline(music.measures[bar.measureIndex].barline, nextStartsRepeat);
}

/** The repeat start drawn at the system's measure `i`: only where its bar starts. */
export const drawnRepeatStart = (music: ScoreMusic, measures: readonly PlacedBar[], i: number): RepeatStart =>
  repeatStartOf(measures[i].from === 0 && music.measures[measures[i].measureIndex].repeat_start, i === 0);
