import type { ScoreMusic } from "../schema/types";
import type { ElementLayer, PageElement } from "../schema/elements";
import { elementSvg } from "../elements/elementSvg";
import { standaloneStack } from "../elements/fonts";
import { elementsOnPage } from "../elements/placement";
import type { TextMeasure } from "../elements/textLayout";

import { CONTINUATION_TOP_GAP, pageMetrics } from "../geometry/metrics";
import type { PageSetup } from "../geometry/pageSetup";
import { reservedHeight, type Page } from "../layout/LayoutEngine";
import type { NotationProfile } from "../notation/profile";
import { NOT_ANGKA } from "../notation/profile";
import type { FontRole, Primitive, Tone } from "../rendering/primitives";
import { renderSystem } from "../rendering/SystemRenderer";
import { resolveFonts } from "../text/fonts";
import { formatTempo, type TextContext } from "../text/headerFooter";
import { singleLine, textLineCount } from "../text/textLines";
import type { PageMeta } from "../schema/pageMeta";
import { headingText, marginText } from "./pageText";

/**
 * SVG for a score, from the same layout and renderers as the editor's screen: the SVG export
 * (PRD FR-078, FR-089, AC-019, AC-021) and the player library's pages. The export holds only the
 * score: no selection, hit areas or other editor marks, no app classes, and colors that are
 * explicit (black on white); a viewer can pass its own `style`, ask for `annotate` (every shape
 * says which score element it draws) and for a `cursorLayer` the player paints playback into.
 */
export type SvgStyle = { ink: string; rule: string; page: string };

/** Black on white, as printed. */
export const PRINT_STYLE: SvgStyle = { ink: "#000", rule: "#555", page: "#fff" };

export type SvgOptions = {
  /** Colors; black on white by default. */
  style?: SvgStyle;
  /** Add `data-role` and `data-owner` to every shape, so a viewer can find what a shape draws. */
  annotate?: boolean;
  /** Where an uploaded image's bytes are (a URL or data URL); without it images are left out. */
  imageHref?: (assetId: string) => string | null;
  /** How a font stack is written into the file; by default the app's CSS variables are dropped. */
  fontStack?: (stack: string) => string;
  /** Measures a custom text box's words; the browser's canvas by default. */
  measure?: TextMeasure;
};

const PAGE_GAP = 24;

const escapeXml = (value: string) =>
  value.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

const num = (n: number) => String(Math.round(n * 100) / 100);


type Fonts = Record<FontRole, string>;
type Palette = Record<Tone, string>;
/** What a writer needs besides the shape: the fonts, the colors, and whether to annotate. */
type Context = { fonts: Fonts; colors: Palette; annotate: boolean; options: SvgOptions };

type SvgWriters = {
  [K in Primitive["kind"]]: (p: Extract<Primitive, { kind: K }>, context: Context) => string;
};

/** `data-role` and `data-owner` for a shape, when annotating. */
const marks = (p: Primitive, { annotate }: Context) =>
  annotate ? ` data-role="${p.role}"${p.owner ? ` data-owner="${escapeXml(p.owner)}"` : ""}` : "";

/** One writer per kind of primitive (the string twin of the canvas's `SHAPES`). */
const SVG_WRITERS: SvgWriters = {
  text: (p, c) =>
    `<text${marks(p, c)} x="${num(p.x)}" y="${num(p.y)}" font-size="${p.size}" font-family="${c.fonts[p.font]}" text-anchor="${p.anchor}" dominant-baseline="central"${p.bold ? ' font-weight="bold"' : ""}${p.italic ? ' font-style="italic"' : ""} fill="${c.colors[p.tone]}">${escapeXml(p.text)}</text>`,
  line: (p, c) =>
    `<line${marks(p, c)} x1="${num(p.x1)}" y1="${num(p.y1)}" x2="${num(p.x2)}" y2="${num(p.y2)}" stroke="${c.colors[p.tone]}" stroke-width="${p.width}"/>`,
  circle: (p, c) =>
    `<circle${marks(p, c)} cx="${num(p.cx)}" cy="${num(p.cy)}" r="${p.r}" fill="${c.colors[p.tone]}"/>`,
  path: (p, c) =>
    p.filled
      ? `<path${marks(p, c)} d="${p.d}" fill="${c.colors[p.tone]}"/>`
      : `<path${marks(p, c)} d="${p.d}" fill="none" stroke="${c.colors[p.tone]}" stroke-width="${p.width}" stroke-linecap="round" stroke-linejoin="round"/>`,
};

