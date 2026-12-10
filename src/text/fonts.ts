import type { DisplayFont, HeadingFont, LyricsFont, NotesFont, PageLayout, ScoreFont } from "../schema/types";

type FontDefinition = {
  label: string;
  /** CSS font-family for notation digits. */
  notes: string;
  /** CSS font-family for words: title block, header and footer. */
  text: string;
};

// Print-safe stacks: the browser prints with whatever the viewer has installed, so each one ends
// in a generic family. "default" is the app look: Plus Jakarta Sans (loaded by next/font), monospace digits.
const DEFAULT_TEXT =
  'var(--font-jakarta-sans), "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';
// Faces by name too: the player library bundles Geist Mono, Plus Jakarta Sans and Sofia Sans Extra Condensed, so a stack without the app's CSS variable still finds them.
const DEFAULT_NOTES = 'var(--font-geist-mono), "Geist Mono", ui-monospace, monospace';
type LyricsFontDefinition = {
  label: string;
  /** CSS font-family: the web font next/font loads (its variable) or a system font, then fallbacks. */
  stack: string;
  /** How wide the face sets text compared with a regular sans (spacing under the notes). */
  widthScale: number;
};

const lyricsFont = (
  label: string,
  variable: string,
  family: string,
  fallback: string,
  widthScale: number,
): LyricsFontDefinition => ({
  label,
  stack: `var(${variable}), "${family}", ${fallback}`,
  widthScale,
});

const NARROW = '"Arial Narrow", sans-serif';

/**
 * The lyrics fonts, independent of the score font (keep ids in sync with the backend
 * `LYRICS_FONTS`; each is loaded by next/font in `app/layout.tsx` under its CSS variable).
 */
export const LYRICS_FONTS: Record<LyricsFont, LyricsFontDefinition> = {
  sofia_sans_extra_condensed: lyricsFont("Sofia Sans Extra Condensed", "--font-lyrics-sofia-xc", "Sofia Sans Extra Condensed", NARROW, 0.7),
  sofia_sans_condensed: lyricsFont("Sofia Sans Condensed", "--font-lyrics-sofia-c", "Sofia Sans Condensed", NARROW, 0.8),
  roboto_condensed: lyricsFont("Roboto Condensed", "--font-lyrics-roboto-c", "Roboto Condensed", NARROW, 0.85),
  saira_condensed: lyricsFont("Saira Condensed", "--font-lyrics-saira-c", "Saira Condensed", NARROW, 0.8),
  barlow_condensed: lyricsFont("Barlow Condensed", "--font-lyrics-barlow-c", "Barlow Condensed", NARROW, 0.8),
  indie_flower: lyricsFont("Indie Flower", "--font-lyrics-indie-flower", "Indie Flower", "cursive", 1),
  comic_neue: lyricsFont("Comic Neue", "--font-lyrics-comic-neue", "Comic Neue", '"Comic Sans MS", cursive', 0.95),
  pt_sans_narrow: lyricsFont("PT Sans Narrow", "--font-lyrics-pt-sans-narrow", "PT Sans Narrow", NARROW, 0.85),
  // A wide display face: it needs far more room per syllable.
  unbounded: lyricsFont("Unbounded", "--font-lyrics-unbounded", "Unbounded", "sans-serif", 1.3),
  salsa: lyricsFont("Salsa", "--font-lyrics-salsa", "Salsa", "cursive", 1),
  rosario: lyricsFont("Rosario", "--font-lyrics-rosario", "Rosario", "sans-serif", 0.95),
  basic: lyricsFont("Basic", "--font-lyrics-basic", "Basic", "sans-serif", 1),
  baskervville: lyricsFont("Baskerville", "--font-lyrics-baskervville", "Baskervville", "Baskerville, serif", 0.95),
  // A system font: nothing to load, so no CSS variable.
  times_new_roman: { label: "Times New Roman", stack: '"Times New Roman", Times, serif', widthScale: 0.9 },
};

