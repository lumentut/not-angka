/** The glyphs that show a note's pitch or a rest: what stands out while it plays. */
const PLAYING_ROLES = ["digit", "rest"] as const;

/** How much bigger a playing glyph is drawn (it grows around its own centre). */
export const PLAYING_GLYPH_SCALE = 1.15;

/**
 * A stylesheet that draws the digits and rests of `eventIds` bold and a little bigger, under
 * `scope` (a CSS selector for the notation that is playing: the editor canvas, or one player), by
 * their `data-owner`. The glyph grows around its own centre, so nothing moves, and the SVG stays a
 * pure drawing of the score. Ids only use [A-Za-z0-9_-], so they are safe in a selector; anything
 * else is dropped. Pure.
 */
export function playingNoteCss(eventIds: readonly string[], scope: string): string {
  const safe = eventIds.filter((id) => /^[A-Za-z0-9_-]+$/.test(id));
  if (safe.length === 0) return "";
  const selectors = safe.flatMap((id) => PLAYING_ROLES.map((role) => `${scope} [data-role="${role}"][data-owner="${id}"]`));
  const look = [
    "font-weight:700",
    "transform-box:fill-box",
    "transform-origin:center",
    `transform:scale(${PLAYING_GLYPH_SCALE})`,
  ].join(";");
  return `${selectors.join(",")}{${look}}`;
}

/**
 * A stylesheet that draws the chord in effect (`chordKey`, a chord's selection key) bold under
 * `scope`. Keys are "c:<measure id>:<ticks>" with ids from [A-Za-z0-9_-]; anything else is
 * dropped. Pure.
 */
export function playingChordCss(chordKey: string | null, scope: string): string {
  if (!chordKey || !/^c:[A-Za-z0-9_-]+:\d+$/.test(chordKey)) return "";
  return `${scope} [data-role="chord"][data-owner="${chordKey}"]{font-weight:700}`;
}
