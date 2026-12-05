import { createStore, type StoreApi } from "zustand/vanilla";

import type { ScoreInput } from "../schema/types";

import { UserFacingError } from "./errors";
import type { PerformanceSource } from "./source";
import type { AudioOutput } from "./audioOutput";
import type { CueTrack } from "./cues";
import { FULL_MIX, toggled, type Mix } from "./mix";
import { startSession, type Repeat, type Session } from "./session";
import { playRange, type StartPoint } from "./start";
import { clampPlayTempo } from "./timing";
import { clampVolume, DEFAULT_VOLUMES, type VolumeChannel, type Volumes } from "./volume";

export type { Repeat } from "./session";

export type PlayerStatus = "idle" | "loading" | "playing" | "paused" | "error";

export type PlayerState = {
  status: PlayerStatus;
  /** Why the last play failed (status "error"). */
  message: string;
  /** Seconds since the start of the performance, at the tempo being played. */
  position: number;
  /** Length of the last performance, in seconds at the tempo being played. */
  duration: number;
  mix: Mix;
  /** What is being played, for the cursor (null when not playing). */
  track: CueTrack | null;
  /** Rehearsal tempo in BPM, used instead of the score's (null = the score's). Never saved. */
  tempo: number | null;
  /** Click every beat while playing (on by default). Never saved. */
  metronome: boolean;
  /** How loud the music and the metronome are (0..1). Never saved. */
  volumes: Volumes;
  /** Go back to the start of what is playing (the selection) at its end. Never saved. */
  loop: boolean;
  /** How loud each part is within the music (0..1; a part not listed plays at full). Never saved. */
  partVolumes: Readonly<Record<string, number>>;
  /** How many times playing ran to its end (not stopped): tells an end from a Stop. */
  ends: number;
};

/** What Play needs, built only when playing starts (a pause or resume needs none). */
export type PlayRequest = { input: ScoreInput; points: readonly StartPoint[] };

export type PlayerActions = {
  /**
   * Compile the score and play what is selected (`points`: notes, rests or measures): from one
   * place to the end, from the earliest to the end of the latest of several, or everything.
   */
  play: (input: ScoreInput, points?: readonly StartPoint[]) => Promise<void>;
  /** Play, pause or resume, whichever comes next (the Space key). */
  togglePlayback: (request: () => PlayRequest) => void;
  /** Hold playing where it is (the cursor stays); `resume` goes on from there. */
  pause: () => void;
  resume: () => void;
  stop: () => void;
  toggleMute: (partId: string) => void;
  toggleSolo: (partId: string) => void;
  /** Turn a channel up or down (0..1); applies at once, also while playing. */
  setVolume: (channel: VolumeChannel, level: number) => void;
  /** Turn one part up or down (0..1) within the music; applies at once, also while playing. */
  setPartVolume: (partId: string, level: number) => void;
  /** Switch looping on or off; applies while playing (as the end comes near). */
  toggleLoop: () => void;
  /** Switch the beat clicks on or off; applies at once while playing. */
  toggleMetronome: () => void;
  /** Play at this tempo (null = the score's); applies at once while playing. */
  setTempo: (tempo: number | null) => void;
  /** Stop and release the sound device (the editor is closing). */
  dispose: () => void;
};

export type PlayerStore = PlayerState & PlayerActions;

export type PlayerDeps = {
  source: PerformanceSource;
  /** Made on the first play (browsers allow audio only after a user gesture). */
  createOutput: () => AudioOutput;
  repeat?: Repeat;
};

/** What toggling does in each state: start, pause, resume, or wait for loading to finish. */
const TOGGLES: Record<PlayerStatus, (player: PlayerStore, request: () => PlayRequest) => void> = {
  idle: (player, request) => {
    const { input, points } = request();
    void player.play(input, points);
  },
  error: (player, request) => TOGGLES.idle(player, request),
  loading: () => {},
  playing: (player) => player.pause(),
  paused: (player) => player.resume(),
};

