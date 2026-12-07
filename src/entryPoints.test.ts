import { readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

import * as everything from "./index";
import * as play from "./play";
import * as render from "./render";

const SRC = resolve(__dirname);

/** Every source file reachable from `entry` by import and export statements (and lazy `import()`), relative to src. */
function reachable(entry: string): Set<string> {
  const seen = new Set<string>();
  const visit = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    const source = readFileSync(join(SRC, file), "utf8");
    for (const [, specifier] of source.matchAll(/(?:from|import)\s*\(?\s*["'](\.[^"']+)["']/g)) {
      const base = relative(SRC, resolve(dirname(join(SRC, file)), specifier));
      visit(`${base}.ts`);
    }
  };
  visit(entry);
  return seen;
}

describe("the render entry point", () => {
  const files = [...reachable("render.ts")];

  it("is checked by a walker that does see the sound code from the play entry", () => {
    const fromPlay = [...reachable("play.ts")];
    expect(fromPlay.some((f) => f.startsWith("playback/"))).toBe(true);
    expect(fromPlay.some((f) => f.startsWith("performance/"))).toBe(true);
    expect(files.length).toBeGreaterThan(50); // it followed the drawing code, not just render.ts
  });

  it("reaches no sound code: no playback engine, performance compiler or player controls", () => {
    const forbidden = [/^playback\//, /^performance\//, /^player\/(createScorePlayer|createExcerptPlayer|mountExcerpts|ControlBar|CursorPainter|playhead|actions|exclusivePlayback|followCursor)\b/];
    expect(files.filter((f) => forbidden.some((pattern) => pattern.test(f)))).toEqual([]);
  });

  it("never mentions the audio device or the playback store", () => {
    const text = files.map((f) => readFileSync(join(SRC, f), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")).join("\n");
    expect(text).not.toMatch(/AudioContext|zustand/);
  });
});

describe("the two entry points", () => {
  it("export different names, so a host knows which one to import", () => {
    const shared = Object.keys(render).filter((name) => name in play);
    expect(shared).toEqual([]);
  });

  it("together are the whole public API: index.ts is exactly their union", () => {
    expect(Object.keys(everything).sort()).toEqual([...Object.keys(render), ...Object.keys(play)].sort());
  });

  it("the render entry draws a score; the play entry compiles one for sound", () => {
    expect(typeof render.renderScoreToSvg).toBe("function");
    expect(typeof play.compilePerformance).toBe("function");
    expect("compilePerformance" in render).toBe(false);
    expect("renderScoreToSvg" in play).toBe(false);
  });
});
