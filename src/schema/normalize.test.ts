import { describe, expect, it } from "vitest";

import { normalizeScore, ScoreFormatError } from "./normalize";
import type { ScoreJson } from "./scoreJson";

const minimal: ScoreJson = {
  measures: [{}],
  parts: [{ measures: [{ events: [{ type: "note", degree: 1, duration: 480 }, { type: "rest", duration: 480 }] }] }],
};

describe("normalizeScore", () => {
  it("fills in everything a hand-written score leaves out", () => {
    const score = normalizeScore(minimal);
    expect(score.settings).toMatchObject({ key: "C", time: "4/4", tempo: 96, paper: "a4" });
    expect(score.settings.page.margins).toEqual({ top: 18, right: 20, bottom: 18, left: 20 });
    expect(score.measures[0]).toMatchObject({ id: "m1", barline: "single", repeat_start: false, volta: null });
    const [part] = score.parts;
    expect(part).toMatchObject({ id: "p1", kind: "vocal", visible: true, slurs: [] });
    expect(part.measures[0].events[0]).toMatchObject({ id: "p1_1_1", type: "note", octave: 0, accidental: null, tie: false, lyrics: [] });
    expect(part.measures[0].events[1]).toMatchObject({ id: "p1_1_2", type: "rest", lyrics: [] });
  });

  it("spells out plain-text syllables, a trailing hyphen joining the next one", () => {
    const score = normalizeScore({
      measures: [{}],
      parts: [{ measures: [{ events: [{ type: "note", degree: 1, duration: 480, lyrics: ["Twin-", "kle", null] }] }] }],
    });
    expect(score.parts[0].measures[0].events[0]).toMatchObject({
      lyrics: [{ text: "Twin", hyphen: true, extender: false }, { text: "kle", hyphen: false, extender: false }, null],
    });
  });

  it("merges a partial page layout over the defaults, one level deep", () => {
    const score = normalizeScore({ ...minimal, settings: { page: { margins: { top: 5 }, header: { title_block: false } } } });
    expect(score.settings.page.margins).toEqual({ top: 5, right: 20, bottom: 18, left: 20 });
    expect(score.settings.page.header.title_block).toBe(false);
    expect(score.settings.page.header.title_size).toBe(21);
  });

  it("accepts a chord by its root alone", () => {
    const score = normalizeScore({
      measures: [{ chords: [{ root: "G" }, { root: "A", quality: "m", at: 960 }] }, {}],
      parts: [{ measures: [{ events: [] }, { events: [] }] }],
    });
    expect(score.measures[0].chords).toEqual([
      { root: "G", at: 0, quality: "", accidental: null, bass: null },
      { root: "A", at: 960, quality: "m", accidental: null, bass: null },
    ]);
    expect(score.measures[1].chords).toBeUndefined();
  });

  it("keeps what is given: ids, key, time, pickup", () => {
    const score = normalizeScore({
      settings: { key: "Eb", time: "3/4", pickup: 480 },
      measures: [{ id: "intro" }],
      parts: [{ id: "alto", name: "Alto", measures: [{ events: [] }] }],
    });
    expect(score.settings).toMatchObject({ key: "Eb", time: "3/4", pickup: 480 });
    expect(score.measures[0].id).toBe("intro");
    expect(score.parts[0]).toMatchObject({ id: "alto", name: "Alto" });
  });

  it.each([
    ["no measures", { measures: [], parts: minimal.parts }, "measures"],
    ["no parts", { measures: [{}], parts: [] }, "parts"],
    ["a part with too few measures", { measures: [{}, {}], parts: minimal.parts }, "parts[0].measures"],
    ["a degree out of range", { measures: [{}], parts: [{ measures: [{ events: [{ type: "note", degree: 8 as never, duration: 480 }] }] }] }, "parts[0].measures[0].events[0]"],
    ["a zero duration", { measures: [{}], parts: [{ measures: [{ events: [{ type: "rest", duration: 0 }] }] }] }, "events[0]"],
    ["an unknown key", { ...minimal, settings: { key: "H" } }, "settings.key"],
    ["an unreadable time signature", { ...minimal, settings: { time: "four" } }, "settings.time"],
  ] as [string, ScoreJson, string][])("rejects %s, saying where", (_name, json, where) => {
    const attempt = () => normalizeScore(json);
    expect(attempt).toThrow(ScoreFormatError);
    expect(attempt).toThrow(where);
  });
});
