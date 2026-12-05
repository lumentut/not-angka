import type { HeaderFooterText } from "../schema/types";

import {
  INFO_LINE_HEIGHT,
  SMALL_TITLE_HEIGHT,
  subtitleLineHeight,
  titleLineHeight,
  titleRowsHeight,
  type PageMetrics,
} from "../geometry/metrics";
import type { PageSetup } from "../geometry/pageSetup";
import type { TextPrimitive } from "../rendering/primitives";
import { creditLines } from "../text/creditLines";
import { renderHeaderFooterText, type TextContext } from "../text/headerFooter";
import { textLineCount } from "../text/textLines";

/**
 * The page's words as text primitives, for the SVG export (the editor draws them as HTML, see
 * ADR 0001). Same rows and sizes as the HTML heading, so an exported page matches the screen.
 * Coordinates are page coordinates (px from the sheet's top-left).
 */
const text = (
  x: number,
  y: number,
  value: string,
  size: number,
  anchor: TextPrimitive["anchor"],
  options: Partial<Pick<TextPrimitive, "bold" | "italic">> = {},
): TextPrimitive => ({
  kind: "text",
  role: "page-text",
  x,
  y,
  text: value,
  size,
  anchor,
  font: "text",
  tone: "ink",
  ...options,
});

const ANCHOR = { left: "start", center: "middle", right: "end" } as const;

function alignedX(align: keyof typeof ANCHOR, m: PageMetrics) {
  if (align === "left") return m.margin.left;
  if (align === "right") return m.width - m.margin.right;
  return m.margin.left + m.contentWidth / 2;
}

/** Title, subtitle, info lines (left) and credits (right) at the top of page 1. */
export function headingText(
  setup: PageSetup,
  m: PageMetrics,
  title: string,
  subtitle: string,
  context: TextContext,
): TextPrimitive[] {
  const h = setup.header;
  const fill = (t: string) => renderHeaderFooterText(t, context);
  const x = alignedX(h.title_align, m);
  const anchor = ANCHOR[h.title_align];
  const top = m.margin.top;
  const titleLine = titleLineHeight(h.title_size);
  const subtitleLine = subtitleLineHeight(h.subtitle_size);
  const titles = title.split("\n").map((line, i) =>
    text(x, top + (i + 0.5) * titleLine, line, h.title_size, anchor, {
      bold: true,
      italic: h.title_italic,
    }),
  );
  const subTop = top + Math.max(1, textLineCount(title)) * titleLine;
  const subtitles = subtitle
    ? subtitle.split("\n").map((line, i) =>
        text(x, subTop + (i + 0.5) * subtitleLine, line, h.subtitle_size, anchor, {
          italic: h.subtitle_italic,
        }),
      )
    : [];
  const rowsTop =
    top +
    titleRowsHeight(
      { titleLines: textLineCount(title), subtitleLines: textLineCount(subtitle) },
      h,
    ) +
    4;
  const row = (i: number) => rowsTop + (i + 0.5) * INFO_LINE_HEIGHT;
  const info = h.info.map((line, i) => text(m.margin.left, row(i), fill(line), 12, "start"));
  const credits = creditLines(h.credits).map((line, i) =>
    text(m.width - m.margin.right, row(i), fill(line), 12, "end", { italic: h.credits_italic }),
  );
  return [...titles, ...subtitles, ...info, ...credits];
}

function band(band: HeaderFooterText, y: number, m: PageMetrics, context: TextContext) {
  const fill = (t: string) => renderHeaderFooterText(t, context);
  const sides = [
    [band.left, m.margin.left + 20, "start"],
    [band.center, m.width / 2, "middle"],
    [band.right, m.width - m.margin.right - 20, "end"],
  ] as const;
  return sides
    .filter(([value]) => value)
    .map(([value, x, anchor]) => text(x, y, fill(value), 10, anchor));
}

/** Header and footer text in the margins, and the running title on pages 2+. */
export function marginText(
  setup: PageSetup,
  m: PageMetrics,
  context: TextContext,
  firstPage: boolean,
): TextPrimitive[] {
  const running =
    !firstPage && setup.header.title_block
      ? [
          text(
            m.width - m.margin.right,
            m.height - m.margin.bottom - SMALL_TITLE_HEIGHT / 2,
            context.title,
            11,
            "end",
            { italic: true },
          ),
        ]
      : [];
  return [
    ...band(setup.header, m.margin.top / 2, m, context),
    ...band(setup.footer, m.height - m.margin.bottom / 2, m, context),
    ...running,
  ];
}
