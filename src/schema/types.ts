import type { KeyMode } from "../notation/keys";
import type { PageElement } from "./elements";

/**
 * Mirrors backend/apps/scores (score content schema version 2, see apps/scores/schema.py).
 * Time is integer ticks (TICKS_PER_QUARTER per quarter note). Ids are client-generated, stable
 * and opaque; selection, slurs and the SVG refer to them.
 */
export type Degree = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type Accidental = "sharp" | "flat";
/** Override of the default (by-beat) grouping of duration lines. */
export type BeamHint = "break" | "join";
/** How a syllable sits under its note: centred, or lined up with the note's left / right edge. */
export type LyricAlign = "left" | "center" | "right";
/**
 * One syllable. `hyphen` draws a hyphen to the next syllable; `join` makes it one word with the
 * next ("ting" + "gal" = "tinggal", written against it); never both. `align` places it under its
 * note and `offset` moves it sideways from there (layout px, dragged on the canvas). `join`,
 * `align` and `offset` may be missing (read as false, "center" and 0).
 */
export type Lyric = {
  text: string;
  hyphen: boolean;
  extender: boolean;
  join?: boolean;
  align?: LyricAlign;
  offset?: number;
};

/**
 * Marks an event as one of a tuplet: `of` notes in the time of `in` (a triplet: 3 in 2). Events
 * of one tuplet share its `id` and sit next to each other in one part's measure.
 */
export type Tuplet = { id: string; of: number; in: number };

type EventBase = {
  id: string;
  /** Ticks it sounds; a tuplet note's share of its written value (a triplet eighth: 160). */
  duration: number;
  beam: BeamHint | null;
  /** One of a tuplet (schema version 3); absent or null = a plain note or rest. */
  tuplet?: Tuplet | null;
  /**
   * Written in parentheses, "(0)": the notes a Coda replaces (ADR 0079). Absent = plain. Stored
   * only when true.
   */
  bracketed?: boolean;
};
export type NoteEvent = EventBase & {
  type: "note";
  degree: Degree;
  /** 0 = middle; +1 = one dot above, -1 = one dot below. */
  octave: number;
  accidental: Accidental | null;
  /** Tied to the next note of the same part. */
  tie: boolean;
  /** One entry per lyric line (verse); null = no syllable on that line. */
  lyrics: (Lyric | null)[];
};
export type RestEvent = EventBase & {
  type: "rest";
  octave: 0;
  accidental: null;
  tie: false;
  lyrics: [];
};
export type ScoreEvent = NoteEvent | RestEvent;

export type PartMeasure = { events: ScoreEvent[] };
export type Slur = { id: string; start: string; end: string };
export type PartKind = "vocal";
/** The color a part's notes are marked with while it plays. Keep in sync with the backend `PART_COLORS`. */
export type PartColor = "orchid" | "periwinkle" | "sky" | "ivory" | "sage";
/** The bars a part plays, first to last (score measure ids). */
export type PartSpan = { from: string; to: string };
export type ScorePart = {
  id: string;
  name: string;
  abbreviation: string;
  kind: PartKind;
  visible: boolean;
  /** One entry per score measure, in the same order. */
  measures: PartMeasure[];
  slurs: Slur[];
  /** The bars the part plays (a part joining later); absent or null = the whole score. */
  span?: PartSpan | null;
  /** Its color while it plays; absent or null = the default for its position (`partColorOf`). */
  color?: PartColor | null;
  /**
   * The score's Intro / Interlude: one row of its own with its name written above it (no part
   * label, no bracket), never merged in unison with another part. Absent = an ordinary part.
   */
  interlude?: boolean;
};
export type BarlineType = "single" | "double" | "final" | "repeat_end" | "none";
export type MeasureBreak = "line" | "page";
/**
 * A jump mark at the end of a bar. "Fine" ends the piece and "To Coda" leaves for the Coda on the
 * way a jump asks for; "D.C." goes back to the start and "D.S." to the Segno, then play on "al
 * Fine" or "al Coda" (ADR 0028, ADR 0082).
 */
export type Navigation = "fine" | "to_coda" | "dc_al_fine" | "ds_al_fine" | "dc_al_coda" | "ds_al_coda";
/** A note name: the letter of a chord's root or bass (absolute, not a scale degree). */
export type NoteLetter = "C" | "D" | "E" | "F" | "G" | "A" | "B";
/** A chord's bass note (the "B" of "G/B"). */
export type ChordNote = { root: NoteLetter; accidental: Accidental | null };
/**
 * A chord symbol above a bar, `at` ticks from the bar's start. Stored by its parts (root,
 * quality as written, optional bass), so transposing can move the root and bass.
 */
export type Chord = ChordNote & { at: number; quality: string; bass: ChordNote | null };

