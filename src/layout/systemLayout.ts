import type { MeasureBreak, ScoreMusic, ScorePart } from "../schema/types";

import { beamGroups, type BeamGroup, type Slice } from "../notation/rhythm";
import { beatOnsets, beatStartOf, type BarFrame } from "../notation/time";
import { gapBefore, plannedWidth, stretches, type MeasurePlan } from "./measurePlan";
import type { Pivot } from "./keyMarks";
import { holdsTick } from "./measureSegments";
import { bandLiftOf } from "./floating";
import { NOTATION, textWidth } from "./notationMetrics";
import { tupletMarks, type TupletMark } from "./tuplets";
import { playsAny } from "../model/partSpan";
import { breathXsOf } from "./breaths";
import { interludeLabel, interludeLeadWidth, startsInterlude } from "./interludeLabel";
import { takesNotes } from "../model/textBars";
import { absentOver, drawnIn, shownAt } from "../model/rowPresence";
import { groupLedThroughout, joinedLabel, joinedLabels, withOnsets, type BarPiece } from "../model/unisons";
import { lyricsHiddenAt } from "../model/sharedLyrics";
import { singsOneVerse } from "../model/sections";
import type { MoveEdit, PullOption, PushOption, SystemPlan } from "./systemBreaking";

/** A written piece with its horizontal centre (system coordinates, px). */
export type PlacedSlice = Slice & { x: number };

export type RowMeasure = {
  measureIndex: number;
  slices: PlacedSlice[];
  groups: BeamGroup[];
  /**
   * Where a measure this part has not written yet shows a rest on each beat (one x per beat);
   * empty once the part writes anything in it. Drawn only: the score stays empty.
   */
  blankBeatXs: number[];
  /** Tuplet marks ("3" over a triplet), drawn above the duration lines. */
  tuplets: TupletMark[];
  /** Breath marks (ADR 0079): the x of each, drawn above the row's notes. */
  breathXs: number[];
};

/** One part on one system. `y` is the row's top, `noteY` the digit centre (system coordinates). */
export type Row = {
  partIndex: number;
  partId: string;
  /** The part's label at the left (empty for an Intro / Interlude, whose name is written above the row). */
  label: string;
  /** The row is the score's Intro / Interlude part. */
  interlude: boolean;
  /** An Intro / Interlude's name, written in line with its notes where its bars begin (else null). */
  inlineLabel: { text: string; x: number } | null;
  /** How many parts the row stands for: more than one where merged parts share it ("SA."). */
  partCount: number;
  y: number;
  noteY: number;
  lyricLines: number;
  /** The whole row, `gap` included. */
  height: number;
  /** Space after the row's content, before the next part (only below lyrics). */
  gap: number;
  measures: RowMeasure[];
};

/** Where a measure sits on the system. */
export type MeasureBounds = {
  measureIndex: number;
  measureId: string;
  /** Where the bar begins (after the name of an Intro / Interlude that opens it). */
  x: number;
  /** Room left of `x` that holds an Intro / Interlude's name (0 for any other bar). */
  nameRoom: number;
  width: number;
  /** Centre of its closing bar line. */
  barX: number;
  /** Centre x of each of its columns, by ticks from the measure's start (where chords sit). */
  centers: ReadonlyMap<number, number>;
  /** The bar's meter, length and phase: where its beats are. */
  frame: BarFrame;
  /**
   * The narrowest it may be dragged to: its compact width (its notes, without syllable room). The
   * first part of a split bar keeps the width it is drawn at: it has no bar line to drag.
   */
  minWidth: number;
  /** The width it asks for when systems are broken (natural plus its drag, at least compact). */
  plannedWidth: number;
  /** The part of the bar on this system (ticks; `to` null = to its end, see `MeasurePlan`). */
  from: number;
  to: number | null;
  /** The key change written in it (ADR 0010, 0017), with where its box is drawn, if shown. */
  keyMark: PlacedKeyMark | null;
  /** The box of the change the next line opens with, drawn at this part's end instead (ADR 0017). */
  closingKeyBox: KeyBox | null;
};

/**
 * Centre x of the beat that tick `at` falls in: chords stand over beats, so one stored off the
 * beat (written before chords snapped to beats) is drawn over its beat too.
 */
export const beatX = (bounds: Pick<MeasureBounds, "centers" | "frame" | "x">, at: number): number =>
  bounds.centers.get(beatStartOf(bounds.frame, at)) ?? bounds.centers.get(at) ?? bounds.x;

