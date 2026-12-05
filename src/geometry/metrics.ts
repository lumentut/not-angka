import { paperSizeMm } from "./paper";
import { creditLineCount } from "../text/creditLines";
import type { PageSetup } from "./pageSetup";
import type { PageLayout } from "../schema/types";

/** CSS px per mm at 96 dpi. Screen pages and printed pages share these units. */
export const PX_PER_MM = 96 / 25.4;

/** Notation sizes (rows, digits, spacing) live in layout/notationMetrics.ts. */
/**
 * Title block rows on page 1 (px). The title takes a line height per line plus some air, the
 * subtitle a line height per line, then come the info / credits lines. Line heights follow the
 * chosen font sizes (21px title -> 28px lines, 12px subtitle -> 20px lines).
 */
export const titleLineHeight = (size: number) => Math.round((size * 4) / 3);
export const subtitleLineHeight = (size: number) => Math.round((size * 5) / 3);
export const TITLE_ROW_PADDING = 16;
export const INFO_LINE_HEIGHT = 16;
/** Room between the top margin and the first system on every page after page one (px). */
export const CONTINUATION_TOP_GAP = 40;
/** The running title at the bottom of pages 2 and later. */
export const SMALL_TITLE_HEIGHT = 20;

export type PageMetrics = {
  /** Whole page, floored so it never exceeds the physical sheet when printed. */
  width: number;
  height: number;
  margin: { top: number; right: number; bottom: number; left: number };
  contentWidth: number;
  contentHeight: number;
};

export function pageMetrics(setup: PageSetup): PageMetrics {
  const { width, height } = setup.sheet ?? paperSizeMm(setup.paper, setup.orientation);
  const mm = (value: number) => Math.round(value * PX_PER_MM);
  const { top, right, bottom, left } = setup.margins;
  const pageWidth = Math.floor(width * PX_PER_MM);
  const pageHeight = Math.floor(height * PX_PER_MM);
  return {
    width: pageWidth,
    height: pageHeight,
    margin: {
      top: mm(top),
      right: mm(right),
      bottom: mm(bottom),
      left: mm(left),
    },
    contentWidth: pageWidth - mm(left) - mm(right),
    contentHeight: pageHeight - mm(top) - mm(bottom),
  };
}

/** How many lines the title and subtitle take (the title always takes at least one). */
export type TitleLines = { titleLines: number; subtitleLines: number };

export type TitleSizes = Pick<PageLayout["header"], "title_size" | "subtitle_size">;

/** Height of the title and subtitle rows together. */
export function titleRowsHeight(
  { titleLines, subtitleLines }: TitleLines,
  sizes: TitleSizes,
): number {
  return (
    Math.max(1, titleLines) * titleLineHeight(sizes.title_size) +
    TITLE_ROW_PADDING +
    subtitleLines * subtitleLineHeight(sizes.subtitle_size)
  );
}

/** Height of the page-1 title block; 0 when it is switched off. Grows with every line it holds. */
export function titleBlockHeight(
  header: PageLayout["header"],
  lines: TitleLines = { titleLines: 1, subtitleLines: 0 },
): number {
  if (!header.title_block) return 0;
  const rows = Math.max(header.info.length, creditLineCount(header.credits));
  return (
    titleRowsHeight(lines, header) +
    (rows > 0 ? 4 + rows * INFO_LINE_HEIGHT : 0) +
    header.title_gap
  );
}
