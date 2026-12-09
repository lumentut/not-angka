import type { Lyric, ScoreMusic } from "../schema/types";

import { lyricsHiddenAt } from "../model/sharedLyrics";
import { sliceMeasure, type Slice } from "../notation/rhythm";
import { beatOnsets, groupOf, type BarFrame } from "../notation/time";
import { syllableShift } from "./lyricAlign";
import type { KeyMark } from "./keyMarks";
import { joinedWords } from "./lyricWords";
import { NOTATION, textWidth, type LyricMeasure } from "./notationMetrics";
import { tupletOnsets } from "./tuplets";
import { spaceTuplets } from "./tupletSpacing";

/**
 * Horizontal plan of one measure, shared by all parts so they line up (PRD FR-059, FR-060).
 * Every moment at which some visible part writes a piece gets a column; parts that write
 * nothing at that moment simply leave it empty. A column is as wide as a piece, or as the widest
 * syllable sung at that moment.
 */
export type Column = {
  onset: number;
  beat: number;
  minWidth: number;
  /** A syllable here is one word with the next sung syllable (keep the two columns tight). */
  joinsNext: boolean;
  /** Inside a word sung across notes, after its first column: kept tight to the column before. */
  joinedFromPrevious: boolean;
  /** Air before / after the column around a word sung across notes that starts / ends here. */
  padBefore: number;
  padAfter: number;
  /** A tuplet's note after its first: no beat gap before it, so the tuplet stays evenly spaced. */
  inTuplet?: boolean;
};

export type MeasurePlan = {
  measureIndex: number;
  /** The bar's meter, length and phase (a pickup bar starts late, see `framesOf`). */
  frame: BarFrame;
  /** The written pieces of each part (by part index; hidden parts have none). */
  slices: Slice[][];
  columns: Column[];
  /** Room before the first column (repeat-start sign and padding). */
  lead: number;
  /** Room after the last column (padding and the bar line). */
  tail: number;
  /** The narrowest the measure can be without crowding its notes and syllables. */
  naturalWidth: number;
  /**
   * The narrowest a dragged bar line may squeeze it to: one slot per column and the beat gaps.
   * Only the room its syllables add is given up, so syllables may then touch or overlap.
   */
  compactWidth: number;
  /** Width its bar line was dragged by (`width_adjust`). */
  adjust: number;
  /**
   * The part of the bar it plans, in ticks from the bar's start: all of it (`from` 0, `to` null)
   * unless the bar is split across two systems (see `measureSegments`).
   */
  from: number;
  /** Where it stops: null = the bar's end (with its bar line); a tick = it goes on on the next system. */
  to: number | null;
  /** The key change written in its part of the bar, if any (ADR 0010; partway through it, ADR 0017). */
  keyMark: KeyMark | null;
  /**
   * The key change the next part of a split bar opens with, when its box is drawn at the end of
   * this part instead (`KeyMark.boxAbove`, ADR 0017); null otherwise.
   */
  closingKeyMark?: KeyMark | null;
};

/**
 * The width a measure asks for on its system: natural, plus what its bar line was dragged by, but
 * never narrower than compact (the layout never draws it narrower, so the line cannot overrun).
 */
export const plannedWidth = (
  plan: Pick<MeasurePlan, "naturalWidth" | "compactWidth" | "adjust">,
): number => Math.max(plan.compactWidth, plan.naturalWidth + plan.adjust);

const HYPHEN_ROOM = 5;

/** Room for a syllable that stands alone: its width, air before the next, its hyphen. */
const syllableRoom = (l: Lyric, lyricWidth: LyricMeasure) =>
  lyricWidth(l.text) + NOTATION.lyricPad + (l.hyphen ? HYPHEN_ROOM : 0);

/** A word sung across notes in one part: its first and last note. */
type Word = { from: number; to: number; hyphenAfter: boolean };

/** Extra air a column keeps on each side for syllables aligned off its centre. */
type Lean = { before: number; after: number };

/** Record that the column at `onset` needs at least `lean`. */
function addLean(leans: Map<number, Lean>, onset: number, lean: Lean) {
  const current = leans.get(onset) ?? { before: 0, after: 0 };
  leans.set(onset, {
    before: Math.max(current.before, lean.before),
    after: Math.max(current.after, lean.after),
  });
}


/**
 * One part's syllables in this measure: the room each head piece needs for its syllables (by
 * onset), and the words sung across notes. A syllable inside such a word needs only its own
 * width, so the notes of the word sit as close as their syllables (each note stays centred over
 * its own syllable); the air around the word goes outside it (see `fitWords`).
 */
