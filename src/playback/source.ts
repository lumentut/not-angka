import type { ScoreInput } from "../schema/types";
import type { Performance } from "./types";

/** Where the player gets the notes of a score. It depends on this, not on how they are made. */
export interface PerformanceSource {
  perform(input: ScoreInput): Promise<Performance>;
}
