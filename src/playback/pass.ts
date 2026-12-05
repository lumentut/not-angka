import type { PartKind } from "../schema/types";

import type { TickClock } from "./clock";
import type { Performance } from "./types";
import type { AudioOutput } from "./audioOutput";
import { clicksIn } from "./metronome";
import type { Mix } from "./mix";
import { dueNotes } from "./schedule";
import { notesIn, type PlayRange } from "./start";

export type PassDeps = {
  performance: Performance;
  device: AudioOutput;
  /** The part of the range this pass plays (a resumed pass starts part-way). */
  range: PlayRange;
  /** When (output clock) tick 0 of the performance would sound in this pass. */
  startAt: number;
  clock: TickClock;
  kinds: ReadonlyMap<string, PartKind>;
  /** Read at booking time, so mute, solo and the metronome switch apply within the look-ahead. */
  mix: () => Mix;
  metronome: () => boolean;
};

/** One run through a range, booked bit by bit up to a horizon. */
export type Pass = {
  /** When tick 0 sounds in this pass; the clock reads ticks against it. */
  startAt: number;
  /** Book the notes and clicks that start before `untilTick` and are not booked yet. */
  book: (untilTick: number) => void;
};

export function createPass(deps: PassDeps): Pass {
  const { device, startAt, clock } = deps;
  const notes = notesIn(deps.performance.notes, deps.range);
  const clicks = clicksIn(deps.performance.measures, deps.range);
  let next = 0;
  let nextClick = 0;

  const bookNotes = (untilTick: number) => {
    const { due, next: after } = dueNotes(notes, next, untilTick, deps.mix());
    next = after;
    for (const note of due)
      device.play({
        partId: note.part_id,
        pitch: note.pitch,
        at: startAt + clock.seconds(note.start),
        duration: clock.seconds(note.start + note.duration) - clock.seconds(note.start),
        level: note.level ?? 1,
        kind: deps.kinds.get(note.part_id) ?? "vocal",
      });
  };

  const bookClicks = (untilTick: number) => {
    const on = deps.metronome();
    for (; nextClick < clicks.length && clicks[nextClick].start < untilTick; nextClick += 1)
      if (on) device.click(startAt + clock.seconds(clicks[nextClick].start), clicks[nextClick].downbeat);
  };

  return {
    startAt,
    book: (untilTick) => {
      bookNotes(untilTick);
      bookClicks(untilTick);
    },
  };
}
