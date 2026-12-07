import type { PartKind } from "../schema/types";

import { gainOf, type VolumeChannel } from "./volume";

/** One note of a part to sound, in the output's own clock (seconds). */
export type ToneRequest = {
  partId: string;
  pitch: number;
  at: number;
  duration: number;
  /** How loud, 0..1, from the dynamics in force (ADR 0011). */
  level: number;
  kind: PartKind;
};

/** What the player needs from a sound device. Swap it for a fake in tests. */
export interface AudioOutput {
  /** The output's clock, in seconds; notes are scheduled against it, never against timers. */
  now(): number;
  /** Ready to sound (browsers start audio suspended until a user gesture). */
  resume(): Promise<void>;
  play(tone: ToneRequest): void;
  /** A metronome click at `at` (output clock), stronger on the downbeat. */
  click(at: number, downbeat: boolean): void;
  /** Set how loud a channel is (0..1), at once, including notes already sounding. */
  setVolume(channel: VolumeChannel, level: number): void;
  /** Set how loud one part is (0..1) within the music, at once. Parts not set play at full. */
  setPartVolume(partId: string, level: number): void;
  /** Silence everything already scheduled. */
  silence(): void;
  close(): void;
}

/** The waveform each kind of part sounds with. */
const WAVEFORMS: Record<PartKind, OscillatorType> = {
  vocal: "sine",
};

/** The loudest a single note gets (at full level): several parts together stay below clipping. */
export const NOTE_PEAK = 0.18;

/** The click: a short high blip, higher and louder on the downbeat. */
const CLICK = {
  length: 0.04,
  downbeat: { frequency: 1760, level: 0.35 },
  beat: { frequency: 1320, level: 0.22 },
};
const ATTACK = 0.01;
const RELEASE = 0.04;

export const frequencyOf = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12);

/**
 * How one note is sounded: it creates the note's audio nodes, starts them at `tone.at` (the
 * context's clock) and connects them to `destination`, the bus of the note's part. The output owns
 * everything after the bus (volumes, mute, the fade on stop), so any voice, a sine tone or a
 * sampled instrument, gets them. A voice reaches the peak `NOTE_PEAK * tone.level` at most, so
 * voices are equally loud and several parts stay below clipping.
 */
export type ToneVoice = (context: AudioContext, tone: ToneRequest, destination: AudioNode) => void;

/** The default voice: one sine oscillator with a short envelope. */
export const sineVoice: ToneVoice = (context, { pitch, at, duration, level, kind }, destination) => {
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  const end = at + Math.max(duration, ATTACK + RELEASE);
  oscillator.type = WAVEFORMS[kind];
  oscillator.frequency.value = frequencyOf(pitch);
  const peak = NOTE_PEAK * Math.min(1, Math.max(0, level));
  envelope.gain.setValueAtTime(0, at);
  envelope.gain.linearRampToValueAtTime(peak, at + ATTACK);
  envelope.gain.setValueAtTime(peak, end - RELEASE);
  envelope.gain.linearRampToValueAtTime(0, end);
  oscillator.connect(envelope).connect(destination);
  oscillator.start(at);
  oscillator.stop(end);
};

/** How fast a volume change settles (seconds): quick, without a click. */
const VOLUME_GLIDE = 0.015;

/**
 * How long silencing fades out what is sounding (seconds). Cutting a wave off mid-swing is heard
 * as a crack on play, pause and stop; a few milliseconds of fade is heard as a clean stop.
 */
export const SILENCE_FADE = 0.02;
/**
 * How long (ms) a freshly started device runs before the first notes are booked. Windows audio
 * drivers need a moment after the context starts; notes booked into that moment crackle.
 */
export const WARM_UP_MS = 250;
/**
 * A larger output buffer: playing a score needs no instant response, and the default small buffer
 * underruns on some Windows drivers (heard as a broken speaker).
 */
const CONTEXT_OPTIONS: AudioContextOptions = { latencyHint: "playback" };

/** Waits this long (ms) past the fade before unplugging the faded buses, so none is cut early. */
const UNPLUG_MARGIN_MS = 50;

/** Runs `then` after `ms` milliseconds (the browser's timer by default; a fake in tests). */
export type Later = (then: () => void, ms: number) => void;

/**
 * A Web Audio sound device. Each note is sounded by a `voice` (a sine oscillator by default).
 * Volumes are
 * lasting gain stages: one per channel (music, metronome) and one per part inside the music.
 * What is scheduled goes through a bus in front of them (one per part, one for the clicks),
 * which `silence` fades out and replaces, so stopping never resets a volume and never cracks:
 *
 *   note -> part bus -> part volume -> music volume -> out;  click -> click bus -> metronome volume -> out
 */
export function createWebAudioOutput(
  context: AudioContext = new AudioContext(CONTEXT_OPTIONS),
  later: Later = (then, ms) => void setTimeout(then, ms),
  voice: ToneVoice = sineVoice,
): AudioOutput {
  let warm = false;
  const volume: Record<VolumeChannel, GainNode> = {
    music: gainTo(context.destination),
    metronome: gainTo(context.destination),
  };
  const partVolume = new Map<string, GainNode>();
  let clickBus = gainTo(volume.metronome);
  let partBus = new Map<string, GainNode>();

  function gainTo(target: AudioNode): GainNode {
    const gain = context.createGain();
    gain.connect(target);
    return gain;
  }

  function volumeOf(partId: string): GainNode {
    let gain = partVolume.get(partId);
    if (!gain) partVolume.set(partId, (gain = gainTo(volume.music)));
    return gain;
  }

  function busOf(partId: string): GainNode {
    let bus = partBus.get(partId);
    if (!bus) partBus.set(partId, (bus = gainTo(volumeOf(partId))));
    return bus;
  }

  const glide = (gain: GainNode, level: number) =>
    gain.gain.setTargetAtTime(gainOf(level), context.currentTime, VOLUME_GLIDE);

  return {
    now: () => context.currentTime,
    async resume() {
      await context.resume();
      if (warm) return;
      warm = true; // only the first start of the device needs the wait
      await new Promise<void>((done) => later(done, WARM_UP_MS));
    },
    play(tone) {
      voice(context, tone, busOf(tone.partId));
    },
    click(at, downbeat) {
      const { frequency, level } = downbeat ? CLICK.downbeat : CLICK.beat;
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.frequency.value = frequency;
      envelope.gain.setValueAtTime(level, at);
      envelope.gain.exponentialRampToValueAtTime(0.001, at + CLICK.length);
      oscillator.connect(envelope).connect(clickBus);
      oscillator.start(at);
      oscillator.stop(at + CLICK.length);
    },
    setVolume: (channel, level) => glide(volume[channel], level),
    setPartVolume: (partId, level) => glide(volumeOf(partId), level),
    silence() {
      // What is already scheduled is wired to the old buses: fading them to nothing silences it
      // all without a crack, and new notes go to fresh buses at once.
      const faded = [clickBus, ...partBus.values()];
      const now = context.currentTime;
      for (const bus of faded) {
        bus.gain.cancelScheduledValues(now);
        bus.gain.setValueAtTime(bus.gain.value, now);
        bus.gain.linearRampToValueAtTime(0, now + SILENCE_FADE);
      }
      later(() => faded.forEach((bus) => bus.disconnect()), SILENCE_FADE * 1000 + UNPLUG_MARGIN_MS);
      clickBus = gainTo(volume.metronome);
      partBus = new Map();
    },
    close: () => void context.close(),
  };
}
