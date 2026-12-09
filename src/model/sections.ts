import type { ScoreMusic, SectionKind } from "../schema/types";

/** The name written in line for an instrument section (the refrain and coda are bar labels). */
export const SECTION_NAMES: Record<SectionKind, string> = {
  intro: "Intro",
  interlude: "Interlude",
  intro_interlude: "Intro / Interlude",
  refrain: "Refr",
  coda: "Coda",
};

/** The kind of section the bar at `measureIndex` is in; null for a verse bar. */
export function sectionKindAt(music: Pick<ScoreMusic, "measures" | "sections">, measureIndex: number): SectionKind | null {
  const ids = music.measures.map((m) => m.id);
  const found = (music.sections ?? []).find(
    (s) => ids.indexOf(s.from) <= measureIndex && measureIndex <= ids.indexOf(s.to) && ids.indexOf(s.from) >= 0 && ids.indexOf(s.to) >= 0,
  );
  return found?.kind ?? null;
}

/** Whether the bar sings one verse, without a number: it is in a section (ADR 0080). */
export const singsOneVerse = (music: Pick<ScoreMusic, "measures" | "sections">, measureIndex: number): boolean =>
  sectionKindAt(music, measureIndex) !== null;
