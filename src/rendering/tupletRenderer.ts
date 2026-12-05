import { NOTATION } from "../layout/notationMetrics";
import type { Row, RowMeasure } from "../layout/systemLayout";
import type { TupletMark } from "../layout/tuplets";
import type { Primitive } from "./primitives";

/** How far the mark's ends reach past its first and last notes, and its rise to the middle. */
const OVERHANG = 3;
const RISE = 3.5;
/** Half the room left open in the middle of the arc for the number. */
const NUMBER_GAP = 4.5;

/**
 * One tuplet mark: a low arc over its notes, above the duration lines, broken in the middle by
 * the number ("⌒3⌒").
 */
function renderTuplet(mark: TupletMark, base: number): Primitive[] {
  const left = mark.x1 - OVERHANG;
  const right = mark.x2 + OVERHANG;
  const middle = (left + right) / 2;
  const top = base - RISE;
  const arc = (d: string): Primitive => ({ kind: "path", role: "tuplet", d, width: 0.8, tone: "ink" });
  return [
    arc(`M ${left} ${base} Q ${left} ${top}, ${middle - NUMBER_GAP} ${top}`),
    arc(`M ${middle + NUMBER_GAP} ${top} Q ${right} ${top}, ${right} ${base}`),
    {
      kind: "text",
      role: "tuplet",
      x: middle,
      // Text is set on its centre line, so the number sits in the gap of the arc.
      y: top,
      text: mark.label,
      size: NOTATION.tupletSize,
      anchor: "middle",
      font: "text",
      bold: true,
      tone: "ink",
    },
  ];
}

/**
 * The tuplet marks of one part's measure. A mark over notes without duration lines (a triplet of
 * quarters) stands where the duration lines are drawn; one over lined notes just above them.
 */
export function renderTuplets(row: Pick<Row, "noteY">, measure: Pick<RowMeasure, "tuplets">): Primitive[] {
  const lineY = row.noteY - NOTATION.durationLineOffset;
  return measure.tuplets.flatMap((mark) => renderTuplet(mark, mark.lined ? lineY - 2 : lineY));
}
