import type {
  Chord,
  Degree,
  Direction,
  Lyric,
  PageLayout,
  PaperSize,
  RestEvent,
  ScoreMeasure,
  ScorePart,
  ScoreSection,
  ScoreSettings,
  PageElement,
} from "./types";

type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

/** A syllable: plain text ("Twin-" ends in a hyphen to join the next one) or the full object. */
export type LyricJson = string | Lyric | null;

/** A note as you write it by hand: only `type`, `degree` and `duration` (ticks) are needed. */
export type NoteJson = {
  id?: string;
  type: "note";
  /** 1-7: the numbered-notation digit. */
  degree: Degree;
  /** Ticks: 480 = a quarter note, 960 = a half, 240 = an eighth. */
  duration: number;
  /** Dots above (+1) or below (-1) the digit. */
  octave?: number;
  accidental?: "sharp" | "flat" | null;
  tie?: boolean;
  lyrics?: LyricJson[];
  beam?: "break" | "join" | null;
  tuplet?: { id: string; of: number; in: number } | null;
  bracketed?: boolean;
};
export type RestJson = Optional<RestEvent, "id" | "octave" | "accidental" | "tie" | "beam" | "lyrics">;
export type EventJson = NoteJson | RestJson;

/** A chord symbol above a bar: only the root is needed (`at` ticks into the bar, 0 by default). */
export type ChordJson = Optional<Chord, "at" | "quality" | "accidental" | "bass">;

export type MeasureJson = Optional<Omit<ScoreMeasure, "chords">, "id" | "time" | "barline" | "repeat_start" | "volta" | "label" | "break_after"> & {
  /** Chord symbols above the bar, in time order. */
  chords?: ChordJson[];
};
export type PartJson = Optional<Omit<ScorePart, "measures">, "id" | "name" | "abbreviation" | "kind" | "visible" | "slurs"> & {
  /** One entry per score measure, in the same order. */
  measures: { events: EventJson[] }[];
};

type Nested<T> = { [K in keyof T]?: T[K] extends readonly unknown[] ? T[K] : T[K] extends object ? Partial<T[K]> : T[K] };
export type SettingsJson = Partial<Omit<ScoreSettings, "page">> & { page?: Nested<PageLayout> & { margins?: Partial<PageLayout["margins"]> } };

/**
 * A score as JSON, the way the player accepts it. Every field the player can work out has a
 * default: ids are numbered, a note needs only its digit and length, settings fall back to C major,
 * 4/4, tempo 96 on A4. `normalizeScore` turns it into the full document (`ScoreInput`).
 */
export type ScoreJson = {
  title?: string;
  subtitle?: string;
  settings?: SettingsJson;
  measures: MeasureJson[];
  parts: PartJson[];
  /** Intro, interlude, refrain and coda ranges (ADR 0080); a bar in none is a verse bar. */
  sections?: ScoreSection[];
  /** Custom text and images placed on the pages (ADR 0081). */
  elements?: PageElement[];
};

export type { Chord, Direction, PaperSize };
