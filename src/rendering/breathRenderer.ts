import type { Row, RowMeasure } from "../layout/systemLayout";
import type { Primitive } from "./primitives";

/** A breath mark's size (px): half its height, and its stroke. */
const HALF_HEIGHT = 1.8;
const STROKE = 1.3;
/** How far above the digits' centre the comma's middle stands: level with the digits' top. */
const RISE = 7;

/** The breath marks of one row's bar (ADR 0079): a small comma written above the line. */
export function renderBreaths(row: Pick<Row, "noteY">, measure: Pick<RowMeasure, "breathXs">): Primitive[] {
  const middle = row.noteY - RISE;
  return measure.breathXs.map(
    (x): Primitive => ({
      kind: "path",
      role: "breath",
      d: `M ${x + 0.5} ${middle - HALF_HEIGHT} Q ${x + 0.8} ${middle + 0.3} ${x - 0.7} ${middle + HALF_HEIGHT}`,
      width: STROKE,
      tone: "ink",
    }),
  );
}
