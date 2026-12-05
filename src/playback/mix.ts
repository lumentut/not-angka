/** Which parts are heard: a soloed part silences every part that is not soloed. */
export type Mix = { muted: readonly string[]; solo: readonly string[] };

export const FULL_MIX: Mix = { muted: [], solo: [] };

export function isAudible(partId: string, mix: Mix): boolean {
  if (mix.solo.length > 0) return mix.solo.includes(partId);
  return !mix.muted.includes(partId);
}

/** The list with `id` added, or taken out when it is there. */
export const toggled = (ids: readonly string[], id: string): string[] =>
  ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
