import type { ScoreMusic } from "../schema/types";

import { plays } from "./partSpan";
import { barsOf } from "./textBars";

/** Whether only an Intro / Interlude plays the bar: it is not counted in the song's bar numbers. */
export function isInterludeBar(music: ScoreMusic, measureIndex: number): boolean {
  const players = music.parts.filter((part) => part.visible && plays(music, part, measureIndex));
  return players.length > 0 && players.every((part) => part.interlude);
}

/** The number printed at a bar: counted from the first bar of the voices, the interlude's bars left out. */
export function printedBarNumber(music: ScoreMusic, measureIndex: number): number {
  let counted = 1;
  for (let i = 0; i < measureIndex; i += 1) if (!isInterludeBar(music, i)) counted += barsOf(music.measures[i]);
  return counted;
}
