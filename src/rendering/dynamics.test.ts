import { describe, expect, it } from "vitest";

import { renderScoreToSvg } from "../player/staticSvg";
import type { ScoreJson } from "../schema/scoreJson";
import { layoutSystems } from "../layout/LayoutEngine";
import { normalizeScore } from "../schema/normalize";
import { scoreViewOf } from "../schema/scoreView";
import { directionBaseline } from "../layout/directions";
import { NOTATION } from "../layout/notationMetrics";
import { CHORD_LIFT } from "../layout/floating";
import { DESCENT_EM, dynamicWidth } from "./dynamicGlyphs";

const music = (directions: unknown[]): ScoreJson =>
  ({
    title: "T",
    measures: [{ directions }, {}],
    parts: [{ measures: [0, 1].map(() => ({ events: [{ type: "note", degree: 1, duration: 1920 }] })) }],
  }) as unknown as ScoreJson;

const numeral = (svg: string, role: string) => svg.match(new RegExp(`<text[^>]*data-role="${role}"[^>]*>[^<]*`))?.[0] ?? "";
const noteY = (svg: string) => Number(svg.match(/<text[^>]*font-size="15"[^>]*y="([\d.]+)"|<text[^>]*y="([\d.]+)"[^>]*font-size="15"/)?.slice(1).find(Boolean));

describe("dynamics", () => {
  it("are drawn as solid vector shapes, not text, so no font is needed", () => {
    const svg = renderScoreToSvg(music([{ type: "dynamic", at: 0, level: "mf" }]), { annotate: true });
    const path = svg.match(/<path[^>]*data-role="dynamic"[^>]*>/)?.[0] ?? "";
    expect(path).toContain(' d="M');
    expect(path).not.toContain('fill="none"'); // a solid shape, like a letter
    expect(svg).not.toMatch(/<text[^>]*data-role="dynamic"/);
  });

  it("are wider the more letters they have, and a bigger size draws a bigger one", () => {
    expect(dynamicWidth("fff", 17)).toBeGreaterThan(dynamicWidth("ff", 17));
    expect(dynamicWidth("mf", 17)).toBeGreaterThan(dynamicWidth("f", 17));
    expect(dynamicWidth("p", 20)).toBeGreaterThan(dynamicWidth("p", 17));
  });

  it("rest over the beat line: even the tail of a p ends above the first duration line", () => {
    const beatLine = NOTATION.digitY - NOTATION.durationLineOffset; // from the row's top, y down
    expect(directionBaseline(0) + DESCENT_EM * NOTATION.dynamicSize).toBeLessThan(beatLine);
  });

  describe("with chords and volta brackets", () => {
    const dyn = [{ type: "dynamic", at: 0, level: "mf" }];
    const am = [{ root: "A", quality: "m" }];
    const system = (measures: unknown[]) => {
      const bars = measures.map(() => ({ events: [{ type: "note", degree: 1, duration: 1440 }] }));
      const json = { title: "T", measures, parts: [{ measures: bars }] } as unknown as ScoreJson;
      return layoutSystems({ music: scoreViewOf(normalizeScore(json)).music, time: "3/4" }, 900).systems[0];
    };
    const lifts = (measures: unknown[]) => system(measures).markings.voltas.map((v) => v.lift);

    it("float: chords take no room, so a chord moves nothing", () => {
      expect(system([{ chords: am }, {}]).headroom).toBe(system([{}, {}]).headroom);
      expect(system([{ chords: am, volta: 1 }, {}]).headroom).toBeGreaterThan(system([{ volta: 1 }, {}]).headroom);
    });

    it("draws only the chord when a chord and a dynamic share a beat", () => {
      expect(system([{ chords: am, directions: dyn }, {}]).directions.items).toEqual([]);
      expect(system([{ chords: [{ ...am[0], at: 960 }], directions: dyn }, {}]).directions.items).toHaveLength(1);
    });

    it("a dynamic hidden by a chord changes nothing: no lift, no room", () => {
      const shown = (bar: object) => [lifts([{ volta: 1, ...bar }, {}])[0], system([{ volta: 1, ...bar }, {}]).headroom];
      expect(shown({ chords: am, directions: dyn })).toEqual(shown({ chords: am }));
    });

    it("rest over the beat line, and ride above a chord only where they meet", () => {
      const meeting = system([{ chords: [{ ...am[0], at: 480 }], directions: [{ type: "dynamic", at: 0, level: "mf" }] }, {}]).directions;
      const apart = system([{ chords: [{ ...am[0], at: 960 }], directions: dyn }, {}]).directions;
      expect(meeting.items[0].lift).toBe(CHORD_LIFT);
      expect(apart.items[0].lift).toBe(0);
      expect(meeting.y).toBe(apart.y); // the baseline itself never changes
    });

    it("never move for a volta bracket: the bracket over them rides up instead", () => {
      const baseline = (measures: unknown[]) => system(measures).rows[0].noteY - system(measures).directions.y;
      expect(baseline([{ volta: 1, directions: dyn }, {}])).toBe(baseline([{ directions: dyn }, {}]));
      expect(lifts([{ volta: 1, directions: dyn }, {}])[0]).toBeGreaterThan(0);
    });

    it("lift a bracket by what is under it: a dynamic over a chord more than either alone", () => {
      const lift = (bar: object) => lifts([{ volta: 1, ...bar }, {}])[0];
      expect(lift({ chords: am })).toBeGreaterThan(0);
      expect(lift({ directions: dyn })).toBeGreaterThan(0);
      const apart = [{ ...am[0], at: 480 }]; // a chord on another beat than the dynamic
      expect(lift({ chords: apart, directions: dyn })).toBeGreaterThan(Math.max(lift({ chords: am }), lift({ directions: dyn })));
    });

    it("leave a bracket alone when its bars have nothing, wherever the others are", () => {
      expect(lifts([{ directions: dyn, chords: am }, { directions: dyn }, { volta: 1 }, { volta: 2 }])).toEqual([0, 0]);
      const noted = system([{ directions: dyn, chords: am }, { volta: 1 }]);
      expect(noted.headroom).toBe(system([{}, { volta: 1 }]).headroom);
      expect(noted.markings.bandLift).toBe(0);
    });

    it("stand at one height: every bracket rides up as far as the one that needs it, and all are back once it is removed", () => {
      const [first, second] = lifts([{ volta: 1, directions: dyn }, { volta: 2 }]);
      expect(first).toBeGreaterThan(0);
      expect(second).toBe(first);
      expect(lifts([{ volta: 1 }, { volta: 2 }])).toEqual([0, 0]);
      expect(system([{ volta: 1 }, { volta: 2 }]).headroom).toBeLessThan(system([{ volta: 1, directions: dyn }, { volta: 2 }]).headroom);
    });
  });

  it("float: writing one moves nothing else", () => {
    const plain = renderScoreToSvg(music([]));
    const marked = renderScoreToSvg(music([{ type: "dynamic", at: 0, level: "mf" }]));
    expect(noteY(marked)).toBe(noteY(plain));
    expect(marked.match(/height="(\d+)"/)?.[1]).toBe(plain.match(/height="(\d+)"/)?.[1]);
  });
});
