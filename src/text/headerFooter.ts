export type TextContext = {
  page: number;
  pages: number;
  title: string;
  key: string;
  time: string;
  /** Already formatted: the BPM plus the optional marking, e.g. "75 Adagio". */
  tempo: string;
};

const PLACEHOLDERS: Record<keyof TextContext, string> = {
  page: "{page}",
  pages: "{pages}",
  title: "{title}",
  key: "{key}",
  time: "{time}",
  tempo: "{tempo}",
};

/** Fill {page}, {pages}, {title}, {key}, {time}, {tempo}; anything else in braces stays as typed. */
export function renderHeaderFooterText(
  template: string,
  ctx: TextContext,
): string {
  let text = template;
  for (const name of Object.keys(PLACEHOLDERS) as (keyof TextContext)[]) {
    text = text.replaceAll(PLACEHOLDERS[name], String(ctx[name]));
  }
  return text;
}

/** The tempo as shown in text: the BPM, then the optional wording ("75 Adagio"). */
export function formatTempo(bpm: number, marking: string): string {
  const words = marking.trim();
  return words ? `${bpm} ${words}` : String(bpm);
}
