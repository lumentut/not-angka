import type { ScoreEvent, ScoreMusic } from "../schema/types";

/** Where an event sits in the score. */
export type EventLocation = {
  partIndex: number;
  measureIndex: number;
  eventIndex: number;
  event: ScoreEvent;
};

/** Find an event by id, or null when no part holds it. */
export function locateEvent(
  music: ScoreMusic,
  eventId: string,
): EventLocation | null {
  for (const [partIndex, part] of music.parts.entries()) {
    for (const [measureIndex, measure] of part.measures.entries()) {
      const eventIndex = measure.events.findIndex((e) => e.id === eventId);
      if (eventIndex >= 0)
        return {
          partIndex,
          measureIndex,
          eventIndex,
          event: measure.events[eventIndex],
        };
    }
  }
  return null;
}

/** The events of one part in reading order (across measures). */
export const partEvents = (music: ScoreMusic, partIndex: number): ScoreEvent[] =>
  music.parts[partIndex]?.measures.flatMap((m) => m.events) ?? [];

/** The event before (-1) or after (+1) an event in its part, across bar lines; null at an end. */
export function neighbourEvent(
  music: ScoreMusic,
  eventId: string,
  direction: -1 | 1,
): ScoreEvent | null {
  const at = locateEvent(music, eventId);
  if (!at) return null;
  const events = partEvents(music, at.partIndex);
  const index = events.findIndex((e) => e.id === eventId);
  return events[index + direction] ?? null;
}

/** Every event id of the score, in part order then reading order. */
export const allEventIds = (music: ScoreMusic): string[] =>
  music.parts.flatMap((p) => p.measures.flatMap((m) => m.events.map((e) => e.id)));

/** The part each event belongs to: event id -> part id. */
export const eventParts = (music: ScoreMusic): Map<string, string> =>
  new Map(
    music.parts.flatMap((part) =>
      part.measures.flatMap((measure) => measure.events.map((e): [string, string] => [e.id, part.id])),
    ),
  );

