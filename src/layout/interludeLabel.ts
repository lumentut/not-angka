import { plays } from "../model/partSpan";
import type { ScoreMusic, ScorePart } from "../schema/types";
import { NOTATION, textWidth } from "./notationMetrics";

/** The name is set larger than a part label: it reads as a heading for the line. */
export const INTERLUDE_LABEL_SIZE = NOTATION.labelSize * 1.3;

/** Air between an Intro / Interlude's name and its first note. */
const LABEL_GAP = 8;

/** The name as written: "Intro / Interlude :". */
export const interludeLabel = (part: Pick<ScorePart, "name">): string => `${part.name.trim()} :`;

/** Whether the bar is the first of a run of bars the Intro / Interlude plays: its name is written there. */
export const startsInterlude = (music: ScoreMusic, part: ScorePart, measureIndex: number): boolean =>
  part.interlude === true &&
  part.visible &&
  part.name.trim() !== "" &&
  plays(music, part, measureIndex) &&
  (measureIndex === 0 || !plays(music, part, measureIndex - 1));

/** Room the name takes at the start of the bar that opens an Intro / Interlude (0 for any other bar). */
export function interludeLeadWidth(music: ScoreMusic, measureIndex: number): number {
  const widths = music.parts
    .filter((part) => startsInterlude(music, part, measureIndex))
    .map((part) => textWidth(interludeLabel(part), INTERLUDE_LABEL_SIZE) * 1.1 + LABEL_GAP);
  return Math.max(0, ...widths);
}
