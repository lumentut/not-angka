import type { Page, PlacedSystem } from "../layout/LayoutEngine";
import { holdsTick } from "../layout/measureSegments";
import type { MeasureBounds } from "../layout/systemLayout";
import { drawnTop } from "./drawnTop";

/** The beat to mark: which beat of which measure, and the lengths that place it. */
export type BeatPosition = {
  measureId: string;
  /** Beats from the measure's start. */
  beat: number;
  /** The bar's first beat (a pickup bar has none); absent = beat 0 is the downbeat. */
  downbeat?: boolean;
  beatDuration: number;
  measureDuration: number;
};

/** The beat dot on a page (page-notation px): above its system, bigger on the downbeat. */
export type BeatDot = { x: number; y: number; downbeat: boolean };

/** The dot's radius in page px: on a beat, and (larger) on the downbeat. */
export const DOT_RADIUS = { beat: 3.5, downbeat: 5 } as const;

/** How far above the top of what its system draws the dot sits, in page px. */
export const BEAT_DOT_RISE = 11;
/** Higher over a system with chords, so the dot clears the chord names (and the green box behind the playing chord). */
export const BEAT_DOT_RISE_OVER_CHORDS = 12;

/** Space kept clear around the beat dot, so it never touches what is next to it (page px). */
export const DOT_CLEARANCE = 3;

/** How far above `system` its dot sits: higher when the score has chords. */
export const beatDotRise = (system: Pick<PlacedSystem, "markings">): number =>
  system.markings.chords.length > 0 || system.markings.fermatas.length > 0 ? BEAT_DOT_RISE_OVER_CHORDS : BEAT_DOT_RISE;

/**
 * The least room (page px) above `system` for its beat dot to sit clear: from the bottom of the
 * system before it (its last lyric line), or from the top of the page. The dot rises above what
 * the system draws, which can be higher than the system's own top (or lower, in its empty headroom).
 */
export const beatDotGap = (system: Pick<PlacedSystem, "y" | "scale" | "headroom" | "markings">): number =>
  Math.max(0, Math.ceil(beatDotRise(system) + DOT_RADIUS.downbeat + DOT_CLEARANCE - (drawnTop(system) - system.y)));

/**
 * Where the beat is written in a system (layout units): every beat of written music starts a
 * piece (a digit, a rest or a continuation dash), and an unwritten measure has a blank beat x.
 * Otherwise the beat is placed in proportion across the measure.
 */
function beatX(system: PlacedSystem, bounds: MeasureBounds, at: BeatPosition): number {
  const onset = at.beat * at.beatDuration;
  for (const row of system.rows) {
    const measure = row.measures.find((m) => m.measureIndex === bounds.measureIndex);
    const slice = measure?.slices.find((s) => s.onset === onset);
    if (slice) return slice.x;
    // A split bar's second part has blank beats from where it starts.
    const blank = measure?.blankBeatXs[at.beat - Math.round(bounds.from / at.beatDuration)];
    if (blank !== undefined) return blank;
  }
  const span = (bounds.to ?? at.measureDuration) - bounds.from;
  const middle = (onset - bounds.from + at.beatDuration / 2) / Math.max(1, span);
  return bounds.x + bounds.width * Math.min(1, middle);
}

/** The dot for `at` on `page`, or null when its measure is on another page. */
export function beatDot(page: Page, at: BeatPosition | null): BeatDot | null {
  if (!at) return null;
  for (const system of page.systems) {
    // A split bar is on two systems: the beat is on the one with its part of the bar.
    const onset = at.beat * at.beatDuration;
    const bounds = system.measures.find((m) => m.measureId === at.measureId && holdsTick(m, onset));
    if (!bounds) continue;
    return {
      x: beatX(system, bounds, at) * system.scale,
      y: drawnTop(system) - beatDotRise(system),
      downbeat: at.downbeat ?? at.beat === 0,
    };
  }
  return null;
}
