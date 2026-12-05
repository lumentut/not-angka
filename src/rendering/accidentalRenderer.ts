import type { AccidentalMark } from "../notation/profile";
import { NOTATION } from "../layout/notationMetrics";
import type { Primitive } from "./primitives";

type Renderer<K extends AccidentalMark["kind"]> = (
  mark: Extract<AccidentalMark, { kind: K }>,
  x: number,
  noteY: number,
  owner: string,
) => Primitive[];

/** One renderer per way of writing an accidental; a new kind is a compile error until it has one. */
const ACCIDENTAL_RENDERERS: { [K in AccidentalMark["kind"]]: Renderer<K> } = {
  // A stroke through the digit, a little longer than it: "/" rises left to right, "\" falls.
  stroke: (mark, x, noteY, owner) => {
    const dy = mark.direction === "rising" ? NOTATION.strokeHalfHeight : -NOTATION.strokeHalfHeight;
    return [
      {
        kind: "line",
        role: "accidental",
        owner,
        x1: x - NOTATION.strokeHalfWidth,
        y1: noteY + dy,
        x2: x + NOTATION.strokeHalfWidth,
        y2: noteY - dy,
        width: NOTATION.strokeWidth,
        tone: "ink",
      },
    ];
  },
  // A small glyph before the digit, raised (♯, ♭).
  glyph: (mark, x, noteY, owner) => [
    {
      kind: "text",
      role: "accidental",
      owner,
      x: x - 7,
      y: noteY - 5,
      text: mark.text,
      size: NOTATION.accidentalSize,
      anchor: "middle",
      font: "text",
      tone: "ink",
    },
  ],
};

/** The accidental of the note whose digit is centred at `x`, as the profile writes it. */
export function renderAccidental(
  mark: AccidentalMark,
  x: number,
  noteY: number,
  owner: string,
): Primitive[] {
  const render = ACCIDENTAL_RENDERERS[mark.kind] as Renderer<AccidentalMark["kind"]>;
  return render(mark, x, noteY, owner);
}
