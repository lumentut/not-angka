import { NOTATION } from "../layout/notationMetrics";
import type { KeyBox, MeasureBounds, Row } from "../layout/systemLayout";
import type { NotationProfile } from "../notation/profile";
import type { Primitive } from "./primitives";
import { renderSpelling } from "./sliceRenderer";

/** Air between the box's border and the rows' bar line ends. */
const BOX_PAD = 2;

/**
 * A key change's box (ADR 0010): a frame over the rows with a pivot, and in each the part's last note in
 * the old key, an arrow, and the same pitch in the new key ("5 → 3"). Drawn only where shown.
 */
export function renderKeyBox(rows: readonly Row[], bounds: MeasureBounds, profile: NotationProfile): Primitive[] {
  return [bounds.keyMark?.box, bounds.closingKeyBox].flatMap((box) => (box ? renderBox(rows, box, bounds.measureId, profile) : []));
}

/**
 * One box, floating around the rows that have a pivot (from the first such row to the last), so
 * it never covers a part with no note before the change. A box none of whose rows has a pivot
 * (those parts are not on this line) is left out: it would be an empty frame.
 */
function renderBox(rows: readonly Row[], box: KeyBox, measureId: string, profile: NotationProfile): Primitive[] {
  const pivotRows = rows.filter((row) => box.pivots[row.partIndex]);
  if (pivotRows.length === 0) return [];
  const top = pivotRows[0].noteY - NOTATION.barHalfHeight - BOX_PAD;
  const bottom = pivotRows[pivotRows.length - 1].noteY + NOTATION.barHalfHeight + BOX_PAD;
  const right = box.x + box.width;
  const frame: Primitive = {
    kind: "path",
    role: "key-box",
    owner: measureId,
    d: `M ${box.x} ${top} H ${right} V ${bottom} H ${box.x} Z`,
    width: 1,
    tone: "ink",
  };
  const quarter = box.width / 4;
  const pivots = rows.flatMap((row) => {
    const pivot = box.pivots[row.partIndex];
    if (!pivot) return [];
    const owner = measureId;
    const arrow: Primitive = {
      kind: "text",
      role: "key-arrow",
      owner,
      x: box.x + box.width / 2,
      y: row.noteY,
      text: "→",
      size: NOTATION.pivotArrowSize,
      anchor: "middle",
      font: "text",
      tone: "ink",
    };
    return [
      ...renderSpelling(pivot.from, { x: box.x + quarter, noteY: row.noteY, owner }, profile),
      arrow,
      ...renderSpelling(pivot.to, { x: right - quarter, noteY: row.noteY, owner }, profile),
    ];
  });
  return [frame, ...pivots];
}
