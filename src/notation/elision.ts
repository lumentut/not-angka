/**
 * Elisions in lyric text: letters sung as one sound inside a syllable ("li‿a" = "lia" in one
 * note) are written with an undertie between them, drawn as a small arc under those letters.
 * The undertie is stored in the syllable text; "~" types one.
 */
export const ELISION = "‿";

/** Typed text with each "~" written as the undertie. */
export const withElisions = (text: string): string => text.replaceAll("~", ELISION);

/** Letters joined by undertie(s): first and last index in the text without the marks. */
export type ElisionSpan = { from: number; to: number };

/** The syllable as it is drawn (no undertie marks) and the letter runs to draw an arc under. */
export function readElisions(text: string): { plain: string; spans: ElisionSpan[] } {
  let plain = "";
  const spans: ElisionSpan[] = [];
  for (const ch of text) {
    if (ch !== ELISION) {
      plain += ch;
      continue;
    }
    if (!plain) continue; // nothing before it to join
    const last = spans.at(-1);
    if (last && last.to === plain.length - 1) last.to = plain.length; // "a‿e‿u": one arc
    else spans.push({ from: plain.length - 1, to: plain.length });
  }
  return { plain, spans: spans.filter((s) => s.to < plain.length) };
}

/** Text without undertie marks (what is drawn and measured). */
export const withoutElisions = (text: string): string => text.replaceAll(ELISION, "");

/** The gaps (between letter k and k + 1 of the plain text) that carry an undertie. */
export function elisionGaps(text: string): Set<number> {
  const gaps = new Set<number>();
  for (const { from, to } of readElisions(text).spans)
    for (let k = from; k < to; k++) gaps.add(k);
  return gaps;
}

/** The syllable with the undertie between letters `gap` and `gap + 1` added or taken away. */
export function toggleElisionGap(text: string, gap: number): string {
  const { plain } = readElisions(text);
  const gaps = elisionGaps(text);
  if (gaps.has(gap)) gaps.delete(gap);
  else gaps.add(gap);
  return [...plain].map((ch, k) => (gaps.has(k) ? ch + ELISION : ch)).join("");
}
