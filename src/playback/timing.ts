import type { Performance } from "./types";

type Tempo = Pick<Performance, "tempo" | "ticks_per_quarter">;

/** Seconds per tick at the performance's tempo (beats are quarter notes). */
export const secondsPerTick = ({ tempo, ticks_per_quarter }: Tempo): number =>
  60 / (tempo * ticks_per_quarter);

/** The tempos a score can be played at (BPM), the same range as the score's tempo setting. */
export const PLAY_TEMPO = { min: 30, max: 300 } as const;

/** A tempo within `PLAY_TEMPO`, rounded to a whole BPM (an unreadable value reads as the slowest). */
export const clampPlayTempo = (tempo: number): number =>
  Math.min(PLAY_TEMPO.max, Math.max(PLAY_TEMPO.min, Math.round(tempo) || PLAY_TEMPO.min));

/** "m:ss" for a time in seconds (negative reads as 0). */
export function clockText(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
