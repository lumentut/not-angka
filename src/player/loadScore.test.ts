import { describe, expect, it } from "vitest";

import { beatDotRise, DOT_CLEARANCE, DOT_RADIUS } from "../cursor/beatDot";
import { drawnTop } from "../cursor/drawnTop";
import { NOTATION } from "../layout/notationMetrics";
import type { ScoreJson } from "./../schema/scoreJson";
import { loadScore } from "./loadScore";

/** A one-part score of `bars` bars of four notes, each sung with `verses` verses. */
function sung(verses: number, systemSpacing: number, bars = 24): ScoreJson {
  const lyrics = Array.from({ length: verses }, (_, i) => `la${i}`);
  const note = { type: "note", degree: 1, duration: 480, lyrics };
  const measure = { events: [note, note, note, note] };
  return {
    title: "Verses",
    settings: { key: "C", time: "4/4", tempo: 100, page: { system_spacing: systemSpacing } },
    measures: Array.from({ length: bars }, () => ({})),
    parts: [{ id: "p1", name: "Soprano", abbreviation: "S", measures: Array.from({ length: bars }, () => measure) }],
  } as unknown as ScoreJson;
}

/** How far each system's beat dot (its top edge) is below the last lyric line of the system above. */
function dotClearances(json: ScoreJson): number[] {
  const { pages } = loadScore(json);
  return pages.flatMap((page) =>
    page.systems.slice(1).map((system, i) => {
      const above = page.systems[i];
      const last = above.rows[above.rows.length - 1];
      const bottom = above.y + (last.y + NOTATION.noteRowHeight + last.lyricLines * above.lyricLineHeight) * above.scale;
      return drawnTop(system) - beatDotRise(system) - DOT_RADIUS.downbeat - bottom;
    }),
  );
}

describe("loadScore: room for the beat dot between systems", () => {
  it.each([1, 2, 3])("keeps the dot clear of the verse lines above it (%i verses, the default spacing)", (verses) => {
    const gaps = dotClearances(sung(verses, 18));
    expect(gaps.length).toBeGreaterThan(1);
    for (const gap of gaps) expect(gap).toBeGreaterThanOrEqual(DOT_CLEARANCE);
  });

  it("leaves a roomier author's spacing as it is", () => {
    const [tight] = dotClearances(sung(2, 18));
    const [roomy] = dotClearances(sung(2, 60));
    expect(roomy).toBeGreaterThan(tight);
  });
});