/** What a measure is for every part. */
export type ScoreMeasure = {
  id: string;
  /** Time signature from this measure on; null = the score's. */
  time: string | null;
  /** The bar line at the end of the measure. */
  barline: BarlineType;
  repeat_start: boolean;
  /** Ending number (1st, 2nd time); consecutive measures with the same number share a bracket. */
  volta: number | null;
  /** A section label drawn above the measure ("Intro / Interlude", "Refr", "Coda"). */
  label: string;
  /** A jump mark drawn at the end of the measure (Fine, To Coda, D.C., D.S.); absent or null = none. */
  navigation?: Navigation | null;
  /** The Segno sign over the start of the measure: where a D.S. goes back to. */
  segno?: boolean;
  /** The Coda sign over the start of the measure: where "To Coda" jumps to. */
  coda?: boolean;
  break_after: MeasureBreak | null;
  /**
   * Width added to (negative: taken from) the measure by dragging its bar line, in layout px at
   * the base note size. Optional: measures saved before it existed have none (0).
   */
  width_adjust?: number;
  /**
   * Where the measure continues on the next system, in ticks from the bar's start (a beat; ADR
   * 0008). Absent or null = never split. Layout only: playback and export ignore it.
   */
  split_at?: number | null;
  /**
   * A bar that writes text across every part instead of notes ("2 bars\ninstr."), standing for
   * `bars` bars of rest (ADR 0009). Absent or null = an ordinary bar. Its parts hold no events.
   */
  text_bar?: TextBar | null;
  /** The key ("1 =") from this measure on, until the next change (ADR 0010); null = the key in force. */
  key?: string | null;
  /**
   * Where in the bar `key` takes over, in ticks from the bar's start, like a note's onset (ADR
   * 0017): notes before it are still in the old key. Absent or 0 = from the bar's start.
   */
  key_at?: number;
  /**
   * The tempo (quarter notes per minute, 30-300) from this measure on, until the next change
   * (schema 4); absent or null = the tempo in force. The score's own tempo is where it starts.
   */
  tempo?: number | null;
  /**
   * At a key change: show the box with each part's last note in the old and the new key ("5 → 3").
   * Absent = shown.
   */
  key_pivot?: boolean;
  /**
   * For a change partway through a bar that starts a new line there (ADR 0017): draw the box at
   * the end of the line above, after the last notes in the old key, instead of opening the new
   * line. Layout only. Absent = it opens the new line.
   */
  key_pivot_above?: boolean;
  /** Dynamics, hairpins and expression text above the system (ADR 0011); absent = none. */
  directions?: Direction[];
  /** Chord symbols, in time order, one per position at most; absent = none (older scores). */
  chords?: Chord[];
  /** Neighbouring parts singing the same notes and lyrics in (part of) this bar (ADR 0012); absent = none. */
  unisons?: Unison[];
  /** Parts left out over (part of) this bar: silent there and drawn without a row (ADR 0013); absent = none. */
  hidden_parts?: HiddenPart[];
  /** Neighbouring parts sharing the bottom one's lyrics over (part of) this bar (ADR 0014); absent = none. */
  shared_lyrics?: SharedLyrics[];
  /**
   * Breath marks (ADR 0079): ticks from the bar's start where a breath is taken, in time order. A
   * comma is drawn above every part between the note that ends there and the one that follows
   * (or before the bar line at the bar's end). Absent = none.
   */
  breaths?: number[];
  /**
   * Fermatas (ADR 0085): ticks from the bar's start where a held note starts, in time order. The
   * sign stands over every part, and playback holds the longest note starting there twice as long.
   */
  fermatas?: number[];
};
/**
 * Parts (ids in score order) that sing the lyrics of the last one over ticks `from`..`to` of a bar
 * (`to` null = its end). Each keeps its own copy of the syllables; only the last one's are drawn.
 */
export type SharedLyrics = { parts: string[]; from: number; to: number | null };
/** A part left out over ticks `from`..`to` of a bar (`to` null = its end); it sings no note there. */
export type HiddenPart = { part: string; from: number; to: number | null };
/**
 * Parts drawn as one row ("SA.") over ticks `from`..`to` of a bar (`to` null = the bar's end), ids
 * in score order. Over the whole bar the first part holds the notes and the others none (playback
 * gives them the first one's); over part of a bar each keeps its own notes, the same inside it.
 */
export type Unison = { parts: string[]; from: number; to: number | null };
/** How loud a dynamic mark says to play, softest first (the backend's `DYNAMIC_LEVELS`). */
export type DynamicLevel = "ppp" | "pp" | "p" | "mp" | "mf" | "f" | "ff" | "fff";
export type HairpinShape = "cresc" | "dim";
/**
 * Written above the system at `at` ticks into its bar (ADR 0011): a dynamic ("mp"), expression
 * text ("sotto voce"), or a hairpin that runs to `end` (a bar and tick, the same bar or later).
 */
export type Direction =
  | { type: "dynamic"; at: number; level: DynamicLevel }
  | { type: "text"; at: number; text: string }
  | { type: "hairpin"; at: number; shape: HairpinShape; end: { measure: string; at: number } }
  /** "rit." (ADR 0086): playback slows from here to the note at `end`. */
  | { type: "ritardando"; at: number; end: { measure: string; at: number } };
