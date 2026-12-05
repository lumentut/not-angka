import { activeChordBox, activeChordKey } from "../cursor/activeChord";
import { beatDot, DOT_RADIUS } from "../cursor/beatDot";
import { cursorMarks } from "../cursor/playbackCursor";
import { playingChordCss, playingNoteCss } from "../cursor/playingStyle";
import { playingTones } from "../cursor/playingTones";
import { eventParts } from "../model/locate";
import { partTones } from "../model/partColors";
import type { Page } from "../layout/LayoutEngine";
import type { LoadedScore } from "./loadScore";
import { NO_PLAYHEAD, playheadKey, type Playhead } from "./playhead";

const LINE_WIDTH = 4;

const attribute = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const n = (value: number) => Math.round(value * 100) / 100;

export type CursorPainter = {
  /** Paints the playhead on every page (nothing when it is the same as last time). */
  paint(playhead: Playhead): void;
};

/**
 * Paints playback onto the pages' cursor layers: a box behind each playing note (its part's
 * color, gray when muted), the chord in effect, a line through the system and a dot on the beat.
 * `follow` is told where the line is, so the view can scroll to it. The digits and rests playing
 * and the chord in effect are drawn bold, as in the editor, by a stylesheet `setStyle` puts
 * under `scope` (the pages themselves are not redrawn).
 */
export function createCursorPainter(
  { score, view, pages }: LoadedScore,
  layers: readonly Element[],
  follow: (line: Element) => void,
  { scope, setStyle }: { scope: string; setStyle: (css: string) => void },
): CursorPainter {
  const partOf = eventParts(view.music);
  const colors = partTones(score.parts);
  let last = playheadKey(NO_PLAYHEAD);

  const pageMarkup = (page: Page, playhead: Playhead, chordKey: string | null): string => {
    const tones = playingTones(playhead.playing, playhead.heard, partOf, colors);
    const marks = cursorMarks(page, playhead.playing);
    const chord = activeChordBox(page, chordKey);
    const dot = beatDot(page, playhead.beat);
    return [
      marks.line
        ? `<rect data-cursor-line x="${n(marks.line.x - LINE_WIDTH / 2)}" y="${n(marks.line.y)}" width="${LINE_WIDTH}" height="${n(marks.line.height)}" rx="${LINE_WIDTH / 2}"/>`
        : "",
      ...marks.notes.map(
        (box) => `<rect data-playing="${attribute(box.key)}" data-tone="${tones.get(box.key) ?? "muted"}" x="${n(box.x)}" y="${n(box.y)}" width="${n(box.width)}" height="${n(box.height)}" rx="3"/>`,
      ),
      chord ? `<rect data-playing-chord="${attribute(chord.key)}" x="${n(chord.x)}" y="${n(chord.y)}" width="${n(chord.width)}" height="${n(chord.height)}" rx="3"/>` : "",
      dot ? `<circle data-beat-dot="${dot.downbeat ? "downbeat" : "beat"}" cx="${n(dot.x)}" cy="${n(dot.y)}" r="${dot.downbeat ? DOT_RADIUS.downbeat : DOT_RADIUS.beat}"/>` : "",
    ].join("");
  };

  return {
    paint(playhead) {
      const key = playheadKey(playhead);
      if (key === last) return;
      last = key;
      const chordKey = activeChordKey(view.music, playhead.beat);
      setStyle(playingNoteCss(playhead.heard, scope) + playingChordCss(chordKey, scope));
      pages.forEach((page, index) => {
        layers[index].innerHTML = pageMarkup(page, playhead, chordKey);
      });
      const line = layers.map((layer) => layer.querySelector("[data-cursor-line]")).find(Boolean);
      if (line) follow(line);
    },
  };
}
