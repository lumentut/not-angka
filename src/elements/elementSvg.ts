import type { ElementTextStyle, ImageElement, PageElement, TextElement } from "../schema/elements";
import { ELEMENT_FONT_STACKS } from "./fonts";
import { layoutText, type TextMeasure } from "./textLayout";

/** What a host must tell the writer: where an image's bytes are, and how fonts and text read. */
export type ElementSvgContext = {
  /** The address (or data URL) of an uploaded image; null or absent = the image is left out. */
  imageHref?: (assetId: string) => string | null;
  /** The font stack as written into the file. */
  fontStack: (stack: string) => string;
  measure?: TextMeasure;
  /** The page's ink: black text is drawn in it, so it stays readable on a dark page. */
  ink?: string;
};

/** The color new text gets: "ink", whatever the page's ink is. */
export const DEFAULT_INK = "#000000";

const escapeXml = (value: string) => value.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
const num = (n: number) => String(Math.round(n * 100) / 100);

const styleAttributes = (style: ElementTextStyle, context: ElementSvgContext) =>
  [
    `font-family="${escapeXml(context.fontStack(ELEMENT_FONT_STACKS[style.font]))}"`,
    `font-size="${num(style.size)}"`,
    style.bold ? 'font-weight="bold"' : "",
    style.italic ? 'font-style="italic"' : "",
    style.underline ? 'text-decoration="underline"' : "",
    `fill="${escapeXml(style.color === DEFAULT_INK && context.ink ? context.ink : style.color)}"`,
  ]
    .filter(Boolean)
    .join(" ");

function textContent(element: TextElement, context: ElementSvgContext): string {
  const block = layoutText(element, context.measure);
  const spans = block.lines
    .map((l) => `<text x="${num(l.x)}" y="${num(l.y)}" text-anchor="${block.anchor}" dominant-baseline="central" xml:space="preserve">${escapeXml(l.text)}</text>`)
    .join("");
  return `<g ${styleAttributes(element.style, context)}>${spans}</g>`;
}

function imageContent(element: ImageElement, context: ElementSvgContext): string {
  const href = context.imageHref?.(element.image.asset_id);
  if (!href) return "";
  return `<image href="${escapeXml(href)}" width="${num(element.width)}" height="${num(element.height)}" preserveAspectRatio="none"/>`;
}

type Writers = { [K in PageElement["type"]]: (element: Extract<PageElement, { type: K }>, context: ElementSvgContext) => string };
const CONTENT: Writers = { text: textContent, image: imageContent };

/** One element (already placed on its page) as SVG: turned, faded and clipped to its box. */
export function elementSvg(element: PageElement, context: ElementSvgContext): string {
  const { x, y, width, height, rotation, opacity } = element;
  const content = (CONTENT[element.type] as (e: PageElement, c: ElementSvgContext) => string)(element, context);
  const turn = rotation ? ` transform="rotate(${num(rotation)} ${num(x + width / 2)} ${num(y + height / 2)})"` : "";
  const fade = opacity < 1 ? ` opacity="${num(opacity)}"` : "";
  return `<g data-element="${escapeXml(element.id)}"${turn}${fade}><svg x="${num(x)}" y="${num(y)}" width="${num(width)}" height="${num(height)}" overflow="hidden">${content}</svg></g>`;
}
