import type { ScoreMusic } from "../schema/types";

import { keyChanges, keyMarkText, keyReader, respell, type KeyMode } from "../notation/keys";
import type { Spelling } from "../notation/pitch";
import { withOnsets } from "../model/unisons";

/**
 * What a key change writes (ADR 0010): "1 = F" above where it takes over and, unless the bar
 * hides it, a box before the notes from there with each part's last note before the change, in
 * the old key and as the same pitch in the new one ("5 → 3"), so singers can find the new 1. A
 * change partway through a bar (ADR 0017) takes over at `at`.
 */
export type Pivot = { from: Spelling; to: Spelling };
export type KeyMark = {
  key: string;
  /** What is written above it: "1 = F", or "6 = D" in a minor score. */
  text: string;
  /** Where the change takes over: ticks from the bar's start (0 = the whole bar). */
  at: number;
  /** By part index: null for a part with no note before the change. Null when the box is hidden. */
  pivots: (Pivot | null)[] | null;
  /**
   * The box goes at the end of the line above when the bar is split at the change (ADR 0017),
   * after the last notes in the old key; otherwise it opens the notes from the change on.
   */
  boxAbove: boolean;
};

type KeyAt = ReturnType<typeof keyReader>;

/** A part's last note before tick `at` of bar `index` (earlier in the bar, or in earlier bars), with the key it was written in. */
function lastNoteBefore(music: ScoreMusic, partIndex: number, index: number, at: number, keyAt: KeyAt) {
  const measures = music.parts[partIndex].measures;
  for (let m = index; m >= 0; m--) {
    const placed = withOnsets(measures[m].events).filter((p) => m < index || p.onset < at);
    for (const { event, onset } of placed.toReversed()) if (event.type === "note") return { note: event, key: keyAt(m, onset) };
  }
  return null;
}

/** The key mark at every measure: null where the key does not change. */
export function keyMarksOf(music: ScoreMusic, scoreKey: string, keyMode?: KeyMode): (KeyMark | null)[] {
  const keyAt = keyReader(music.measures, scoreKey);
  return keyChanges(music.measures, scoreKey).map((change, index) => {
    if (!change) return null;
    const { to, at } = change;
    const text = keyMarkText(to, keyMode);
    const boxAbove = at > 0 && music.measures[index].key_pivot_above === true;
    if (music.measures[index].key_pivot === false) return { key: to, text, at, pivots: null, boxAbove };
    const pivots = music.parts.map((part, partIndex) => {
      const last = part.visible ? lastNoteBefore(music, partIndex, index, at, keyAt) : null;
      return last && { from: last.note, to: respell(last.note, last.key, to) };
    });
    return { key: to, text, at, pivots: pivots.some(Boolean) ? pivots : null, boxAbove };
  });
}
