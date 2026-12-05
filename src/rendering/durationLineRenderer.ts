import { NOTATION } from "../layout/notationMetrics";
import type { Row, RowMeasure } from "../layout/systemLayout";
import { durationLines } from "../notation/rhythm";
import type { NotationProfile } from "../notation/profile";
import type { Primitive } from "./primitives";

/** Half the width a duration line reaches past the centre of its first and last piece. */
const REACH = 5;

/**
 * The duration lines (numbered-notation beams) of one row's measure (PRD FR-030, FR-031, FR-034).
 * Each beam group gets one line per level; deeper levels cover only their shorter pieces and are
 * stacked under the longer line (between it and the digits), as in the reference score.
 */
export function renderDurationLines(
  row: Row,
  measure: RowMeasure,
  profile: NotationProfile,
): Primitive[] {
  const side = profile.durationLines === "above" ? -1 : 1;
  return measure.groups.flatMap((group) =>
    durationLines(measure.slices, group).map((line): Primitive => {
      const y =
        row.noteY +
        side * (NOTATION.durationLineOffset - (line.level - 1) * NOTATION.lineGap);
      return {
        kind: "line",
        role: "duration-line",
        owner: measure.slices[line.first].eventId,
        x1: measure.slices[line.first].x - REACH,
        y1: y,
        x2: measure.slices[line.last].x + REACH,
        y2: y,
        width: 1,
        tone: "ink",
      };
    }),
  );
}