const intervalRepeat: Repeat = (tick, ms) => {
  const id = setInterval(tick, ms);
  return () => clearInterval(id);
};

/**
 * The player: compiles a score through the injected source and plays it as a session on an
 * audio output (engine/session.ts). Build one per mounted editor.
 */
export function createPlayerStore(deps: PlayerDeps): StoreApi<PlayerStore> {
  const repeat = deps.repeat ?? intervalRepeat;
  let output: AudioOutput | null = null;
  let session: Session | null = null;
  let run = 0; // a play that was stopped while loading must not start afterwards

  return createStore<PlayerStore>()((set, get) => {
    /** The sound device, made on first use with the current volumes (channels and parts). */
    const openOutput = (): AudioOutput => {
      const device = deps.createOutput();
      for (const [channel, level] of Object.entries(get().volumes))
        device.setVolume(channel as VolumeChannel, level);
      for (const [partId, level] of Object.entries(get().partVolumes))
        device.setPartVolume(partId, level);
      return device;
    };

    const halt = () => {
      run += 1;
      session?.stop();
      session = null;
    };

    /** Back to the start, idle: stopped, or (`ended`) played to the end, in one update. */
    const finish = (ended: boolean) => {
      halt();
      set((s) => ({ status: "idle", position: 0, track: null, ends: ended ? s.ends + 1 : s.ends }));
    };

    return {
      status: "idle",
      message: "",
      position: 0,
      duration: 0,
      mix: FULL_MIX,
      track: null,
      tempo: null,
      metronome: true, // on by default: rehearsal starts with the beat
      volumes: DEFAULT_VOLUMES,
      partVolumes: {},
      loop: false,
      ends: 0,
      play: async (input, points = []) => {
        halt();
        const current = run;
        set({ status: "loading", message: "", position: 0 });
        try {
          const performance = await deps.source.perform(input);
          output ??= openOutput();
          await output.resume();
          if (current !== run) return;
          set({ status: "playing" });
          session = startSession({
            performance,
            device: output,
            range: playRange(performance, points),
            tempo: get().tempo,
            repeat,
            mix: () => get().mix,
            metronome: () => get().metronome,
            loop: () => get().loop,
            onProgress: (progress) => set(progress),
            onEnd: () => finish(true),
          });
        } catch (e) {
          if (current !== run) return;
          set({ status: "error", message: e instanceof UserFacingError ? e.message : "" }); // the bar words a generic failure
        }
      },
      togglePlayback: (request) => TOGGLES[get().status](get(), request),
      pause: () => {
        if (get().status !== "playing") return;
        session?.pause();
        set({ status: "paused" });
      },
      resume: () => {
        if (get().status !== "paused") return;
        set({ status: "playing" });
        session?.resume();
      },
      stop: () => finish(false),
      toggleMute: (partId) =>
        set(({ mix }) => ({ mix: { ...mix, muted: toggled(mix.muted, partId) } })),
      toggleSolo: (partId) =>
        set(({ mix }) => ({ mix: { ...mix, solo: toggled(mix.solo, partId) } })),
      setVolume: (channel, level) => {
        const clamped = clampVolume(level);
        set(({ volumes }) => ({ volumes: { ...volumes, [channel]: clamped } }));
        output?.setVolume(channel, clamped);
      },
      setPartVolume: (partId, level) => {
        const clamped = clampVolume(level);
        set(({ partVolumes }) => ({ partVolumes: { ...partVolumes, [partId]: clamped } }));
        output?.setPartVolume(partId, clamped);
      },
      toggleLoop: () => set(({ loop }) => ({ loop: !loop })),
      toggleMetronome: () => set(({ metronome }) => ({ metronome: !metronome })),
      setTempo: (tempo) => {
        const next = tempo === null ? null : clampPlayTempo(tempo);
        set({ tempo: next });
        session?.setTempo(next);
      },
      dispose: () => {
        get().stop();
        output?.close();
        output = null;
      },
    };
  });
}
