import { sectionKinds } from "../model/sections";
import type { ScoreEvent, ScoreInput, ScoreMeasure, ScorePart, SectionKind } from "../schema/types";
import type { MeasureMark, PlaybackPart, PlaybackScore, WrittenNote } from "./model";

const written = (event: ScoreEvent): WrittenNote => ({
  ...(event.type === "note"
    ? { id: event.id, duration: event.duration, degree: event.degree, octave: event.octave ?? 0, accidental: event.accidental ?? null, tie: Boolean(event.tie) }
    : { id: event.id, duration: event.duration, degree: null, octave: 0, accidental: null, tie: false }),
  bracketed: Boolean(event.bracketed),
});

const markOf = (measure: ScoreMeasure, section: SectionKind | null): MeasureMark => {
  const directions = measure.directions ?? [];
  return {
    id: measure.id,
    section,
    time: measure.time ?? null,
    barline: measure.barline ?? "single",
    repeatStart: Boolean(measure.repeat_start),
    volta: measure.volta ?? null,
    navigation: measure.navigation ?? null,
    segno: Boolean(measure.segno),
    coda: Boolean(measure.coda) || (measure.label ?? "").trim().toLowerCase() === "coda",
    restBars: measure.text_bar?.bars ?? 0,
    key: measure.key ?? null,
    keyAt: measure.key_at ?? 0,
    tempo: measure.tempo ?? null,
    fermatas: measure.fermatas ?? [],
    dynamics: directions.flatMap((d) => (d.type === "dynamic" ? [{ at: d.at, level: d.level }] : [])),
    hairpins: directions.flatMap((d) =>
      d.type === "hairpin" ? [{ at: d.at, shape: d.shape, endMeasure: d.end.measure, endAt: d.end.at }] : [],
    ),
    ritardandos: directions.flatMap((d) =>
      d.type === "ritardando" ? [{ at: d.at, endMeasure: d.end.measure, endAt: d.end.at }] : [],
    ),
    chords: (measure.chords ?? []).map(({ at, root, accidental, quality, bass }) => ({ at, root, accidental, quality, bass })),
  };
};

/** "partId:barIndex" -> the part whose notes it sings there: a whole-bar unison group (ADR 0012). */
function unisonLeads(measures: readonly ScoreMeasure[]): Map<string, string> {
  const leads = new Map<string, string>();
  measures.forEach((measure, index) => {
    for (const group of measure.unisons ?? []) {
      // Over part of a bar every part keeps its own (identical) notes; only a whole-bar group
      // leaves the others empty.
      if ((group.from ?? 0) !== 0 || (group.to ?? null) !== null) continue;
      for (const partId of group.parts.slice(1)) leads.set(`${partId}:${index}`, group.parts[0]);
    }
  });
  return leads;
}

const partOf = (part: ScorePart, byId: ReadonlyMap<string, ScorePart>, leads: ReadonlyMap<string, string>): PlaybackPart => ({
  id: part.id,
  name: part.name ?? "",
  kind: part.kind ?? "vocal",
  // In a unison bar a part sounds its lead part's notes.
  measures: part.measures.map((_, index) => {
    const source = byId.get(leads.get(`${part.id}:${index}`) ?? part.id) ?? part;
    return (source.measures[index]?.events ?? []).map(written);
  }),
});

/**
 * The section kind of every bar. With a "To Coda" in the score the Coda is that jump's target, so
 * only the stored sections count and the written order is kept.
 */
function playedKinds(score: ScoreInput): (SectionKind | null)[] {
  const jumps = score.measures.some((m) => m.navigation === "to_coda");
  const measures = jumps ? score.measures.map(({ id }) => ({ id })) : score.measures;
  return sectionKinds({ measures, sections: score.sections });
}

/** How many verses the verse bars carry: the most any note has lyrics for (at least 1). */
function verseCount(score: ScoreInput, kinds: readonly (SectionKind | null)[]): number {
  let count = 1;
  for (const part of score.parts) {
    part.measures.forEach((measure, index) => {
      if (kinds[index] !== null) return;
      for (const event of measure.events ?? []) {
        const sung = (event.lyrics ?? []).reduce((last, lyric, verse) => (lyric ? verse + 1 : last), 0);
        count = Math.max(count, sung);
      }
    });
  }
  return count;
}

/** A validated score document as the compiler reads it (port of `score_from_document`). */
export function readScore(score: ScoreInput): PlaybackScore {
  const byId = new Map(score.parts.map((p) => [p.id, p]));
  const leads = unisonLeads(score.measures);
  const kinds = playedKinds(score);
  return {
    key: score.settings.key,
    time: score.settings.time,
    tempo: score.settings.tempo,
    pickup: score.settings.pickup ?? 0,
    verses: verseCount(score, kinds),
    measures: score.measures.map((measure, index) => markOf(measure, kinds[index])),
    parts: score.parts.map((p) => partOf(p, byId, leads)),
  };
}
