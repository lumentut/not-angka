import type { ChordNotation } from "../notation/numerals";
import type { KeyMode } from "../notation/keys";

/** Score facts the title block, header and footer can show. */
export type PageMeta = {
  title: string;
  subtitle: string;
  key: string;
  /** "minor": the key is named by its "la" (absent = major). */
  keyMode?: KeyMode;
  /** How chord symbols are written; absent = as symbols. */
  chordNotation?: ChordNotation;
  time: string;
  /** Ticks of the pickup (absent or 0 = none): not shown, but every layout frames the bars with it. */
  pickup?: number;
  tempo: number;
  tempoMarking: string;
};
