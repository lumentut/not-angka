import type { DirectionType } from "../schema/types";

/**
 * What can be selected on the canvas. Selection lives in the editor session (never inside the
 * score), as string keys so a set of them is cheap to compare and the SVG can carry one in a
 * `data-target` attribute. Ids only use [A-Za-z0-9_-], so ":" is a safe separator.
 */
export type SelectionTarget =
  | { kind: "event"; eventId: string }
  | { kind: "lyric"; eventId: string; line: number }
  | { kind: "measure"; partId: string; measureId: string }
  /** A chord symbol: its bar and its position in ticks from the bar's start. */
  | { kind: "chord"; measureId: string; at: number }
  /** A direction above the system (ADR 0011): its bar, position and type (one of each per position). */
  | { kind: "direction"; measureId: string; at: number; type: DirectionType };

/** A syllable: its note and lyric line. */
export type LyricTarget = { eventId: string; line: number };

type KeyCodecs = {
  [K in SelectionTarget["kind"]]: {
    prefix: string;
    encode: (t: Extract<SelectionTarget, { kind: K }>) => string[];
    decode: (parts: string[]) => Extract<SelectionTarget, { kind: K }> | null;
  };
};

const CODECS: KeyCodecs = {
  event: {
    prefix: "e",
    encode: (t) => [t.eventId],
    decode: ([eventId]) => (eventId ? { kind: "event", eventId } : null),
  },
  lyric: {
    prefix: "l",
    encode: (t) => [t.eventId, String(t.line)],
    decode: ([eventId, line]) =>
      eventId && /^\d+$/.test(line ?? "")
        ? { kind: "lyric", eventId, line: Number(line) }
        : null,
  },
  measure: {
    prefix: "m",
    encode: (t) => [t.partId, t.measureId],
    decode: ([partId, measureId]) =>
      partId && measureId ? { kind: "measure", partId, measureId } : null,
  },
  chord: {
    prefix: "c",
    encode: (t) => [t.measureId, String(t.at)],
    decode: ([measureId, at]) =>
      measureId && /^\d+$/.test(at ?? "") ? { kind: "chord", measureId, at: Number(at) } : null,
  },
  direction: {
    prefix: "d",
    encode: (t) => [t.measureId, String(t.at), t.type],
    decode: ([measureId, at, type]) =>
      measureId && /^\d+$/.test(at ?? "") && isDirectionType(type)
        ? { kind: "direction", measureId, at: Number(at), type }
        : null,
  },
};

const DIRECTION_TYPES: readonly DirectionType[] = ["dynamic", "text", "hairpin", "ritardando"];
const isDirectionType = (type: string | undefined): type is DirectionType =>
  DIRECTION_TYPES.includes(type as DirectionType);

export function targetKey(target: SelectionTarget): string {
  const codec = CODECS[target.kind] as KeyCodecs["event"];
  return [codec.prefix, ...codec.encode(target as never)].join(":");
}

export function parseTarget(key: string): SelectionTarget | null {
  const [prefix, ...rest] = key.split(":");
  const codec = Object.values(CODECS).find((c) => c.prefix === prefix);
  return codec ? codec.decode(rest) : null;
}

/** The note or rest a target sits on (a syllable's note); null for a measure or a chord. */
export const eventIdOf = (target: SelectionTarget): string | null =>
  "eventId" in target ? target.eventId : null;

export const eventKey = (eventId: string) =>
  targetKey({ kind: "event", eventId });

/** The event ids among selection keys (lyrics count as their note). */
export function selectedEventIds(selection: readonly string[]): string[] {
  const ids = new Set<string>();
  for (const key of selection) {
    const target = parseTarget(key);
    const eventId = target && eventIdOf(target);
    if (eventId) ids.add(eventId);
  }
  return [...ids];
}

/** The selected syllables: their note and lyric line. */
export const selectedLyrics = (selection: readonly string[]): LyricTarget[] =>
  selection.flatMap((key) => {
    const target = parseTarget(key);
    return target?.kind === "lyric" ? [{ eventId: target.eventId, line: target.line }] : [];
  });

/** The last selected target: where input goes and what the properties panel shows. */
export const focusTarget = (
  selection: readonly string[],
): SelectionTarget | null =>
  selection.length ? parseTarget(selection[selection.length - 1]) : null;