/**
 * A key change on the system: the new key, where its "1 =" starts, and its box ("5 → 3" per
 * part; left edge and width), if drawn.
 */
export type PlacedKeyMark = { key: string; text: string; x: number; box: KeyBox | null };

/** A key change box: its left edge and width, and each part's pivot ("5 → 3") by part index. */
export type KeyBox = { x: number; width: number; pivots: (Pivot | null)[] };

/**
 * Where a measure's key change goes. One that opens this part of the bar (at the bar's start, or
 * where a split bar goes on, ADR 0017) has its box in the lead, after any repeat-start sign. One
 * partway through it writes only "1 =" over the beat it takes over at: there is no room for a
 * box between notes.
 */
function placeKeyMark(music: ScoreMusic, m: MeasurePlan, x: number, centers: ReadonlyMap<number, number>): PlacedKeyMark | null {
  if (!m.keyMark) return null;
  const { key, text, pivots, at, boxAbove } = m.keyMark;
  if (at !== m.from) return { key, text, x: (centers.get(at) ?? x) - NOTATION.slot / 2, box: null };
  if (boxAbove && at > 0) return { key, text, x, box: null };
  const sign = m.from === 0 && music.measures[m.measureIndex].repeat_start ? NOTATION.repeatStartWidth : 0;
  const box = pivots && { x: x + sign + NOTATION.measurePad / 2, width: NOTATION.pivotWidth, pivots };
  return { key, text, x: box?.x ?? x, box };
}

/** The box at the end of a part of a bar whose next part opens with the change (`boxAbove`), in its tail. */
function placeClosingKeyBox(m: MeasurePlan, right: number): KeyBox | null {
  const pivots = m.closingKeyMark?.pivots;
  if (!pivots) return null;
  return { x: right - NOTATION.measurePad / 2 - NOTATION.pivotWidth, width: NOTATION.pivotWidth, pivots };
}

/** A line break a move sets or clears, by measure id. */
export type MovedBreak = { measureId: string; breakAfter: MeasureBreak | null };

/**
 * A move of music between systems, by measure id: the bar it splits (or joins, `splitAt` null),
 * the line breaks it moves, and how many beats move (null = the whole bar or what is left of it).
 */
export type SystemMove = { measureId: string; beats: number | null; splitAt: number | null; breaks: MovedBreak[] };

export type PullNext = SystemMove & Pick<PullOption, "room" | "reach">;
export type PushIn = SystemMove & Pick<PushOption, "width" | "narrowFirst">;

function moveOf(music: ScoreMusic, { measureIndex, beats, splitAt, breaks }: MoveEdit): SystemMove {
  return {
    measureId: music.measures[measureIndex].id,
    beats,
    splitAt,
    breaks: breaks.map((b) => ({ measureId: music.measures[b.measureIndex].id, breakAfter: b.breakAfter })),
  };
}

const pullOf = (music: ScoreMusic, option: PullOption): PullNext => ({ ...moveOf(music, option), room: option.room, reach: option.reach });
const pushOf = (music: ScoreMusic, option: PushOption): PushIn => ({ ...moveOf(music, option), width: option.width, narrowFirst: option.narrowFirst });

export type SystemLayout = {
  width: number;
  /** True when the measures are stretched to fill the width (its last bar line is at the margin). */
  justified: boolean;
  /** The score's last system: its last bar line is the final one. */
  final: boolean;
  /** Ways to bring the next system's first beats up by narrowing this one (fewest beats first). */
  pullNext: PullNext[];
  /** Ways to move the previous system's last beats down to start this one (fewest beats first). */
  pushIn: PushIn[];
  /** Where the music starts: right of the bracket and the part labels. */
  left: number;
  /** Height of one lyric line under a part. */
  lyricLineHeight: number;
  height: number;
  /** Room above the first row (volta brackets and section labels). */
  headroom: number;
  rows: Row[];
  measures: MeasureBounds[];
};

/**
 * Which parts get a row on this system: visible parts with notes here. A part with no notes
 * anywhere still shows (so it can be written in); a system where nothing sounds shows every
 * visible part. Like the reference score, a part that joins later (Diskant) is left out before.
 * A part merged into the row above (ADR 0012) or hidden (ADR 0013) in every bar of the system has
 * no row; on a system that mixes such bars with others it keeps its row, blank in those bars.
 */
