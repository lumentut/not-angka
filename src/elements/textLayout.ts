import type { ElementTextStyle, TextElement } from "../schema/elements";
import { ELEMENT_FONT_STACKS, resolveStack, standaloneStack } from "./fonts";

/** The width in px of a piece of text in a style. */
export type TextMeasure = (text: string, style: ElementTextStyle) => number;

export const LINE_HEIGHT = 1.3;
/** Space between the box's edge and its text, as a share of the font size. */
const PADDING = 0.2;
/** Average glyph width as a share of the font size, where no canvas can measure. */
const GLYPH_WIDTH = 0.55;
const BOLD_WIDTH = 1.08;

export const approximateMeasure: TextMeasure = (text, style) =>
  text.length * style.size * GLYPH_WIDTH * (style.bold ? BOLD_WIDTH : 1);

let context: CanvasRenderingContext2D | null | undefined;

/** The browser's own measure (a canvas), or the approximation where there is none. */
export const defaultMeasure: TextMeasure = (text, style) => {
  if (context === undefined) {
    const jsdom = typeof navigator !== "undefined" && navigator.userAgent.includes("jsdom");
    context = typeof document === "undefined" || jsdom ? null : document.createElement("canvas").getContext("2d");
  }
  if (!context) return approximateMeasure(text, style);
  const stack = ELEMENT_FONT_STACKS[style.font];
  const family = typeof document === "undefined" ? standaloneStack(stack) : resolveStack(stack, document);
  context.font = `${style.italic ? "italic " : ""}${style.bold ? "bold " : ""}${style.size}px ${family}`;
  return context.measureText(text).width;
};

/** Cuts a word wider than the line into pieces that fit (at least one character each). */
function breakWord(word: string, width: number, fits: (text: string) => number): string[] {
  const pieces: string[] = [];
  let piece = "";
  for (const char of word) {
    if (piece && fits(piece + char) > width) {
      pieces.push(piece);
      piece = char;
    } else piece += char;
  }
  return [...pieces, piece];
}

/** The text as lines no wider than `width`: the written line breaks, then wrapped by words. */
export function wrapText(content: string, width: number, measure: (text: string) => number): string[] {
  return content.split("\n").flatMap((paragraph) => {
    const lines: string[] = [];
    let line = "";
    for (const word of paragraph.split(" ")) {
      const joined = line ? `${line} ${word}` : word;
      if (measure(joined) <= width) {
        line = joined;
        continue;
      }
      if (line) lines.push(line);
      const pieces = measure(word) > width ? breakWord(word, width, measure) : [word];
      lines.push(...pieces.slice(0, -1));
      line = pieces.at(-1)!;
    }
    return [...lines, line];
  });
}

/** One line, relative to the box's top-left corner; `y` is the line's middle. */
export type TextLine = { text: string; x: number; y: number };
export type TextBlock = { lines: TextLine[]; anchor: "start" | "middle" | "end"; height: number };

const ANCHORS = { left: "start", center: "middle", right: "end" } as const;

/** Where each line of a text element goes inside its box; `height` is what the whole text needs. */
export function layoutText(
  element: Pick<TextElement, "content" | "style" | "width" | "height">,
  measure: TextMeasure = defaultMeasure,
): TextBlock {
  const { content, style, width, height } = element;
  const pad = style.size * PADDING;
  const inner = Math.max(1, width - 2 * pad);
  const texts = wrapText(content, inner, (text) => measure(text, style));
  const lineHeight = style.size * LINE_HEIGHT;
  const textHeight = texts.length * lineHeight;
  const needed = textHeight + 2 * pad;
  const top = { top: pad, middle: (height - textHeight) / 2, bottom: height - pad - textHeight }[style.valign];
  const x = { left: pad, center: width / 2, right: width - pad }[style.align];
  return {
    lines: texts.map((text, i) => ({ text, x, y: top + (i + 0.5) * lineHeight })),
    anchor: ANCHORS[style.align],
    height: needed,
  };
}
