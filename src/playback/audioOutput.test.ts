import { describe, expect, it, vi } from "vitest";

import { createWebAudioOutput, SILENCE_FADE, WARM_UP_MS, type Later } from "./audioOutput";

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
// then for the first note its envelope, its part's volume and its part's bus; after a silence the
// next note's envelope and a fresh part bus.
const CLICK_BUS = 2;
const PART_VOLUME = 4;
const FIRST_PART_BUS = 5;
const SECOND_ENVELOPE = 7; // 6 is the fresh click bus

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
    const fresh = gains[SECOND_ENVELOPE + 1];
    expect(envelope.connect).toHaveBeenCalledWith(fresh);
    expect(fresh).not.toBe(fading);
    expect(fresh.connect).toHaveBeenCalledWith(partVolume); // the part's volume is kept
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
