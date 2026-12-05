import type { ScoreEvent, ScoreMeasure, ScoreMusic, ScorePart, Unison } from "../schema/types";

import { plays } from "./partSpan";
import { coversRange as covers } from "./tickRanges";

/**
 * Parts singing in unison (ADR 0012): neighbouring parts that sing the same notes and lyrics are
 * drawn as one row ("SA."). A group covers ticks `from`..`to` of a bar (`to` null = its end).
 * Over the whole bar only the first part holds the notes and the others hold none (playback gives
 * them the first one's). Over part of a bar every part keeps its own notes, the same inside the
 * range, and the editor hides the others' there.
 */

type Groups = Pick<ScoreMeasure, "unisons">;

/** A group as stored, or as an older list of part ids (the whole bar). */
const asUnison = (group: Unison | string[]): Unison =>
  Array.isArray(group) ? { parts: group, from: 0, to: null } : group;

/** The unison groups of a bar. */
export const unisonsOf = (measure: Groups | undefined): Unison[] =>
  (measure?.unisons ?? []).map((g) => asUnison(g as Unison | string[]));

/** Whether a group covers the whole bar (its lower parts then hold no notes). */
export const coversWholeBar = (group: Pick<Unison, "from" | "to">): boolean => group.from === 0 && group.to === null;

/** Whether a group covers the ticks `from`..`to` of its bar (`to` null = to the bar's end). */
export const coversRange = (group: Pick<Unison, "from" | "to">, from: number, to: number | null): boolean =>
  covers(group, { from, to });

/** Whether the part sings another part's notes over the whole bar (it holds none there). */
export const follows = (measure: Groups | undefined, partId: string): boolean =>
  unisonsOf(measure).some((g) => coversWholeBar(g) && g.parts.slice(1).includes(partId));

/** Whether the part's notes at `tick` are hidden: it sings in the row of a part above it there. */
export const hiddenAt = (measure: Groups | undefined, partId: string, tick: number): boolean =>
  unisonsOf(measure).some(
    (g) => g.parts.slice(1).includes(partId) && g.from <= tick && (g.to === null || tick < g.to),
  );

/** Whether the part is merged into the row above over all of ticks `from`..`to` of the bar. */
export const mergedOver = (measure: Groups | undefined, partId: string, from: number, to: number | null): boolean =>
  unisonsOf(measure).some((g) => g.parts.slice(1).includes(partId) && coversRange(g, from, to));

/** A piece of a bar on a system: ticks `from`..`to` (null = the bar's end). */
export type BarPiece = { measure: Groups | undefined; from: number; to: number | null };

/**
 * The parts a part leads over every one of these pieces of bars (the same parts each time), or
 * undefined. Only then does the system draw the group as one row with the joined abbreviations.
 */
export function groupLedThroughout(pieces: readonly BarPiece[], partId: string): string[] | undefined {
  const led = (piece: BarPiece) =>
    unisonsOf(piece.measure).find((g) => g.parts[0] === partId && coversRange(g, piece.from, piece.to))?.parts;
  const first = pieces.length > 0 ? led(pieces[0]) : undefined;
  if (!first) return undefined;
  return pieces.every((piece) => led(piece)?.join("+") === first.join("+")) ? first : undefined;
}

/** "S." + "A." = "SA.": the abbreviations without their full stops, joined, with one at the end. */
export function joinedLabel(parts: readonly Pick<ScorePart, "abbreviation">[]): string {
  const bare = parts.map((p) => p.abbreviation.trim().replace(/\.$/, ""));
  const dotted = parts.some((p) => p.abbreviation.trim().endsWith("."));
  const joined = bare.join("");
  return joined && dotted ? `${joined}.` : joined;
}

