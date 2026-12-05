/** Something that can be told to stop. */
export type Stoppable = { stop(): void };

const playing = new Set<Stoppable>();

/**
 * One excerpt sounds at a time: a blog page may hold dozens, and two sine choirs at once is noise.
 * A player calls this when it starts; every other one that was playing is stopped. Returns the
 * function that releases the claim (on stop or destroy).
 */
export function claimPlayback(owner: Stoppable): () => void {
  for (const other of [...playing]) if (other !== owner) other.stop();
  playing.add(owner);
  return () => void playing.delete(owner);
}
