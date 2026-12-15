import type { Page } from "../layout/LayoutEngine";
import { paginate } from "../layout/LayoutEngine";
import { beatDotGap } from "../cursor/beatDot";
import { textLineCount } from "../text/textLines";
import { normalizeScore } from "../schema/normalize";
import type { ScoreJson } from "../schema/scoreJson";
import { scoreViewOf, type ScoreView } from "../schema/scoreView";
import type { ScoreInput } from "../schema/types";

/** A score ready to draw and play: the full document, how it reads, and where it breaks into pages. */
export type LoadedScore = { score: ScoreInput; view: ScoreView; pages: Page[] };

/** The one place a score goes from JSON to pages, so the player and the static renderer agree. */
export function loadScore(json: ScoreJson): LoadedScore {
  const score = normalizeScore(json);
  const view = scoreViewOf(score);
  const { music, setup, meta } = view;
  const pages = paginate(
    { music, time: meta.time, pickup: meta.pickup, key: meta.key, keyMode: meta.keyMode, chordNotation: meta.chordNotation },
    setup,
    { titleLines: textLineCount(meta.title), subtitleLines: textLineCount(meta.subtitle), minSpacing: beatDotGap },
  );
  return { score, view, pages };
}
