import { DEFAULT_PAGE_LAYOUT } from "../geometry/pageSetup";
import { DEFAULT_PAPER } from "../geometry/paper";
import { KEY_PITCH_CLASS } from "../notation/pitch";
import { isValidTime } from "../notation/time";
import type { ChordJson, EventJson, LyricJson, MeasureJson, PartJson, ScoreJson, SettingsJson } from "./scoreJson";
import type { Chord, Lyric, PageLayout, ScoreEvent, ScoreInput, ScoreMeasure, ScorePart, ScoreSettings } from "./types";

/** The score JSON is not usable; `path` says where ("parts[1].measures[3].events[0]"). */
export class ScoreFormatError extends Error {
  constructor(
    message: string,
    readonly path: string,
  ) {
    super(path ? `${path}: ${message}` : message);
    this.name = "ScoreFormatError";
  }
}

const fail = (path: string, message: string): never => {
  throw new ScoreFormatError(message, path);
};

const lyricOf = (value: LyricJson): Lyric | null => {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") return value;
  const hyphen = value.endsWith("-");
  return { text: hyphen ? value.slice(0, -1) : value, hyphen, extender: false };
};

function eventOf(event: EventJson, path: string, id: string): ScoreEvent {
  if (!Number.isInteger(event.duration) || event.duration <= 0) fail(path, "duration must be a positive whole number of ticks (480 = a quarter note)");
  const common = { id: event.id ?? id, duration: event.duration, beam: event.beam ?? null, ...(event.tuplet ? { tuplet: event.tuplet } : {}), ...(event.bracketed ? { bracketed: true } : {}) };
  if (event.type === "rest") return { ...common, type: "rest", octave: 0, accidental: null, tie: false, lyrics: [] };
  if (event.type !== "note") return fail(path, `type must be "note" or "rest"`);
  if (!Number.isInteger(event.degree) || event.degree < 1 || event.degree > 7) fail(path, "degree must be a whole number from 1 to 7");
  return {
    ...common,
    type: "note",
    degree: event.degree,
    octave: event.octave ?? 0,
    accidental: event.accidental ?? null,
    tie: event.tie ?? false,
    lyrics: (event.lyrics ?? []).map(lyricOf),
  };
}

function partOf(part: PartJson, index: number, measureCount: number): ScorePart {
  const path = `parts[${index}]`;
  const id = part.id ?? `p${index + 1}`;
  if (part.measures.length !== measureCount)
    fail(`${path}.measures`, `has ${part.measures.length} measures but the score has ${measureCount}: every part needs one entry per measure`);
  const { color, span, interlude } = part;
  return {
    id,
    name: part.name ?? "",
    abbreviation: part.abbreviation ?? "",
    kind: part.kind ?? "vocal",
    visible: part.visible ?? true,
    slurs: part.slurs ?? [],
    ...(color !== undefined ? { color } : {}),
    ...(span !== undefined ? { span } : {}),
    ...(interlude ? { interlude } : {}),
    measures: part.measures.map((m, bar) => ({
      events: (m.events ?? []).map((e, i) => eventOf(e, `${path}.measures[${bar}].events[${i}]`, `${id}_${bar + 1}_${i + 1}`)),
    })),
  };
}

const chordOf = (chord: ChordJson): Chord => ({ at: 0, quality: "", accidental: null, bass: null, ...chord });

const measureOf = ({ chords, ...m }: MeasureJson, index: number): ScoreMeasure => ({
  time: null,
  barline: "single",
  repeat_start: false,
  volta: null,
  label: "",
  break_after: null,
  ...m,
  id: m.id ?? `m${index + 1}`,
  ...(chords ? { chords: chords.map(chordOf) } : {}),
});

/** The defaults, with the given page layout laid over them one level deep (margins, header, footer). */
function pageOf(page: SettingsJson["page"]): PageLayout {
  const d = DEFAULT_PAGE_LAYOUT;
  const p = page ?? {};
  return {
    ...d,
    ...p,
    margins: { ...d.margins, ...p.margins },
    header: { ...d.header, ...p.header },
    footer: { ...d.footer, ...p.footer },
  } as PageLayout;
}

function settingsOf(settings: SettingsJson = {}): ScoreSettings {
  const key = settings.key ?? "C";
  if (!(key in KEY_PITCH_CLASS)) fail("settings.key", `"${key}" is not a key (${Object.keys(KEY_PITCH_CLASS).join(", ")})`);
  const keyMode = settings.key_mode ?? "major";
  if (keyMode !== "major" && keyMode !== "minor") fail("settings.key_mode", `"${keyMode}" is not "major" or "minor"`);
  const time = settings.time ?? "4/4";
  if (!isValidTime(time)) fail("settings.time", `"${time}" is not a time signature such as "4/4" or "6/8"`);
  return {
    key,
    ...(keyMode === "minor" ? { key_mode: keyMode } : {}),
    time,
    tempo: settings.tempo ?? 96,
    tempo_marking: settings.tempo_marking ?? "",
    ...(settings.pickup ? { pickup: settings.pickup } : {}),
    ...(settings.style_profile ? { style_profile: settings.style_profile } : {}),
    paper: settings.paper ?? DEFAULT_PAPER,
    page: pageOf(settings.page),
  };
}

/**
 * Turns the JSON a person writes into the full score document the renderer and player read:
 * defaults filled, ids made, syllables spelled out. It checks the shape, not the music (a bar that
 * does not add up to its time signature still plays), and throws `ScoreFormatError` when the
 * JSON could not be drawn.
 */
export function normalizeScore(json: ScoreJson): ScoreInput {
  if (!json || !Array.isArray(json.measures) || json.measures.length === 0) fail("measures", "needs at least one measure");
  if (!Array.isArray(json.parts) || json.parts.length === 0) fail("parts", "needs at least one part");
  return {
    title: json.title ?? "",
    subtitle: json.subtitle ?? "",
    settings: settingsOf(json.settings),
    measures: json.measures.map(measureOf),
    parts: json.parts.map((p, i) => partOf(p, i, json.measures.length)),
    ...(json.sections?.length ? { sections: json.sections.map((section) => ({ ...section })) } : {}),
    ...(json.elements?.length ? { elements: json.elements.map((element) => ({ ...element })) } : {}),
  };
}
