import type { ScoreMusic } from "../schema/types";

import { NOTATION } from "./notationMetrics";
import type { SystemLayout } from "./systemLayout";

/**
 * Tie and slur geometry (PRD FR-063). An arc joins two note heads of one part. When its notes are
 * on different systems it is drawn in two halves: open at the end of the first system and open at
 * the start of the next one.
 */
export type Arc = {
  kind: "tie" | "slur";
  /** The tie's first note id, or the slur id: what selecting/deleting the arc acts on. */
  owner: string;
  x1: number;
  x2: number;
  /** Where the arc starts and ends vertically (it curves away from the notes from here). */
  y: number;
  openStart: boolean;
  openEnd: boolean;
};

type Head = { system: number; x: number; y: number };

function headIndex(systems: readonly SystemLayout[]): Map<string, Head> {
  const heads = new Map<string, Head>();
  systems.forEach((system, index) =>
    system.rows.forEach((row) =>
      row.measures.forEach((m) =>
        m.slices.forEach((s) => {
          if (s.head)
            heads.set(s.eventId, { system: index, x: s.x, y: row.noteY + NOTATION.arcOffset });
        }),
      ),
    ),
  );
  return heads;
}

/** Note pairs to connect: ties (a note to the next note of its part) and slurs. */
function connections(music: ScoreMusic) {
  const pairs: { kind: Arc["kind"]; owner: string; from: string; to: string }[] = [];
  for (const part of music.parts) {
    const events = part.measures.flatMap((m) => m.events);
    events.forEach((e, i) => {
      const next = events[i + 1];
      if (e.type === "note" && e.tie && next?.type === "note")
        pairs.push({ kind: "tie", owner: e.id, from: e.id, to: next.id });
    });
    for (const slur of part.slurs)
      pairs.push({ kind: "slur", owner: slur.id, from: slur.start, to: slur.end });
  }
  return pairs;
}

/** Room left between an arc that continues on the next system and the closing bar line. */
const BAR_CLEARANCE = 3;

/**
 * Where an arc that continues on the next system stops: just before the system's last bar line,
 * which sits at the right margin, so the arc never runs past the music.
 */
function systemEnd(system: SystemLayout): number {
  const last = system.measures.at(-1);
  return (last ? last.barX : system.width) - BAR_CLEARANCE;
}

/** The arcs of every system, by system index. */
export function layoutArcs(music: ScoreMusic, systems: readonly SystemLayout[]): Arc[][] {
  const heads = headIndex(systems);
  const arcs: Arc[][] = systems.map(() => []);
  for (const { kind, owner, from, to } of connections(music)) {
    const a = heads.get(from);
    const b = heads.get(to);
    if (!a || !b) continue; // a hidden part draws nothing
    const base = { kind, owner, openStart: false, openEnd: false };
    if (a.system === b.system) {
      arcs[a.system].push({ ...base, x1: a.x, x2: b.x, y: a.y });
      continue;
    }
    arcs[a.system].push({ ...base, x1: a.x, x2: systemEnd(systems[a.system]), y: a.y, openEnd: true });
    arcs[b.system].push({ ...base, x1: systems[b.system].left, x2: b.x, y: b.y, openStart: true });
  }
  return arcs;
}
