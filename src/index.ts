/**
 * @nodelyra/not-angka: render numbered music notation (Not Angka, Jianpu) from JSON, and play it.
 *
 *     import { createScorePlayer } from "@nodelyra/not-angka";
 *     createScorePlayer(document.getElementById("score")!, scoreJson);
 */
export { createScorePlayer } from "./player/createScorePlayer";
export type { PlayerEnvironment } from "./player/createScorePlayer";
export { createExcerptPlayer } from "./player/createExcerptPlayer";
export type { ExcerptEnvironment, ExcerptOptions, ExcerptPlayer } from "./player/createExcerptPlayer";
export { mountExcerpts } from "./player/mountExcerpts";
export type { ExcerptMounts, MountEnvironment, MountOptions } from "./player/mountExcerpts";
export { renderScoreToSvg } from "./player/staticSvg";
export { loadScore } from "./player/loadScore";
export type { LoadedScore } from "./player/loadScore";
export { DEFAULT_LABELS } from "./player/types";
export type { PlayerControls, PlayerLabels, PlayerOptions, PlayerSnapshot, ScorePlayer } from "./player/types";
export type { Theme } from "./player/theme";

export { compilePerformance, localPerformanceSource } from "./performance/compilePerformance";
export type { Performance } from "./playback/types";

export { normalizeScore, ScoreFormatError } from "./schema/normalize";
export type { ChordJson, EventJson, LyricJson, MeasureJson, NoteJson, PartJson, RestJson, ScoreJson, SettingsJson } from "./schema/scoreJson";
export type { ScoreInput as Score } from "./schema/types";
export type { SvgOptions, SvgStyle } from "./export/svgExport";

// What a host page builds its own player around (the Nodelyra player and embed pages do): the score
// as pages, the playback store and its sound device, and the few helpers they share.
export { scoreViewOf } from "./schema/scoreView";
export type { ScoreView } from "./schema/scoreView";
export { DEFAULT_PAGE_LAYOUT } from "./geometry/pageSetup";
export type { PageSetup } from "./geometry/pageSetup";
export { pageMetrics } from "./geometry/metrics";
export { createPlayerStore } from "./playback/createPlayerStore";
export type { PlayerDeps, PlayerStatus, PlayerStore } from "./playback/createPlayerStore";
export { createWebAudioOutput } from "./playback/audioOutput";
export type { AudioOutput } from "./playback/audioOutput";
export { clampPlayTempo } from "./playback/timing";
export { formatTempo } from "./text/headerFooter";
