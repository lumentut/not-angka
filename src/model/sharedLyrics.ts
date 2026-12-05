import type { ScoreEvent, ScoreMeasure, ScoreMusic, SharedLyrics } from "../schema/types";

import { holdsTickIn } from "./tickRanges";
import { hiddenAt, neighbouring, withOnsets } from "./unisons";

/**
 * Parts sharing lyrics (ADR 0014): neighbouring parts that sing the words of the bottom one (the
 * last in a group) over a stretch of a bar. Every part keeps its own copy of the syllables (to be
 * sung later); only the bottom part's are drawn, and edits there are copied to the others.
 */

type Shared = Pick<ScoreMeasure, "shared_lyrics">;

/** The bar's shared-lyrics groups. */
export const sharedLyricsOf = (measure: Shared | undefined): SharedLyrics[] => measure?.shared_lyrics ?? [];

/** Whether the part's syllables at a tick are not drawn: it shares the lyrics of a part below it there. */
export const lyricsHiddenAt = (measure: Shared | undefined, partId: string, tick: number): boolean =>
  sharedLyricsOf(measure).some((g) => g.parts.slice(0, -1).includes(partId) && holdsTickIn(g, tick));

const lyricsKey = (event: ScoreEvent) => JSON.stringify(event.lyrics);

/**
 * A part's events with the syllables of the source part: each note gets the syllables of the
 * source's note that starts at the same tick (none when the source has no note starting there).
 * Notes where `keeps` says so are left alone: where the part is merged into the row above (ADR
 * 0012), its words come from that part instead.
 */
export function withSourceLyrics(
  events: readonly ScoreEvent[],
  source: readonly ScoreEvent[],
  range: Pick<SharedLyrics, "from" | "to">,
  keeps: (onset: number) => boolean = () => false,
): ScoreEvent[] {
  const sourceAt = new Map(
    withOnsets(source).flatMap(({ onset, event }) => (event.type === "note" ? [[onset, event] as const] : [])),
  );
  let changed = false;
  const next = withOnsets(events).map(({ onset, event }) => {
    if (event.type !== "note" || !holdsTickIn(range, onset) || keeps(onset)) return event;
    const lyrics = sourceAt.get(onset)?.lyrics ?? [];
    if (lyricsKey(event) === JSON.stringify(lyrics)) return event;
    changed = true;
    return { ...event, lyrics: [...lyrics] };
  });
  return changed ? next : (events as ScoreEvent[]);
}

/** The score with every group's parts holding the bottom part's syllables. Same score when nothing changes. */
export function syncSharedLyrics(music: ScoreMusic): ScoreMusic {
  let next = music;
  music.measures.forEach((measure, measureIndex) => {
    for (const group of sharedLyricsOf(measure)) {
      const source = next.parts.find((p) => p.id === group.parts[group.parts.length - 1]);
      if (!source) continue;
      const sourceEvents = source.measures[measureIndex]?.events ?? [];
      next = {
        ...next,
        parts: next.parts.map((part) => {
          if (!group.parts.slice(0, -1).includes(part.id)) return part;
          const events = part.measures[measureIndex]?.events ?? [];
          const synced = withSourceLyrics(events, sourceEvents, group, (onset) => hiddenAt(measure, part.id, onset));
          if (synced === events) return part;
          return { ...part, measures: part.measures.map((m, i) => (i === measureIndex ? { events: synced } : m)) };
        }),
      };
    }
  });
  return next.parts.every((p, i) => p === music.parts[i]) ? music : next;
}

/** The score without groups that no longer hold (a part was removed or moved away). Same score when all hold. */
export function keepValidSharedLyrics(music: ScoreMusic): ScoreMusic {
  let changed = false;
  const measures = music.measures.map((measure) => {
    const groups = sharedLyricsOf(measure);
    const kept = groups.filter((g) => {
      const indices = g.parts.map((id) => music.parts.findIndex((p) => p.id === id));
      return g.parts.length >= 2 && indices.every((i) => i >= 0) && neighbouring(indices);
    });
    if (kept.length === groups.length) return measure;
    changed = true;
    return { ...measure, shared_lyrics: kept };
  });
  return changed ? { ...music, measures } : music;
}
