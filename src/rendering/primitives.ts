/**
 * What the renderers produce: plain drawing instructions in system coordinates (px). They know
 * nothing about React or the DOM, so the same output feeds the screen SVG, the print sheet and the
 * SVG export. `role` names what a shape means (tests and the export find shapes by it); `owner`
 * is the id of the score element it draws (event, measure, slur), so every drawn element can be
 * traced back to the score. `tone` and `font` are resolved by whoever draws the primitive.
 */
export type Tone = "ink" | "rule";
/** `volta`: the ending numerals (I, II), always Times New Roman as in the reference scores. */
export type FontRole = "notes" | "text" | "lyrics" | "volta";

export type Role =
  | "digit"
  | "rest"
  | "continuation"
  | "accidental"
  | "octave-dot"
  | "duration-line"
  | "barline"
  | "repeat-dot"
  | "tie"
  | "slur"
  | "lyric"
  /** The "1." that opens a lyric line at the start of a system. */
  | "verse-number"
  /** A breath mark: the comma above the line between two notes. */
  | "breath"
  /** A fermata: the arch and dot over a held note. */
  | "fermata"
  /** A parenthesis around a bracketed note or rest: "(0)". */
  | "paren"
  | "chord"
  | "tuplet"
  | "hyphen"
  | "extender"
  | "elision"
  | "part-label"
  | "bracket"
  | "volta"
  | "volta-number"
  | "section-label"
  /** A jump mark ("Fine", "D.S. al Coda") at the end of a bar. */
  | "navigation"
  /** The Segno and Coda signs over the start of a bar. */
  | "segno"
  | "coda"
  | "measure-number"
  /** The text of a text bar ("2 bars instr."). */
  | "text-bar"
  /** A key change: "1 = F" above its bar, and the box of "5 → 3" per part (ADR 0010). */
  | "key-change"
  | "key-change-frame"
  /** A tempo change: "♩ = 60" above its bar (ADR 0041). */
  | "tempo-mark"
  | "key-box"
  | "key-arrow"
  /** Directions above the system (ADR 0011). */
  | "dynamic"
  | "expression"
  | "hairpin"
  | "ritardando"
  /** Title, subtitle, info, credits, header and footer text (only the SVG export draws these). */
  | "page-text";

type Base = { role: Role; owner?: string; tone: Tone };

export type TextPrimitive = Base & {
  kind: "text";
  x: number;
  y: number;
  text: string;
  size: number;
  anchor: "start" | "middle" | "end";
  font: FontRole;
  bold?: boolean;
  italic?: boolean;
};

export type LinePrimitive = Base & {
  kind: "line";
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
};

export type CirclePrimitive = Base & {
  kind: "circle";
  cx: number;
  cy: number;
  r: number;
};

/** A stroked outline, or (`filled`) a solid shape in its tone with no outline. */
export type PathPrimitive = Base & {
  kind: "path";
  d: string;
  width: number;
  filled?: boolean;
};

export type Primitive =
  | TextPrimitive
  | LinePrimitive
  | CirclePrimitive
  | PathPrimitive;
