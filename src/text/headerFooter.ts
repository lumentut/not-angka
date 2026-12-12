import { laOf, type KeyMode } from "../notation/keys";

export type TextContext = {
  page: number;
  pages: number;
  title: string;
  key: string;
  /** "minor": "do = {key}" reads "la = …" (absent = major). */
  keyMode?: KeyMode;
  time: string;
  /** Already formatted: the BPM plus the optional marking, e.g. "75 Adagio". */
  tempo: string;
};

const PLACEHOLDERS: Record<Exclude<keyof TextContext, "keyMode">, string> = {
  page: "{page}",
  pages: "{pages}",
  title: "{title}",
  key: "{key}",
  time: "{time}",
  tempo: "{tempo}",
};

/** "do = {key}" or "1 = {key}" as typed in a template: what a minor score names by its "la". */
const BY_DO = /\b(do|1)(\s*=\s*)\{key\}/gi;
const BY_LA: Record<string, string> = { "1": "6", do: "la", Do: "La", DO: "LA" };

const inMode = (template: string, { key, keyMode }: TextContext): string =>
  keyMode === "minor"
    ? template.replace(BY_DO, (_, name: string, equals: string) => `${BY_LA[name] ?? "la"}${equals}${laOf(key)}`)
    : template;

/**
 * Fill {page}, {pages}, {title}, {key}, {time}, {tempo}; anything else in braces stays as typed. In
 * a minor score "do = {key}" becomes "la = " and the note it starts on.
 */
export function renderHeaderFooterText(
  template: string,
  ctx: TextContext,
): string {
  let text = inMode(template, ctx);
  for (const name of Object.keys(PLACEHOLDERS) as (keyof typeof PLACEHOLDERS)[]) {
    text = text.replaceAll(PLACEHOLDERS[name], String(ctx[name]));
  }
  return text;
}

/** The tempo as shown in text: the BPM, then the optional wording ("75 Adagio"). */
export function formatTempo(bpm: number, marking: string): string {
  const words = marking.trim();
  return words ? `${bpm} ${words}` : String(bpm);
}
