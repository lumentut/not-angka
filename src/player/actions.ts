import type { StoreApi } from "zustand/vanilla";
import type { PlayerStore } from "../playback/createPlayerStore";
import type { VolumeChannel } from "../playback/volume";
import type { ScoreInput } from "../schema/types";
import type { PlayerControls, PlayerSnapshot } from "./types";

/** What a listener may see of the store's state. */
export const snapshotOf = (s: PlayerSnapshot): PlayerSnapshot => ({
  status: s.status, message: s.message, position: s.position, duration: s.duration,
  tempo: s.tempo, loop: s.loop, metronome: s.metronome, mix: s.mix,
  volumes: s.volumes, partVolumes: s.partVolumes, ends: s.ends,
});

/**
 * The things a person can do with a player, wired to its store. `score` is asked for at the moment
 * of playing, so a player that shows another score later plays that one.
 */
export function createActions(store: StoreApi<PlayerStore>, score: () => ScoreInput) {
  const state = (): PlayerStore => store.getState();
  return {
    play: () => state().play(score()),
    pause: () => state().pause(),
    resume: () => state().resume(),
    stop: () => state().stop(),
    setTempo: (bpm: number | null) => state().setTempo(bpm),
    setLoop: (on: boolean) => on !== state().loop && state().toggleLoop(),
    setMetronome: (on: boolean) => on !== state().metronome && state().toggleMetronome(),
    toggleMute: (id: string) => state().toggleMute(id),
    toggleSolo: (id: string) => state().toggleSolo(id),
    setVolume: (channel: VolumeChannel, level: number) => state().setVolume(channel, level),
    setPartVolume: (id: string, level: number) => state().setPartVolume(id, level),
  } satisfies PlayerControls & Record<string, unknown>;
}