/** Every joined label the score uses (for the room the widest label needs). */
export function joinedLabels(music: ScoreMusic): string[] {
  const byId = new Map(music.parts.map((p) => [p.id, p]));
  const labels = new Set(
    music.measures.flatMap((m) =>
      unisonsOf(m).map((group) => joinedLabel(group.parts.flatMap((id) => byId.get(id) ?? []))),
    ),
  );
  return [...labels];
}

/** What a part sings in a bar: its own notes, or its lead part's when it follows one over the whole bar. */
export function sungEvents(music: ScoreMusic, partIndex: number, measureIndex: number): ScoreEvent[] {
  const part = music.parts[partIndex];
  const lead = unisonsOf(music.measures[measureIndex]).find(
    (g) => coversWholeBar(g) && g.parts.slice(1).includes(part.id),
  )?.parts[0];
  const source = music.parts.find((p) => p.id === lead) ?? part;
  return source.measures[measureIndex]?.events ?? [];
}

/** Each event with its start, in ticks from the bar's start. */
export const withOnsets = (events: readonly ScoreEvent[]): { onset: number; event: ScoreEvent }[] => {
  let tick = 0;
  return events.map((event) => {
    const placed = { onset: tick, event };
    tick += event.duration;
    return placed;
  });
};

/** Where events start, and where the last one ends. */
export const edgesOf = (events: readonly ScoreEvent[]): Set<number> =>
  new Set([...withOnsets(events).map((e) => e.onset), events.reduce((sum, e) => sum + e.duration, 0)]);

/** The events that start inside ticks `from`..`to` (null = to the end). */
export const eventsWithin = (events: readonly ScoreEvent[], from: number, to: number | null): ScoreEvent[] =>
  withOnsets(events)
    .filter(({ onset }) => onset >= from && (to === null || onset < to))
    .map(({ event }) => event);

/** What makes two events sound the same and look the same in the row: everything but ids, beams and lyrics. */
const noteOf = (event: ScoreEvent): string =>
  JSON.stringify([
    event.type,
    event.type === "note" ? event.degree : 0,
    event.octave,
    event.accidental,
    event.duration,
    event.tie,
    event.tuplet ? `${event.tuplet.of}:${event.tuplet.in}` : null,
  ]);

/** An event's syllables as text, hyphens, extenders and joins (not their placement); trailing empty verses dropped. */
const lyricsOf = (event: ScoreEvent): string => {
  const lyrics = event.lyrics.map((l) => (l && l.text.trim() !== "" ? [l.text, l.hyphen, l.extender, !!l.join] : null));
  while (lyrics.length > 0 && lyrics[lyrics.length - 1] === null) lyrics.pop();
  return JSON.stringify(lyrics);
};

const NO_LYRICS = JSON.stringify([]);

/** Whether two runs of events hold the same notes (lyrics aside). */
export const sameNotes = (a: readonly ScoreEvent[], b: readonly ScoreEvent[]): boolean =>
  a.length === b.length && a.every((event, i) => noteOf(event) === noteOf(b[i]));

/** Whether another part's syllables fit the lead's: none, or the same. Merged, the row shows the lead's. */
const lyricsFit = (lead: readonly ScoreEvent[], other: readonly ScoreEvent[]): boolean =>
  other.every((event, i) => lyricsOf(event) === NO_LYRICS || lyricsOf(event) === lyricsOf(lead[i]));

/** Each part's events inside ticks `from`..`to`, or null when a part has no note edge at both ends. */
function runsWithin(bars: readonly (readonly ScoreEvent[])[], from: number, to: number | null): ScoreEvent[][] | null {
  const edges = to === null ? [from] : [from, to];
  if (!bars.every((events) => edges.every((tick) => edgesOf(events).has(tick)))) return null;
  return bars.map((events) => eventsWithin(events, from, to));
}

/**
 * Whether parts can merge over ticks `from`..`to`: notes that start and end on the range's edges,
 * the same notes inside it, and the other parts' lyrics there empty or the same as the lead's.
 */
