import type { ScoreMusic } from "../schema/types";

import type { PageSetup } from "../geometry/pageSetup";
import {
  pageMetrics,
  CONTINUATION_TOP_GAP,
  SMALL_TITLE_HEIGHT,
  titleBlockHeight,
  type TitleLines,
} from "../geometry/metrics";

import { framesOf } from "../notation/time";
import { layoutArcs, type Arc } from "./arcs";
import { directionBoxes, layoutDirections, type SystemDirections } from "./directions";
import { elementBoxes, type ElementBox } from "./elementBoxes";
import { layoutLyrics, type SystemLyrics } from "./lyricsLayout";
import { labelledChords, type ChordNotation } from "../notation/numerals";
import { layoutMarkings, type SystemMarkings } from "./markings";
import { keyMarksOf } from "./keyMarks";
import type { KeyMode } from "../notation/keys";
import { planMeasure } from "./measurePlan";
import { LYRICS_FONTS, DEFAULT_LYRICS_FONT } from "../text/fonts";
import { DEFAULT_LYRIC_SIZE, lyricStyle, NOTATION, type LyricStyle } from "./notationMetrics";
import { breakSystems, type SystemPlan } from "./systemBreaking";
import { headroomOf, layoutSystem, musicLeft, type SystemLayout } from "./systemLayout";

/** Lyrics in the default font and size, for layouts that do not name them. */
const DEFAULT_LYRICS = lyricStyle(DEFAULT_LYRIC_SIZE, LYRICS_FONTS[DEFAULT_LYRICS_FONT].widthScale);

/** A fully laid-out system: everything the renderers draw and the editor hit-tests. */
export type PlacedSystem = SystemLayout & {
  /** Top of the system on its page, from the top of the notation area (px). */
  y: number;
  /**
   * Page px per layout unit: the system is laid out at the base note size and drawn scaled, so
   * the note size scales the whole notation. Everything else in the system is in layout units.
   */
  scale: number;
  /** False hides the bracket joining its parts (page setup `system_bracket`); shown by default. */
  bracket?: boolean;
  /** True draws the low voices one octave up (page setup `low_voices_octave_up`); on by default. */
  lowVoicesUp?: boolean;
  arcs: Arc[];
  /** Dynamics, hairpins and expression text above it (ADR 0011). */
  directions: SystemDirections;
  lyrics: SystemLyrics;
  markings: SystemMarkings;
  boxes: ElementBox[];
};

export type Page = { systems: PlacedSystem[] };

/**
 * What the layout needs: the music, the score's time signature, pickup (ticks; 0 = none) and key
 * (the "1 =" the score starts in; C when left out), and how lyrics are set.
 */
export type LayoutInput = { music: ScoreMusic; time: string; pickup?: number; lyrics?: LyricStyle; key?: string;
  /** "minor": key changes are written by their "la". */
  keyMode?: KeyMode;
  /** How chord symbols are written ("symbol" when left out). */
  chordNotation?: ChordNotation;
  /** Space between parts in px at the base note size (`PageLayout.part_spacing`). */
  partSpacing?: number;
};

/**
 * Room on a page that is not for notation: page 1 holds the page heading (title, info and
 * credits); every later page holds the small running title and keeps `CONTINUATION_TOP_GAP` free
 * under the top margin. The heading and the running title need the title block; the gap does not.
 */
export function reservedHeight(
  setup: PageSetup,
  firstPage: boolean,
  lines: TitleLines,
): number {
  if (firstPage) return setup.header.title_block ? titleBlockHeight(setup.header, lines) : 0;
  return CONTINUATION_TOP_GAP + (setup.header.title_block ? SMALL_TITLE_HEIGHT : 0);
}

const partsWithMusic = (music: ScoreMusic): Set<number> =>
  new Set(
    music.parts.flatMap((p, i) => (p.measures.some((m) => m.events.length > 0) ? [i] : [])),
  );