function rowParts(
  music: ScoreMusic,
  plan: SystemPlan,
  partsWithMusic: ReadonlySet<number>,
): number[] {
  const indices = plan.measures.map((m) => m.measureIndex);
  const pieces = piecesOf(music, plan);
  const absentThroughout = (partId: string) => pieces.every((p) => absentOver(p.measure, partId, p.from, p.to));
  // A part with a span has no row on a system it does not reach.
  const visible = music.parts.flatMap((p, i) =>
    p.visible && playsAny(music, p, indices) && !absentThroughout(p.id) ? [i] : [],
  );
  const sounding = visible.filter(
    (i) =>
      !partsWithMusic.has(i) ||
      plan.measures.some((m) => music.parts[i].measures[m.measureIndex].events.length > 0),
  );
  if (sounding.length > 0) return sounding;
  return visible.length > 0 ? visible : [0];
}

/** The pieces of bars on a system (a bar split across systems has a piece on each). */
const piecesOf = (music: ScoreMusic, plan: SystemPlan): BarPiece[] =>
  plan.measures.map((m) => ({ measure: music.measures[m.measureIndex], from: m.from, to: m.to }));

/**
 * The parts a row stands for: the merged group the part leads in every bar of the system (then
 * the others have no row here), or the part alone.
 */
const rowGroup = (music: ScoreMusic, part: ScorePart, plan: SystemPlan): string[] =>
  groupLedThroughout(piecesOf(music, plan), part.id) ?? [part.id];

/** Where an Intro / Interlude's name goes on this system: before the first note of the bar its run starts at. */
function inlineLabelOf(music: ScoreMusic, part: ScorePart, bars: readonly MeasureBounds[]): Row["inlineLabel"] {
  const start = bars.find((b) => b.from === 0 && startsInterlude(music, part, b.measureIndex));
  return start ? { text: interludeLabel(music, part, start.measureIndex), x: start.x - start.nameRoom } : null;
}

/** A row's label: the part's abbreviation, or the merged parts' joined ("SA."). */
function rowLabel(music: ScoreMusic, part: ScorePart, group: readonly string[]): string {
  if (part.interlude) return "";
  if (group.length < 2) return part.abbreviation;
  return joinedLabel(group.flatMap((id) => music.parts.find((p) => p.id === id) ?? []));
}

/**
 * Verse lines that have a drawn syllable on this system (empty verse slots take no room, nor do
 * lyrics shared with a part below, ADR 0014).
 */
function lyricLinesOf(music: ScoreMusic, partIndex: number, plan: SystemPlan): number {
  const part = music.parts[partIndex];
  let lines = 0;
  for (const m of plan.measures)
    for (const { onset, event } of withOnsets(part.measures[m.measureIndex].events))
      if (event.type === "note" && !lyricsHiddenAt(music.measures[m.measureIndex], part.id, onset))
        event.lyrics.forEach((lyric, line) => {
          // A bar in a section sings one verse (ADR 0080).
          if (line > 0 && singsOneVerse(music, m.measureIndex)) return;
          if (lyric && lyric.text.trim() !== "") lines = Math.max(lines, line + 1);
        });
  return lines;
}

/**
 * Where the music starts on every system: just right of the widest part label ("S.", "Disk."),
 * so there is no fixed empty column between the bracket and the first notes. Labels are bold,
 * hence the 10% on the width estimate.
 */
export function musicLeft(music: ScoreMusic): number {
  const widest = Math.max(
    0,
    ...[...music.parts.filter((p) => p.visible && !p.interlude).map((p) => p.abbreviation), ...joinedLabels(music)].map(
      (label) => textWidth(label, NOTATION.labelSize) * 1.1,
    ),
  );
  return Math.ceil(NOTATION.labelX + widest + NOTATION.labelGap);
}

/**
 * How a measure is drawn at its width: wider than natural, each stretching column gets
 * `extraPerColumn`; narrower (a bar line dragged in), every column keeps only `keep` (0..1) of the
 * room its syllables added beyond one slot, so the notes stay evenly apart.
 */
type Fit = { extraPerColumn: number; keep: number };

/** Centre x of every column of a measure, and the measure's right edge. */
function placeColumns(plan: MeasurePlan, x: number, fit: Fit) {
  const centers = new Map<number, number>();
  let cursor = x + plan.lead;
  plan.columns.forEach((column, i) => {
    cursor += gapBefore(column, plan.columns[i - 1]) + column.padBefore * fit.keep;
    const width =
      NOTATION.slot +
      (column.minWidth - NOTATION.slot) * fit.keep +
      (stretches(column) ? fit.extraPerColumn : 0);
    centers.set(column.onset, cursor + width / 2);
    cursor += width + column.padAfter * fit.keep;
  });
  const barRoom = plan.tail - NOTATION.measurePad;
  return { centers, barX: cursor + NOTATION.measurePad + barRoom / 2, right: cursor + plan.tail };
}

