import type { Performance } from "./types";
import type { AudioOutput } from "./audioOutput";
import { cueTrack, type CueTrack } from "./cues";
import type { Mix } from "./mix";
import { createPass, type Pass } from "./pass";
import type { PlayRange } from "./start";
import { tickClock, type TickClock } from "./clock";

/** Calls `tick` every `ms` until the returned function is called. */
export type Repeat = (tick: () => void, ms: number) => () => void;

/** Where playing is, in seconds at the tempo being played. */
export type SessionProgress = { position: number; duration: number; track: CueTrack };

export type SessionDeps = {
  performance: Performance;
  device: AudioOutput;
  range: PlayRange;
  /** The tempo to play at (BPM); null = the score's. */
  tempo: number | null;
  repeat: Repeat;
  /** Read at booking time, so mute and solo apply within the look-ahead. */
  mix: () => Mix;
  /** Whether to click the beats; read at booking time, so it can be switched while playing. */
  metronome: () => boolean;
  /** Whether to go back to the start of the range at its end; read as the end comes near. */
  loop: () => boolean;
  onProgress: (progress: SessionProgress) => void;
  /** The range has been played to its end. */
  onEnd: () => void;
};

export type Session = {
  /** Play on at another tempo from where playing is now (null = the score's). */
  setTempo: (tempo: number | null) => void;
  /** Hold at the current place: sound stops, the place is kept. */
  pause: () => void;
  /** Play on from where it was paused. */
  resume: () => void;
  stop: () => void;
};

/** How often the scheduler wakes, and how far ahead of the clock it books notes (seconds). */
const TICK_MS = 25;
const LOOKAHEAD = 0.15;
/** Delay before the first note (and after a tempo change), so nothing is booked in the past. */
const START_DELAY = 0.1;
const RETEMPO_DELAY = 0.03;

/**
 * One play of a range: books its notes on the output's clock (the timer only wakes it). The
 * clock is anchored to a tick: changing the tempo or resuming re-anchors at the current (or
 * paused) tick and re-books from there, so playing goes on without a jump. With loop on, the
 * next pass through the range is booked ahead as the end nears, so the seam has no gap.
 */
export function startSession(deps: SessionDeps): Session {
  const { performance, device, range } = deps;
  const kinds = new Map(performance.parts.map((part) => [part.id, part.kind]));
  let clock: TickClock = tickClock(performance);
  let floor = range.from; // the tick this pass (re)started at; progress never shows less
  let track: CueTrack;
  let current: Pass;
  let following: Pass | null = null; // the next loop pass, once booking has reached it
  let cancel = () => {};
  let tempo = deps.tempo;
  let pausedAt: number | null = null;

  const stop = () => {
    cancel();
    cancel = () => {}; // stopping twice (at the end, then by the store) is harmless
    device.silence();
  };

  const passFrom = (from: number, startAt: number) =>
    createPass({ ...deps, range: { from, to: range.to }, startAt, clock, kinds });

  /** The pass after `current`: the whole range again, its start right where `current` ends. */
  const loopPass = () => passFrom(range.from, current.startAt + clock.seconds(range.to) - clock.seconds(range.from));

  const anchor = (tick: number, delay: number) => {
    clock = tickClock(performance, tempo);
    floor = tick;
    track = cueTrack(performance, clock);
    current = passFrom(tick, device.now() + delay - clock.seconds(tick));
    following = null;
  };
  const tickNow = () => clock.tick(device.now() - current.startAt);
  const report = (tick: number) =>
    deps.onProgress({
      position: clock.seconds(Math.max(floor, tick)),
      duration: clock.seconds(performance.duration),
      track,
    });

  /** At the end of the range: go round again (loop on), or finish. False when finished. */
  const turn = (): boolean => {
    if (!deps.loop()) {
      stop();
      deps.onEnd();
      return false;
    }
    current = following ?? loopPass();
    following = null;
    floor = range.from;
    return true;
  };

  const wake = () => {
    if (tickNow() >= range.to && !turn()) return;
    const tick = tickNow();
    const horizon = clock.tick(clock.seconds(tick) + LOOKAHEAD);
    current.book(horizon);
    if (horizon > range.to && deps.loop()) {
      following ??= loopPass();
      // The same stretch of time past the end of the range, counted from its start.
      following.book(clock.tick(clock.seconds(range.from) + clock.seconds(horizon) - clock.seconds(range.to)));
    }
    report(tick);
  };

  const run = (tick: number, delay: number) => {
    anchor(tick, delay);
    cancel = deps.repeat(wake, TICK_MS);
    wake();
  };

  run(range.from, START_DELAY);

  return {
    setTempo: (next) => {
      tempo = next;
      if (pausedAt !== null) {
        anchor(pausedAt, 0); // takes effect on resume; the place shows in the new seconds
        return report(pausedAt);
      }
      const tick = Math.max(floor, tickNow());
      device.silence(); // notes booked at the old tempo
      anchor(tick, RETEMPO_DELAY);
      wake();
    },
    pause: () => {
      if (pausedAt !== null) return;
      pausedAt = Math.max(floor, tickNow());
      stop();
      report(pausedAt);
    },
    resume: () => {
      if (pausedAt === null) return;
      const tick = pausedAt;
      pausedAt = null;
      run(tick, START_DELAY);
    },
    stop,
  };
}
