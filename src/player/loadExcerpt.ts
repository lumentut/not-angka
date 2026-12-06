import { beatDotRise, DOT_RADIUS } from "../cursor/beatDot";
import { drawnTop } from "../cursor/drawnTop";
import { pageMetrics, PX_PER_MM } from "../geometry/metrics";
import { DEFAULT_PAGE_LAYOUT, SIZE_LIMITS, type PageSetup } from "../geometry/pageSetup";
import { notationHeight, paginate, reservedHeight, type Page } from "../layout/LayoutEngine";
import { textLineCount } from "../text/textLines";
import type { ScoreJson } from "../schema/scoreJson";
import { evenLineSizes, withLineBreaks } from "./balanceSystems";
import { loadScore, type LoadedScore } from "./loadScore";

/** An excerpt is short: one sheet this tall (px) holds it, so it never breaks into pages. */
const TALL_SHEET_PX = 40000;
/** The digit size (px) of an excerpt unless the visitor or the score chooses one; lyrics follow at the page's ratio. */
export const EXCERPT_NOTE_SIZE = 14;
/** Lyrics are set larger than the digits (the face is condensed): the page default's ratio, 18 over 15. */
const LYRIC_PER_NOTE = DEFAULT_PAGE_LAYOUT.lyric_size / DEFAULT_PAGE_LAYOUT.note_size;

/** Without a chosen size, an excerpt may shrink to this share of its size to fit on one line (14px down to 11px). */
const SHRINK_TO = 0.8;
/** Past this many lines, shrinking a little cannot bring the excerpt onto one: do not try. */
const MAX_LINES_TO_TRY_SHRINKING = 2;

/** Air around the notation, in px (an excerpt sits inside the host page's own margins). The top gets more, see `dotRoom`. */
const EXCERPT_PADDING = { top: 8, right: 11, bottom: 8, left: 11 };
/** Space kept clear above the beat dot, so it is never touching the edge. */
const DOT_CLEARANCE = 3;

const mm = (px: number) => px / PX_PER_MM;
const clamp = (value: number, { min, max }: { min: number; max: number }) => Math.min(max, Math.max(min, Math.round(value)));

export type ExcerptLayout = {
  /** Show the title block above the notation (default false). */
  header?: boolean;
  /** Digit size in px (10 to 28); lyrics follow. Without it the score's own `page.note_size` applies, then 14. */
  size?: number;
};

type Padding = typeof EXCERPT_PADDING;

/** The page setup of an excerpt: the score's own fonts, on a sheet `width` px wide with no running text. */
function excerptSetup(base: PageSetup, width: number, height: number, padding: Padding, header: boolean): PageSetup {
  return {
    ...base,
    // A little over, because the sheet is floored to whole px.
    sheet: { width: mm(width + 0.5), height: mm(height + 0.5) },
    margins: { top: mm(padding.top), right: mm(padding.right), bottom: mm(padding.bottom), left: mm(padding.left) },
    header: { ...base.header, title_block: header, left: "", center: "", right: "" },
    footer: { left: "", center: "", right: "" },
  };
}

/** Digit and lyric sizes: the visitor's choice, else what the score writes, else the excerpt default. */
function sizesOf(json: ScoreJson, size: number | undefined): Pick<PageSetup, "note_size" | "lyric_size"> {
  const written = json.settings?.page;
  const note = size ?? written?.note_size ?? EXCERPT_NOTE_SIZE;
  const lyric = size !== undefined ? note * LYRIC_PER_NOTE : (written?.lyric_size ?? note * LYRIC_PER_NOTE);
  return { note_size: clamp(note, SIZE_LIMITS.note_size), lyric_size: clamp(lyric, SIZE_LIMITS.lyric_size) };
}

/**
 * Room the first system needs above it so the beat dot (drawn a little above the system's top)
 * is not cut off by the page's edge: more for a score without chords, which the dot hovers over.
 */
function dotRoom(page: Page): number {
  const first = page.systems[0];
  if (!first) return 0;
  return Math.max(0, Math.ceil(beatDotRise(first) + DOT_RADIUS.downbeat + DOT_CLEARANCE - drawnTop(first)));
}

/**
 * Where the beat dot's room goes: above the notation, which is the top of the sheet without a title
 * block, but with one the gap under the block (grown only if the score's own is smaller), so the
 * space above the title stays the plain padding.
 */
function withDotRoom(setup: PageSetup, room: number, header: boolean): { fitted: PageSetup; padding: Padding } {
  if (!header) return { fitted: setup, padding: { ...EXCERPT_PADDING, top: EXCERPT_PADDING.top + room } };
  const gap = Math.max(setup.header.title_gap, room);
  return { fitted: { ...setup, header: { ...setup.header, title_gap: gap } }, padding: EXCERPT_PADDING };
}

