/**
 * @nodelyra/not-angka/play: play a score and show it playing. It draws with the same code as
 * `@nodelyra/not-angka/render` (import that one for the drawing helpers: `renderScoreToSvg`,
 * `loadScore`, `normalizeScore`, the score types), and adds the controls, the playhead, the
 * performance compiler, the playback store and the Web Audio sound device.
 *
 *     import { createScorePlayer } from "@nodelyra/not-angka/play";
 *     createScorePlayer(document.getElementById("score")!, scoreJson);
 */
export { createScorePlayer } from "./player/createScorePlayer";
export type { PlayerEnvironment } from "./player/createScorePlayer";
export { createExcerptPlayer } from "./player/createExcerptPlayer";
export type { ExcerptEnvironment, ExcerptOptions, ExcerptPlayer } from "./player/createExcerptPlayer";
export { mountExcerpts } from "./player/mountExcerpts";
export type { ExcerptMounts, MountEnvironment, MountOptions } from "./player/mountExcerpts";
export { DEFAULT_LABELS } from "./player/types";
export type { PlayerControls, PlayerLabels, PlayerOptions, PlayerSnapshot, ScorePlayer } from "./player/types";
export type { Theme } from "./player/theme";

export { compilePerformance, localPerformanceSource } from "./performance/compilePerformance";
export type { Performance } from "./playback/types";

// What a host page builds its own player around (the Nodelyra player and embed pages do): the
// playback store and its sound device, and the tempo helper they share.
export { createPlayerStore } from "./playback/createPlayerStore";
export type { PlayerDeps, PlayerStatus, PlayerStore } from "./playback/createPlayerStore";
export { createWebAudioOutput, NOTE_PEAK, sineVoice } from "./playback/audioOutput";
export type { AudioOutput, ToneRequest, ToneVoice } from "./playback/audioOutput";
export { clampPlayTempo } from "./playback/timing";
