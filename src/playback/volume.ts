/** What can be turned up or down on its own: the score's notes, and the metronome. */
export type VolumeChannel = "music" | "metronome";

/** A level per channel, 0 (silent) to 1 (full). */
export type Volumes = Record<VolumeChannel, number>;

/** Full music; the click a little under it, so it keeps time without covering the notes. */
export const DEFAULT_VOLUMES: Volumes = { music: 1, metronome: 0.7 };

/** A level within 0..1 (an unreadable value reads as silent). */
export const clampVolume = (level: number): number => Math.min(1, Math.max(0, level || 0));

/** The gain for a level: squared, so equal slider steps sound like equal steps in loudness. */
export const gainOf = (level: number): number => clampVolume(level) ** 2;

/** A part's level (0..1); a part never set plays at full. */
export const partLevel = (levels: Readonly<Record<string, number>>, partId: string): number =>
  levels[partId] ?? 1;
