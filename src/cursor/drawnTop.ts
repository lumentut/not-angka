import type { PlacedSystem } from "../layout/LayoutEngine";
import { NOTATION } from "../layout/notationMetrics";

/**
 * Where what `system` draws starts, in page-notation px. Every system gets the headroom the
 * busiest one needs (a volta band, a band for section labels and key changes), so a system
 * without them starts with empty room. A "1 = C" framed at the bracket sits outside the music's
 * column, so it does not count. The playback cursor and beat dot start here, right over the
 * chords, rather than at the top of that empty room.
 */
export function drawnTop(system: Pick<PlacedSystem, "y" | "scale" | "headroom" | "markings">): number {
  const { markings } = system;
  const bands =
    Number(markings.voltas.length > 0) +
    Number(markings.labels.length > 0 || markings.tempos.length > 0 || markings.keys.some((k) => !k.atBracket));
  // Chords and directions float above the first row, and may reach above the system's own top.
  const lift = markings.labels.length > 0 ? NOTATION.sectionLift : 0;
  const used = Math.max(markings.reach, markings.bandLift + bands * NOTATION.headroom + lift);
  return system.y + (system.headroom - used) * system.scale;
}
