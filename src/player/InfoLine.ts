import { formatTempo, renderHeaderFooterText } from "../text/headerFooter";
import { singleLine } from "../text/textLines";
import { el } from "./dom";
import { CLASS } from "./styles";
import type { LoadedScore } from "./loadScore";

/**
 * The score's facts above the notation ("do = G · 3/4 · ♩ = 84"): the page setup's info lines, the
 * ones the editor prints under the title, filled in for this score. Null when the score has none.
 */
export function createInfoLine(doc: Document, { view }: Pick<LoadedScore, "view">): HTMLElement | null {
  const { meta, setup } = view;
  const context = {
    page: 1,
    pages: 1,
    title: singleLine(meta.title),
    key: meta.key,
    keyMode: meta.keyMode,
    time: meta.time,
    tempo: formatTempo(meta.tempo, meta.tempoMarking),
  };
  const lines = setup.header.info.map((line) => renderHeaderFooterText(line, context)).filter((line) => line.trim() !== "");
  if (lines.length === 0) return null;
  return el(doc, "div", { class: CLASS.info }, ...lines.flatMap((line, i) => (i === 0 ? [line] : [doc.createElement("br"), line])));
}