/** Lays the excerpt out at `width` as one page, cut to its notation. */
function layOut(json: ScoreJson, width: number, { header = false, size }: ExcerptLayout): LoadedScore {
  const { score, view: plain } = loadScore(json);
  const setup = { ...plain.setup, ...sizesOf(json, size) };
  const lines = { titleLines: textLineCount(plain.meta.title), subtitleLines: textLineCount(plain.meta.subtitle) };
  const { music, meta } = plain;
  const input = { music, time: meta.time, pickup: meta.pickup, key: meta.key };

  const pages = paginate(input, excerptSetup(setup, width, TALL_SHEET_PX, EXCERPT_PADDING, header), lines);
  const { fitted, padding } = withDotRoom(setup, dotRoom(pages[0]), header);
  const final = excerptSetup(fitted, width, 0, padding, header);
  const m = pageMetrics(final);
  const height = m.margin.top + reservedHeight(final, true, lines) + notationHeight(pages[0]) + m.margin.bottom;
  return { score, view: { ...plain, setup: excerptSetup(fitted, width, height, padding, header) }, pages };
}

/** Whether the author placed line breaks of their own (page breaks are already removed). */
const hasLineBreaks = (json: ScoreJson): boolean => json.measures.some((m) => m.break_after);

/** How many measures each system of a laid-out excerpt holds (a split bar counts once). */
const measuresPerSystem = (loaded: LoadedScore): number[] =>
  loaded.pages[0].systems.map((system) => new Set(system.measures.map((m) => m.measureIndex)).size);

/**
 * The same score with its bars spread evenly over as many lines as it already takes, or null when
 * that changes nothing or the author placed line breaks of their own. Filling each line as far as
 * it goes (what the engine does) leaves one or two bars alone on the last line; an excerpt is small
 * enough to be set evenly, 3 and 2 rather than 4 and 1.
 */
function evenlySpread(json: ScoreJson, greedy: LoadedScore): ScoreJson | null {
  if (hasLineBreaks(json)) return null;
  const counts = measuresPerSystem(greedy);
  if (counts.length < 2) return null;
  const sizes = evenLineSizes(json.measures.length, counts.length);
  if (sizes.every((size, i) => size === counts[i])) return null;
  return { ...json, measures: withLineBreaks(json.measures, sizes) };
}

const lineCount = (loaded: LoadedScore): number => loaded.pages[0].systems.length;

/** Sizes smaller than `size`, largest first, down to the share an excerpt may shrink to (never below the editor's smallest). */
const smallerSizes = (size: number): number[] => {
  const floor = Math.max(SIZE_LIMITS.note_size.min, Math.round(size * SHRINK_TO));
  return Array.from({ length: Math.max(0, size - floor) }, (_, i) => size - 1 - i);
};

/**
 * An excerpt as one borderless page: the notation laid out at `width` px and cut to its own
 * height, with no paper size, running header or footer, and no forced page break. The title block
 * is kept only with `header`.
 *
 * A few bars read best on one line, so when the score takes two lines at its size and no size was
 * chosen (`size`, or the score's own `page.note_size`) and the author set no line breaks, the size shrinks a little (to 80% at most)
 * until it fits on one. If it still takes lines, the bars are spread evenly over them (3 and 2, not
 * 4 and 1); where an even spread would not fit the width the lines are filled one by one.
 */
export function loadExcerpt(json: ScoreJson, width: number, layout: ExcerptLayout = {}): LoadedScore {
  const single = { ...json, measures: json.measures.map((m) => (m.break_after === "page" ? { ...m, break_after: null } : m)) };
  const greedy = layOut(single, width, layout);
  if (lineCount(greedy) === 1) return greedy;

  const sizeIsDefault = layout.size === undefined && json.settings?.page?.note_size === undefined;
  const mayShrink = sizeIsDefault && !hasLineBreaks(single) && lineCount(greedy) <= MAX_LINES_TO_TRY_SHRINKING;
  if (mayShrink) {
    for (const size of smallerSizes(greedy.view.setup.note_size)) {
      const smaller = layOut(single, width, { ...layout, size });
      if (lineCount(smaller) === 1) return smaller;
    }
  }

  const spread = evenlySpread(single, greedy);
  if (!spread) return greedy;
  const even = layOut(spread, width, layout);
  return lineCount(even) === lineCount(greedy) ? even : greedy;
}
