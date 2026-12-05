import type { PartKind } from "../schema/types";

/**
 * Mirrors backend/apps/playback (POST /playback/performance). Times are integer ticks
 * (`ticks_per_quarter` per quarter note); the player turns them into seconds with `tempo`.
 */
export type PerformancePart = { id: string; name: string; kind: PartKind };
/** One measure as played; a repeated measure appears once per pass. */
export type PlayedMeasure = {
  measure_id: string;
  start: number;
  duration: number;
  /** One beat of the measure's time signature (an eighth in 6/8). */
  beat_duration: number;
  /**
   * Ticks into its bar where it starts: a pickup bar's first note is not beat one, so it has no
   * downbeat. Absent (older servers) = 0.
   */
  phase?: number;
};
/** A sounding note: tied notes are already joined; `pitch` is a MIDI note number. */
export type PerformedNote = {
  part_id: string;
  event_id: string;
  pitch: number;
  start: number;
  duration: number;
  /** Loudness from the dynamics in force when it starts, 0..1 (ADR 0011). Absent (older servers) = full. */
  level?: number;
};
/** A written note or rest as played (one per written note, rests too): what the cursor shows. */
export type Cue = { part_id: string; event_id: string; start: number; duration: number };
/** From `start` ticks on the music goes at `tempo` quarter notes per minute. */
export type TempoChange = { start: number; tempo: number };
export type Performance = {
  tempo: number;
  ticks_per_quarter: number;
  duration: number;
  parts: PerformancePart[];
  measures: PlayedMeasure[];
  notes: PerformedNote[];
  /** Sorted by start. */
  cues: Cue[];
  /**
   * Where the tempo changes after the start (schema 4), sorted by start. Absent (older servers) or
   * empty = `tempo` throughout.
   */
  tempo_changes?: TempoChange[];
};
