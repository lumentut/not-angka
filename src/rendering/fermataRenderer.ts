import { chordCenter, type SystemMarkings } from "../layout/markings";
import { NOTATION } from "../layout/notationMetrics";
import type { Primitive } from "./primitives";

/** How thick the arch is at its crown and at its ends, and its dot (px). */
const CROWN = 2.2;
const EDGE = 0.5;
const DOT_RADIUS = 1.6;

/** The arch's outline: tapered to its ends and thick at the crown, as engraved. */
function arch(x: number, base: number): string {
  const left = x - NOTATION.fermataHalfWidth;
  const right = x + NOTATION.fermataHalfWidth;
  // A cubic reaches three quarters of the way to its control points.
  const outer = base - NOTATION.fermataHeight / 0.75;
  const inner = outer + CROWN / 0.75;
  return `M ${left} ${base} C ${left} ${outer} ${right} ${outer} ${right} ${base} L ${right - EDGE} ${base} C ${right - EDGE} ${inner} ${left + EDGE} ${inner} ${left + EDGE} ${base} Z`;
}

/** Fermatas above the first row (ADR 0085): an arch with a dot under it, centred on the chords' line. */
export function renderFermatas(markings: Pick<SystemMarkings, "fermatas">, headroom: number): Primitive[] {
  return markings.fermatas.flatMap(({ x, lift }): Primitive[] => {
    const base = chordCenter(headroom) + NOTATION.fermataHeight / 2 - lift;
    return [
      { kind: "path", role: "fermata", d: arch(x, base), width: 0, filled: true, tone: "ink" },
      { kind: "circle", role: "fermata", cx: x, cy: base - DOT_RADIUS, r: DOT_RADIUS, tone: "ink" },
    ];
  });
}