export function canSingTogether(bars: readonly (readonly ScoreEvent[])[], from: number, to: number | null): boolean {
  const runs = runsWithin(bars, from, to);
  return runs !== null && runs.every((run) => sameNotes(runs[0], run) && lyricsFit(runs[0], run));
}

/** Whether parts merged over part of a bar still sing the same notes there (lyrics follow the lead). */
function sameNotesOver(bars: readonly (readonly ScoreEvent[])[], from: number, to: number | null): boolean {
  const runs = runsWithin(bars, from, to);
  return runs !== null && runs.every((run) => sameNotes(runs[0], run));
}

/** Whether the part indices are neighbours in score order (one after the other). */
export const neighbouring = (indices: readonly number[]): boolean =>
  indices.every((index, i) => i === 0 || index === indices[i - 1] + 1);

/** Whether a stored group still holds (see the module comment). */
function holds(music: ScoreMusic, group: Unison, measureIndex: number): boolean {
  const indices = group.parts.map((id) => music.parts.findIndex((p) => p.id === id));
  if (group.parts.length < 2 || indices.some((i) => i < 0) || !neighbouring(indices)) return false;
  const parts = indices.map((i) => music.parts[i]);
  if (!parts.every((p) => plays(music, p, measureIndex))) return false;
  const bars = parts.map((p) => p.measures[measureIndex]?.events ?? []);
  if (coversWholeBar(group)) return bars.slice(1).every((events) => events.length === 0);
  return sameNotesOver(bars, group.from, group.to);
}

/**
 * The score without unison groups that no longer hold (a part was typed or pasted into, removed or
 * moved, or a note inside a part-bar group changed in one part only). Returns the same score when
 * every group holds.
 */
export function keepValidUnisons(music: ScoreMusic): ScoreMusic {
  let changed = false;
  const measures = music.measures.map((measure, measureIndex) => {
    const groups = unisonsOf(measure);
    const kept = groups.filter((group) => holds(music, group, measureIndex));
    if (kept.length === groups.length) return measure;
    changed = true;
    return { ...measure, unisons: kept };
  });
  return changed ? { ...music, measures } : music;
}

/** A bar's events with the lead's syllables on the ones inside a part-bar group of `partId`. */
function withLeadLyrics(music: ScoreMusic, measureIndex: number, part: ScorePart): ScoreEvent[] {
  const events = part.measures[measureIndex]?.events ?? [];
  let next = events;
  for (const group of unisonsOf(music.measures[measureIndex])) {
    if (coversWholeBar(group) || !group.parts.slice(1).includes(part.id)) continue;
    const lead = music.parts.find((p) => p.id === group.parts[0])?.measures[measureIndex]?.events ?? [];
    const runs = runsWithin([lead, next], group.from, group.to);
    if (!runs || !sameNotes(runs[0], runs[1])) continue;
    // The lead's event at the same place, for each of this part's events inside the range.
    const leadEvent = new Map(runs[1].map((event, i) => [event.id, runs[0][i]]));
    next = next.map((event) => {
      const source = leadEvent.get(event.id);
      if (!source || event.type !== "note" || lyricsOf(event) === lyricsOf(source)) return event;
      return { ...event, lyrics: source.lyrics };
    });
  }
  return next;
}

/**
 * The score with the lower parts of part-bar groups singing the lead's syllables there (the row
 * shows the lead's), so writing lyrics in the merged row never splits it. Returns the same score
 * when nothing changes.
 */
export function syncUnisonLyrics(music: ScoreMusic): ScoreMusic {
  let changed = false;
  const parts = music.parts.map((part) => {
    let partChanged = false;
    const measures = part.measures.map((measure, measureIndex) => {
      const events = withLeadLyrics(music, measureIndex, part);
      if (events === measure.events) return measure;
      partChanged = true;
      return { events };
    });
    if (!partChanged) return part;
    changed = true;
    return { ...part, measures };
  });
  return changed ? { ...music, parts } : music;
}
