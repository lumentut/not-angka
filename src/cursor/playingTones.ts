import type { PartTone } from "../model/partColors";
import { eventKey } from "./target";

/** How a playing note is marked: its part's tone (a color, or light blue) while heard, light gray while muted. */
export type NoteTone = PartTone | "muted";

/**
 * The tone of each playing note, by selection key: its part's tone when the part is heard (the
 * mix), "muted" when it is not. Notes whose part is unknown are left out. Pure.
 */
export function playingTones(
  playing: readonly string[],
  heard: readonly string[],
  partOf: ReadonlyMap<string, string>,
  colors: Readonly<Record<string, PartTone>>,
): Map<string, NoteTone> {
  const heardIds = new Set(heard);
  const tones = new Map<string, NoteTone>();
  for (const eventId of playing) {
    const partId = partOf.get(eventId);
    if (partId === undefined) continue;
    tones.set(eventKey(eventId), heardIds.has(eventId) ? colors[partId] : "muted");
  }
  return tones;
}
