/**
 * What the compiler reads: the part of a score that sounds, in a flat typed form (a port of
 * `backend/apps/playback/model.py`). The output is the `Performance` of `../playback/types`.
 */
import type { Accidental, NoteLetter, PartKind, SectionKind } from "../schema/types";

export type WrittenNote = {
  id: string;
  duration: number;
  /** Null for a rest. */
  degree: number | null;
  octave: number;
  accidental: "sharp" | "flat" | null;
  tie: boolean;
  /** Written "(0)": given up to the Coda when going there. */
  bracketed?: boolean;
};

export type Dynamic = { at: number; level: string };
/** A chord symbol in its bar: where it starts, its root, quality as written and optional slash bass. */
export type ChordMark = {
  at: number;
  root: NoteLetter;
  accidental: Accidental | null;
  quality: string;
  bass: { root: NoteLetter; accidental: Accidental | null } | null;
};
export type Hairpin = { at: number; shape: string; endMeasure: string; endAt: number };

/** What a measure is for every part: its meter, bar line, repeat marks, key and dynamics. */
export type MeasureMark = {
  id: string;
  time: string | null;
  barline: string;
  repeatStart: boolean;
  volta: number | null;
  /** A jump mark at the end of the bar (Fine, D.C. al Fine); null = none. */
  navigation: "fine" | "dc_al_fine" | "to_coda" | null;
  /** The bar is labelled "Coda": where a "To Coda" jumps to. */
  coda: boolean;
  /** The kind of section the bar is in (ADR 0080); null = a verse bar. */
  section: SectionKind | null;
  /** A text bar stands for this many bars of rest; 0 = an ordinary measure. */
  restBars: number;
  key: string | null;
  keyAt: number;
  /** The tempo from this measure on (schema 4); null = the tempo in force. */
  tempo: number | null;
  dynamics: Dynamic[];
  hairpins: Hairpin[];
  /** Chord symbols in time order: written and shown above the music, never sounded. */
  chords: ChordMark[];
};

export type PlaybackPart = {
  id: string;
  name: string;
  kind: PartKind;
  measures: WrittenNote[][];
};

export type PlaybackScore = {
  key: string;
  time: string;
  tempo: number;
  pickup: number;
  /** How many times the verse bars are sung (ADR 0080); 1 = once. */
  verses: number;
  measures: MeasureMark[];
  parts: PlaybackPart[];
};
