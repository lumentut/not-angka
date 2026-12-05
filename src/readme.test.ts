import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";

import { mountExcerpts } from "./player/mountExcerpts";

/** The documentation's examples are code a reader pastes: they must work. Tests run from the package folder. */
const readDoc = (name: string): string => readFileSync(resolve(process.cwd(), "docs", name), "utf8");
const GUIDE = readDoc("guide.md");
const ALL_DOCS = ["guide.md", "score.md", "api.md", "styling.md", "frameworks.md"].map(readDoc).join("\n");

const excerptJson = (): string => {
  const start = GUIDE.indexOf("## Quick start: an excerpt in a blog post");
  const section = GUIDE.slice(start, GUIDE.indexOf("## How the example is built"));
  const match = /<script type="application\/json" data-not-angka>\s*([\s\S]*?)\s*<\/script>/.exec(section);
  if (!match) throw new Error("the guide's excerpt quick start has no JSON block");
  return match[1];
};

describe("docs excerpt quick start", () => {
  it("is valid JSON that mounts an excerpt with its facts, chords and lyrics", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    document.body.innerHTML = `<script type="application/json" data-not-angka>${excerptJson()}</script>`;
    const { players } = mountExcerpts(document);
    expect(players).toHaveLength(1);
    expect(document.querySelector("[role=alert]")).toBeNull();
    const shadow = document.querySelector(".nlp-shadow")!.shadowRoot!;
    expect(shadow.querySelector(".nlp-info")?.textContent).toBe("do = G · 3/4 · ♩ = 84");
    expect([...shadow.querySelectorAll("[data-role=chord]")].map((c) => c.textContent)).toEqual(["G", "C", "G"]);
    expect(shadow.textContent).toContain("grace");
    players[0].destroy();
  });

  it("documents every option and attribute the code reads", () => {
    for (const name of ["controls", "info", "header", "size", "theme", "loop", "metronome", "tempo", "label", "labels", "fonts", "lazy"]) {
      expect(ALL_DOCS).toContain(`\`${name}\``);
    }
    for (const attribute of ["data-controls", "data-info", "data-header", "data-size", "data-theme", "data-loop", "data-tempo", "data-label", "data-fonts", "data-lazy"]) {
      expect(ALL_DOCS).toContain(attribute);
    }
  });
});
