import type { Lyric, ScoreMusic } from "../schema/types";

import { lyricsHiddenAt } from "../model/sharedLyrics";
import { sectionKindAt, singsOneVerse } from "../model/sections";
import { syllableShift } from "./lyricAlign";
import { joinedWords } from "./lyricWords";
import { readElisions, type ElisionSpan } from "../notation/elision";
import { NOTATION, type LyricMeasure, type LyricStyle } from "./notationMetrics";
import type { Row, SystemLayout } from "./systemLayout";

/**
 * Lyric positions (PRD FR-054, FR-057, FR-061). A syllable is centred under the note that sings
 * it, or lined up with the note's left or right edge when it is aligned so; a hyphen sits halfway to the next syllable; an extender runs from the syllable to the last
 * piece before the next sung syllable. Positions come from the notes, so moving a note moves
 * its syllable.
 */
export type PlacedSyllable = {
  eventId: string;
  line: number;
  text: string;
  /**
   * Centre of the syllable (hit boxes, hyphens, extenders): under its note, moved left or right
   * by its alignment; inside a word sung across notes, its note's centre.
   */
  x: number;
  y: number;
  width: number;
  /**
   * Where the text is drawn from. A syllable is drawn from its centre (`x`); inside a word sung
   * across notes ("Da" + "tang") the syllables are drawn from the point where they meet (`end`
   * for the first, `start` for the rest), so they touch whatever the font's real widths are.
   */
  anchor: "start" | "middle" | "end";
  textX: number;
};
/** The verse number ("1.", "2.") that opens a lyric line, at the part labels' edge; `y` is the line's. */
export type PlacedVerse = { line: number; x: number; y: number; text: string };
export type PlacedHyphen = { eventId: string; x: number; y: number };
export type PlacedExtender = { eventId: string; x1: number; x2: number; y: number };
/** An arc under letters of a syllable sung as one sound ("li‿a"), from x1 to x2 at the text's foot. */
export type PlacedElision = { eventId: string; x1: number; x2: number; y: number };
export type SystemLyrics = {
  /** Font size the syllables are set in (layout units). */
  size: number;
  syllables: PlacedSyllable[];
  /** One per lyric line that has a drawn syllable on this system. */
  verses: PlacedVerse[];
  hyphens: PlacedHyphen[];
  extenders: PlacedExtender[];
  elisions: PlacedElision[];
};

const lineCenterY = (row: Row, line: number, lineHeight: number) =>
  row.y + NOTATION.noteRowHeight + line * lineHeight + lineHeight / 2;

type Sung = { eventId: string; x: number; lyric: Lyric; measureIndex: number };

/** The verse number opens a line only where some of its syllables are in a verse bar (not in a section). */
const hasVerseBar = (music: ScoreMusic, sung: readonly Sung[]) => sung.some((s) => sectionKindAt(music, s.measureIndex) === null);

function sungOnLine(music: ScoreMusic, row: Row, line: number): Sung[] {
  const part = music.parts[row.partIndex];
  const sung: Sung[] = [];
  for (const m of row.measures) {
    const events = part.measures[m.measureIndex].events;
    const measure = music.measures[m.measureIndex];
    for (const s of m.slices) {
      const event = events[s.eventIndex];
      // Lyrics shared with a part below are drawn there only (ADR 0014).
      // A bar in a section sings one verse (ADR 0080): the others are kept but not drawn.
      const verseShown = line === 0 || !singsOneVerse(music, m.measureIndex);
      const shown = s.head && event.type === "note" && verseShown && !lyricsHiddenAt(measure, part.id, s.onset);
      const lyric = shown ? event.lyrics[line] : null;
      if (lyric) sung.push({ eventId: event.id, x: s.x, lyric, measureIndex: m.measureIndex });
    }
  }
  return sung;
}

type Anchor = Pick<PlacedSyllable, "anchor" | "textX">;
type Placement = Anchor & Pick<PlacedSyllable, "x">;

const ANCHOR_SHIFT: Record<Anchor["anchor"], number> = { start: 0, middle: 0.5, end: 1 };

/** Where the drawn text of a syllable begins. */
const textLeft = ({ anchor, textX }: Anchor, width: number) => textX - ANCHOR_SHIFT[anchor] * width;

/** An elision arc's ends: from just inside its first letter to just inside its last. */
function elisionXs(plain: string, span: ElisionSpan, left: number, width: LyricMeasure) {
  const inset = (letter: string) => width(letter) * 0.2;
  const first = plain[span.from];
  const last = plain[span.to];
  return {
    x1: left + width(plain.slice(0, span.from)) + inset(first),
    x2: left + width(plain.slice(0, span.to + 1)) - inset(last),
  };
}

/**
 * How each syllable of a line is drawn: centred on its note (or shifted to the note's left or
 * right edge by its alignment), except inside a word sung across notes, where each syllable is
 * drawn from the point it meets the previous one (the first one up to the point it meets the
 * next) and its alignment is not used. The measure plan put the notes exactly that far apart.
 * Then each syllable moves by the offset it was dragged by (spacing does not make room for it).
 */
