import { describe, expect, it, vi } from "vitest";

import { createWebAudioOutput, NOTE_PEAK, SILENCE_FADE, WARM_UP_MS, type Later, type ToneVoice } from "./audioOutput";

/** A gain node that records what is done to it. */
function fakeGain() {
  return {
    gain: {
      value: 1,
      cancelScheduledValues: vi.fn(),
      setValueAtTime: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
      setTargetAtTime: vi.fn(),
    },
    connect: vi.fn((target: unknown) => target),
    disconnect: vi.fn(),
  };
}

/** Just enough of an AudioContext to record what happens to each gain node, in creation order. */
function fakeContext() {
  const gains: ReturnType<typeof fakeGain>[] = [];
  const oscillator = () => ({
    type: "sine",
    frequency: { value: 0 },
    connect: vi.fn((target: unknown) => target),
    start: vi.fn(),
    stop: vi.fn(),
  });
  const context = {
    currentTime: 2,
    destination: {},
    createGain: () => {
      const node = fakeGain();
      gains.push(node);
      return node;
    },
    createOscillator: oscillator,
  };
  return { context: context as unknown as AudioContext, gains };
}

// The order the output creates gain nodes in: the music and metronome volumes and the click bus,
// then for the first note its part's volume and its part's bus, then the voice's envelope; after a
// silence a fresh click bus, the next note's fresh part bus and its envelope.
const CLICK_BUS = 2;
const PART_VOLUME = 3;
const FIRST_PART_BUS = 4;
const FRESH_PART_BUS = 7; // 5 is the first envelope, 6 the fresh click bus
const SECOND_ENVELOPE = 8;

describe("createWebAudioOutput silence", () => {
  it("fades what is sounding to nothing, then unplugs it, so stopping does not crack", () => {
    const { context, gains } = fakeContext();
    const pending: (() => void)[] = [];
    const later = vi.fn<Later>((then) => void pending.push(then));
    const output = createWebAudioOutput(context, later);
    output.play({
      partId: "p1",
      pitch: 60,
      at: 1,
      duration: 4,
      level: 1,
      kind: "vocal",
    });
    const [clickBus, partBus] = [gains[CLICK_BUS], gains[FIRST_PART_BUS]];

    output.silence();

    for (const faded of [clickBus, partBus]) {
      expect(faded.gain.linearRampToValueAtTime).toHaveBeenCalledWith(
        0,
        2 + SILENCE_FADE,
      );
      expect(faded.disconnect).not.toHaveBeenCalled(); // not cut off mid-wave
    }
    expect(later.mock.calls[0][1]).toBeGreaterThan(SILENCE_FADE * 1000);
    pending.forEach((then) => then());
    expect(clickBus.disconnect).toHaveBeenCalled();
    expect(partBus.disconnect).toHaveBeenCalled();
  });

  it("sends later notes to a fresh bus, not the one fading out", () => {
    const { context, gains } = fakeContext();
    const output = createWebAudioOutput(context, () => {});
    output.play({
      partId: "p1",
      pitch: 60,
      at: 1,
      duration: 4,
      level: 1,
      kind: "vocal",
    });
    const [partVolume, fading] = [gains[PART_VOLUME], gains[FIRST_PART_BUS]];
    output.silence();
    output.play({
      partId: "p1",
      pitch: 62,
      at: 3,
      duration: 1,
      level: 1,
      kind: "vocal",
    });
    const envelope = gains[SECOND_ENVELOPE];
    const fresh = gains[FRESH_PART_BUS];
    expect(envelope.connect).toHaveBeenCalledWith(fresh);
    expect(fresh).not.toBe(fading);
    expect(fresh.connect).toHaveBeenCalledWith(partVolume); // the part's volume is kept
  });
});

describe("createWebAudioOutput voices", () => {
  const tone = { partId: "p1", pitch: 60, at: 1, duration: 2, level: 0.5, kind: "vocal" } as const;

  it("hands each note to its voice with the part's bus to connect to", () => {
    const { context, gains } = fakeContext();
    const voice = vi.fn<ToneVoice>();
    const output = createWebAudioOutput(context, () => {}, voice);
    output.play(tone);
    output.play({ ...tone, pitch: 64 });
    expect(voice).toHaveBeenCalledTimes(2);
    expect(voice).toHaveBeenNthCalledWith(1, context, tone, gains[FIRST_PART_BUS]);
    expect(voice.mock.calls[1][2]).toBe(gains[FIRST_PART_BUS]); // the same part, the same bus
  });

  it("sounds a sine tone with the usual envelope by default, at the loudest NOTE_PEAK times the level", () => {
    const { context, gains } = fakeContext();
    createWebAudioOutput(context, () => {}).play(tone);
    const envelope = gains[FIRST_PART_BUS + 1];
    expect(envelope.gain.linearRampToValueAtTime).toHaveBeenCalledWith(NOTE_PEAK * tone.level, tone.at + 0.01);
  });
});

describe("createWebAudioOutput resume", () => {
  it("lets a newly started device run before the first notes, and only the first time", async () => {
    const { context } = fakeContext();
    (context as unknown as { resume: () => Promise<void> }).resume = vi.fn(async () => {});
    const later = vi.fn<Later>((then) => then());
    const output = createWebAudioOutput(context, later);
    await output.resume();
    expect(later).toHaveBeenCalledWith(expect.any(Function), WARM_UP_MS);
    await output.resume();
    expect(later).toHaveBeenCalledTimes(1);
  });
});
