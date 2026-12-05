import type { Lyric, LyricAlign } from "../schema/types";

/** A syllable's alignment under its note; syllables saved without one are centred. */
export const lyricAlign = (lyric: Pick<Lyric, "align">): LyricAlign => lyric.align ?? "center";

/** The syllable with a new alignment. Centred is the default, so it is stored as no `align`. */
export function withLyricAlign(lyric: Lyric, align: LyricAlign): Lyric {
  if (align !== "center") return { ...lyric, align };
  const centred = { ...lyric };
  delete centred.align;
  return centred;
}

/** The alignment the given syllables share, or null when there are none or they differ. */
export function sharedLyricAlign(lyrics: readonly (Lyric | null)[]): LyricAlign | null {
  const aligns = new Set(lyrics.flatMap((l) => (l ? [lyricAlign(l)] : [])));
  return aligns.size === 1 ? [...aligns][0] : null;
}