/** Systems of the score at a given width, before they are put on pages (PRD FR-064). */
export function layoutSystems(
  { music: score, time, pickup = 0, lyrics: style = DEFAULT_LYRICS, key = "C", keyMode, chordNotation = "symbol", partSpacing }: LayoutInput,
  width: number,
): { systems: (Omit<PlacedSystem, "y" | "scale">)[]; plans: SystemPlan[] } {
  const music = labelledChords(score, chordNotation, key, keyMode);
  const frames = framesOf(music, time, pickup);
  const keyMarks = keyMarksOf(music, key, keyMode);
  const left = musicLeft(music);
  const plans = breakSystems(
    music.measures.map((_, i) => planMeasure(music, i, frames[i], style.width, keyMarks[i])),
    music.measures,
    width - left,
  );
  const sounding = partsWithMusic(music);
  // Every system gets the same room above its first row, the most any system needs (its volta
  // brackets and section labels sit in it), so the space between systems reads evenly.
  const headroom =
    Math.max(0, ...plans.map((plan) => headroomOf(music, plan)));
  const layouts = plans.map((plan) =>
    layoutSystem(music, plan, width, sounding, left, style.lineHeight, headroom, partSpacing),
  );
  const arcs = layoutArcs(music, layouts);
  const directions = layoutDirections(music, layouts);
  const systems = layouts.map((system, i) => {
    const lyrics = layoutLyrics(music, system, style);
    return {
      ...system,
      arcs: arcs[i],
      directions: directions[i],
      lyrics,
      markings: layoutMarkings(music, system, i === layouts.length - 1),
      boxes: [...elementBoxes(music, system, lyrics), ...directionBoxes(directions[i])],
    };
  });
  return { systems, plans };
}

/**
 * The least space (page px) a system needs between the one above it and itself, for something the
 * host draws over it (the player's beat dot). The setup's system spacing still applies when larger.
 */
export type MinSpacing = (system: Pick<PlacedSystem, "y" | "scale" | "headroom" | "markings">) => number;

/**
 * Lay the score out on pages (PRD FR-065): a pure function of the music and the page setup, so
 * the editor canvas, the printed PDF and the SVG export break at the same places. Pages break
 * between systems, or where a measure asks for a page break. An empty score still has one page.
 */
export function paginate(
  input: LayoutInput,
  setup: PageSetup,
  options: Partial<TitleLines> & { minSpacing?: MinSpacing } = {},
): Page[] {
  const m = pageMetrics(setup);
  const lines: TitleLines = {
    titleLines: options.titleLines ?? 1,
    subtitleLines: options.subtitleLines ?? 0,
  };
  // Lay out at the base note size, `scale` times smaller than the page, and draw it scaled.
  const scale = setup.note_size / NOTATION.digitSize;
  const lyrics =
    input.lyrics ??
    lyricStyle(setup.lyric_size / scale, LYRICS_FONTS[setup.lyrics_font].widthScale);
  const { systems, plans } = layoutSystems({ ...input, lyrics, partSpacing: setup.part_spacing }, m.contentWidth / scale);
  const pages: Page[] = [{ systems: [] }];
  let y = 0;
  const available = () => m.contentHeight - reservedHeight(setup, pages.length === 1, lines);
  systems.forEach((system, i) => {
    const page = pages[pages.length - 1];
    const height = system.height * scale;
    const placedAt = (at: number) => ({ ...system, y: at, scale, bracket: setup.system_bracket, lowVoicesUp: setup.low_voices_octave_up });
    const spacing = Math.max(setup.system_spacing * scale, options.minSpacing?.(placedAt(0)) ?? 0);
    const top = page.systems.length === 0 ? 0 : y + spacing;
    if (page.systems.length > 0 && top + height > available()) {
      pages.push({ systems: [placedAt(0)] });
      y = height;
    } else {
      page.systems.push(placedAt(top));
      y = top + height;
    }
    if (plans[i].pageBreakAfter && i < systems.length - 1) {
      pages.push({ systems: [] });
      y = 0;
    }
  });
  return pages;
}

/** Height of a page's notation (its last system's bottom), in page px. */
export const notationHeight = (page: Page): number =>
  page.systems.reduce((h, s) => Math.max(h, s.y + s.height * s.scale), 0);
