import { isAudible } from "../playback/mix";
import { playingBeat, playingEventIds, type PlayingBeat } from "../playback/cues";
import type { PlayerState } from "../playback/createPlayerStore";

/** What is sounding now: the events playing, the ones in parts that are heard, and the beat. */
export type Playhead = { playing: string[]; heard: string[]; beat: PlayingBeat | null };

export const NO_PLAYHEAD: Playhead = { playing: [], heard: [], beat: null };

export function playheadOf({ track, position, mix }: Pick<PlayerState, "track" | "position" | "mix">): Playhead {
  if (!track) return NO_PLAYHEAD;
  return {
    playing: playingEventIds(track, position),
    heard: playingEventIds(track, position, (part) => isAudible(part, mix)),
    beat: playingBeat(track, position),
  };
}

/** Equal for two playheads that look the same, so a repaint is skipped while nothing changed. */
export const playheadKey = ({ playing, heard, beat }: Playhead): string =>
  `${playing.join(",")}|${heard.join(",")}|${beat ? `${beat.pass}:${beat.beat}` : ""}`;
