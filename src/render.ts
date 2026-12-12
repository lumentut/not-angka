/**
 * @nodelyra/not-angka/render: draw numbered music notation (Not Angka) from JSON, with no
 * sound. It never reaches the playback engine, the performance compiler, Web Audio or the player
 * controls (`entryPoints.test.ts` proves it), so a page that only shows scores, or draws them on a
 * server, loads none of that.
 *
 *     import { renderScoreToSvg } from "@nodelyra/not-angka/render";
 *     const svg = renderScoreToSvg(scoreJson);
 */
export { renderScoreToSvg } from "./player/staticSvg";
export { loadScore } from "./player/loadScore";
export type { LoadedScore } from "./player/loadScore";

export { normalizeScore, ScoreFormatError } from "./schema/normalize";
export type { ChordJson, EventJson, LyricJson, MeasureJson, NoteJson, PartJson, RestJson, ScoreJson, SettingsJson } from "./schema/scoreJson";
export type { ScoreInput as Score } from "./schema/types";
export type { SvgOptions, SvgStyle } from "./export/svgExport";
export type { ElementAlign, ElementFont, ElementLayer, ElementTextStyle, ElementVerticalAlign, ImageElement, ImageMime, PageElement, TextElement } from "./schema/elements";

// What a host page builds its own page view around: the score as pages and the page facts.
export { scoreViewOf } from "./schema/scoreView";
export type { ScoreView } from "./schema/scoreView";
export { DEFAULT_PAGE_LAYOUT } from "./geometry/pageSetup";
export type { PageSetup } from "./geometry/pageSetup";
export { pageMetrics } from "./geometry/metrics";
export { formatTempo } from "./text/headerFooter";
export { keyName, keyOfLa, laOf, type KeyMode } from "./notation/keys";

// What a host draws over the page while its own player plays (a playhead, the notes and chord playing,
// the beat dot): which marks to draw, where, and the styles that make the playing notes stand out. They
// read the page layout only and make no sound, so any player can use them.
export { beatDot, beatDotGap, beatDotRise, DOT_RADIUS } from "./cursor/beatDot";
export type { BeatDot, BeatPosition } from "./cursor/beatDot";
export { activeChordBox, activeChordKey } from "./cursor/activeChord";
export { cursorMarks, NO_CURSOR, PLAYING_PAD_X } from "./cursor/playbackCursor";
export type { CursorLine, CursorMarks } from "./cursor/playbackCursor";
export { playingTones } from "./cursor/playingTones";
export type { NoteTone } from "./cursor/playingTones";
export { playingChordCss, playingNoteCss } from "./cursor/playingStyle";
export type { ElementBox } from "./layout/elementBoxes";
export type { Page } from "./layout/LayoutEngine";
