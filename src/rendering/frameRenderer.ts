import { NOTATION, SECTION_LABEL_SIZE, textWidth } from "../layout/notationMetrics";
import { chordCenter, KEY_CHANGE_SIZE, KEY_FRAME_PAD, LABEL_SIZE, TEMPO_MARK_SIZE, type KeyChangeMark, type SystemMarkings, type Volta } from "../layout/markings";
import { renderSign } from "../layout/signs";
import type { SystemLayout } from "../layout/systemLayout";
import { barlineEdges } from "../layout/barlineShapes";
import type { Primitive } from "./primitives";

/**
 * Part labels (S., A., ...) and, in a score of more than one part, the bracket that joins the
 * system (unless the page setup hides it: `bracket` false). A system with one row has it too: a
 * solo line of a choir score (only the Soprano sings there), or one "SA." row of merged parts.
 * Only a score of one part (a melody) goes without. `scoreParts`: how many parts the score shows.
 */
export function renderFrame(system: SystemLayout, bracket = true, scoreParts = 1): Primitive[] {
  const labels = system.rows.filter((row) => !row.interlude).map(
    (row): Primitive => ({
      kind: "text",
      role: "part-label",
      owner: row.partId,
      x: NOTATION.labelX,
      y: row.noteY,
      text: row.label,
      size: NOTATION.labelSize,
      anchor: "start",
      font: "text",
      bold: true,
      tone: "ink",
    }),
  );
  const inline = system.rows.flatMap((row): Primitive[] =>
    row.inlineLabel
      ? [{ kind: "text", role: "section-label", owner: row.partId, x: row.inlineLabel.x, y: row.noteY, text: row.inlineLabel.text, size: SECTION_LABEL_SIZE, anchor: "start", font: "text", bold: true, italic: true, tone: "ink" }]
      : [],
  );
  labels.push(...inline);
  // The bracket joins the voices; an Intro / Interlude row stands outside it.
  const voiceRows = system.rows.filter((row) => !row.interlude);
  const parts = voiceRows.reduce((sum, row) => sum + row.partCount, 0);
  if (!bracket || voiceRows.length === 0 || Math.max(parts, scoreParts) < 2) return labels;
  const top = voiceRows[0].noteY - NOTATION.barHalfHeight - 2;
  const last = voiceRows[voiceRows.length - 1];
  const bottom = last.y + last.height - last.gap;
  return [...bracketShapes(top, bottom), ...labels];
}

/** Air between a key change frame and the bracket's top horn below it. */
const OVER_BRACKET_GAP = 5;

/**
 * The centre line of a "1 = F" that opens a system: its frame sits just above the bracket's top
 * horn (the first row's digits are `headroom + digitY` down; the bracket starts `barHalfHeight + 2`
 * above them and its horn rises `hornRise + 1` more).
 */
const overBracketY = (headroom: number): number =>
  headroom + NOTATION.digitY - NOTATION.barHalfHeight - 2 - BRACKET.hornRise - 1 - OVER_BRACKET_GAP - KEY_FRAME_PAD.y - KEY_CHANGE_SIZE / 2;

/** Bracket proportions (px): the heavy bar, its horns, and the thin rule beside it. */
const BRACKET = { bar: 2.6, hornReach: 9.5, hornRise: 5, ruleGap: 1.4, rule: 0.8 } as const;

/**
 * The system bracket of the reference score: a heavy bar whose ends sweep out to the right in
 * pointed horns, with a thin rule running alongside it on the inside.
 */
function bracketShapes(top: number, bottom: number): Primitive[] {
  const x = NOTATION.bracketX;
  const inner = x + BRACKET.bar;
  const tip = x + BRACKET.hornReach;
  const rise = BRACKET.hornRise;
  const bar: Primitive = {
    kind: "path",
    role: "bracket",
    d:
      `M ${x} ${top} C ${x} ${top - rise} ${tip - 4} ${top - rise} ${tip} ${top - rise - 1} ` +
      `C ${inner + 2} ${top - rise + 1} ${inner} ${top - 1} ${inner} ${top + 1} L ${inner} ${bottom - 1} ` +
      `C ${inner} ${bottom + 1} ${inner + 2} ${bottom + rise - 1} ${tip} ${bottom + rise + 1} ` +
      `C ${tip - 4} ${bottom + rise} ${x} ${bottom + rise} ${x} ${bottom} Z`,
    width: 0,
    filled: true,
    tone: "ink",
  };
  const ruleX = inner + BRACKET.ruleGap + BRACKET.rule / 2;
  const rule: Primitive = {
    kind: "line",
    role: "bracket",
    x1: ruleX,
    y1: top,
    x2: ruleX,
    y2: bottom,
    width: BRACKET.rule,
    tone: "ink",
  };
  return [bar, rule];
}

const ROMAN: [number, string][] = [
  [10, "X"],
  [9, "IX"],
  [5, "V"],
  [4, "IV"],
  [1, "I"],
];

/** 1 -> "I", 2 -> "II", 4 -> "IV" (volta numbers are small). */
export function toRoman(n: number): string {
  let rest = n;
  let out = "";
  for (const [value, numeral] of ROMAN)
    while (rest >= value) {
      out += numeral;
      rest -= value;
    }
  return out;
}

/** Volta bracket proportions (px): the numeral's circle, the slanted ends, the air above bars. */
const VOLTA = { radius: NOTATION.voltaRadius, slant: 4, numberSize: 11, barGap: 6 } as const;

