import { hiddenWhole } from "../model/hiddenParts";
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

/** Whether the part has a place in the bar: inside its span and not hidden over the whole of it. */
const shows = (music: ScoreMusic, part: ScorePart, measureIndex: number): boolean =>
  plays(music, part, measureIndex) && !hiddenWhole(music.measures[measureIndex], part.id);

/** Whether `measureIndex` carries on the run of the bar before it: both shown, in one kind of section. */
const carriesOn = (music: ScoreMusic, part: ScorePart, measureIndex: number): boolean =>
  measureIndex > 0 &&
  shows(music, part, measureIndex - 1) &&
  shows(music, part, measureIndex) &&
  sectionKindAt(music, measureIndex) === sectionKindAt(music, measureIndex - 1);

/**
 * Whether the run starting at the bar has anything to name: notes or rests in one of its bars, or a
 * part that is not written anywhere yet. An empty run (a Coda the part is not hidden in) has no row.
 */
function runIsWritten(music: ScoreMusic, part: ScorePart, start: number): boolean {
  if (part.measures.every((m) => m.events.length === 0)) return true;
  for (let i = start; i === start || (i < music.measures.length && carriesOn(music, part, i)); i += 1)
    if (part.measures[i].events.length > 0) return true;
  return false;
}

/** Whether the bar is the first of a run of bars the Intro / Interlude shows in: its name is written there. */
export const startsInterlude = (music: ScoreMusic, part: ScorePart, measureIndex: number): boolean =>
  part.interlude === true &&
  part.visible &&
  part.name.trim() !== "" &&
  shows(music, part, measureIndex) &&
  !carriesOn(music, part, measureIndex) &&
  runIsWritten(music, part, measureIndex);

/** Room the name takes at the start of the bar that opens an Intro / Interlude (0 for any other bar). */
export function interludeLeadWidth(music: ScoreMusic, measureIndex: number): number {
  const widths = music.parts
    .filter((part) => startsInterlude(music, part, measureIndex))
    .map((part) => textWidth(interludeLabel(music, part, measureIndex), SECTION_LABEL_SIZE) * 1.1 + LABEL_GAP);
  return Math.max(0, ...widths);
}
