import type { Direction, DynamicLevel, ScoreMusic } from "../schema/types";

import { targetKey } from "../cursor/target";
import type { ElementBox } from "./elementBoxes";
import { dynamicBox, dynamicWidth, DESCENT_EM } from "../rendering/dynamicGlyphs";
import { CHORD_LIFT, hiddenByChord, RIT_LIFT } from "./floating";
import { chordCenter, chordMarks, chordSpans, fermataMarks, type Span } from "./markings";
import { holdsTick } from "./measureSegments";
import { NOTATION, textWidth } from "./notationMetrics";
import type { MeasureBounds, SystemLayout } from "./systemLayout";

/**
 * Directions above the system (ADR 0011): dynamics ("mp"), expression text ("sotto voce"),
 * hairpins and ritardandos ("rit.", ADR 0086), floating over the beat lines. A mark that spans
 * notes and runs on to a later system is drawn in parts, open where it goes on, as ties are.
 */
type Unlifted =
  | { kind: "dynamic"; key: string; x: number; text: string }
  | { kind: "text"; key: string; x: number; text: string }
  | { kind: "hairpin"; key: string; x1: number; x2: number; shape: "cresc" | "dim"; openStart: boolean; openEnd: boolean }
  | { kind: "ritardando"; key: string; x1: number; x2: number; openStart: boolean; openEnd: boolean };
/** `lift`: how far it rides above its baseline to clear a chord it meets (0: it meets none). */
export type PlacedDirection = Unlifted & { lift: number };

/** One system's directions and the baseline they sit on (system coordinates). */
export type SystemDirections = { y: number; items: PlacedDirection[] };

/**
 * Where a direction rests: over the beat lines (the first, longest duration line is
 * `durationLineOffset` above the digits), over the first row's bar lines, and above a chord it
 * meets (see `CHORD_LIFT`). It floats: no room is kept for it, so directions never move the notation, the chords or
 * the space between systems; they are drawn over whatever is above the row.
 */
export const directionBaseline = (headroom: number): number =>
  headroom + NOTATION.digitY - NOTATION.durationLineOffset - NOTATION.beatLineGap - DESCENT_EM * NOTATION.dynamicSize;

const keyOf = (measureId: string, d: Pick<Direction, "at" | "type">) =>
  targetKey({ kind: "direction", measureId, at: d.at, type: d.type });

/** Where a tick of a bar is drawn: its system and x (a column's centre, else the bar's end). */
type Spot = { system: number; x: number };

function spotOf(systems: readonly SystemLayout[], measureId: string, at: number): Spot | null {
  for (const [system, layout] of systems.entries()) {
    const bounds = layout.measures.find((m) => m.measureId === measureId && holdsTick(m, at));
    if (bounds) return { system, x: xOf(bounds, at) };
  }
  // Past the last column of the bar (a hairpin to its end): where its last part ends.
  for (const [system, layout] of systems.entries().toArray().toReversed()) {
    const bounds = layout.measures.find((m) => m.measureId === measureId);
    if (bounds) return { system, x: bounds.barX - NOTATION.measurePad };
  }
  return null;
}

/** A column's centre, or the start of the bar's music when no column sits at `at`. */
const xOf = (bounds: MeasureBounds, at: number): number =>
  bounds.centers.get(at) ?? (at > 0 ? bounds.barX - NOTATION.measurePad : bounds.x + NOTATION.measurePad + NOTATION.slot / 2);

/** Air between a dynamic and a hairpin that starts or ends at it. */
const DYNAMIC_GAP = 3;

const dynamicHalf = (level: string) => dynamicWidth(level as DynamicLevel, NOTATION.dynamicSize) / 2 + DYNAMIC_GAP;

/** The dynamic drawn at a spot, if any: a hairpin starts after it and ends before it. */
function dynamicAt(music: ScoreMusic, measureId: string, at: number): string | null {
  const measure = music.measures.find((m) => m.id === measureId);
  if (hiddenByChord(measure, at)) return null;
  const found = (measure?.directions ?? []).find((d) => d.type === "dynamic" && d.at === at);
  return found?.type === "dynamic" ? found.level : null;
}

type Spanning = Extract<Direction, { end: unknown }>;

/** One system's part of a mark that spans notes: from `x1` to `x2`, open where it goes on. */
type SpanPart = { system: number; x1: number; x2: number; openStart: boolean; openEnd: boolean };

/** A span's parts, one per system it reaches; `x1` and `x2` are where its two ends are drawn. */
function spanParts(
  systems: readonly SystemLayout[],
  from: Spot,
  to: Spot,
  x1: number,
  x2: number,
): SpanPart[] {
  if (to.system < from.system) return [];
  return systems.slice(from.system, to.system + 1).map((layout, i) => {
    const system = from.system + i;
    const last = layout.measures.at(-1);
    return {
      system,
      x1: system === from.system ? x1 : layout.left,
      x2: system === to.system ? x2 : (last?.barX ?? layout.width) - NOTATION.measurePad,
      openStart: system !== from.system,
      openEnd: system !== to.system,
    };
  });
}

type SpanPlacer<T extends Spanning["type"]> = (
  music: ScoreMusic,
  measureId: string,
  direction: Extract<Spanning, { type: T }>,
  from: Spot,
  to: Spot,
) => { x1: number; x2: number; item: (part: Omit<SpanPart, "system">) => Unlifted };

