import type { Chord, ScoreMusic } from "../schema/types";

import type { ElementBox } from "../layout/elementBoxes";
import type { Page } from "../layout/LayoutEngine";
import type { BeatPosition } from "./beatDot";
import { onPage } from "./pageBoxes";
import { PLAYING_PAD_X } from "./playbackCursor";
import { targetKey } from "./target";

/** The last chord of a bar at or before tick `before` (exclusive), by its position. */
const lastChord = (chords: readonly Chord[], before: number): Chord | undefined =>
  chords.filter((c) => c.at < before).reduce<Chord | undefined>((last, c) => (!last || c.at > last.at ? c : last), undefined);

/**
 * The chord in effect at the playing beat: the last chord written at that beat or before it, in
 * its bar or an earlier one (a chord holds until the next). A chord stored off the beat counts from
 * its beat, where it is drawn. Null before the first chord, or when nothing plays.
 */
export function activeChordKey(
  music: Pick<ScoreMusic, "measures">,
  at: Pick<BeatPosition, "measureId" | "beat" | "beatDuration"> | null,
): string | null {
  if (!at) return null;
  const index = music.measures.findIndex((m) => m.id === at.measureId);
  for (let i = index; i >= 0; i -= 1) {
    const before = i === index ? (at.beat + 1) * at.beatDuration : Infinity;
    const chord = lastChord(music.measures[i].chords ?? [], before);
    if (chord) return targetKey({ kind: "chord", measureId: music.measures[i].id, at: chord.at });
  }
  return null;
}

/** Where the chord with `key` is drawn on `page` (widened like a playing note), or null. */
export function activeChordBox(page: Page, key: string | null): ElementBox | null {
  if (!key) return null;
  for (const system of page.systems) {
    const box = system.boxes.find((b) => b.key === key);
    if (!box) continue;
    const placed = onPage(box, system);
    const pad = PLAYING_PAD_X * system.scale;
    return { ...placed, x: placed.x - pad, width: placed.width + 2 * pad };
  }
  return null;
}
