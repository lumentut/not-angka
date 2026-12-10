import { renderPageSvg, type SvgOptions, type SvgStyle } from "../export/svgExport";
import { CLASS } from "./styles";
import { el, setSvg } from "./dom";
import type { LoadedScore } from "./loadScore";

export type PageView = {
  /** The scrolling area that holds the pages. */
  element: HTMLElement;
  /** One group per page, under that page's notation: where playback is painted. */
  cursorLayers: Element[];
};

/** Draws every page of a loaded score as an SVG, each with an empty cursor layer. */
export function renderPages(doc: Document, { view, pages }: LoadedScore, style: SvgStyle, imageHref?: SvgOptions["imageHref"]): PageView {
  const element = el(doc, "div", { class: CLASS.pages, role: "document", tabindex: 0 });
  const cursorLayers: Element[] = [];
  const input = { pages, music: view.music, setup: view.setup, meta: view.meta, elements: view.elements };
  pages.forEach((_, index) => {
    const page = el(doc, "div", { class: CLASS.page });
    setSvg(page, renderPageSvg(input, index, { style, annotate: true, imageHref }));
    cursorLayers.push(page.querySelector("[data-layer=cursor]")!);
    element.append(page);
  });
  return { element, cursorLayers };
}
