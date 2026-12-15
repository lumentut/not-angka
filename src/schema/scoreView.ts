import { chordNotationOf } from "../notation/numerals";
import { DEFAULT_PAPER } from "../geometry/paper";
import { DEFAULT_PAGE_LAYOUT, pageSetup, type PageSetup } from "../geometry/pageSetup";
import type { PageMeta } from "./pageMeta";
import type { PageElement, ScoreInput, ScoreMusic } from "./types";

/** A tempo the player and the editor accept: whole BPM from 30 to 300 (120 when unreadable). */
export const clampTempo = (t: number) => Math.min(300, Math.max(30, Math.round(t) || 120));

/** What the player draws and plays of a score: the same page setup and facts the editor uses. */
export type ScoreView = { music: ScoreMusic; setup: PageSetup; meta: PageMeta; elements: PageElement[] };

/**
 * A published score as pages and page facts, read like the editor reads a saved score: a page
 * setting the snapshot lacks takes its default, so the player shows what the editor showed.
 */
export function scoreViewOf(score: ScoreInput): ScoreView {
  const { settings } = score;
  return {
    elements: score.elements ?? [],
    music: { measures: score.measures, parts: score.parts, ...(score.sections ? { sections: score.sections } : {}) },
    setup: pageSetup(settings.paper ?? DEFAULT_PAPER, { ...DEFAULT_PAGE_LAYOUT, ...settings.page }),
    meta: {
      title: score.title.trim() || "Untitled score",
      subtitle: score.subtitle.trim(),
      key: settings.key,
      ...(settings.key_mode === "minor" ? { keyMode: settings.key_mode } : {}),
      ...(chordNotationOf(settings.style_profile) === "numeral" ? { chordNotation: "numeral" as const } : {}),
      time: settings.time,
      pickup: settings.pickup ?? 0,
      tempo: clampTempo(settings.tempo),
      tempoMarking: (settings.tempo_marking ?? "").trim(),
    },
  };
}