export const primitiveToSvg = (p: Primitive, context: Context): string =>
  (SVG_WRITERS[p.kind] as (p: Primitive, context: Context) => string)(p, context);

export type SvgExportInput = {
  pages: readonly Page[];
  music: ScoreMusic;
  setup: PageSetup;
  meta: PageMeta;
  profile?: NotationProfile;
  /** Custom text and images (ADR 0081). */
  elements?: readonly PageElement[];
};

const contextOf = (setup: PageSetup, options: SvgOptions): Context => {
  const { style = PRINT_STYLE, annotate = false, fontStack = standaloneStack } = options;
  const fonts = resolveFonts(setup);
  const written = (stack: string) => escapeXml(fontStack(stack));
  return {
    fonts: {
      notes: written(fonts.notes),
      text: written(fonts.text),
      lyrics: written(fonts.lyrics),
      volta: written(fonts.volta),
    },
    colors: { ink: style.ink, rule: style.rule },
    annotate,
    options,
  };
};

/** Where the notation starts on a page, in page px: inside the margins, under the heading on page 1. */
function notationOrigin(input: SvgExportInput, index: number) {
  const { setup, meta } = input;
  const m = pageMetrics(setup);
  const lines = { titleLines: textLineCount(meta.title), subtitleLines: textLineCount(meta.subtitle) };
  return { x: m.margin.left, y: m.margin.top + (index === 0 ? reservedHeight(setup, true, lines) : CONTINUATION_TOP_GAP) };
}

function pageBody(input: SvgExportInput, index: number, context: Context, style: SvgStyle, cursorLayer: boolean) {
  const { pages, music, setup, meta, profile = NOT_ANGKA } = input;
  const m = pageMetrics(setup);
  const first = index === 0;
  const text: TextContext = {
    page: index + 1,
    pages: pages.length,
    title: singleLine(meta.title),
    key: meta.key,
    keyMode: meta.keyMode,
    time: meta.time,
    tempo: formatTempo(meta.tempo, meta.tempoMarking),
  };
  const words = [
    ...(first && setup.header.title_block ? headingText(setup, m, meta.title, meta.subtitle, text) : []),
    ...marginText(setup, m, text, first),
  ];
  const origin = notationOrigin(input, index);
  const systems = pages[index].systems.map(
    (system) =>
      `<g transform="translate(${m.margin.left} ${num(origin.y + system.y)}) scale(${num(system.scale)})">${renderSystem(system, music, profile)
        .map((p) => primitiveToSvg(p, context))
        .join("")}</g>`,
  );
  // Under the notation, so what it paints (the playing notes) never covers a digit.
  const cursor = cursorLayer ? `<g data-layer="cursor" transform="translate(${origin.x} ${origin.y})"></g>` : "";
  const layer = (name: ElementLayer) =>
    elementsOnPage(input.elements ?? [], { number: index + 1, total: pages.length, size: m, layer: name })
      .map((element) =>
        elementSvg(element, {
          imageHref: context.options.imageHref,
          measure: context.options.measure,
          fontStack: context.options.fontStack ?? standaloneStack,
          ink: style.ink,
        }),
      )
      .join("");
  return `<rect width="${m.width}" height="${m.height}" fill="${style.page}"/>${layer("back")}${words.map((p) => primitiveToSvg(p, context)).join("")}${cursor}${systems.join("")}${layer("front")}`;
}

/** One page as a standalone `<svg>` (what a viewer shows), with an empty cursor layer under the notation. */
export function renderPageSvg(input: SvgExportInput, index: number, options: SvgOptions = {}): string {
  const m = pageMetrics(input.setup);
  const style = options.style ?? PRINT_STYLE;
  const context = contextOf(input.setup, options);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${m.width}" height="${m.height}" viewBox="0 0 ${m.width} ${m.height}" data-page="${index + 1}">${pageBody(input, index, context, style, true)}</svg>`;
}

export function exportScoreSvg(input: SvgExportInput, options: SvgOptions = {}): string {
  const m = pageMetrics(input.setup);
  const style = options.style ?? PRINT_STYLE;
  const context = contextOf(input.setup, options);
  const height = input.pages.length * m.height + (input.pages.length - 1) * PAGE_GAP;
  const body = input.pages
    .map((_, i) => `<g transform="translate(0 ${i * (m.height + PAGE_GAP)})">${pageBody(input, i, context, style, false)}</g>`)
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${m.width}" height="${height}" viewBox="0 0 ${m.width} ${height}"><title>${escapeXml(singleLine(input.meta.title))}</title>${body}</svg>\n`;
}
