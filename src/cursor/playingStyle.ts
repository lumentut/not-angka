/** The glyphs that show a note's pitch or a rest: what stands out while it plays. */
const PLAYING_ROLES = ["digit", "rest"] as const;

/**
 * A stylesheet that draws the digits and rests of `eventIds` bold, under `scope` (a CSS selector
 * for the notation that is playing: the editor canvas, or one player), by their `data-owner`. The
 * glyphs are centred on their position (`text-anchor`), so bold widens them on both sides and
 * nothing moves. They are not scaled: a CSS `transform` on SVG text needs `transform-box:
 * fill-box`, which Safari does not honour there, and the playing note jumped to the right. The SVG
 * stays a pure drawing of the score. Ids only use [A-Za-z0-9_-], so they are safe in a selector;
 * anything else is dropped. Pure.
 */
export function playingNoteCss(eventIds: readonly string[], scope: string): string {
  const safe = eventIds.filter((id) => /^[A-Za-z0-9_-]+$/.test(id));
  if (safe.length === 0) return "";
  const selectors = safe.flatMap((id) => PLAYING_ROLES.map((role) => `${scope} [data-role="${role}"][data-owner="${id}"]`));
  return `${selectors.join(",")}{font-weight:700}`;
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