function partLyrics(
  heads: readonly { onset: number; lyrics: readonly (Lyric | null)[] }[],
  measureIndex: number,
  lyricWidth: LyricMeasure,
): { room: Map<number, number>; leans: Map<number, Lean>; words: Word[] } {
  const room = new Map<number, number>();
  const leans = new Map<number, Lean>();
  const words: Word[] = [];
  const grow = (onset: number, width: number) =>
    room.set(onset, Math.max(room.get(onset) ?? 0, width));

  const lines = Math.max(0, ...heads.map((h) => h.lyrics.length));
  for (let line = 0; line < lines; line++) {
    const sung = heads.map((h) => ({ lyric: h.lyrics[line] ?? null, measureIndex }));
    const inWord = new Set<number>();
    for (const word of joinedWords(sung)) {
      word.forEach((i) => {
        inWord.add(i);
        grow(heads[i].onset, lyricWidth(sung[i].lyric!.text));
      });
      const last = word[word.length - 1];
      words.push({ from: heads[word[0]].onset, to: heads[last].onset, hyphenAfter: sung[last].lyric!.hyphen });
    }
    sung.forEach(({ lyric }, i) => {
      if (!lyric || inWord.has(i)) return;
      grow(heads[i].onset, syllableRoom(lyric, lyricWidth));
      // Centred off its note by `shift`, it keeps that much more air on the side it leans to,
      // so it clears its neighbour as a centred one would.
      const shift = syllableShift(lyric, lyricWidth(lyric.text));
      if (shift !== 0) addLean(leans, heads[i].onset, { before: -shift, after: shift });
    });
  }
  return { room, leans, words };
}

/**
 * Keep each word's notes together (no stretching and no beat gap between them) and put the air
 * a lone syllable keeps on both sides around the whole word instead.
 */
function fitWords(columns: Column[], words: readonly Word[]) {
  const index = (onset: number) => columns.findIndex((c) => c.onset === onset);
  for (const word of words) {
    const first = index(word.from);
    const last = index(word.to);
    columns[first].joinsNext = true;
    for (let k = first + 1; k <= last; k++) columns[k].joinedFromPrevious = true;
    const air = NOTATION.lyricPad / 2;
    columns[first].padBefore = Math.max(columns[first].padBefore, air);
    columns[last].padAfter = Math.max(
      columns[last].padAfter,
      air + (word.hyphenAfter ? HYPHEN_ROOM : 0),
    );
  }
}

/** Give each column the air its aligned syllables lean into (see `partLyrics`). */
function fitLeans(columns: Column[], leans: ReadonlyMap<number, Lean>) {
  for (const column of columns) {
    const lean = leans.get(column.onset);
    if (!lean) continue;
    column.padBefore = Math.max(column.padBefore, lean.before);
    column.padAfter = Math.max(column.padAfter, lean.after);
  }
}

/** How a beat's columns are spaced evenly: their width, and air before and after the beat. */
type EvenBeat = { width: number; before: number; after: number };

/**
 * The narrowest equal width for `beat`'s columns: the plain note spacing, widened only so that
 * neighbouring syllables of the beat stay apart. A syllable sung over several notes ("Tu" over
 * "3 2 3 5") spreads over them; if the first or last syllable still reaches past the beat, the
 * beat gets that much air on that side instead of wider gaps between its notes.
 */
function evenBeat(beat: readonly Column[]): EvenBeat {
  const n = beat.length;
  const sung = beat.flatMap((c, i) => (c.minWidth > NOTATION.slot ? [i] : []));
  let width: number = NOTATION.slot;
  sung.forEach((i, k) => {
    const next = sung[k + 1];
    if (next !== undefined) width = Math.max(width, (beat[i].minWidth + beat[next].minWidth) / 2 / (next - i));
  });
  const reach = (index: number, columns: number) => Math.max(0, beat[index].minWidth / 2 - (columns + 0.5) * width);
  const first = sung[0];
  const last = sung.at(-1);
  return {
    width,
    before: first === undefined ? 0 : reach(first, first),
    after: last === undefined ? 0 : reach(last, n - 1 - last),
  };
}

/**
 * Space the notes of a beat evenly and closely ("3 2 3 5" under one syllable): every column of
 * the beat gets the same width. Beats with a word sung across notes keep their own spacing.
 */
function evenBeats(columns: Column[]) {
  const beats = Map.groupBy(columns, (c) => c.beat);
  for (const beat of beats.values()) {
    const fitted = beat.some((c) => c.joinsNext || c.joinedFromPrevious || c.padBefore || c.padAfter);
    if (beat.length < 2 || fitted) continue;
    const { width, before, after } = evenBeat(beat);
    for (const c of beat) c.minWidth = width;
    beat[0].padBefore = before;
    beat[beat.length - 1].padAfter = after;
  }
}

/** Space the tuplets of every part evenly (see `spaceTuplets`). */
function fitTuplets(columns: Column[], music: ScoreMusic, measureIndex: number, slices: readonly Slice[][]): Column[] {
  const tuplets = slices.flatMap((partSlices, partIndex) =>
    tupletOnsets(partSlices, music.parts[partIndex].measures[measureIndex].events),
  );
  if (tuplets.length === 0) return columns;
  const occupied = new Set([
    ...slices.flat().map((s) => s.onset),
    ...(music.measures[measureIndex].chords ?? []).map((c) => c.at),
  ]);
  return spaceTuplets(columns, tuplets, occupied);
}

