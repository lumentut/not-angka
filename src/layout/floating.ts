import { ASCENT_EM, DESCENT_EM } from "../rendering/dynamicGlyphs";
import type { ScoreMeasure } from "../schema/types";
import { NOTATION } from "./notationMetrics";

/**
 * What floats above a row and how far it reaches (px above the row's top). Chords and directions
 * are drawn right over the beat lines and keep no room of their own, so nothing else moves for
 * them: a direction rides above a chord only where the two meet, and a volta bracket or a section
 * label rides up only over the bars that have something under it. Reaches here are per bar (a
 * bar's chords and directions), a safe upper bound that can be known before the system is laid out.
 */
type Bar = Pick<ScoreMeasure, "volta" | "directions" | "chords" | "fermatas">;

/** The first row's top duration line, below the row's top by this much. */
const BEAT_LINE = NOTATION.digitY - NOTATION.durationLineOffset;
/** Air kept between floating things, and above the last one before a bracket or label. */
const AIR = 2;

/** How far a chord's text reaches above the row. */
export const CHORD_REACH = NOTATION.chordSize + NOTATION.chordAir - BEAT_LINE;
/** How far a dynamic reaches above the row when nothing is under it. */
export const DYNAMIC_REACH = (ASCENT_EM + DESCENT_EM) * NOTATION.dynamicSize + NOTATION.beatLineGap - BEAT_LINE;
/** How far a direction rides up to clear a chord it meets. */
export const CHORD_LIFT = CHORD_REACH + BEAT_LINE;
/** How far a fermata rides up to clear a chord on its beat: from the chords' line to just above the text. */
export const FERMATA_LIFT = (NOTATION.chordSize + NOTATION.fermataHeight) / 2 + AIR;

const hasChords = (bar: Bar) => (bar.chords ?? []).length > 0;
/** A chord and a dynamic on the same beat: the chord is drawn, the dynamic is not (it stays in the score). */
export const hiddenByChord = (bar: Pick<Bar, "chords"> | undefined, at: number): boolean =>
  (bar?.chords ?? []).some((chord) => chord.at === at);

/** Whether the bar draws any direction (a dynamic hidden by a chord leaves no mark, so no room). */
const hasDirections = (bar: Bar) =>
  (bar.directions ?? []).some((d) => d.type !== "dynamic" || !hiddenByChord(bar, d.at));

const hasFermatas = (bar: Bar) => (bar.fermatas ?? []).length > 0;

/** How far "rit." rides up from the chords' line to clear a chord. */
export const RIT_LIFT = (NOTATION.chordSize + NOTATION.ritSize) / 2;
/** How far "rit." reaches above the row on the chords' line. */
const RIT_REACH = NOTATION.chordAir + (NOTATION.chordSize + NOTATION.ritSize) / 2 - BEAT_LINE;

const hasRit = (bar: Bar) => (bar.directions ?? []).some((d) => d.type === "ritardando");

/** How far what is written in a bar reaches above the row (0: nothing). */
export const barReach = (bar: Bar): number => {
  const onChordLine = hasChords(bar) || hasFermatas(bar);
  return Math.max(
    onChordLine ? CHORD_REACH : 0,
    hasChords(bar) && hasFermatas(bar) ? CHORD_REACH + FERMATA_LIFT : 0,
    hasDirections(bar) ? DYNAMIC_REACH + (onChordLine ? CHORD_LIFT : 0) : 0,
    hasRit(bar) ? RIT_REACH + (onChordLine ? RIT_LIFT : 0) : 0,
  );
};

/** How far a volta bracket rides up over its bar: 0 when nothing is written there. */
export const bracketLiftOfBar = (bar: Bar): number =>
  bar.volta !== null
    ? Math.max(0, barReach(bar) + AIR + NOTATION.voltaRadius - NOTATION.voltaRise)
    : 0;

/** The most any of the bars reaches. */
export const reachOf = (bars: readonly Bar[]): number => Math.max(0, ...bars.map(barReach));

/** Where a section label, tempo or key change stands, above the (raised) brackets when there are any. */
const LABEL_HALF = 5;
const LABEL_OFFSET = 10; // below the bracket band's top: no bracket
const LABEL_OFFSET_OVER_BRACKETS = LABEL_OFFSET + NOTATION.headroom;

/**
 * How far a system's upper bands ride up, and so the room it keeps above them: its brackets by
 * the most any needs, its labels (when it has any) to clear whatever is written under them.
 */
export function bandLiftOf(bars: readonly Bar[], hasLabels: boolean): number {
  const brackets = Math.max(0, ...bars.map(bracketLiftOfBar));
  const base = bars.some((bar) => bar.volta !== null) ? LABEL_OFFSET_OVER_BRACKETS : LABEL_OFFSET;
  const labels = hasLabels ? Math.max(0, reachOf(bars) + AIR + LABEL_HALF - base) : 0;
  return Math.max(brackets, labels);
}
