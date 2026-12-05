import { describe, expect, it, vi } from "vitest";

import type { Performance } from "./types";
import type { AudioOutput, ToneRequest } from "./audioOutput";
import { FULL_MIX } from "./mix";
import { startSession, type SessionDeps } from "./session";

// tempo 60: a quarter note (480 ticks) lasts one second
const PERFORMANCE: Performance = {
  tempo: 60,
  ticks_per_quarter: 480,
  duration: 1920,
  parts: [{ id: "p1", name: "Melody", kind: "vocal" }],
  measures: [{ measure_id: "m1", start: 0, duration: 1920, beat_duration: 480 }],
  notes: [0, 1, 2, 3].map((i) => ({
    part_id: "p1",
    event_id: `e${i}`,
    pitch: 60 + i,
    start: i * 480,
    duration: 480,
  })),
  cues: [],
};

function setup(overrides: Partial<SessionDeps> = {}) {
  const played: ToneRequest[] = [];
  const clicks: { at: number; downbeat: boolean }[] = [];
  const device: AudioOutput & { time: number } = {
    time: 0,
    now: () => device.time,
    resume: async () => {},
    play: (tone) => void played.push(tone),
    click: (at, downbeat) => void clicks.push({ at, downbeat }),
    setVolume: vi.fn(),
    setPartVolume: vi.fn(),
    silence: vi.fn(),
    close: vi.fn(),
  };
  let wake = () => {};
  const cancel = vi.fn();
  const onEnd = vi.fn();
  const onProgress = vi.fn();
  const session = startSession({
    performance: PERFORMANCE,
    device,
    range: { from: 0, to: 1920 },
    tempo: null,
    repeat: (tick) => {
      wake = tick;
      return cancel;
    },
    mix: () => FULL_MIX,
    metronome: () => false,
    loop: () => false,
    onProgress,
    onEnd,
    ...overrides,
  });
  return { session, device, played, clicks, wake: () => wake(), cancel, onEnd, onProgress };
}

