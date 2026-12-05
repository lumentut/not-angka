/** Score facts the title block, header and footer can show. */
export type PageMeta = {
  title: string;
  subtitle: string;
  key: string;
  time: string;
  /** Ticks of the pickup (absent or 0 = none): not shown, but every layout frames the bars with it. */
  pickup?: number;
  tempo: number;
  tempoMarking: string;
};
