import type { Lyric } from "../schema/types";

/** One sung note's syllable on a lyric line, and the measure it is in. */
export type SungSyllable = { lyric: Lyric | null; measureIndex: number };

/**
 * Words sung across notes ("ting+gal" = "tinggal"), as runs of indexes into `sung` (one entry per
 * sung note, in order): every syllable but the last joins the next, and all of them are in the
 * same measure. A run left open (the line or measure ends first, or a note has no syllable) is
 * not a word: its syllables are laid out as ordinary ones, so nothing can overlap.
 */
export function joinedWords(sung: readonly SungSyllable[]): number[][] {
  const words: number[][] = [];
  let open: number[] | null = null;
  sung.forEach(({ lyric, measureIndex }, i) => {
    if (open) {
      const sameMeasure = sung[open[0]].measureIndex === measureIndex;
      if (lyric && sameMeasure) {
        open.push(i);
        if (!lyric.join) {
          words.push(open);
          open = null;
        }
        return;
      }
      open = null; // broken: this syllable may still start a word of its own
    }
    if (lyric?.join) open = [i];
  });
  return words;
}
