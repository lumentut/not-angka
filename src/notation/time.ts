/**
 * Musical time: integer ticks, never floats or seconds. Same resolution as the backend
 * (`apps/scores/timing.py`), so a duration means the same everywhere.
 */
export const TICKS_PER_QUARTER = 480;
/** The shortest duration a score may hold (a 64th note). */
export const TICK_STEP = 30;
export const MAX_DURATION_TICKS = 16 * TICKS_PER_QUARTER;
/** The finer grid tuplet notes sound on (a triplet eighth is 160 ticks); same as the backend. */
export const TUPLET_TICK_STEP = 10;

/** The value an event is written as: a tuplet note's sounding ticks times `of / in` (160 -> 240). */
export const writtenDuration = ({ duration, tuplet }: { duration: number; tuplet?: { of: number; in: number } | null }): number =>
  tuplet ? (duration * tuplet.of) / tuplet.in : duration;

/**
 * A time signature resolved to ticks: `beats` beats of `beatTicks` each (an eighth in 6/8: the
 * editor counts, and a pickup is made of, the time signature's own beats).
 *
 * How the notes are *written* follows the pulse instead: `groupTicks` is the span whose notes
 * share a line and are spaced as one (a dotted quarter in 6/8: three eighths). In a compound meter
 * (`groupTicks` > `beatTicks`) every group is drawn under one line, whatever it holds (a dotted
 * quarter, a quarter and an eighth, three eighths), and shorter notes add lines to it. In a
 * simple meter the group is the beat and only notes shorter than a beat have lines.
 */
export type Meter = {
  beats: number;
  beatUnit: number;
  beatTicks: number;
  groupTicks: number;
  measureTicks: number;
};

const TIME_PATTERN = /^(\d{1,2})\/(1|2|4|8|16)$/;

/** 6/8, 9/8 and 12/8: eighths felt in threes. (3/8 is one bar of three eighths: left simple.) */
const isCompound = (beats: number, beatUnit: number): boolean => beatUnit === 8 && beats >= 6 && beats % 3 === 0;

/** "2/4" -> 2 beats of a quarter. Anything unreadable falls back to 4/4. */
export function parseMeter(time: string): Meter {
  const match = TIME_PATTERN.exec(time.trim());
  const beats = match ? Math.max(1, Number(match[1])) : 4;
  const beatUnit = match ? Number(match[2]) : 4;
  const beatTicks = (TICKS_PER_QUARTER * 4) / beatUnit;
  const compound = isCompound(beats, beatUnit);
  return {
    beats,
    beatUnit,
    beatTicks,
    groupTicks: compound ? beatTicks * 3 : beatTicks,
    measureTicks: beats * beatTicks,
  };
}

/** A meter written as a time signature, "3/4": the same for every spelling of it. */
export const meterName = ({ beats, beatUnit }: Pick<Meter, "beats" | "beatUnit">): string => `${beats}/${beatUnit}`;

export const isValidTime = (time: string): boolean =>
  TIME_PATTERN.test(time.trim());

/** The meter in force for every measure: a measure's own `time` holds until the next change. */
export function metersOf(
  measures: readonly { time: string | null }[],
  scoreTime: string,
): Meter[] {
  let current = parseMeter(scoreTime);
  return measures.map((m) => {
    if (m.time) current = parseMeter(m.time);
    return current;
  });
}

/**
 * A bar as the score frames it: its meter, the ticks it should hold, and how far into the meter
 * its music starts. Only a pickup bar starts late (its first note is not beat one).
 */
export type BarFrame = { meter: Meter; length: number; phase: number };

/** Whether the music can start `pickup` ticks before the first downbeat: whole beats, under a bar. */
export const isValidPickup = (pickup: number, meter: Meter): boolean =>
  pickup === 0 || (pickup > 0 && pickup < meter.measureTicks && pickup % meter.beatTicks === 0);

/** `pickup` under the time signature `time`: kept when it still fits a bar, else 0. */
export const pickupInTime = (pickup: number, time: string): number =>
  isValidPickup(pickup, parseMeter(time)) ? pickup : 0;

/** The pickup for "starts on beat `beat`" (1 = on the downbeat, no pickup). */
export const pickupForStartBeat = (meter: Meter, beat: number): number =>
  beat <= 1 || beat > meter.beats ? 0 : (meter.beats - beat + 1) * meter.beatTicks;

/** The beat a score with `pickup` starts on (1 when it has none, or one that does not fit). */
export const startBeatOf = (meter: Meter, pickup: number): number =>
  pickup && isValidPickup(pickup, meter) ? meter.beats - pickup / meter.beatTicks + 1 : 1;

type FramedMusic = {
  measures: readonly { time: string | null; text_bar?: { bars: number } | null }[];
  parts: readonly { measures: readonly { events: readonly { duration: number }[] }[] }[];
};

const contentOf = (music: FramedMusic, index: number): number =>
  Math.max(0, ...music.parts.map((p) => totalTicks(p.measures[index]?.events ?? [])));

/**
 * Every bar's frame. With a pickup (that fits the first bar), the first bar holds just the pickup
 * and starts that far before its bar's end; the final bar holds the rest of a bar, unless its
 * music already runs past that (a score still being written), when it is a full bar again.
 */
export function framesOf(music: FramedMusic, scoreTime: string, pickup = 0): BarFrame[] {
  const meters = metersOf(music.measures, scoreTime);
  const lead = meters.length && isValidPickup(pickup, meters[0]) ? pickup : 0;
  const last = meters.length - 1;
  return meters.map((meter, index) => {
    // A text bar stands for whole bars of rest, however the score starts or ends.
    const textBar = music.measures[index].text_bar;
    if (textBar) return { meter, length: textBar.bars * meter.measureTicks, phase: 0 };
    if (lead && index === 0) return { meter, length: lead, phase: meter.measureTicks - lead };
    const rest = meter.measureTicks - lead;
    const shortEnd = lead && index === last && contentOf(music, index) <= rest;
    return { meter, length: shortEnd ? rest : meter.measureTicks, phase: 0 };
  });
}

/** The beamed group (a beat in a simple meter, three eighths in 6/8) that tick `at` of a bar falls in. */
export const groupOf = ({ meter, phase }: Pick<BarFrame, "meter" | "phase">, at: number): number =>
  Math.floor((at + phase) / meter.groupTicks);

/** Where each beat of a frame starts, in ticks from the start of the bar. */
export const beatOnsets = ({ meter, length, phase }: BarFrame): number[] =>
  Array.from({ length: Math.ceil((phase + length) / meter.beatTicks) }, (_, beat) => beat * meter.beatTicks - phase).filter(
    (onset) => onset >= 0 && onset < length,
  );

/**
 * The start of the beat that tick `at` of a bar falls in (a pickup bar's beats count from the
 * downbeat it leads to). Whatever is written there, a digit or a continuation dot, is that beat.
 */
export const beatStartOf = ({ meter, phase }: Pick<BarFrame, "meter" | "phase">, at: number): number =>
  Math.max(0, Math.floor((at + phase) / meter.beatTicks) * meter.beatTicks - phase);

/** Snap a duration to the tick grid and the allowed range. */
export const clampDuration = (ticks: number): number =>
  Math.min(
    MAX_DURATION_TICKS,
    Math.max(TICK_STEP, Math.round(ticks / TICK_STEP) * TICK_STEP),
  );

/** Total length of a list of events. */
export const totalTicks = (events: readonly { duration: number }[]): number =>
  events.reduce((sum, e) => sum + e.duration, 0);
