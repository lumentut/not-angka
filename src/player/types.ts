import type { PlayerState } from "../playback/createPlayerStore";
import type { VolumeChannel } from "../playback/volume";
import type { Theme } from "./theme";

/** What a listener can see of the player: where it is, what it plays, how it is set. */
export type PlayerSnapshot = Pick<
  PlayerState,
  "status" | "message" | "position" | "duration" | "tempo" | "loop" | "metronome" | "mix" | "volumes" | "partVolumes" | "ends"
>;

/** What a person can do with a player (the control bar uses only this). */
export interface PlayerControls {
  play(): Promise<void>;
  pause(): void;
  resume(): void;
  stop(): void;
  setTempo(bpm: number | null): void;
  setLoop(on: boolean): void;
  setMetronome(on: boolean): void;
  toggleMute(partId: string): void;
  toggleSolo(partId: string): void;
}

export interface ScorePlayer extends PlayerControls {
  /** The current state; also delivered to `subscribe`rs as it changes. */
  readonly snapshot: PlayerSnapshot;
  /** The parts of the score, for building your own mixer. */
  readonly parts: readonly { id: string; name: string }[];
  /** Play, pause or resume, whichever comes next. */
  toggle(): void;
  /** Turn the music or the metronome up or down (0..1); applies at once, also while playing. */
  setVolume(channel: VolumeChannel, level: number): void;
  /** Turn one part up or down (0..1) within the music; applies at once, also while playing. */
  setPartVolume(partId: string, level: number): void;
  /** Scale the pages: 1 fits the player's width, 2 is twice as wide (the pages then scroll sideways). */
  setZoom(zoom: number): void;
  /** Switch between the light and dark look (the pages are redrawn; "auto" follows the visitor's setting). */
  setTheme(theme: Theme): void;
  subscribe(listener: (snapshot: PlayerSnapshot) => void): () => void;
  /** Show another score (stops playing). Throws `ScoreFormatError` for JSON that cannot be drawn. */
  update(score: import("../schema/scoreJson").ScoreJson): void;
  /** Stop, release the sound device and remove the player from the page. */
  destroy(): void;
}

/** The words on the controls; translate them by passing your own. */
export type PlayerLabels = {
  play: string;
  pause: string;
  stop: string;
  loop: string;
  metronome: string;
  tempo: string;
  mute: string;
  solo: string;
  parts: string;
  failed: string;
};

export const DEFAULT_LABELS: PlayerLabels = {
  play: "Play",
  pause: "Pause",
  stop: "Stop",
  loop: "Loop",
  metronome: "Metronome",
  tempo: "Tempo (BPM)",
  mute: "Mute",
  solo: "Solo",
  parts: "Parts",
  failed: "This score could not be played.",
};

export type PlayerOptions = {
  /** "auto" (default) follows the visitor's light or dark setting. */
  theme?: Theme;
  /** Show the control bar (default true). Without it, drive the player with its methods. */
  controls?: boolean;
  /** CSS height of the player (default "30rem"); the pages scroll inside it. */
  height?: string;
  /** Start with loop on (default false). */
  loop?: boolean;
  /** Start with the metronome on (default false). */
  metronome?: boolean;
  /** Accessible name of the player (default "Score player"). */
  label?: string;
  /** Start at this tempo instead of the score's (BPM). */
  tempo?: number;
  /** Start with the pages scaled (default 1: the player's width). */
  zoom?: number;
  labels?: Partial<PlayerLabels>;
  /** Load the editor's fonts (default true). Set false when your page already sets the notation in its own fonts. */
  fonts?: boolean;
  /** Where the bytes of a score's uploaded images are; without it its custom images are left out. */
  imageHref?: (assetId: string) => string | null;
};
