import type { Lyric, LyricAlign } from "../schema/types";

import { lyricAlign } from "../notation/lyricAlign";
import { NOTATION } from "./notationMetrics";

/** Half a digit's drawn width: an aligned syllable lines up with this edge of its note. */
const NOTE_HALF_WIDTH = NOTATION.digitSize * 0.3;

/** How far right of its note's centre a syllable of `width` is centred, per alignment. */
const CENTRE_SHIFT: Record<LyricAlign, (width: number) => number> = {
  left: (width) => width / 2 - NOTE_HALF_WIDTH,
  center: () => 0,
  right: (width) => NOTE_HALF_WIDTH - width / 2,
};

/**
 * How far right of its note's centre the syllable is drawn centred (negative: to the left). A
 * left-aligned syllable starts at the note's left edge, a right-aligned one ends at its right edge.
 */
export const syllableShift = (lyric: Pick<Lyric, "align">, width: number): number =>
  CENTRE_SHIFT[lyricAlign(lyric)](width);
