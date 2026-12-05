import type { PartColor, ScorePart } from "../schema/types";

/** The palette a part can be given, in the order the menu lists it. */
export const PART_COLORS: readonly PartColor[] = ["orchid", "periwinkle", "sky", "ivory", "sage"];

/** A part's color while it plays: one from the palette, or the default light blue (none given). */
export type PartTone = PartColor | "default";

/** The tones the menu offers: the default first, then the palette. */
export const PART_TONES: readonly PartTone[] = ["default", ...PART_COLORS];

/** A part's tone: the color it was given, or the default light blue. */
export const partToneOf = (part: Pick<ScorePart, "color">): PartTone => part.color ?? "default";

/** Every part's tone, by part id. */
export const partTones = (parts: readonly Pick<ScorePart, "id" | "color">[]): Record<string, PartTone> =>
  Object.fromEntries(parts.map((part) => [part.id, partToneOf(part)]));

/** What a part stores for a tone: the color, or null for the default. */
export const storedColor = (tone: PartTone): PartColor | null => (tone === "default" ? null : tone);
