import type { BarlineType, ScoreMusic } from "../schema/types";

import { chordText } from "../notation/chords";
import { NAVIGATION_TEXT } from "../notation/navigation";
import { targetKey } from "../cursor/target";
import { barNumberOf } from "../model/textBars";
import { bandLiftOf, bracketLiftOfBar, reachOf } from "./floating";
import { holdsTick } from "./measureSegments";
import { keyChangeAt } from "../notation/keys";
import { NOTATION, textWidth } from "./notationMetrics";
import { beatX, type SystemLayout } from "./systemLayout";

/**
 * What is written above a system: chord symbols right above the first row, volta brackets
 * (1st / 2nd ending), section labels ("CODA") and the number of the system's first measure
 * (PRD FR-046, FR-048).
 */
/**
 * A volta bracket from bar line to bar line: `x1` is the centre of the bar line before its first
 * measure (`startBar`; null at the start of a system, where `x1` is the measure's left edge) and
 * `x2` the centre of the bar line that closes its last measure (`endBar`).
 */
export type Volta = {
  number: number;
  x1: number;
  x2: number;
  startBar: BarlineType | null;
  endBar: BarlineType;
  openEnd: boolean;
  /** How far it rides up over the dynamics of the bars under it (0 when they have none). */
  lift: number;
};
/**
 * A section label ("Refr :"), starting at `x`. When it opens a system a rule runs from its end to
 * `ruleTo` (the last bar line), as in the reference scores.
 */
export type SectionLabel = { text: string; x: number; ruleTo: number | null };
/** A jump mark ("Fine", "D.C. al Fine"), right-aligned to `x`, the bar line that ends its bar. */
export type NavigationMark = { text: string; x: number };
/** A key change's "1 = F", starting at `x` (ADR 0010). */
/** "1 = F" at a key change, framed (as the reference engravings do): its text, left edge and text width. */
export type KeyChangeMark = {
  text: string;
  x: number;
  width: number;
  /** It opens the system: drawn at its left edge, just above the bracket, not in the label band. */
  atBracket: boolean;
};

/** A tempo change's "♩ = 60", starting at `x`, in the label band (ADR 0041). */
export type TempoMark = { text: string; x: number };

/** A chord symbol, centred on `x` (its column); `key` is its selection key. */
export type ChordMark = { key: string; text: string; x: number };
export type SystemMarkings = {
  voltas: Volta[];
  labels: SectionLabel[];
  navigation: NavigationMark[];
  keys: KeyChangeMark[];
  tempos: TempoMark[];
  chords: ChordMark[];
  /** How far the section labels, tempo marks and key changes ride up to clear what is written under them. */
  bandLift: number;
  /** How far chords and directions reach above the first row (they float; see `layout/floating.ts`). */
  reach: number;
  /** The first measure's number; null on the score's first system. */
  /** `x`: where the number ends (it is right-aligned there). */
  measureNumber: { text: string; x: number } | null;
};

/**
 * How far left of the music's start a system's bar number ends (px). The number is right-aligned
 * to that point, so a longer number grows leftwards and never runs into the first note.
 */
const MEASURE_NUMBER_NUDGE = 3;

export function layoutMarkings(
  music: ScoreMusic,
  system: SystemLayout,
  isLastSystem: boolean,
): SystemMarkings {
  const voltas: Volta[] = [];
  const labels: SectionLabel[] = [];
  const navigation: NavigationMark[] = [];
  const ruleEnd = system.measures.at(-1)?.barX ?? system.width;
  const keys = keyChangeMarks(music, system);
  const tempos = tempoMarks(music, system);
  system.measures.forEach((bounds, i) => {
    const measure = music.measures[bounds.measureIndex];
    // A split bar's label sits where the bar starts, not over its second part.
    if (bounds.from === 0 && measure.label.trim())
      labels.push({ text: measure.label.trim(), x: bounds.x, ruleTo: i === 0 ? ruleEndFor(bounds.x, [...keys, ...tempos], ruleEnd) : null });
    // A split bar's jump mark waits for the piece that ends the bar.
    if (measure.navigation && bounds.to === null)
      navigation.push({ text: NAVIGATION_TEXT[measure.navigation], x: bounds.barX });
    if (measure.volta === null) return;
    const open = voltas.at(-1);
    const previous = system.measures[i - 1];
    const continues =
      open && previous && music.measures[previous.measureIndex].volta === measure.volta;
    if (continues) {
      open.x2 = bounds.barX;
      open.endBar = measure.barline;
      open.lift = Math.max(open.lift, bracketLiftOfBar(measure));
      return;
    }
    voltas.push({
      number: measure.volta,
      x1: previous ? previous.barX : bounds.x,
      x2: bounds.barX,
      startBar: previous ? music.measures[previous.measureIndex].barline : null,
      endBar: measure.barline,
      openEnd: false,
      lift: bracketLiftOfBar(measure),
    });
  });
  // A bracket that runs on into the next system is left open at its end.
  const lastBounds = system.measures.at(-1);
  // A split bar goes on on the next system, and its bracket with it.
  const nextMeasure = lastBounds
    ? music.measures[lastBounds.measureIndex + (lastBounds.to === null ? 1 : 0)]
    : undefined;
  const lastVolta = voltas.at(-1);
  if (lastVolta && !isLastSystem && nextMeasure?.volta === lastVolta.number)
    lastVolta.openEnd = true;

  const bars = system.measures.map((m) => music.measures[m.measureIndex]);
  // Brackets of one system stand at one height: all ride up as far as the one that needs it most.
  const bracketLift = Math.max(0, ...voltas.map((v) => v.lift));
  for (const volta of voltas) volta.lift = bracketLift;
  const first = system.measures[0];
  const measureNumber =
    first && first.measureIndex > 0 && first.from === 0
      ? { text: String(barNumberOf(music.measures, first.measureIndex)), x: system.left - MEASURE_NUMBER_NUDGE }
      : null;
  return {
    voltas,
    labels,
    navigation,
    keys,
    tempos,
    chords: chordMarks(music, system),
    bandLift: bandLiftOf(bars, labels.length + navigation.length + tempos.length + keys.length > 0),
    reach: reachOf(bars),
    measureNumber,
  };
}

