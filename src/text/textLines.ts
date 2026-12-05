/** Helpers for text that may span several lines (title, subtitle, credit values). */

/** Number of lines in `text`; 0 for an empty string. */
export function textLineCount(text: string): number {
  return text === "" ? 0 : text.split("\n").length;
}

/** The text on one line, for places that cannot show breaks (tab label, header and footer). */
export function singleLine(text: string): string {
  return text.replace(/\s*\n\s*/g, " ").trim();
}

/** Keep at most `maxLines` lines and `maxLength` characters (what the backend accepts). */
export function limitText(
  text: string,
  maxLines: number,
  maxLength: number,
): string {
  return text.split("\n").slice(0, maxLines).join("\n").slice(0, maxLength);
}
