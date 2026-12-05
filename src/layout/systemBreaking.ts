import type { MeasureBreak, ScoreMeasure } from "../schema/types";

import { plannedWidth, type MeasurePlan } from "./measurePlan";
import { beatsBetween, measureSegments, segmentOf, splitPoints } from "./measureSegments";

/** A line break a move sets or clears, by measure index. */
export type BreakEdit = { measureIndex: number; breakAfter: MeasureBreak | null };

/**
 * What moving music to another system changes: where its bar is split afterwards (`splitAt`
 * ticks, null = not split; ADR 0008) and the line breaks that keep the systems where they go.
 * `beats`: how many beats move; null when the whole bar (or all that is left of it) moves.
 */
export type MoveEdit = { measureIndex: number; beats: number | null; splitAt: number | null; breaks: BreakEdit[] };

/**
 * Bringing the next system's first beats up onto this one: how much the system's measures must
 * give (`room`, layout px; zero or less when it fits already) and how far a drag must already have
 * gone before this option is reached (`reach`: what the option with one beat fewer adds).
 */
export type PullOption = MoveEdit & { room: number; reach: number };

/**
 * Moving the previous system's last beats down to start this system: the width that moves
 * (`width`), and how much this system's first measure must give back of the width its bar line
 * was dragged wider by so that both fit on one line (`narrowFirst`, 0 when they fit as they are).
 */
export type PushOption = MoveEdit & { width: number; narrowFirst: number };

/** Which measures (or parts of a split bar) share a system (one line of every part), PRD FR-049 / FR-064. */
export type SystemPlan = {
  measures: MeasurePlan[];
  /**
   * Stretch the measures to the full width: every system but the last, and the last when it is
   * nearly full, unless the score's final bar line was dragged (then it ends where it was dropped).
   */
  justify: boolean;
  /** The score's last system, which ends at its final bar line. */
  final: boolean;
  /** The user asked for a new page after this system. */
  pageBreakAfter: boolean;
  /** Fewest beats first; empty when nothing follows or the system ends at a page break. */
  pullNext: PullOption[];
  /** Fewest beats first; empty on the first system or when nothing would fit a line. */
  pushIn: PushOption[];
};

/** A final system narrower than this share of the line keeps its natural width. */
const JUSTIFY_LAST_FROM = 0.6;

type Breaks = readonly Pick<ScoreMeasure, "break_after">[];

/** How a system ended: at a break the user set, at a split bar, or because the next did not fit. */
type Ending = MeasureBreak | "split" | null;

/** The narrowest a measure gets by giving back what dragging its bar line wider added. */
const undraggedWidth = (plan: MeasurePlan) => plannedWidth({ ...plan, adjust: Math.min(0, plan.adjust) });

/** The bars, whole, by index: what a split bar's parts are cut from. */
type Wholes = readonly MeasurePlan[];

/**
 * The ways to bring the next system's first beats up: one beat more each, up to all of its first
 * bar (or of the part of it there). A bar split here joins its first part on this system.
 */
function pullOptions(system: readonly MeasurePlan[], used: number, next: MeasurePlan | undefined, ended: Ending, wholes: Wholes, measures: Breaks, width: number): PullOption[] {
  if (!next || ended === "page") return [];
  const whole = wholes[next.measureIndex];
  const last = system[system.length - 1];
  // The next part continues this system's last bar: the pulled beats join that part.
  const base = used - (next.from > 0 ? plannedWidth(last) : 0);
  const clearLine: BreakEdit[] = ended === "line" ? [{ measureIndex: last.measureIndex, breakAfter: null }] : [];
  const partial = splitPoints(next).map((tick) => ({
    measureIndex: next.measureIndex,
    beats: beatsBetween(whole, next.from, tick),
    splitAt: tick,
    breaks: clearLine,
    room: base + plannedWidth(segmentOf(whole, 0, tick)) - width,
  }));
  // All of it: a whole bar keeps the line ending after it with the break it moves down from this
  // system; what is left of a split bar joins up whole and the line ends after it, as it ended at
  // the split (so the systems after it stay); a bar's first part keeps its split.
  const keepsLine =
    (ended === "line" || ended === "split") && next.to === null && !measures[next.measureIndex]?.break_after;
  const all = {
    measureIndex: next.measureIndex,
    beats: null,
    splitAt: next.to,
    breaks: keepsLine ? [...clearLine, { measureIndex: next.measureIndex, breakAfter: "line" as const }] : clearLine,
    room: base + plannedWidth(next.from > 0 ? whole : next) - width,
  };
  const options = [...partial, all];
  const addedBy = (room: number) => room - (used - width);
  return options.map((option, i) => ({ ...option, reach: i === 0 ? 0 : Math.max(0, addedBy(options[i - 1].room)) }));
}

/** The previous system's last bar (or its first part) and the system it may move down to. */
type PushFrom = {
  last: MeasurePlan;
  whole: MeasurePlan;
  /** This system's first bar. */
  first: MeasurePlan;
  /** `last` is a bar's first part: what moves joins its second part, which starts this system. */
  joinsFirst: boolean;
  /** The break the user set after the bar that ends the previous system. */
  brk: MeasureBreak | null;
  width: number;
};

