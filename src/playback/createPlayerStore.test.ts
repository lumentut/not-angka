import { describe, expect, it, vi } from "vitest";

import { UserFacingError } from "./errors";
import type { ScoreInput } from "../schema/types";

import type { PerformanceSource } from "./source";
import type { AudioOutput, ToneRequest } from "./audioOutput";
import type { Performance } from "./types";
import { createPlayerStore, type Repeat } from "./createPlayerStore";

// tempo 60, 1 tick = 1/480 s: a quarter note lasts one second
const PERFORMANCE: Performance = {
  tempo: 60,
  ticks_per_quarter: 480,
  duration: 1440,
  parts: [
    { id: "s", name: "Soprano", kind: "vocal" },
    { id: "p", name: "Bass", kind: "vocal" },
  ],
  measures: [{ measure_id: "m1", start: 0, duration: 1440, beat_duration: 480 }],
  notes: [
    { part_id: "s", event_id: "a", pitch: 60, start: 0, duration: 480 },
    { part_id: "p", event_id: "b", pitch: 48, start: 0, duration: 960 },
    { part_id: "s", event_id: "c", pitch: 62, start: 960, duration: 480 },
  ],
  cues: [
    { part_id: "s", event_id: "a", start: 0, duration: 480 },
    { part_id: "p", event_id: "b", start: 0, duration: 960 },
    { part_id: "s", event_id: "r", start: 480, duration: 480 },
    { part_id: "s", event_id: "c", start: 960, duration: 480 },
  ],
};
const INPUT = {} as ScoreInput;

/** A sound device whose clock the test moves by hand. */
function fakeOutput() {
  const played: ToneRequest[] = [];
  const output: AudioOutput & { time: number; silenced: number; closed: boolean } = {
    time: 10,
    silenced: 0,
    closed: false,
    now: () => output.time,
    resume: async () => {},
    play: (tone) => void played.push(tone),
    click: vi.fn(),
    setVolume: vi.fn(),
    setPartVolume: vi.fn(),
    silence: () => void (output.silenced += 1),
    close: () => void (output.closed = true),
  };
  return { output, played };
}

/** A timer the test fires by hand. */
function manualRepeat() {
  const ticks: (() => void)[] = [];
  const repeat: Repeat = (tick) => {
    ticks.push(tick);
    return () => ticks.splice(ticks.indexOf(tick), 1);
  };
  return { repeat, fire: () => ticks.forEach((t) => t()), running: () => ticks.length };
}

function setup(source: PerformanceSource = { perform: async () => PERFORMANCE }) {
  const { output, played } = fakeOutput();
  const timer = manualRepeat();
  const createOutput = vi.fn(() => output);
  const player = createPlayerStore({ source, createOutput, repeat: timer.repeat });
  return { player, output, played, timer, createOutput };
}