/** Where each kind of span starts and ends, and what its parts are. */
const SPAN_PLACERS: { [T in Spanning["type"]]: SpanPlacer<T> } = {
  // Clear of the dynamics at its ends.
  hairpin: (music, measureId, hairpin, from, to) => {
    const startDynamic = dynamicAt(music, measureId, hairpin.at);
    const endDynamic = dynamicAt(music, hairpin.end.measure, hairpin.end.at);
    const key = keyOf(measureId, hairpin);
    return {
      x1: from.x + (startDynamic ? dynamicHalf(startDynamic) : 0),
      x2: to.x - (endDynamic ? dynamicHalf(endDynamic) : 0),
      item: (part) => ({ kind: "hairpin", key, shape: hairpin.shape, ...part }),
    };
  },
  // From the left edge of its first note to the right edge of its last: the last is slowed too.
  ritardando: (_music, measureId, ritardando, from, to) => {
    const key = keyOf(measureId, ritardando);
    return {
      x1: from.x - NOTATION.slot / 2,
      x2: to.x + NOTATION.slot / 2,
      item: (part) => ({ kind: "ritardando", key, ...part }),
    };
  },
};

function placeSpan(
  music: ScoreMusic,
  systems: readonly SystemLayout[],
  measureId: string,
  direction: Spanning,
  out: Unlifted[][],
) {
  const from = spotOf(systems, measureId, direction.at);
  const to = spotOf(systems, direction.end.measure, direction.end.at);
  if (!from || !to) return;
  const placer = SPAN_PLACERS[direction.type] as SpanPlacer<Spanning["type"]>;
  const { x1, x2, item } = placer(music, measureId, direction, from, to);
  for (const { system, ...part } of spanParts(systems, from, to, x1, x2)) out[system].push(item(part));
}

/** Every system's directions, by system index. */
export function layoutDirections(music: ScoreMusic, systems: readonly SystemLayout[]): SystemDirections[] {
  const out: Unlifted[][] = systems.map(() => []);
  for (const measure of music.measures)
    for (const direction of measure.directions ?? []) {
      if (direction.type === "hairpin" || direction.type === "ritardando") {
        placeSpan(music, systems, measure.id, direction, out);
        continue;
      }
      if (direction.type === "dynamic" && hiddenByChord(measure, direction.at)) continue;
      const spot = spotOf(systems, measure.id, direction.at);
      if (!spot) continue;
      const key = keyOf(measure.id, direction);
      out[spot.system].push(
        direction.type === "dynamic"
          ? { kind: "dynamic", key, x: spot.x, text: direction.level }
          : { kind: "text", key, x: spot.x - NOTATION.slot / 2, text: direction.text },
      );
    }
  return systems.map((system, i) => {
    const chords = onChordLine(music, system);
    return {
      y: directionBaseline(system.headroom),
      items: out[i].map((item) => ({ ...item, lift: liftOf(item, meetsChord(extentOf(item), chords), system.headroom) })),
    };
  });
}

/**
 * How far above the direction baseline an item is drawn. A dynamic's or expression's baseline is
 * close over the duration lines; "rit." is larger and set on its centre line, so it stands on the
 * chords' line instead, and above the chord where it meets one.
 */
function liftOf(item: Unlifted, overChord: boolean, headroom: number): number {
  if (item.kind !== "ritardando") return overChord ? CHORD_LIFT : 0;
  return directionBaseline(headroom) - chordCenter(headroom) + (overChord ? RIT_LIFT : 0);
}

/** What a direction rides over: the chords and the fermatas, which share their line. */
const onChordLine = (music: ScoreMusic, system: SystemLayout): Span[] => [
  ...chordSpans(chordMarks(music, system)),
  ...fermataMarks(music, system).map(({ x }): Span => [x - NOTATION.fermataHalfWidth, x + NOTATION.fermataHalfWidth]),
];

/** Where a direction is drawn along the row. */
function extentOf(item: Unlifted): Span {
  if (item.kind === "hairpin" || item.kind === "ritardando") return [item.x1, item.x2];
  if (item.kind === "text") return [item.x - 2, item.x - 2 + textWidth(item.text, NOTATION.expressionSize) * 1.1 + 4];
  const half = dynamicWidth(item.text as DynamicLevel, NOTATION.dynamicSize) / 2;
  return [item.x - half, item.x + half];
}

const meetsChord = ([left, right]: Span, chords: readonly Span[]): boolean =>
  chords.some(([from, to]) => left < to + DYNAMIC_GAP && from - DYNAMIC_GAP < right);

/** A box around each direction (a span's parts share its key), above the selection overlay's notes. */
export function directionBoxes({ y: baseline, items }: SystemDirections): ElementBox[] {
  const height = NOTATION.dynamicSize + 4;
  return items.map((item) => {
    const y = baseline - item.lift;
    const top = y - NOTATION.dynamicSize;
    // "rit." is set on its centre line, the others on a baseline.
    if (item.kind === "ritardando")
      return { key: item.key, x: item.x1, y: y - NOTATION.ritSize / 2 - 2, width: Math.max(NOTATION.slot, item.x2 - item.x1), height: NOTATION.ritSize + 4 };
    if (item.kind === "hairpin") return { key: item.key, x: item.x1, y: top, width: Math.max(NOTATION.slot, item.x2 - item.x1), height };
    if (item.kind === "dynamic") return { key: item.key, ...dynamicBox(item.text as DynamicLevel, item.x, y, NOTATION.dynamicSize) };
    const width = Math.max(NOTATION.slot, textWidth(item.text, NOTATION.expressionSize) * 1.1 + 4);
    return { key: item.key, x: item.x - 2, y: top, width, height };
  });
}
