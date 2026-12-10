import type { ScoreMusic } from "../schema/types";

import type { PlacedSystem } from "../layout/LayoutEngine";
import { NOT_ANGKA, type NotationProfile } from "../notation/profile";
import { renderArc } from "./arcRenderer";
import { drawnBarline, drawnRepeatStart } from "../layout/barlineShapes";
import { octaveShiftOf } from "../model/lowVoices";
import { drawnIn } from "../model/rowPresence";
import { renderBarlines } from "./barlineRenderer";
import { renderTextBar } from "./textBarRenderer";
import { renderKeyBox } from "./keyMarkRenderer";
import { renderDirections } from "./directionRenderer";
import { isTextBar } from "../model/textBars";
import { renderDurationLines } from "./durationLineRenderer";
import { renderBreaths } from "./breathRenderer";
import { renderFermatas } from "./fermataRenderer";
import { renderTuplets } from "./tupletRenderer";
import { renderFrame, renderMarkings } from "./frameRenderer";
import { renderLyrics } from "./lyricsRenderer";
import type { Primitive } from "./primitives";
import { renderBlankMeasure, renderSlices } from "./sliceRenderer";

type Layer = (system: PlacedSystem, music: ScoreMusic, profile: NotationProfile) => Primitive[];

const notes: Layer = (system, music, profile) =>
  system.rows.flatMap((row) => {
    // A low voice (tenor, baritone, bass) is drawn an octave up: its dots shift, its notes do not.
    const shift = octaveShiftOf(music.parts[row.partIndex], system.lowVoicesUp);
    return row.measures.flatMap((m) => [
      ...renderSlices(row, m, music.parts[row.partIndex].measures[m.measureIndex].events, profile, shift),
      ...renderBlankMeasure(row, m, profile),
      ...renderDurationLines(row, m, profile),
      ...renderTuplets(row, m),
      ...renderBreaths(row, m),
    ]);
  });

const barlines: Layer = (system, music) =>
  system.rows.flatMap((row, index) =>
    system.measures.flatMap((bounds, i) => {
      // A part's row is blank outside the bars it plays, and where it is merged into the row
      // above or hidden (ADR 0012, 0013): no bar lines there either.
      if (!drawnIn(music, music.parts[row.partIndex], bounds.measureIndex)) return [];
      const barline = drawnBarline(music, system.measures, i);
      const start = drawnRepeatStart(music, system.measures, i);
      // A text bar spans the whole system: the bar lines around it run through the lyrics.
      const next = system.measures[i + 1];
      const bordersText = isTextBar(music.measures[bounds.measureIndex]) || (next ? isTextBar(music.measures[next.measureIndex]) : false);
      return renderBarlines(system.rows, index, bounds, barline, start, bordersText);
    }),
  );

const textBars: Layer = (system, music) => system.measures.flatMap((bounds) => renderTextBar(music, system.rows, bounds));

const keyBoxes: Layer = (system, _music, profile) => system.measures.flatMap((bounds) => renderKeyBox(system.rows, bounds, profile));

/**
 * The drawing of a system, layer by layer (PRD FR-069..FR-073). Each layer is a pure renderer;
 * add a notation element by adding a layer, not by editing the others.
 */
const LAYERS: Layer[] = [
  (system, music) => renderFrame(system, system.bracket ?? true, music.parts.filter((p) => p.visible && !p.interlude).length),
  (system) => renderMarkings(system.markings, system.headroom),
  (system) => renderFermatas(system.markings, system.headroom),
  notes,
  textBars,
  keyBoxes,
  barlines,
  (system, _music, profile) => system.arcs.map((arc) => renderArc(arc, profile)),
  (system) => renderDirections(system.directions),
  (system) => renderLyrics(system.lyrics),
];

/** Everything drawn for one system, in system coordinates. */
export function renderSystem(
  system: PlacedSystem,
  music: ScoreMusic,
  profile: NotationProfile = NOT_ANGKA,
): Primitive[] {
  return LAYERS.flatMap((layer) => layer(system, music, profile));
}