describe("createPlayerStore", () => {
  it("books the notes due now on the output clock, then the rest as time passes", async () => {
    const { player, output, played, timer } = setup();
    await player.getState().play(INPUT);
    expect(player.getState()).toMatchObject({ status: "playing", duration: 3 });
    // the first wake books what starts within the look-ahead, 0.1 s after now (10 s)
    expect(played).toEqual([
      { partId: "s", pitch: 60, at: 10.1, duration: 1, level: 1, kind: "vocal" },
      { partId: "p", pitch: 48, at: 10.1, duration: 2, level: 1, kind: "vocal" },
    ]);
    output.time = 12.1;
    timer.fire();
    expect(played.map((t) => [t.pitch, t.at])).toContainEqual([62, 12.1]);
    expect(player.getState().position).toBeCloseTo(2);
  });

  it("plays from a selected note: earlier notes are skipped, a held note plays its rest", async () => {
    const { player, played } = setup();
    await player.getState().play(INPUT, [{ eventId: "r" }]); // the rest at tick 480 (1 s)
    // now = 10 s; the clock reads 1 s into the performance 0.1 s from now
    expect(played).toEqual([{ partId: "p", pitch: 48, at: 10.1, duration: 1, level: 1, kind: "vocal" }]);
    expect(player.getState().position).toBeCloseTo(1);
  });

  it("plays from one selected note to the end of another, then stops", async () => {
    const { player, played, output, timer } = setup();
    await player.getState().play(INPUT, [{ eventId: "a" }, { eventId: "r" }]); // ticks 0..960
    output.time = 11.5;
    timer.fire();
    expect(played).toEqual([
      { partId: "s", pitch: 60, at: 10.1, duration: 1, level: 1, kind: "vocal" },
      { partId: "p", pitch: 48, at: 10.1, duration: 2, level: 1, kind: "vocal" },
    ]);
    expect(player.getState().status).toBe("playing");
    output.time = 12.1; // 2 s in: the end of the rest
    timer.fire();
    expect(played).toHaveLength(2); // the note after the range is never booked
    expect(player.getState().status).toBe("idle");
  });

  it("keeps a rehearsal tempo within range, and back to the score's", async () => {
    const { player } = setup();
    player.getState().setTempo(1000);
    expect(player.getState().tempo).toBe(300);
    player.getState().setTempo(72.4);
    expect(player.getState().tempo).toBe(72);
    player.getState().setTempo(null);
    expect(player.getState().tempo).toBeNull();
  });

  it("plays at the rehearsal tempo and changes it while playing", async () => {
    const { player, played, output } = setup();
    player.getState().setTempo(120); // twice the score's 60
    await player.getState().play(INPUT);
    expect(player.getState().duration).toBeCloseTo(1.5);
    expect(played[0]).toMatchObject({ at: 10.1, duration: 0.5 });
    output.time = 10.6; // 0.5 s in: tick 480
    player.getState().setTempo(null);
    expect(player.getState().duration).toBeCloseTo(3);
    expect(player.getState().position).toBeCloseTo(1);
  });

  it("clicks the beats by default", async () => {
    const { player, output } = setup();
    expect(player.getState().metronome).toBe(true);
    await player.getState().play(INPUT);
    expect(output.click).toHaveBeenCalledWith(10.1, true);
  });

  it("does not click once the metronome is switched off", async () => {
    const { player, output } = setup();
    player.getState().toggleMetronome();
    expect(player.getState().metronome).toBe(false);
    await player.getState().play(INPUT);
    expect(output.click).not.toHaveBeenCalled();
  });

  it("sets each volume within 0..1, on the device once there is one", async () => {
    const { player, output } = setup();
    expect(player.getState().volumes).toEqual({ music: 1, metronome: 0.7 });
    player.getState().setVolume("metronome", 0.3);
    player.getState().setVolume("music", 2);
    expect(player.getState().volumes).toEqual({ music: 1, metronome: 0.3 });
    expect(output.setVolume).not.toHaveBeenCalled(); // no device before the first play
    await player.getState().play(INPUT);
    expect(output.setVolume).toHaveBeenCalledWith("music", 1);
    expect(output.setVolume).toHaveBeenCalledWith("metronome", 0.3);
    player.getState().setVolume("music", 0.5); // while playing: at once
    expect(output.setVolume).toHaveBeenLastCalledWith("music", 0.5);
  });

  it("sets each part's volume within 0..1, on the device once there is one", async () => {
    const { player, output } = setup();
    player.getState().setPartVolume("p", 0.4);
    player.getState().setPartVolume("s", -1);
    expect(player.getState().partVolumes).toEqual({ p: 0.4, s: 0 });
    expect(output.setPartVolume).not.toHaveBeenCalled();
    await player.getState().play(INPUT);
    expect(output.setPartVolume).toHaveBeenCalledWith("p", 0.4);
    expect(output.setPartVolume).toHaveBeenCalledWith("s", 0);
    player.getState().setPartVolume("p", 0.9); // while playing: at once
    expect(output.setPartVolume).toHaveBeenLastCalledWith("p", 0.9);
  });

  it("loops what is playing when loop is on, instead of stopping at the end", async () => {
    const { player, output, timer, played } = setup();
    expect(player.getState().loop).toBe(false);
    player.getState().toggleLoop();
    await player.getState().play(INPUT, [{ eventId: "a" }, { eventId: "r" }]); // ticks 0..960 (2 s)
    output.time = 12.2; // past the end of the passage
    timer.fire();
    expect(player.getState().status).toBe("playing");
    expect(played.filter((t) => t.pitch === 60)).toHaveLength(2); // the passage started over
  });

  it("pauses and resumes only from the right states", async () => {
    const { player, output } = setup();
    player.getState().pause();
    expect(player.getState().status).toBe("idle");
    await player.getState().play(INPUT);
    output.time = 11.1;
    player.getState().pause();
    expect(player.getState()).toMatchObject({ status: "paused" });
    expect(player.getState().position).toBeCloseTo(1);
    expect(player.getState().track).not.toBeNull(); // the cursor stays
    player.getState().resume();
    expect(player.getState().status).toBe("playing");
    player.getState().stop();
    expect(player.getState()).toMatchObject({ status: "idle", track: null });
  });

  it("toggles: plays when idle, pauses, resumes, and builds the request only to start", async () => {
    const { player } = setup();
    const request = vi.fn(() => ({ input: INPUT, points: [] }));
    player.getState().togglePlayback(request);
    expect(player.getState().status).toBe("loading"); // waits for the score; toggling waits too
    player.getState().togglePlayback(request);
    await vi.waitFor(() => expect(player.getState().status).toBe("playing"));
    player.getState().togglePlayback(request);
    expect(player.getState().status).toBe("paused");
    player.getState().togglePlayback(request);
    expect(player.getState().status).toBe("playing");
    expect(request).toHaveBeenCalledOnce();
  });

  it("plays from the start when the selection is not played", async () => {
    const { player, played } = setup();
    await player.getState().play(INPUT, [{ measureId: "gone" }]);
    expect(played.map((t) => t.pitch)).toEqual([60, 48]);
  });

  it("keeps what is played for the cursor, and drops it on stop", async () => {
    const { player } = setup();
    await player.getState().play(INPUT);
    expect(player.getState().track?.cues).toHaveLength(4);
    expect(player.getState().track?.clock.seconds(480)).toBeCloseTo(1);
    player.getState().stop();
    expect(player.getState().track).toBeNull();
  });

  it("stops by itself at the end and releases the timer", async () => {
    const { player, output, timer } = setup();
    await player.getState().play(INPUT);
    output.time = 13.2;
    timer.fire();
    expect(player.getState()).toMatchObject({ status: "idle", position: 0 });
    expect(timer.running()).toBe(0);
    expect(output.silenced).toBeGreaterThan(0);
  });

  it("counts a play that ran to its end, not one that was stopped (an end is told from a Stop)", async () => {
    const { player, output, timer } = setup();
    await player.getState().play(INPUT);
    player.getState().stop();
    expect(player.getState().ends).toBe(0);
    await player.getState().play(INPUT);
    output.time = 13.2;
    timer.fire();
    expect(player.getState()).toMatchObject({ status: "idle", ends: 1 });
  });

  it("silences the output when stopped", async () => {
    const { player, output, timer } = setup();
    await player.getState().play(INPUT);
    const before = output.silenced;
    player.getState().stop();
    expect(output.silenced).toBe(before + 1);
    expect(timer.running()).toBe(0);
    expect(player.getState().status).toBe("idle");
  });

  it("does not book a muted part, and a solo silences the others", async () => {
    const muted = setup();
    muted.player.getState().toggleMute("p");
    await muted.player.getState().play(INPUT);
    expect(muted.played.map((t) => t.partId)).toEqual(["s"]);

    const solo = setup();
    solo.player.getState().toggleSolo("p");
    await solo.player.getState().play(INPUT);
    expect(solo.played.map((t) => t.partId)).toEqual(["p"]);
  });

  it("shows why the score could not be played", async () => {
    const { player, createOutput } = setup({
      perform: async () => {
        throw new UserFacingError("Bad score");
      },
    });
    await player.getState().play(INPUT);
    expect(player.getState()).toMatchObject({ status: "error", message: "Bad score" });
    expect(createOutput).not.toHaveBeenCalled();
  });

  it("does not start a play that was stopped while loading", async () => {
    let resolve!: (p: Performance) => void;
    const { player, played } = setup({ perform: () => new Promise((r) => (resolve = r)) });
    const playing = player.getState().play(INPUT);
    expect(player.getState().status).toBe("loading");
    player.getState().stop();
    resolve(PERFORMANCE);
    await playing;
    expect(player.getState().status).toBe("idle");
    expect(played).toEqual([]);
  });

  it("makes the sound device once and closes it on dispose", async () => {
    const { player, output, createOutput } = setup();
    await player.getState().play(INPUT);
    await player.getState().play(INPUT);
    expect(createOutput).toHaveBeenCalledTimes(1);
    player.getState().dispose();
    expect(output.closed).toBe(true);
  });
});