/** What moves with the beats from `tick` on, if it fits a line with what is there. */
function pushPartial(from: PushFrom, tick: number): PushOption | null {
  const { last, whole, first, joinsFirst, brk, width } = from;
  const moved = segmentOf(whole, tick, null);
  const free = width - plannedWidth(moved);
  if (joinsFirst ? free < 0 : undraggedWidth(first) > free) return null;
  return {
    measureIndex: last.measureIndex,
    beats: beatsBetween(whole, tick, last.to),
    splitAt: tick,
    // The split ends the previous system now; a line break after the bar would end this one
    // right after the beats that moved.
    breaks: !joinsFirst && brk === "line" ? [{ measureIndex: last.measureIndex, breakAfter: null }] : [],
    width: plannedWidth(moved) - (joinsFirst ? plannedWidth(first) : 0),
    narrowFirst: joinsFirst ? 0 : Math.max(0, plannedWidth(first) - free),
  };
}

/**
 * The whole last bar (or its first part) moving down: the bar before it ends the previous system
 * now, with the break the moving bar had (or a line break). Needs a bar to stay behind.
 */
function pushWhole(from: PushFrom, staying: number): PushOption | null {
  const { last, whole, first, joinsFirst, brk, width } = from;
  if (staying < 1) return null;
  const free = width - plannedWidth(last);
  if (joinsFirst ? plannedWidth(whole) > width : undraggedWidth(first) > free) return null;
  const before = last.measureIndex - 1;
  const breaks: BreakEdit[] = joinsFirst
    ? [{ measureIndex: before, breakAfter: "line" }]
    : [{ measureIndex: before, breakAfter: brk ?? "line" }, ...(brk ? [{ measureIndex: last.measureIndex, breakAfter: null }] : [])];
  return {
    measureIndex: last.measureIndex,
    beats: null,
    splitAt: null,
    breaks,
    width: plannedWidth(last),
    narrowFirst: joinsFirst ? 0 : Math.max(0, plannedWidth(first) - free),
  };
}

/**
 * The ways to move the previous system's last beats down to start `system`: one beat more each,
 * up to its whole last bar (or the part of it there), when what moves fits a line with what is here.
 */
function pushOptions(previous: SystemPlan | undefined, system: SystemPlan, wholes: Wholes, measures: Breaks, width: number): PushOption[] {
  const last = previous?.measures.at(-1);
  // A bar's second part starts its system: a system that holds only that has nothing to give.
  if (!previous || !last || last.from > 0) return [];
  const from: PushFrom = {
    last,
    whole: wholes[last.measureIndex],
    first: system.measures[0],
    joinsFirst: last.to !== null,
    brk: measures[last.measureIndex]?.break_after ?? null,
    width,
  };
  // A page break cannot move into a bar: only the whole bar moves past one.
  const ticks = !from.joinsFirst && from.brk === "page" ? [] : splitPoints(last).reverse();
  const options = [...ticks.map((tick) => pushPartial(from, tick)), pushWhole(from, previous.measures.length - 1)];
  return options.filter((option): option is PushOption => option !== null);
}

/**
 * Fill systems with whole measures, greedily, honouring line and page breaks set on measures and
 * bars split across systems (their first part always ends a system). A measure wider than a
 * system gets a system of its own. `plans` are the whole bars; `measures` carry their breaks and splits.
 */
export function breakSystems(
  plans: readonly MeasurePlan[],
  measures: readonly Pick<ScoreMeasure, "break_after" | "split_at">[],
  width: number,
): SystemPlan[] {
  const segments = plans.flatMap((plan) => measureSegments(plan, measures[plan.measureIndex]?.split_at));
  const systems: SystemPlan[] = [];
  let current: MeasurePlan[] = [];
  let used = 0;
  const flush = (ended: Ending, next: MeasurePlan | undefined, last = false) => {
    if (current.length === 0) return;
    const pullNext = pullOptions(current, used, next, ended, plans, measures, width);
    const finalDragged = last && current[current.length - 1].adjust !== 0;
    const pageBreakAfter = ended === "page";
    const justify = !last || (used >= width * JUSTIFY_LAST_FROM && !finalDragged) || pageBreakAfter;
    systems.push({ measures: current, justify, final: last, pageBreakAfter, pullNext, pushIn: [] });
    current = [];
    used = 0;
  };
  segments.forEach((segment, i) => {
    if (current.length > 0 && used + plannedWidth(segment) > width) flush(null, segment);
    current.push(segment);
    used += plannedWidth(segment);
    const ended: Ending = segment.to !== null ? "split" : (measures[segment.measureIndex]?.break_after ?? null);
    if (ended) flush(ended, segments[i + 1], i === segments.length - 1);
  });
  flush(null, undefined, true);
  return systems.map((system, i) => ({ ...system, pushIn: pushOptions(systems[i - 1], system, plans, measures, width) }));
}
