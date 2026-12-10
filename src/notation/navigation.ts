import type { Navigation } from "../schema/types";

/** What each jump mark says above its bar (musical terms, the same in every language). */
export const NAVIGATION_TEXT: Record<Navigation, string> = {
  fine: "Fine",
  to_coda: "To Coda",
  dc_al_fine: "D.C. al Fine",
  ds_al_fine: "D.S. al Fine",
  dc_al_coda: "D.C. al Coda",
  ds_al_coda: "D.S. al Coda",
};

/** The marks that send the music back: where each goes back to, and how that second pass ends. */
export const JUMPS = {
  dc_al_fine: { from: "start", al: "fine" },
  ds_al_fine: { from: "segno", al: "fine" },
  dc_al_coda: { from: "start", al: "coda" },
  ds_al_coda: { from: "segno", al: "coda" },
} as const satisfies Partial<Record<Navigation, { from: "start" | "segno"; al: "fine" | "coda" }>>;

export type Jump = keyof typeof JUMPS;

export const isJump = (mark: Navigation | null | undefined): mark is Jump => mark != null && mark in JUMPS;
