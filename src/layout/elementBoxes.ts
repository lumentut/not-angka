import type { ScoreMusic } from "../schema/types";

import { targetKey } from "../cursor/target";
import { barlineEdges, drawnBarline, drawnRepeatStart, REPEAT_START_SHAPES } from "./barlineShapes";
import type { SystemLyrics } from "./lyricsLayout";
import { drawnIn } from "../model/rowPresence";
import { chordCenter, chordMarks } from "./markings";
import { NOTATION, textWidth } from "./notationMetrics";
import type { MeasureBounds, SystemLayout } from "./systemLayout";

/**
 * The selectable area of every editable element on a system (PRD §7.6 LayoutElement): a part's
 * measure, a note or rest, a syllable, a chord symbol. Keys are selection keys. Boxes drive clicking, the
 * selection overlay, rectangle selection and inline editors; they are never exported.
 * Order matters: later boxes sit on top (measure < event < syllable < chord).
 */
export type ElementBox = {
  key: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

/**
 * Air kept between a measure's box and the bar lines around it, so its outline never touches them:
 * after what opens the measure, and (a little more, where the outline met the bar line most) before
 * its closing bar line.
 */
const BAR_CLEARANCE_LEFT = 2;
const BAR_CLEARANCE_RIGHT = 4;

/**
 * Where a measure's interior runs: from just right of what is drawn at its start (the previous
 * measure's bar line, or its own repeat-start sign) to just left of its closing bar line. The
 * measure box (selection, problem marks, clicks) stays inside its bar lines.
 */
function measureInterior(music: ScoreMusic, measures: readonly MeasureBounds[], i: number) {
  const bounds = measures[i];
  const previous = measures[i - 1];
  const afterBar = previous ? previous.barX + barlineEdges(drawnBarline(music, measures, i - 1)).right : bounds.x;
  const sign = REPEAT_START_SHAPES[drawnRepeatStart(music, measures, i)];
  const signX = bounds.x + NOTATION.repeatStartWidth / 2;
  const afterSign = sign && sign.strokes.length ? signX + Math.max(...sign.strokes.map((s) => s.dx + s.width / 2)) : bounds.x;
  const left = Math.max(afterBar, afterSign) + (previous || sign ? BAR_CLEARANCE_LEFT : 0);
  const right = bounds.barX + barlineEdges(drawnBarline(music, measures, i)).left - BAR_CLEARANCE_RIGHT;
  return { x: left, width: Math.max(0, right - left) };
}

export function elementBoxes(
  music: ScoreMusic,
  system: SystemLayout,
  lyrics: SystemLyrics,
): ElementBox[] {
  const measureBoxes: ElementBox[] = [];
  const eventBoxes: ElementBox[] = [];
  for (const row of system.rows) {
    const partId = music.parts[row.partIndex].id;
    system.measures.forEach((bounds, i) => {
      // Nothing to select or write outside the bars a part plays, or where it is merged or hidden.
      if (!drawnIn(music, music.parts[row.partIndex], bounds.measureIndex)) return;
      measureBoxes.push({
        key: targetKey({ kind: "measure", partId, measureId: bounds.measureId }),
        ...measureInterior(music, system.measures, i),
        y: row.y,
        height: NOTATION.noteRowHeight,
      });
    });
    for (const m of row.measures)
      for (const s of m.slices)
        if (s.head)
          eventBoxes.push({
            key: targetKey({ kind: "event", eventId: s.eventId }),
            x: s.x - NOTATION.slot / 2,
            y: row.y + 2,
            width: NOTATION.slot,
            height: NOTATION.noteRowHeight - 4,
          });
  }
  const lyricBoxes = lyrics.syllables.map((s) => ({
    key: targetKey({ kind: "lyric", eventId: s.eventId, line: s.line }),
    x: s.x - Math.max(s.width, NOTATION.slot) / 2,
    y: s.y - system.lyricLineHeight / 2,
    width: Math.max(s.width, NOTATION.slot),
    height: system.lyricLineHeight,
  }));
  return [...measureBoxes, ...eventBoxes, ...lyricBoxes, ...chordBoxes(music, system)];
}

/** A box around each chord symbol, over its text above the first row. */
function chordBoxes(music: ScoreMusic, system: SystemLayout): ElementBox[] {
  const top = chordCenter(system.headroom) - NOTATION.chordSize / 2 - 2;
  return chordMarks(music, system).map((chord) => {
    const width = Math.max(NOTATION.slot, textWidth(chord.text, NOTATION.chordSize) + 4);
    return { key: chord.key, x: chord.x - width / 2, y: top, width, height: NOTATION.chordSize + 4 };
  });
}
