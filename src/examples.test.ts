import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { compilePerformance } from "./performance/compilePerformance";
import { normalizeScore } from "./schema/normalize";
import type { ScoreJson } from "./schema/scoreJson";
import { renderScoreToSvg } from "./player/staticSvg";

const read = (file: string) => readFileSync(resolve(import.meta.dirname, "..", file), "utf8");
const twinkleText = read("examples/twinkle.json");
const twinkle = JSON.parse(twinkleText) as ScoreJson;

describe("the Twinkle, Twinkle, Little Star example", () => {
  it("is shown in the Getting started page exactly as the file has it", () => {
    expect(read("docs/guide.md")).toContain(twinkleText.trimEnd());
  });

  it("is a whole song: 12 bars of 4/4, 42 notes, two verses of lyrics, chords over every bar", () => {
    const score = normalizeScore(twinkle);
    expect(score.measures).toHaveLength(12);
    const notes = score.parts[0].measures.flatMap((m) => m.events);
    expect(notes).toHaveLength(42);
    expect(notes.every((n) => n.type === "note" && n.lyrics.length === 2 && n.lyrics.every(Boolean))).toBe(true);
    expect(score.measures.every((m) => (m.chords?.length ?? 0) > 0)).toBe(true);
    expect(score.measures[11].barline).toBe("final");
  });

  it("plays 1 1 5 5 6 6 5 ... to the last 1, in tune and in time", () => {
    const performance = compilePerformance(normalizeScore(twinkle));
    const sung = performance.notes.filter((n) => !n.event_id.startsWith("chord:"));
    expect(sung.slice(0, 7).map((n) => n.pitch)).toEqual([60, 60, 67, 67, 69, 69, 67]);
    expect(performance.duration).toBe(12 * 1920);
    const last = sung.at(-1)!;
    expect([last.pitch, last.start + last.duration]).toEqual([60, performance.duration]);
  });

  it("plays its chords under the melody, as it is a score of one part", () => {
    const performance = compilePerformance(normalizeScore(twinkle));
    const firstBar = performance.notes.filter((n) => n.event_id.startsWith("chord:") && n.start === 0);
    expect(firstBar.map((n) => n.pitch)).toEqual([36, 48, 52, 55]); // C: bass, then C E G
  });

  it("draws with both verses, the chords and the title", () => {
    const svg = renderScoreToSvg(twinkle);
    // The title, a syllable of each verse, and the chords used.
    for (const text of ["Twinkle, Twinkle, Little Star", "star", "trav", "dark,", "C", "F", "G"]) {
      expect(svg).toContain(`>${text}</text>`);
    }
  });

  it("has an HTML page that loads the built script and the example", () => {
    const html = read("examples/twinkle.html");
    expect(html).toContain("../dist/nodelyra-player.global.js");
    expect(html).toContain("./twinkle.json");
  });
});
