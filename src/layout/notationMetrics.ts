import { withoutElisions } from "../notation/elision";

/**
 * Sizes of the notation, in px at 96 dpi (shared by screen, print and SVG export). The layout
 * positions everything from these numbers and the renderers draw with the same ones, so nothing
 * is measured in the DOM. Proportions follow the reference score (a compact SATB choir page).
 */
export const NOTATION = {
  /** Digits, rests and continuation dots. */
  digitSize: 15,
  /** Smallest room for one written piece (a digit or a dot). */
  slot: 11,
  /** Extra air after each beat, so beats read as groups. */
  beatGap: 4,
  /** Air inside a measure, before its first and after its last piece. */
  measurePad: 5,
  /** Room for the bar line at the end of a measure. */
  barWidth: 8,
  /** Extra room for a heavy bar line (double, final, repeat). */
  heavyBarExtra: 6,
  /** Room for a repeat-start sign at the start of a measure. */
  repeatStartWidth: 12,
  /** The system bracket, then the part labels; the music starts `labelGap` after the widest. */
  bracketX: 3,
  labelX: 12,
  labelGap: 5,

  /** One part's note row: duration lines, octave dots above, the digits, dots below, arcs. */
  noteRowHeight: 32,
  /**
   * Digit centre, measured from the top of the row: room for the top duration line above
   * (`durationLineOffset`), and below for low-octave dots and arcs (`arcOffset + arcDepth`).
   */
  digitY: 16,
  digitHalfHeight: 6,
  /**
   * Duration lines: the first (longest) one this far above the digit centre, so it sits at the
   * same height in every beat; each deeper, shorter one `lineGap` closer to the digits.
   */
  durationLineOffset: 15,
  lineGap: 3,
  /** Octave dots: the first this far from the digit centre (just clear of the glyph). */
  octaveDotOffset: 8.5,
  octaveDotStep: 3.5,
  octaveDotRadius: 1.4,
  /** Ties and slurs start this far below the digit centre and dip `arcDepth` more. */
  arcOffset: 11,
  arcDepth: 4,
  accidentalSize: 9,
  /** Accidental strokes through a digit: half their width and height, and line width. */
  strokeHalfWidth: 4.5,
  strokeHalfHeight: 8,
  strokeWidth: 1.6,

  /** Space kept between neighbouring syllables. */
  lyricPad: 4,
  labelSize: 11,
  rowGap: 6,
  /** Space between every two parts, with or without lyrics, unless the page setup sets it. */
  partGap: 1,
  barHalfHeight: 11,

  /** Room above a system that has a volta bracket or a section label. */
  headroom: 21,
  /**
   * Chord symbols: their size, and the air between one and the first row's top duration line.
   * They float: no room is kept for them (see `layout/floating.ts`), and they take no width.
   */
  chordSize: 13,
  chordAir: 5,
  /** A fermata (ADR 0085): half its width and its height. It stands on the chords' line. */
  fermataHalfWidth: 7.5,
  fermataHeight: 7.5,
  /** A text bar's text ("2 bars instr."): its size, line height and the air either side of it. */
  textBarSize: 13,
  textBarLine: 16,
  textBarPad: 14,
  /** The key-change box ("5 → 3" per part): its width, the air after it, the arrow's size. */
  pivotWidth: 46,
  pivotGap: 8,
  pivotArrowSize: 11,
  /**
   * Directions (ADR 0011): a dynamic's and an expression's size, and a hairpin's half opening.
   * They float above the chords and take no room of their own.
   */
  /** A volta bracket's line stands this far above the row, its numeral's circle has this radius. */
  voltaRise: 12,
  /** A band with a section name (larger text) stands this much higher, clear of the bracket's top horn and the bar number. */
  sectionLift: 6,
  voltaRadius: 7.5,
  /** Air between the lowest stroke of a dynamic (the tail of its p or f) and the beat line under it. */
  beatLineGap: 2,
  dynamicSize: 13,
  expressionSize: 10,
  /** "rit." (ADR 0086): larger than expression text, as it changes how the music is sung. */
  ritSize: 15,
  hairpinHalf: 3.5,
  /**
   * Tuplets: extra room above a row that has one, the size of its number, and the air between
   * two of its notes.
   */
  tupletRoom: 8,
  tupletSize: 8,
  tupletGap: 2,
  /** A bracketed note or rest "(0)": the room its column takes, and how far each parenthesis stands from the digit. */
  bracketedWidth: 22,
  bracketedReach: 7.5,
} as const;

/** Section names ("Refr :", "Coda :") and an Intro / Interlude's name: one style, larger than a part label. */
export const SECTION_LABEL_SIZE = NOTATION.labelSize * 1.3;

/** Width of a syllable as the lyrics font sets it (layout units). */
export type LyricMeasure = (text: string) => number;

/** How lyrics are set: font size, line height and syllable widths, all in layout units. */
export type LyricStyle = { size: number; lineHeight: number; width: LyricMeasure };

/** The lyric size the layout uses when none is given (px at the default note size). */
export const DEFAULT_LYRIC_SIZE = 18;

/**
 * Lyrics at `size` in a font that is `widthScale` times as wide as the regular sans `textWidth`
 * estimates (an extra-condensed face is about 0.7). Lines get a little air (18 -> 20).
 */
export function lyricStyle(size: number, widthScale: number): LyricStyle {
  return {
    size,
    lineHeight: Math.round((size * 10) / 9),
    width: (text) => textWidth(withoutElisions(text), size) * widthScale,
  };
}

/** Glyph-width estimate of text in the score's sans font (narrow letters count less). */
export function textWidth(text: string, size: number): number {
  let ems = 0;
  for (const char of text) {
    if ("iljtf.,;:'’!|() ".includes(char)) ems += 0.3;
    else if ("mwMW".includes(char)) ems += 0.82;
    else if (char === char.toUpperCase() && /[A-Z]/.test(char)) ems += 0.66;
    else ems += 0.55;
  }
  return ems * size;
}