describe("startSession", () => {
  it("plays each note as loud as the dynamics in force say, full when the server sends none", () => {
    const performance: Performance = {
      ...PERFORMANCE,
      notes: PERFORMANCE.notes.map((n, i) => (i === 0 ? { ...n, level: 0.45 } : n)),
    };
    const { device, played, wake } = setup({ performance });
    device.time = 1.0;
    wake();
    expect(played.map((t) => t.level)).toEqual([0.45, 1]);
  });

  it("plays at the score's tempo", () => {
    const { device, played, wake } = setup();
    device.time = 1.0;
    wake();
    expect(played.map((t) => [t.pitch, t.at, t.duration])).toEqual([
      [60, 0.1, 1],
      [61, 1.1, 1],
    ]);
  });

  it("plays at a rehearsal tempo", () => {
    const { played, onProgress } = setup({ tempo: 120 });
    expect(played).toEqual([expect.objectContaining({ at: 0.1, duration: 0.5 })]);
    expect(onProgress).toHaveBeenLastCalledWith(expect.objectContaining({ duration: 2 }));
  });

  it("changes tempo while playing without a jump, re-booking from where it is", () => {
    const { session, device, played, onProgress } = setup();
    device.time = 1.1; // one beat in (tick 480)
    session.setTempo(120);
    expect(device.silence).toHaveBeenCalledOnce();
    // the second note is re-booked just after now, at the new length
    expect(played.at(-1)).toEqual({
      partId: "p1",
      pitch: 61,
      at: expect.closeTo(1.13),
      duration: expect.closeTo(0.5),
      level: 1,
      kind: "vocal",
    });
    // the position reads the same tick, in seconds at the new tempo
    expect(onProgress).toHaveBeenLastCalledWith(expect.objectContaining({ position: 0.5, duration: 2 }));
  });

  describe("with a tempo change", () => {
    // tempo 60 (a second a quarter), then 120 from tick 960: notes at 0, 1, 2 (s) then 2.5 s, 3 s
    const CHANGING: Performance = { ...PERFORMANCE, tempo_changes: [{ start: 960, tempo: 120 }] };

    it("books each note at the pace of its bar", () => {
      const { device, played, wake } = setup({ performance: CHANGING });
      device.time = 2.8; // inside the last note, so all four are within the look-ahead
      wake();
      expect(played.map((t) => [t.pitch, t.at, t.duration])).toEqual([
        [60, expect.closeTo(0.1), expect.closeTo(1)],
        [61, expect.closeTo(1.1), expect.closeTo(1)],
        [62, expect.closeTo(2.1), expect.closeTo(0.5)],
        [63, expect.closeTo(2.6), expect.closeTo(0.5)],
      ]);
    });

    it("reports the position and the length in the seconds the changes make", () => {
      const { onProgress } = setup({ performance: CHANGING });
      expect(onProgress).toHaveBeenLastCalledWith(expect.objectContaining({ duration: 3 }));
    });

    it("keeps the proportions at a rehearsal tempo (half of the score's 60 is 30)", () => {
      const { played, device, wake, onProgress } = setup({ performance: CHANGING, tempo: 30 });
      device.time = 5.2;
      wake();
      expect(played.map((t) => t.at)).toEqual([0.1, 2.1, 4.1, 5.1].map((v) => expect.closeTo(v)));
      expect(onProgress).toHaveBeenLastCalledWith(expect.objectContaining({ duration: 6 }));
    });

    it("changes the rehearsal tempo mid-play from the same tick", () => {
      const { session, device, played, onProgress } = setup({ performance: CHANGING });
      device.time = 2.1; // tick 960: the start of the quicker bar
      session.setTempo(120); // twice the score's 60
      expect(played.at(-1)).toMatchObject({ pitch: 62, duration: expect.closeTo(0.25) });
      expect(onProgress).toHaveBeenLastCalledWith(expect.objectContaining({ position: expect.closeTo(1), duration: 1.5 }));
    });

    it("loops with the seam at the end of the range in seconds", () => {
      const { device, played, wake } = setup({ performance: CHANGING, loop: () => true });
      device.time = 3.0; // 2.9 s in, the end of the range (3 s) is within the look-ahead
      wake();
      expect(played.filter((t) => t.pitch === 60).map((t) => t.at)).toEqual([expect.closeTo(0.1), expect.closeTo(3.1)]);
    });
  });

  it("ends at the end of the range, once", () => {
    const { session, device, wake, cancel, onEnd } = setup();
    device.time = 4.2;
    wake();
    expect(onEnd).toHaveBeenCalledOnce();
    expect(cancel).toHaveBeenCalledOnce();
    session.stop();
    expect(cancel).toHaveBeenCalledOnce();
  });

  it("pauses where it is and resumes from there", () => {
    const { session, device, played, wake, cancel, onProgress } = setup();
    device.time = 1.6; // 1.5 s in: tick 720, inside the second note
    session.pause();
    expect(cancel).toHaveBeenCalledOnce();
    expect(device.silence).toHaveBeenCalledOnce();
    expect(onProgress).toHaveBeenLastCalledWith(expect.objectContaining({ position: 1.5 }));
    played.length = 0;
    device.time = 30; // later: nothing moved while paused
    session.resume();
    // the rest of the second note, then the next notes as time passes
    expect(played[0]).toEqual(
      expect.objectContaining({ pitch: 61, at: expect.closeTo(30.1), duration: expect.closeTo(0.5) }),
    );
    device.time = 30.6;
    wake();
    expect(played.map((t) => t.pitch)).toEqual([61, 62]);
  });

  it("takes a tempo change while paused on resume", () => {
    const { session, device, played, onProgress } = setup();
    device.time = 1.1; // tick 480
    session.pause();
    session.setTempo(120);
    expect(onProgress).toHaveBeenLastCalledWith(expect.objectContaining({ position: 0.5, duration: 2 }));
    played.length = 0;
    session.resume();
    expect(played[0]).toEqual(expect.objectContaining({ pitch: 61, duration: 0.5 }));
  });

  it("clicks the beats with the metronome on, accenting the downbeat", () => {
    let on = true;
    const { device, clicks, wake } = setup({ metronome: () => on });
    device.time = 1.0;
    wake();
    expect(clicks).toEqual([
      { at: expect.closeTo(0.1), downbeat: true },
      { at: expect.closeTo(1.1), downbeat: false },
    ]);
    on = false; // switched off while playing: no more clicks
    device.time = 2.0;
    wake();
    expect(clicks).toHaveLength(2);
  });

  it("does not click with the metronome off", () => {
    const { device, clicks, wake } = setup();
    device.time = 3.0;
    wake();
    expect(clicks).toEqual([]);
  });

  it("loops the range without a gap at the seam", () => {
    // range 0..960: two notes, 2 s at tempo 60; the first note sounds at 0.1 s
    const { device, played, wake, onEnd, onProgress } = setup({
      range: { from: 0, to: 960 },
      loop: () => true,
    });
    device.time = 2.0; // the end is within the look-ahead: the next pass is booked already
    wake();
    expect(played.map((t) => [t.pitch, t.at])).toEqual([
      [60, 0.1],
      [61, expect.closeTo(1.1)],
      [60, expect.closeTo(2.1)],
    ]);
    device.time = 2.2; // past the seam: playing goes round
    wake();
    expect(onEnd).not.toHaveBeenCalled();
    expect(onProgress).toHaveBeenLastCalledWith(expect.objectContaining({ position: expect.closeTo(0.1) }));
    device.time = 3.0;
    wake();
    expect(played.map((t) => t.pitch)).toEqual([60, 61, 60, 61]);
  });

  it("finishes at the end when loop is switched off near it", () => {
    let loop = true;
    const { device, wake, onEnd } = setup({ range: { from: 0, to: 960 }, loop: () => loop });
    device.time = 2.0;
    wake(); // the next pass is booked
    loop = false;
    device.time = 2.2;
    wake();
    expect(onEnd).toHaveBeenCalledOnce();
    expect(device.silence).toHaveBeenCalled(); // what was booked for the next pass is cut
  });

  it("loops back to the start of the range, not to where a resume began", () => {
    const { session, device, played, wake } = setup({ range: { from: 480, to: 1440 }, loop: () => true });
    device.time = 1.6; // 1.5 s after tick 480 sounded: tick 1200, inside the third note
    session.pause();
    played.length = 0;
    device.time = 10;
    session.resume(); // the rest of the third note at 10.1 s; the range ends at tick 1440 (10.6 s)
    device.time = 10.5;
    wake();
    // round to the range start (tick 480), not to tick 1200 where the resume began
    expect(played.map((t) => [t.pitch, t.at])).toEqual([
      [62, expect.closeTo(10.1)],
      [61, expect.closeTo(10.6)],
    ]);
  });
});
