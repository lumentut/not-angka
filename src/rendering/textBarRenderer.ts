import type { ScoreMusic } from "../schema/types";

import { NOTATION } from "../layout/notationMetrics";
import type { MeasureBounds, Row } from "../layout/systemLayout";
import type { Primitive } from "./primitives";

/**
 * A text bar's text ("2 bars" / "instr."), centred between its bar lines and across every row of
 * the system, one line under the other (ADR 0009).
 */
export function renderTextBar(music: ScoreMusic, rows: readonly Row[], bounds: MeasureBounds): Primitive[] {
  const textBar = music.measures[bounds.measureIndex].text_bar;
  if (!textBar || rows.length === 0) return [];
  const lines = textBar.text.split("\n");
  const top = rows[0].noteY;
  const bottom = rows[rows.length - 1].noteY;
  const x = (bounds.x + bounds.barX) / 2;
  // The block of lines is centred on the middle of the rows; each line sits on its baseline.
  const first = (top + bottom) / 2 - ((lines.length - 1) * NOTATION.textBarLine) / 2 + NOTATION.textBarSize / 3;
  return lines.map((text, i) => ({
    kind: "text",
    role: "text-bar",
    owner: bounds.measureId,
    x,
    y: first + i * NOTATION.textBarLine,
    text,
    size: NOTATION.textBarSize,
    anchor: "middle",
    font: "text",
    tone: "ink",
  }));
}
