import { describe, expect, it } from "vitest";

import { renderScoreToSvg } from "../player/staticSvg";
import type { ScoreJson } from "../schema/scoreJson";
import { isLowVoicePart, octaveShiftOf } from "./lowVoices";

const named = (name: string, abbreviation = "") => ({ name, abbreviation });

describe("isLowVoicePart", () => {
  it.each(["Tenor", "Tenor 1", "Counter Tenor", "Countertenor", "Baritone", "Bariton", "Bass", "Bas", "Bass 2", "tenor II"])(
    "takes %s for a low voice",
    (name) => expect(isLowVoicePart(named(name))).toBe(true),
  );

  it.each(["Soprano", "Alto", "Sopran 1", "Melody", "Voice", "Contralto", "Basso"])("does not take %s for one", (name) =>
    expect(isLowVoicePart(named(name))).toBe(false),
  );

  it("uses the abbreviation only when the part has no name", () => {
    expect(isLowVoicePart(named("", "T"))).toBe(true);
    expect(isLowVoicePart(named("", "B2"))).toBe(true);
    expect(isLowVoicePart(named("", "Bar"))).toBe(true);
    expect(isLowVoicePart(named("", "S"))).toBe(false);
    expect(isLowVoicePart(named("Soprano", "T"))).toBe(false);
  });
});

describe("octaveShiftOf", () => {
  it("is one octave for a low voice, unless the setting is off, and on when it is not written", () => {
    expect(octaveShiftOf(named("Tenor"), true)).toBe(1);
    expect(octaveShiftOf(named("Tenor"), undefined)).toBe(1);
    expect(octaveShiftOf(named("Tenor"), false)).toBe(0);
    expect(octaveShiftOf(named("Alto"), true)).toBe(0);
  });
});

const oneVoice = (name: string, octave: number, page?: object): ScoreJson => ({
  title: "T",
  measures: [{}],
  parts: [{ name, measures: [{ events: [{ type: "note", degree: 1, octave, duration: 1920 }] }] }],
  settings: page ? { page } : undefined,
});

const svgOf = (score: ScoreJson) => renderScoreToSvg(score, { annotate: true });
const dots = (svg: string) => [...svg.matchAll(/<circle[^>]*data-role="octave-dot"[^>]*>/g)].length;
const digits = (svg: string) => [...svg.matchAll(/<text[^>]*data-role="digit"[^>]*>([^<]*)/g)].map((m) => m[1]);
const OFF = { low_voices_octave_up: false };

describe("a score with low voices", () => {
  it("draws a tenor's middle note with a dot above, and not when the setting is off", () => {
    expect(dots(svgOf(oneVoice("Tenor", 0)))).toBe(1);
    expect(dots(svgOf(oneVoice("Tenor", 0, OFF)))).toBe(0);
  });

  it("draws a bass note an octave below with no dot at all, and with its dot when off", () => {
    expect(dots(svgOf(oneVoice("Bass", -1)))).toBe(0);
    expect(dots(svgOf(oneVoice("Bass", -1, OFF)))).toBe(1);
  });

  it("leaves the other voices alone either way", () => {
    expect(dots(svgOf(oneVoice("Soprano", 0)))).toBe(0);
    expect(dots(svgOf(oneVoice("Alto", -1)))).toBe(1);
    expect(dots(svgOf(oneVoice("Alto", -1, OFF)))).toBe(1);
  });

  it("changes only the dots: the digits are the same either way", () => {
    expect(digits(svgOf(oneVoice("Tenor", 0)))).toEqual(digits(svgOf(oneVoice("Tenor", 0, OFF))));
  });

  it("draws in the same way when the setting is not written (it is on)", () => {
    const written = svgOf(oneVoice("Tenor", 0, { low_voices_octave_up: true }));
    expect(dots(written)).toBe(dots(svgOf(oneVoice("Tenor", 0))));
  });
});
