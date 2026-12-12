import type { PageLayout, PaperSize } from "../schema/types";

import { DEFAULT_PAPER, type SheetMm } from "./paper";

export const MARGIN_MAX_MM = 50;
/** Keep in sync with the backend (`HeaderSerializer`). */
export const MAX_INFO_LINES = 5;
export const MAX_CREDITS = 8;
export const MAX_CREDIT_VALUE_LINES = 4;
/** Title and subtitle: up to 3 lines, 200 characters in all (the backend limits). */
export const MAX_TITLE_LINES = 3;
export const MAX_TITLE_LENGTH = 200;
export const MAX_TEXT_LENGTH = 120;
/** Font sizes in px the page setup allows: keep in sync with the backend (`NOTE_SIZE`, ...). */
export const SIZE_LIMITS = {
  note_size: { min: 10, max: 28 },
  lyric_size: { min: 8, max: 32 },
  title_size: { min: 12, max: 48 },
  subtitle_size: { min: 8, max: 32 },
} as const;

/** Space between systems the page setup allows: keep in sync with the backend (`SYSTEM_SPACING`). */
export const SYSTEM_SPACING_LIMITS = { min: 0, max: 120 } as const;

/** Space between the parts of a system: keep in sync with the backend (`PART_SPACING`). */
export const PART_SPACING_LIMITS = { min: 0, max: 40 } as const;

/** Space between the title block and the first system: keep in sync with the backend (`TITLE_GAP`). */
export const TITLE_GAP_LIMITS = { min: 0, max: 120 } as const;

/** Same defaults as the backend (`PageLayoutSerializer`). */
export const DEFAULT_PAGE_LAYOUT: PageLayout = {
  orientation: "portrait",
  font: "default",
  title_font: "inherit",
  subtitle_font: "inherit",
  info_font: "inherit",
  credits_font: "inherit",
  notes_font: "inherit",
  lyrics_font: "sofia_sans_extra_condensed",
  note_size: 15,
  lyric_size: 18,
  system_spacing: 18, // the gap used before it could be changed
  part_spacing: 1, // the gap used before it could be changed
  system_bracket: true, // always drawn before it could be hidden
  low_voices_octave_up: true,
  margins: { top: 18, right: 20, bottom: 18, left: 20 },
  header: {
    title_block: true,
    title_align: "left",
    title_italic: false,
    subtitle_italic: false,
    title_size: 21,
    subtitle_size: 12,
    title_gap: 28,
    info: ["do = {key} · {time} · ♩ = {tempo}"],
    credits: [],
    credits_align: "right",
    credits_italic: true, // credits were always italic
    left: "",
    center: "",
    right: "",
  },
  footer: { left: "", center: "{page} / {pages}", right: "" },
};

/**
 * Everything that decides how a page looks and how the score is paginated. `sheet` replaces the
 * paper's size for a view that is not printed (the phone's reflowed pages); it is never saved.
 */
export type PageSetup = { paper: PaperSize; sheet?: SheetMm } & PageLayout;

export const pageSetup = (
  paper: PaperSize = DEFAULT_PAPER,
  layout: PageLayout = DEFAULT_PAGE_LAYOUT,
): PageSetup => ({
  paper,
  ...layout,
});

/** Every font the page setup chooses: the score font and the one for each kind of text. */
export type PageFonts = Pick<
  PageLayout,
  "font" | "title_font" | "subtitle_font" | "info_font" | "credits_font" | "notes_font" | "lyrics_font"
>;

export const pageFontsOf = (layout: PageLayout): PageFonts => ({
  font: layout.font,
  title_font: layout.title_font,
  subtitle_font: layout.subtitle_font,
  info_font: layout.info_font,
  credits_font: layout.credits_font,
  notes_font: layout.notes_font,
  lyrics_font: layout.lyrics_font,
});

/** The page setup's font sizes in one place: notes and lyrics, title and subtitle (px). */
export type FontSizes = { [K in keyof typeof SIZE_LIMITS]: number };

export const fontSizesOf = (layout: PageLayout): FontSizes => ({
  note_size: layout.note_size,
  lyric_size: layout.lyric_size,
  title_size: layout.header.title_size,
  subtitle_size: layout.header.subtitle_size,
});

/** The layout change for new font sizes: the title sizes live in the header, the rest on the page. */
export function withFontSizes(
  layout: PageLayout,
  { title_size, subtitle_size, ...page }: Partial<FontSizes>,
): Partial<PageLayout> {
  return {
    ...page,
    header: {
      ...layout.header,
      ...(title_size !== undefined && { title_size }),
      ...(subtitle_size !== undefined && { subtitle_size }),
    },
  };
}