export const LYRICS_FONT_OPTIONS = Object.keys(LYRICS_FONTS) as LyricsFont[];
export const DEFAULT_LYRICS_FONT: LyricsFont = "sofia_sans_extra_condensed";

const same = (label: string, stack: string): FontDefinition => ({
  label,
  notes: stack,
  text: stack,
});

/** Keep ids in sync with the backend (`FONTS` in apps/scores/serializers.py). */
export const FONTS: Record<ScoreFont, FontDefinition> = {
  default: {
    label: "Default (Plus Jakarta Sans)",
    notes: DEFAULT_NOTES,
    text: DEFAULT_TEXT,
  },
  arial: same("Arial", '"Arial", "Helvetica Neue", Helvetica, sans-serif'),
  times: same("Times New Roman", '"Times New Roman", Times, serif'),
  georgia: same("Georgia", 'Georgia, "Times New Roman", serif'),
  verdana: same("Verdana", "Verdana, Geneva, sans-serif"),
  courier: same("Courier New", '"Courier New", Courier, monospace'),
};

export const FONT_OPTIONS = Object.keys(FONTS) as ScoreFont[];

export const NOTES_FONT_OPTIONS: NotesFont[] = ["inherit", ...FONT_OPTIONS];

type TextFontDefinition = Pick<FontDefinition, "label" | "text">;

/**
 * Display faces for title-block text (keep ids in sync with the backend `DISPLAY_FONTS`; each is
 * loaded by next/font under its CSS variable: `app/displayFonts.ts`, Basic in `app/lyricsFonts.ts`).
 */
export const DISPLAY_FONTS: Record<DisplayFont, TextFontDefinition> = {
  quintessential: { label: "Quintessential", text: 'var(--font-display-quintessential), "Quintessential", cursive' },
  alegreya_sans_sc: {
    label: "Alegreya Sans SC",
    text: 'var(--font-display-alegreya-sans-sc), "Alegreya Sans SC", sans-serif',
  },
  libre_baskerville: {
    label: "Libre Baskerville",
    text: 'var(--font-display-libre-baskerville), "Libre Baskerville", Baskerville, serif',
  },
  basic: { label: "Basic", text: 'var(--font-lyrics-basic), "Basic", sans-serif' },
};

/** Every font the title, subtitle, info or credits may have besides "inherit": the score fonts, then the display faces. */
export const HEADING_FONTS: Record<Exclude<HeadingFont, "inherit">, TextFontDefinition> = { ...FONTS, ...DISPLAY_FONTS };

export const HEADING_FONT_OPTIONS: HeadingFont[] = [
  "inherit",
  ...(Object.keys(HEADING_FONTS) as Exclude<HeadingFont, "inherit">[]),
];
export const DEFAULT_FONT: ScoreFont = "default";

/** Ending numerals (I, II) over the repeat brackets: Times New Roman whatever the score font. */
export const VOLTA_FONT = '"Times New Roman", Times, serif';

export type ResolvedFonts = {
  notes: string;
  text: string;
  lyrics: string;
  volta: string;
  title: string;
  subtitle: string;
  info: string;
  credits: string;
};

type FontChoices = Pick<
  PageLayout,
  "font" | "notes_font" | "title_font" | "subtitle_font" | "info_font" | "credits_font" | "lyrics_font"
>;

/**
 * CSS font stacks for a page layout. The score font sets the digits and every text; the notes,
 * title, subtitle, info and credits each follow it unless they have their own font.
 */
export function resolveFonts(layout: FontChoices): ResolvedFonts {
  const score = FONTS[layout.font];
  const heading = (font: HeadingFont) => (font === "inherit" ? score.text : HEADING_FONTS[font].text);
  return {
    notes: layout.notes_font === "inherit" ? score.notes : FONTS[layout.notes_font].notes,
    text: score.text,
    lyrics: LYRICS_FONTS[layout.lyrics_font].stack,
    volta: VOLTA_FONT,
    title: heading(layout.title_font),
    subtitle: heading(layout.subtitle_font),
    info: heading(layout.info_font),
    credits: heading(layout.credits_font),
  };
}