function columnsOf(
  music: ScoreMusic,
  measureIndex: number,
  frame: BarFrame,
  slices: Slice[][],
  lyricWidth: LyricMeasure,
): Column[] {
  const byOnset = new Map<number, Column>();
  const add = (onset: number, beat: number, width: number) => {
    const column = byOnset.get(onset);
    if (column) column.minWidth = Math.max(column.minWidth, width);
    else
      byOnset.set(onset, {
        onset,
        beat,
        minWidth: Math.max(NOTATION.slot, width),
        joinsNext: false,
        joinedFromPrevious: false,
        padBefore: 0,
        padAfter: 0,
      });
  };
  // Every beat keeps at least its first column, so an empty measure still shows its length (a
  // pickup bar only its own beats). Chords float over these beat columns and take no room: they
  // never move the notes.
  const beatOf = (onset: number) => groupOf(frame, onset);
  for (const onset of beatOnsets(frame)) add(onset, beatOf(onset), 0);
  const words: Word[] = [];
  const leans = new Map<number, Lean>();
  slices.forEach((partSlices, partIndex) => {
    const events = music.parts[partIndex].measures[measureIndex].events;
    const heads = partSlices.flatMap((s) => {
      const event = events[s.eventIndex];
      // Lyrics shared with a part below take room there only (ADR 0014).
      const hidden = lyricsHiddenAt(music.measures[measureIndex], music.parts[partIndex].id, s.onset);
      return s.head && event.type === "note" && !hidden ? [{ onset: s.onset, lyrics: event.lyrics }] : [];
    });
    const sung = partLyrics(heads, measureIndex, lyricWidth);
    for (const s of partSlices) {
      const bracketed = s.head && events[s.eventIndex].bracketed === true;
      add(s.onset, s.beat, Math.max(sung.room.get(s.onset) ?? 0, bracketed ? NOTATION.bracketedWidth : 0));
    }
    words.push(...sung.words);
    for (const [onset, lean] of sung.leans) addLean(leans, onset, lean);
  });
  const columns = [...byOnset.values()].sort((a, b) => a.onset - b.onset);
  fitWords(columns, words);
  fitLeans(columns, leans);
  evenBeats(columns);
  return fitTuplets(columns, music, measureIndex, slices);
}

/** The beat gap before a column: none inside a word sung across notes or a tuplet, or within a beat. */
export const gapBefore = (column: Column, previous: Column | undefined): number =>
  previous && column.beat !== previous.beat && !column.joinedFromPrevious && !column.inTuplet ? NOTATION.beatGap : 0;

/** Columns that take extra room when a system is stretched: not the notes of a joined word. */
export const stretches = (column: Column): boolean =>
  !column.joinsNext && !column.joinedFromPrevious;

const HEAVY_BARLINES = new Set(["double", "final", "repeat_end"]);

import { interludeLeadWidth } from "./interludeLabel";

export function planMeasure(
  music: ScoreMusic,
  measureIndex: number,
  frame: BarFrame,
  lyricWidth: LyricMeasure,
  keyMark: KeyMark | null = null,
): MeasurePlan {
  const measure = music.measures[measureIndex];
  const slices = music.parts.map((part) =>
    part.visible ? sliceMeasure(part.measures[measureIndex].events, frame.meter, frame.phase) : [],
  );
  // A text bar writes no notes: it has no columns, only room for its text.
  const columns = measure.text_bar ? [] : columnsOf(music, measureIndex, frame, slices, lyricWidth);
  const lead =
    NOTATION.measurePad +
    (measure.repeat_start ? NOTATION.repeatStartWidth : 0) +
    (keyMark?.pivots && keyMark.at === 0 ? NOTATION.pivotWidth + NOTATION.pivotGap : 0) +
    interludeLeadWidth(music, measureIndex);
  const tail =
    NOTATION.measurePad +
    NOTATION.barWidth +
    (HEAVY_BARLINES.has(measure.barline) ? NOTATION.heavyBarExtra : 0);
  const adjust = measure.width_adjust ?? 0;
  const text = measure.text_bar ? textBarWidth(measure.text_bar.text) : 0;
  const { naturalWidth, compactWidth } = widthsOf(lead, tail, columns);
  return {
    measureIndex,
    frame,
    slices,
    columns,
    lead,
    tail,
    naturalWidth: naturalWidth + text,
    compactWidth: compactWidth + text,
    adjust,
    from: 0,
    to: null,
    keyMark,
  };
}

/** The room a text bar's text takes: its widest line and air either side. */
export function textBarWidth(text: string): number {
  const widest = Math.max(0, ...text.split("\n").map((line) => textWidth(line, NOTATION.textBarSize)));
  return widest + 2 * NOTATION.textBarPad;
}

/** The natural and compact widths of columns between a lead and a tail. */
export function widthsOf(
  lead: number,
  tail: number,
  columns: readonly Column[],
): Pick<MeasurePlan, "naturalWidth" | "compactWidth"> {
  const gaps = columns.reduce((sum, c, i) => sum + gapBefore(c, columns[i - 1]), 0);
  return {
    naturalWidth: lead + tail + gaps + columns.reduce((sum, c) => sum + c.padBefore + c.minWidth + c.padAfter, 0),
    compactWidth: lead + tail + gaps + columns.length * NOTATION.slot,
  };
}
