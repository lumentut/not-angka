import { plays } from "../model/partSpan";
import { SECTION_NAMES, sectionKindAt } from "../model/sections";
import type { ScoreMusic, ScorePart } from "../schema/types";
import { NOTATION, SECTION_LABEL_SIZE, textWidth } from "./notationMetrics";

/** Air between an Intro / Interlude's name and its first note. */
const LABEL_GAP = 8;

/**
 * The name as written at the bar a run starts at: "Intro :", "Interlude :" or "Intro / Interlude :"
 * from its section (ADR 0080), else the part's own name for a score that has no sections.
 */
export function interludeLabel(music: ScoreMusic, part: Pick<ScorePart, "name">, measureIndex: number): string {
  const kind = sectionKindAt(music, measureIndex);
  return `${kind ? SECTION_NAMES[kind] : part.name.trim()} :`;
}

/** Whether the bar is the first of a run of bars the Intro / Interlude plays: its name is written there. */
export const startsInterlude = (music: ScoreMusic, part: ScorePart, measureIndex: number): boolean =>
  part.interlude === true &&
  part.visible &&
  part.name.trim() !== "" &&
  plays(music, part, measureIndex) &&
  (measureIndex === 0 ||
    !plays(music, part, measureIndex - 1) ||
    sectionKindAt(music, measureIndex) !== sectionKindAt(music, measureIndex - 1));

/** Room the name takes at the start of the bar that opens an Intro / Interlude (0 for any other bar). */
export function interludeLeadWidth(music: ScoreMusic, measureIndex: number): number {
  const widths = music.parts
    .filter((part) => startsInterlude(music, part, measureIndex))
    .map((part) => textWidth(interludeLabel(music, part, measureIndex), SECTION_LABEL_SIZE) * 1.1 + LABEL_GAP);
  return Math.max(0, ...widths);
}
