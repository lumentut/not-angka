import type { DynamicLevel } from "../schema/types";
import type { PlacedDirection, SystemDirections } from "../layout/directions";
import { NOTATION } from "../layout/notationMetrics";
import { dynamicPath } from "./dynamicGlyphs";
import type { Primitive } from "./primitives";

type Renderer<K extends PlacedDirection["kind"]> = (item: Extract<PlacedDirection, { kind: K }>, y: number) => Primitive[];

/**
 * One renderer per kind of direction (ADR 0011): dynamics as solid shapes of Times-style bold italic
 * letters (no font needed) centred on their note,
 * expressions italic from their note, hairpins as two lines that open (crescendo) or close
 * (diminuendo). A hairpin part that goes on to the next system stays half open at that end.
 */
const DIRECTION_RENDERERS: { [K in PlacedDirection["kind"]]: Renderer<K> } = {
  // Drawn as strokes, not text: the same on every device, in print and in an exported SVG.
  dynamic: (item, y) => [
    {
      kind: "path",
      role: "dynamic",
      owner: item.key,
      d: dynamicPath(item.text as DynamicLevel, item.x, y, NOTATION.dynamicSize),
      width: 0,
      filled: true,
      tone: "ink",
    },
  ],
  text: (item, y) => [
    { kind: "text", role: "expression", owner: item.key, x: item.x, y, text: item.text, size: NOTATION.expressionSize, anchor: "start", font: "text", italic: true, tone: "ink" },
  ],
  hairpin: (item, y) => {
    const middle = y - NOTATION.dynamicSize * 0.23; // the middle of the dynamics' x-height
    const half = NOTATION.hairpinHalf;
    // Wide at the end of a crescendo, at the start of a diminuendo. Where a hairpin breaks across
    // systems both parts are half open, so the wedge reads as one.
    const [startWidth, endWidth] = item.shape === "cresc" ? [0, half] : [half, 0];
    const startOpen = item.openStart ? half / 2 : startWidth;
    const endOpen = item.openEnd ? half / 2 : endWidth;
    const line = (sign: 1 | -1): Primitive => ({
      kind: "line",
      role: "hairpin",
      owner: item.key,
      x1: item.x1,
      y1: middle + sign * startOpen,
      x2: item.x2,
      y2: middle + sign * endOpen,
      width: 0.9,
      tone: "ink",
    });
    return [line(-1), line(1)];
  },
};

/** Everything written in a system's direction band. */
export function renderDirections({ y, items }: SystemDirections): Primitive[] {
  return items.flatMap((item) => (DIRECTION_RENDERERS[item.kind] as Renderer<typeof item.kind>)(item as never, y - item.lift));
}
