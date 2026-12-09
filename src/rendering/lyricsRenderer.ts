import type { SystemLyrics } from "../layout/lyricsLayout";
import type { Primitive } from "./primitives";

/** Syllables, hyphens, elision arcs and extender lines of one system (PRD FR-053..FR-056). */
export function renderLyrics(lyrics: SystemLyrics): Primitive[] {
  const text = (
    role: "lyric" | "hyphen" | "verse-number",
    owner: string | undefined,
    x: number,
    y: number,
    value: string,
    anchor: "start" | "middle" | "end" = "middle",
  ): Primitive => ({
    kind: "text",
    role,
    owner,
    x,
    y,
    text: value,
    size: lyrics.size,
    anchor,
    font: "lyrics",
    tone: "ink",
  });
  return [
    ...lyrics.syllables.map((s) => text("lyric", s.eventId, s.textX, s.y, s.text, s.anchor)),
    ...lyrics.verses.map((v) => text("verse-number", undefined, v.x, v.y, v.text, "start")),
    ...lyrics.hyphens.map((h) => text("hyphen", h.eventId, h.x, h.y, "-")),
    ...lyrics.elisions.map(
      (e): Primitive => {
        // Just under the letters' foot (text is set on its central baseline), dipping a little.
        const y = e.y + lyrics.size * 0.36;
        const dip = y + lyrics.size * 0.2;
        const pull = (e.x2 - e.x1) / 4;
        return {
          kind: "path",
          role: "elision",
          owner: e.eventId,
          d: `M ${e.x1} ${y} C ${e.x1 + pull} ${dip}, ${e.x2 - pull} ${dip}, ${e.x2} ${y}`,
          width: 0.8,
          tone: "ink",
        };
      },
    ),
    ...lyrics.extenders.map(
      (e): Primitive => ({
        kind: "line",
        role: "extender",
        owner: e.eventId,
        x1: e.x1,
        y1: e.y,
        x2: e.x2,
        y2: e.y,
        width: 0.8,
        tone: "ink",
      }),
    ),
  ];
}