function placementsOf(sung: readonly Sung[], widths: readonly number[]): Placement[] {
  return anchoredPlacements(sung, widths).map((p, i) => movedBy(p, sung[i].lyric.offset ?? 0));
}

/** A placement moved sideways by a syllable's dragged `offset`. */
const movedBy = (p: Placement, offset: number): Placement =>
  offset ? { ...p, x: p.x + offset, textX: p.textX + offset } : p;

/** Placements from the notes, alignments and words alone, before any offset. */
function anchoredPlacements(sung: readonly Sung[], widths: readonly number[]): Placement[] {
  const placed: Placement[] = sung.map((s, i) => {
    const x = s.x + syllableShift(s.lyric, widths[i]);
    return { anchor: "middle", textX: x, x };
  });
  for (const word of joinedWords(sung)) {
    word.forEach((i, k) => {
      const x = sung[i].x;
      placed[i] =
        k === 0
          ? { anchor: "end", textX: x + widths[i] / 2, x }
          : { anchor: "start", textX: x - widths[i] / 2, x };
    });
  }
  return placed;
}

/** True when an end-repeat bar line closes one of the measures `from` .. `to - 1`. */
const repeatEndsBetween = (music: ScoreMusic, from: number, to: number) =>
  music.measures.slice(from, to).some((m) => m.barline === "repeat_end");

/** Room a hyphen that leads back to the repeat start keeps clear of the end-repeat bar line. */
const BAR_CLEARANCE = 4;

/**
 * Where a syllable's hyphen goes: halfway to the next syllable it is sung with. Across an
 * end-repeat bar line the word goes on at the repeat start ("Dam-" then "ping-i" on the second
 * time), not at the next note, so the hyphen stays just after the syllable, before the bar line.
 */
function hyphenX(
  music: ScoreMusic,
  system: SystemLayout,
  /** The syllable's measure and right edge. */
  from: { measureIndex: number; right: number },
  /** The next syllable on the line: its measure and left edge. */
  next: { measureIndex: number; left: number } | null,
): number {
  const { measureIndex, right } = from;
  if (next && !repeatEndsBetween(music, measureIndex, next.measureIndex)) return (right + next.left) / 2;
  const bar = system.measures.find((m) => m.measureIndex === measureIndex)?.barX ?? system.width;
  const edge = music.measures[measureIndex].barline === "repeat_end" ? bar - BAR_CLEARANCE : system.width;
  return (right + Math.min(edge, right + 10)) / 2;
}

function layoutLine(
  music: ScoreMusic,
  row: Row,
  line: number,
  system: SystemLayout,
  style: LyricStyle,
  out: SystemLyrics,
) {
  const lyricWidth = style.width;
  const y = lineCenterY(row, line, style.lineHeight);
  const sung = sungOnLine(music, row, line);
  const pieceXs = row.measures.flatMap((m) => m.slices.map((s) => s.x));
  const widths = sung.map((s) => lyricWidth(s.lyric.text));
  const placed = placementsOf(sung, widths);
  if (hasVerseBar(music, sung)) out.verses.push({ line, x: NOTATION.labelX, y, text: `${line + 1}.` });
  sung.forEach((s, i) => {
    const width = widths[i];
    const right = placed[i].x + width / 2;
    const { plain, spans } = readElisions(s.lyric.text);
    out.syllables.push({ eventId: s.eventId, line, text: plain, y, width, ...placed[i] });
    const left = textLeft(placed[i], width);
    for (const span of spans) out.elisions.push({ eventId: s.eventId, ...elisionXs(plain, span, left, lyricWidth), y });
    const next = sung[i + 1];
    if (s.lyric.hyphen) {
      const following = next && { measureIndex: next.measureIndex, left: placed[i + 1].x - widths[i + 1] / 2 };
      const x = hyphenX(music, system, { measureIndex: s.measureIndex, right }, following ?? null);
      out.hyphens.push({ eventId: s.eventId, x, y });
    }
    if (s.lyric.extender) {
      const before = pieceXs.filter((x) => x > s.x && (!next || x < next.x));
      const end = (before.at(-1) ?? s.x) + NOTATION.slot / 3;
      if (end > right + 4) out.extenders.push({ eventId: s.eventId, x1: right + 2, x2: end, y: y + 4 });
    }
  });
}

export function layoutLyrics(
  music: ScoreMusic,
  system: SystemLayout,
  style: LyricStyle,
): SystemLyrics {
  const out: SystemLyrics = { size: style.size, syllables: [], verses: [], hyphens: [], extenders: [], elisions: [] };
  for (const row of system.rows)
    for (let line = 0; line < row.lyricLines; line++)
      layoutLine(music, row, line, system, style, out);
  return out;
}