export type DirectionType = Direction["type"];
/** Text written across a bar's parts in place of notes; it lasts `bars` bars (1-99). */
export type TextBar = { text: string; bars: number };
/** What a run of bars is for (ADR 0080); a bar in no section is a verse bar. */
export type SectionKind = "intro" | "interlude" | "intro_interlude" | "refrain" | "coda";
/** A run of consecutive bars, named by their ids (inclusive). */
export type ScoreSection = { id: string; kind: SectionKind; from: string; to: string };
export type * from "./elements";

/** The musical content of a score. `sections` is absent in scores saved before ADR 0080. */
export type ScoreMusic = { measures: ScoreMeasure[]; parts: ScorePart[]; sections?: ScoreSection[] };
export type PaperSize = "a4" | "letter" | "f4" | "legal";
export type Orientation = "portrait" | "landscape";
/** Millimetres. */
export type PageMargins = { top: number; right: number; bottom: number; left: number };
/** Text may use {page}, {pages} and {title}. */
export type HeaderFooterText = { left: string; center: string; right: string };
export type TextAlign = "left" | "center" | "right";
/** Keep in sync with the backend `FONTS`. */
export type ScoreFont = "default" | "arial" | "times" | "georgia" | "verdana" | "courier";
/** Display faces for title-block text only (keep in sync with the backend `DISPLAY_FONTS`). */
export type DisplayFont = "quintessential" | "alegreya_sans_sc" | "libre_baskerville" | "basic";
/** The title, subtitle, info and credits fonts: "inherit" (the score font), a score font or a display face. */
export type HeadingFont = ScoreFont | DisplayFont | "inherit";
/** The notation digits' font: "inherit" (the score font) or another score font. */
export type NotesFont = ScoreFont | "inherit";
/** Keep in sync with the backend `LYRICS_FONTS`. */
export type LyricsFont =
  | "sofia_sans_extra_condensed"
  | "sofia_sans_condensed"
  | "roboto_condensed"
  | "saira_condensed"
  | "barlow_condensed"
  | "indie_flower"
  | "comic_neue"
  | "pt_sans_narrow"
  | "unbounded"
  | "salsa"
  | "rosario"
  | "basic"
  | "baskervville"
  | "times_new_roman";
/** A right-hand title-block line. An empty label shows the value alone. */
export type Credit = { label: string; value: string };
export type PageLayout = {
  orientation: Orientation;
  /** Font of the whole score. */
  font: ScoreFont;
  /** Font of the title only; "inherit" = same as `font`. */
  title_font: HeadingFont;
  subtitle_font: HeadingFont;
  info_font: HeadingFont;
  credits_font: HeadingFont;
  notes_font: NotesFont;
  /** Font of the lyrics, independent of `font`. */
  lyrics_font: LyricsFont;
  /** Digit size in px; the whole notation (lines, dots, bar lines, spacing) scales with it. */
  note_size: number;
  /** Lyric size in px, independent of `note_size`. */
  lyric_size: number;
  /** Space between systems (lines of bars), in px at the base note size: it scales with `note_size`. */
  system_spacing: number;
  /** Space between the parts of a system, in px at the base note size: it scales with `note_size`. */
  part_spacing: number;
  /** Whether the bracket joining a system's parts is drawn at its left. */
  system_bracket: boolean;
  /**
   * Draw the tenor, countertenor, baritone and bass parts one octave higher than their notes
   * (their octave dots shift by one), as numbered scores written for the F clef usually do. Only
   * the drawing changes: the saved notes, the sound and the exports of the notes do not.
   * Absent = true.
   */
  low_voices_octave_up: boolean;
  margins: PageMargins;
  header: HeaderFooterText & {
    title_block: boolean;
    title_align: TextAlign;
    title_italic: boolean;
    subtitle_italic: boolean;
    /** Title and subtitle font sizes in px. */
    title_size: number;
    subtitle_size: number;
    /** Space between the title block and the first system, in px (page 1). */
    title_gap: number;
    /** Left-hand lines under the title; may use {key}, {time}, {tempo}. */
    info: string[];
    credits: Credit[];
    /** How the credit lines align inside their block. */
    credits_align: TextAlign;
    credits_italic: boolean;
  };
  footer: HeaderFooterText;
};
export type ScoreSettings = {
  key: string;
  /** "minor": written "la = …", the "la" of `key` (absent or "major": "do = `key`"). */
  key_mode?: KeyMode;
  time: string;
  tempo: number;
  tempo_marking: string;
  /** Ticks the first bar holds when the music starts after beat one; 0 or absent = none. */
  pickup?: number;
  paper: PaperSize;
  /** The harmonization style the score was last harmonized in (an id such as "jazz"); a review judges by it. */
  style_profile?: string | null;
  page: PageLayout;
};

/**
 * A whole score as JSON: the document the renderer, the player and the backend all read and
 * write (the backend's create/update body, a published snapshot, or a file you write by hand).
 */
export type ScoreInput = ScoreMusic & {
  title: string;
  subtitle: string;
  settings: ScoreSettings;
  /** Custom text and images on the pages (ADR 0081); absent = none. Not part of the music. */
  elements?: PageElement[];
};
