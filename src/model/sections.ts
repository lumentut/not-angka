import type { ScoreMeasure, ScoreSection, SectionKind } from "../schema/types";

/** The name written in line for an instrument section (the refrain and coda are bar labels). */
export const SECTION_NAMES: Record<SectionKind, string> = {
  intro: "Intro",
  interlude: "Interlude",
  intro_interlude: "Intro / Interlude",
  refrain: "Refr",
  coda: "Coda",
};

type Bars = {
  measures: readonly (Pick<ScoreMeasure, "id"> & Partial<Pick<ScoreMeasure, "label">>)[];
  sections?: readonly ScoreSection[];
};
type Kind = SectionKind | null;

/** The section a bar label stands for: "Refr" or "Coda", in any letter case. */
export function labelKind(label: string | undefined): "refrain" | "coda" | null {
  const written = (label ?? "").trim().toLowerCase();
  return (["refrain", "coda"] as const).find((kind) => SECTION_NAMES[kind].toLowerCase() === written) ?? null;
}

function storedKinds({ measures, sections = [] }: Bars): Kind[] {
  const ids = measures.map((m) => m.id);
  const kinds: Kind[] = ids.map(() => null);
  for (const section of sections) {
    const first = ids.indexOf(section.from);
    const last = ids.indexOf(section.to);
    if (first >= 0 && last >= 0) kinds.fill(section.kind, first, last + 1);
  }
  return kinds;
}

/**
 * The section kind of every bar (null = a verse bar): the stored sections, and what a bar labelled
 * "Refr" or "Coda" by hand stands for (ADR 0080). A label's section runs from its bar to the next
 * stored section or label, else to the end. It needs a verse bar before it (a refrain or coda comes
 * after one: a song that opens with its refrain says where it ends with Set as), and a "Coda"
 * counts only as the last of the score. Mirrored by the backend's `apps/scores/section_labels.py`.
 */
export function sectionKinds(music: Bars): Kind[] {
  const stored = storedKinds(music);
  const labels = music.measures.map((m) => labelKind(m.label));
  const lastCoda = labels.lastIndexOf("coda");
  const closes = (i: number) =>
    i === lastCoda && !stored.includes("coda") && stored.slice(i).every((kind) => !kind) && !labels.slice(i + 1).includes("refrain");
  let open: Kind = null;
  let verseBefore = false;
  return stored.map((kind, i) => {
    if (kind) {
      open = null;
      return kind;
    }
    const label = labels[i];
    if (label === "refrain") open = verseBefore ? "refrain" : null;
    else if (label === "coda") open = verseBefore && closes(i) ? "coda" : null;
    verseBefore ||= open === null;
    return open;
  });
}

/** The stored sections and the labelled ones as ranges, in bar order. */
export function sectionsOf(music: Bars): ScoreSection[] {
  const ids = music.measures.map((m) => m.id);
  const stored = storedKinds(music);
  const kinds = sectionKinds(music);
  const labelled: ScoreSection[] = [];
  kinds.forEach((kind, i) => {
    if (!kind || stored[i]) return;
    const last = labelled[labelled.length - 1];
    if (last?.kind === kind && last.to === ids[i - 1]) last.to = ids[i];
    else labelled.push({ id: `L${ids[i]}`.slice(0, 40), kind, from: ids[i], to: ids[i] });
  });
  return [...(music.sections ?? []), ...labelled].sort((a, b) => ids.indexOf(a.from) - ids.indexOf(b.from));
}

/** The kind of section the bar at `measureIndex` is in; null for a verse bar. */
export const sectionKindAt = (music: Bars, measureIndex: number): Kind => sectionKinds(music)[measureIndex] ?? null;

/** Whether the bar sings one verse, without a number: it is in a section (ADR 0080). */
export const singsOneVerse = (music: Bars, measureIndex: number): boolean => sectionKindAt(music, measureIndex) !== null;