/**
 * A volta bracket as in the reference: a line whose slanted ends come down towards the bar lines
 * it spans (over their outer edges, stopping `barGap` short of them), and the ending's number as a
 * Roman numeral in a circle at its middle. A bracket that runs on into the next system has no
 * closing end.
 */
function renderVolta(v: Volta, y: number, endY: number): Primitive[] {
  const { radius: r, slant } = VOLTA;
  const left = v.x1 + (v.startBar ? barlineEdges(v.startBar).right : 0);
  const right = v.x2 + barlineEdges(v.endBar).left;
  const cx = (left + right) / 2;
  const closing = v.openEnd ? "" : ` L ${right} ${endY}`;
  const line = (d: string): Primitive => ({ kind: "path", role: "volta", d, width: 0.9, tone: "ink" });
  return [
    line(`M ${left} ${endY} L ${left + slant} ${y} L ${cx - r} ${y}`),
    line(`M ${cx + r} ${y} L ${v.openEnd ? right : right - slant} ${y}${closing}`),
    line(`M ${cx - r} ${y} A ${r} ${r} 0 1 0 ${cx + r} ${y} A ${r} ${r} 0 1 0 ${cx - r} ${y}`),
    {
      kind: "text",
      role: "volta-number",
      x: cx,
      y,
      text: toRoman(v.number),
      size: VOLTA.numberSize,
      anchor: "middle",
      font: "volta",
      bold: true,
      tone: "ink",
    },
  ];
}

/** Chord symbols above the first row, centred on their columns. */
function renderChords(markings: SystemMarkings, headroom: number): Primitive[] {
  return markings.chords.map((chord) => ({
    kind: "text",
    role: "chord",
    owner: chord.key,
    x: chord.x,
    y: chordCenter(headroom),
    text: chord.text,
    size: NOTATION.chordSize,
    anchor: "middle",
    font: "text",
    tone: "ink",
  }));
}

/**
 * Chord symbols, volta brackets with their numbers, section labels and the first measure's
 * number. Brackets and labels sit above the chord band.
 */
export function renderMarkings(markings: SystemMarkings, headroom: number): Primitive[] {
  // The bands sit on the first row (chords and directions float and take no room): a bracket's
  // line `voltaRise` above it, risen over what is under it; labels above the brackets.
  const y = Math.max(4, headroom - NOTATION.voltaRise - markings.bandLift);
  const voltaY = Math.max(VOLTA.radius + 1.5, headroom - NOTATION.voltaRise);
  // The first row starts at `headroom`; its bar lines start `barHalfHeight` above its digits.
  const barTop = headroom + NOTATION.digitY - NOTATION.barHalfHeight;
  const voltas = markings.voltas.flatMap((v) => renderVolta(v, voltaY - v.lift, barTop - VOLTA.barGap));
  // Labels and key changes sit above the volta band when the system has one.
  const labelY = y + 2 - (markings.voltas.length ? NOTATION.headroom : 0) - (markings.labels.length ? NOTATION.sectionLift : 0);
  const labels = markings.labels.map(
    (l): Primitive => ({
      kind: "text",
      role: "section-label",
      x: l.x + 2,
      y: labelY,
      text: `${l.text} :`,
      size: SECTION_LABEL_SIZE,
      anchor: "start",
      font: "text",
      bold: true,
      italic: true,
      tone: "ink",
    }),
  );
  const navigation = markings.navigation.map(
    (n): Primitive => ({
      kind: "text",
      role: "navigation",
      x: n.x,
      y: labelY,
      text: n.text,
      size: LABEL_SIZE,
      anchor: "end",
      font: "text",
      bold: true,
      italic: true,
      tone: "ink",
    }),
  );
  const tempos = markings.tempos.map(
    (t): Primitive => ({
      kind: "text",
      role: "tempo-mark",
      x: t.x,
      y: labelY,
      text: t.text,
      size: TEMPO_MARK_SIZE,
      anchor: "start",
      font: "text",
      bold: true,
      tone: "ink",
    }),
  );
  const keyY = (k: KeyChangeMark) => (k.atBracket ? overBracketY(headroom) : labelY);
  const keys = markings.keys.flatMap((k): Primitive[] => [
    {
      kind: "text",
      role: "key-change",
      x: k.x,
      y: keyY(k),
      text: k.text,
      size: KEY_CHANGE_SIZE,
      anchor: "start",
      font: "text",
      bold: true,
      tone: "ink",
    },
    keyChangeFrame(k, keyY(k)),
  ]);
  const number: Primitive[] = markings.measureNumber
    ? [
        {
          kind: "text",
          role: "measure-number",
          x: markings.measureNumber.x,
          y: headroom + 2,
          text: markings.measureNumber.text,
          size: 8,
          anchor: "end",
          font: "text",
          italic: true,
          tone: "rule",
        },
      ]
    : [];
  const signs = markings.signs.flatMap((sign) => renderSign(sign, labelY));
  return [...renderChords(markings, headroom), ...voltas, ...labels, ...navigation, ...signs, ...tempos, ...keys, ...number];
}

/** The frame around "1 = F" (the text is set on its centre line, `y`). */
function keyChangeFrame(k: KeyChangeMark, y: number): Primitive {
  const left = k.x - KEY_FRAME_PAD.x;
  const right = k.x + k.width + KEY_FRAME_PAD.x;
  const top = y - KEY_CHANGE_SIZE / 2 - KEY_FRAME_PAD.y;
  const bottom = y + KEY_CHANGE_SIZE / 2 + KEY_FRAME_PAD.y;
  return { kind: "path", role: "key-change-frame", d: `M ${left} ${top} H ${right} V ${bottom} H ${left} Z`, width: 1, tone: "ink" };
}