/** Section label text size; a key change after a label on the same bar starts past it. */
export const LABEL_SIZE = 10;
/** Size of the "1 = F" text. */
export const KEY_CHANGE_SIZE = LABEL_SIZE + 1;
/** Air between "1 = F" and its frame. */
export const KEY_FRAME_PAD = { x: 3, y: 4 } as const;
const LABEL_GAP = 8;

/** A section rule stops short of a key change on the same line ("1 = F" sits in the label band). */
function ruleEndFor(labelX: number, keys: readonly { x: number }[], end: number): number {
  const next = keys.map((k) => k.x).filter((x) => x > labelX && !Number.isNaN(x));
  return next.length ? Math.min(end, Math.min(...next) - 4) : end;
}

/** Size of the "♩ = 60" text: the same as "1 = F". */
export const TEMPO_MARK_SIZE = KEY_CHANGE_SIZE;

/**
 * "♩ = 60" over every bar that names a tempo, at the start of the bar, after its label and after
 * a key change's frame on the same bar. A split bar's second part has none.
 */
function tempoMarks(music: ScoreMusic, system: SystemLayout): TempoMark[] {
  return system.measures.flatMap((bounds, index) => {
    const tempo = music.measures[bounds.measureIndex].tempo;
    if (tempo == null || bounds.from !== 0) return [];
    const label = music.measures[bounds.measureIndex].label.trim();
    const afterLabel = label ? bounds.x + textWidth(`${label} :`, LABEL_SIZE) * 1.1 + LABEL_GAP : bounds.x;
    const key = keyMarkAt(music, system, index);
    const afterKey = key ? key.x + key.width + KEY_FRAME_PAD.x * 2 + LABEL_GAP : 0;
    return [{ text: `♩ = ${tempo}`, x: Math.max(afterLabel, afterKey) }];
  });
}

/**
 * "1 = F" over every key change on the system, over its box (or its bar), after any label there.
 * A change the system opens with (its first bar, or the part of a split bar it goes on with)
 * stands at the system's left edge, over the bracket, as in the reference engravings.
 */
function keyChangeMarks(music: ScoreMusic, system: SystemLayout): KeyChangeMark[] {
  return system.measures.flatMap((_, index) => keyMarkAt(music, system, index) ?? []);
}

/** The key change over the system's `index`th measure piece, or null. */
function keyMarkAt(music: ScoreMusic, system: SystemLayout, index: number): KeyChangeMark | null {
  const bounds = system.measures[index];
  const mark = bounds.keyMark;
  if (!mark) return null;
  const label = music.measures[bounds.measureIndex].label.trim();
  const opensSystem = index === 0 && keyChangeAt(music.measures[bounds.measureIndex]) === bounds.from;
  // The frame's left edge lines up with the bracket's.
  const start = opensSystem ? NOTATION.bracketX + KEY_FRAME_PAD.x : mark.x;
  const x = label ? Math.max(start, bounds.x + textWidth(`${label} :`, LABEL_SIZE) * 1.1 + LABEL_GAP) : start;
  const text = `1 = ${mark.key}`;
  // Bold runs a little wider than the plain measure.
  return { text, x, width: textWidth(text, KEY_CHANGE_SIZE) * 1.08, atBracket: opensSystem && !label };
}

/**
 * Air between a chord's text and the first row's top duration line: well past the 2px its box
 * (selection, playing highlight) reaches below the text, so the box stays clear of the line.
 */

/**
 * Where a chord's text sits: its centre line (text is set on its centre), so that the whole text
 * stays above the first row's top duration line.
 */
export const chordCenter = (headroom: number): number =>
  headroom + NOTATION.digitY - NOTATION.durationLineOffset - NOTATION.chordAir - NOTATION.chordSize / 2;

/** The chords of the system's measures, each at its column (or the measure's start, if none). */
export function chordMarks(music: ScoreMusic, system: SystemLayout): ChordMark[] {
  return system.measures.flatMap((bounds) =>
    (music.measures[bounds.measureIndex].chords ?? []).filter((chord) => holdsTick(bounds, chord.at)).map((chord) => ({
      key: targetKey({ kind: "chord", measureId: bounds.measureId, at: chord.at }),
      text: chordText(chord),
      x: beatX(bounds, chord.at),
    })),
  );
}
