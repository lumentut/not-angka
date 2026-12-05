import type { Arc } from "../layout/arcs";
import { NOTATION } from "../layout/notationMetrics";
import type { NotationProfile } from "../notation/profile";
import type { Primitive } from "./primitives";

/** How deep a whole arc's lowest point sits below its ends: 3/4 of its control-point dip. */
const DIP_SCALE = 1.35;

/**
 * A tie or slur as a curve between its two notes. Half of an arc broken by a system break leaves
 * its note the same way and reaches the system edge at its lowest point, running flat: the two
 * halves read as one arc cut in the middle.
 */
export function renderArc(arc: Arc, profile: NotationProfile): Primitive {
  const side = profile.arcs === "below" ? 1 : -1;
  const y = side > 0 ? arc.y : arc.y - 2 * NOTATION.arcOffset;
  const dip = y + side * NOTATION.arcDepth * DIP_SCALE;
  const bottom = y + side * NOTATION.arcDepth * DIP_SCALE * 0.75;
  const span = arc.x2 - arc.x1;
  const pull = Math.min(10, Math.max(2, span / 3));
  return {
    kind: "path",
    role: arc.kind,
    owner: arc.owner,
    d: arcPath(arc, y, dip, bottom, pull, span),
    width: 0.9,
    tone: "ink",
  };
}

function arcPath(arc: Arc, y: number, dip: number, bottom: number, pull: number, span: number): string {
  const { x1, x2 } = arc;
  if (arc.openEnd) return `M ${x1} ${y} C ${x1 + pull} ${dip}, ${x1 + span / 2} ${bottom}, ${x2} ${bottom}`;
  if (arc.openStart) return `M ${x1} ${bottom} C ${x2 - span / 2} ${bottom}, ${x2 - pull} ${dip}, ${x2} ${y}`;
  return `M ${x1} ${y} C ${x1 + pull} ${dip}, ${x2 - pull} ${dip}, ${x2} ${y}`;
}