/** Whether the part has a tuplet in any of the system's measures. */
const hasTuplets = (part: ScorePart, placed: readonly { plan: MeasurePlan }[]): boolean =>
  placed.some(({ plan }) => part.measures[plan.measureIndex].events.some((e) => e.tuplet));

/**
 * Room a system needs above it: one band for volta brackets, one for section labels, key changes
 * and tempo marks, and what those rise to clear chords and directions under them. Chords and
 * directions themselves take none.
 */
export function headroomOf(music: ScoreMusic, plan: SystemPlan): number {
  const measures = plan.measures.map((m) => music.measures[m.measureIndex]);
  const labelled =
    measures.some((m) => m.label.trim() !== "" || m.navigation || m.segno || m.coda || m.tempo != null) ||
    plan.measures.some((m) => m.keyMark);
  const bands = Number(measures.some((m) => m.volta !== null)) + Number(labelled);
  // Chords and directions float and keep no room; the bands rise over what is under them.
  const named = measures.some((m) => m.label.trim() !== "");
  return bands * NOTATION.headroom + (named ? NOTATION.sectionLift : 0) + bandLiftOf(measures, labelled);
}

const stretchingColumns = (m: MeasurePlan) => m.columns.filter(stretches).length;

/** Natural plus its dragged width; a measure that cannot stretch never grows past natural. */
const wantedWidth = (m: MeasurePlan) =>
  m.naturalWidth + (stretchingColumns(m) > 0 ? m.adjust : Math.min(0, m.adjust));

/** How a measure of `width` is drawn (see `Fit`). */
function fitOf(m: MeasurePlan, width: number): Fit {
  if (width >= m.naturalWidth) {
    const own = stretchingColumns(m);
    return { extraPerColumn: own > 0 ? (width - m.naturalWidth) / own : 0, keep: 1 };
  }
  const give = m.naturalWidth - m.compactWidth;
  return { extraPerColumn: 0, keep: give > 0 ? Math.max(0, (width - m.compactWidth) / give) : 1 };
}

/**
 * How every measure is drawn: at natural plus its dragged width, plus, when the system is
 * stretched to fill, an equal share of the spare width per stretching column (`stretch`). A
 * measure is never narrower than compact; when a drag would make it so, it stays compact and the
 * others make up the difference, so the system keeps its width.
 */
function measureFits(plan: SystemPlan, available: number): { fits: Map<number, Fit>; stretch: number } {
  const compact = new Set<number>();
  for (;;) {
    const free = plan.measures.filter((m) => !compact.has(m.measureIndex));
    const used = plan.measures.reduce(
      (sum, m) => sum + (compact.has(m.measureIndex) ? m.compactWidth : wantedWidth(m)),
      0,
    );
    const columns = free.reduce((sum, m) => sum + stretchingColumns(m), 0);
    const stretch = plan.justify && columns > 0 && used < available ? (available - used) / columns : 0;
    const widthOf = (m: MeasurePlan) =>
      compact.has(m.measureIndex) ? m.compactWidth : wantedWidth(m) + stretch * stretchingColumns(m);
    const squeezed = free.filter((m) => widthOf(m) < m.compactWidth);
    if (!squeezed.length) {
      const fits = new Map(plan.measures.map((m) => [m.measureIndex, fitOf(m, widthOf(m))]));
      return { fits, stretch };
    }
    for (const m of squeezed) compact.add(m.measureIndex);
  }
}

