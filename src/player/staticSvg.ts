import { exportScoreSvg, type SvgOptions } from "../export/svgExport";
import type { ScoreJson } from "../schema/scoreJson";
import { loadScore } from "./loadScore";

/**
 * A whole score as one standalone SVG string, every page stacked (black on white unless a
 * `style` is given). Needs no browser: use it on a server, in a build step or in a script.
 */
export function renderScoreToSvg(score: ScoreJson, options: SvgOptions = {}): string {
  const { view, pages } = loadScore(score);
  return exportScoreSvg({ pages, music: view.music, setup: view.setup, meta: view.meta, elements: view.elements }, options);
}
