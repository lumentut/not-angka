import type { PerformanceSource } from "../playback/source";
import type { Performance } from "../playback/types";
import type { ScoreInput } from "../schema/types";
import { readScore } from "./readScore";
import { buildPerformance } from "./timeline";

/** Compiles a score document into the notes a player schedules: when each sounds, at what pitch. */
export const compilePerformance = (score: ScoreInput): Performance => buildPerformance(readScore(score));

/** A performance source that compiles in the browser: no server needed. */
export const localPerformanceSource: PerformanceSource = {
  perform: async (score) => compilePerformance(score),
};