/** Lay out one system: its rows (parts) and the x of every written piece (FR-058, FR-060). */
export function layoutSystem(
  music: ScoreMusic,
  plan: SystemPlan,
  width: number,
  partsWithMusic: ReadonlySet<number>,
  left: number,
  lyricLineHeight: number,
  /** Room above the first row; at least what this system's brackets and labels need. */
  headroom: number = headroomOf(music, plan),
  /** Space between every two parts, in px at the base note size. */
  partSpacing: number = NOTATION.partGap,
): SystemLayout {
  // An Intro / Interlude's name opens the system at the part labels' edge (where "S." starts), so
  // its first bar starts that much further left, and the line has that much more room.
  const first = plan.measures[0];
  const named = first !== undefined && first.from === 0 && interludeLeadWidth(music, first.measureIndex) > 0;
  const shift = named ? left - NOTATION.labelX : 0;
  const { fits, stretch } = measureFits(plan, width - left + shift);
  const justified = stretch > 0;

  let x: number = left - shift;
  const placed = plan.measures.map((m) => {
    const columns = placeColumns(m, x, fits.get(m.measureIndex) ?? { extraPerColumn: 0, keep: 1 });
    // An Intro / Interlude's name stands in the room ahead of its first bar, outside the bar: the
    // bar (its box, selection and key mark) starts after it.
    const nameRoom = m.from === 0 ? interludeLeadWidth(music, m.measureIndex) : 0;
    const barLeft = x + nameRoom;
    const width = columns.right - barLeft;
    const goesOn = m.to !== null;
    const bounds: MeasureBounds = {
      measureIndex: m.measureIndex,
      measureId: music.measures[m.measureIndex].id,
      x: barLeft,
      nameRoom,
      width,
      barX: columns.barX,
      centers: columns.centers,
      frame: m.frame,
      minWidth: goesOn ? width : m.compactWidth,
      plannedWidth: goesOn ? width : plannedWidth(m),
      from: m.from,
      to: m.to,
      keyMark: placeKeyMark(music, m, barLeft, columns.centers),
      closingKeyBox: placeClosingKeyBox(m, columns.right),
    };
    x = columns.right;
    return { plan: m, columns, bounds };
  });

  let y: number = headroom;
  const rows = rowParts(music, plan, partsWithMusic).map((partIndex): Row => {
    const part = music.parts[partIndex];
    const lyricLines = lyricLinesOf(music, partIndex, plan);
    // Parts keep a small gap; under lyrics a larger one keeps the next part's duration lines
    // off them. Without lyrics the parts sit close, as in the reference score.
    const gap = partSpacing + (lyricLines > 0 ? NOTATION.rowGap : 0);
    // A row with a tuplet takes a little more room above, for its mark over the duration lines.
    y += hasTuplets(part, placed) ? NOTATION.tupletRoom : 0;
    const height = NOTATION.noteRowHeight + lyricLines * lyricLineHeight + gap;
    const group = rowGroup(music, part, plan);
    const row: Row = {
      partIndex,
      partId: part.id,
      label: rowLabel(music, part, group),
      interlude: part.interlude === true,
      inlineLabel: inlineLabelOf(music, part, placed.map((p) => p.bounds)),
      partCount: group.length,
      y,
      noteY: y + NOTATION.digitY,
      lyricLines,
      height,
      gap,
      measures: placed.map(({ plan: m, columns }) => {
        // Notes it sings in the row of a part above it (ADR 0012) are drawn there, not here; where
        // it is hidden (ADR 0013) nothing shows, not even its written rests.
        const measure = music.measures[m.measureIndex];
        const drawn = drawnIn(music, part, m.measureIndex);
        const slices = m.slices[partIndex]
          .filter((s) => drawn && shownAt(measure, part.id, s.onset))
          .map((s) => ({ ...s, x: columns.centers.get(s.onset) ?? 0 }));
        const events = part.measures[m.measureIndex].events;
        // Rests mark a measure the part has not written yet, never one outside the bars it plays
        // or one where it sings another part's notes (ADR 0012).
        const blankBeatXs =
          events.length > 0 || !takesNotes(music, part, m.measureIndex) || !drawnIn(music, part, m.measureIndex)
            ? []
            : beatOnsets(m.frame)
                .filter((onset) => holdsTick(m, onset) && shownAt(measure, part.id, onset))
                .map((onset) => columns.centers.get(onset) ?? 0);
        return {
          measureIndex: m.measureIndex,
          slices,
          groups: beamGroups(slices, events),
          blankBeatXs,
          tuplets: tupletMarks(slices, events),
          breathXs: drawn ? breathXsOf(measure, m, columns) : [],
        };
      }),
    };
    y += height;
    return row;
  });

  return {
    width,
    justified,
    final: plan.final,
    pullNext: plan.pullNext.map((option) => pullOf(music, option)),
    pushIn: plan.pushIn.map((option) => pushOf(music, option)),
    left,
    lyricLineHeight,
    height: y,
    headroom,
    rows,
    measures: placed.map((p) => p.bounds),
  };
}
