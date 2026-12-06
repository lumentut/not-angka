import { afterEach, describe, expect, it, vi } from "vitest";

import type { AudioOutput } from "../playback/audioOutput";
import { localPerformanceSource } from "../performance/compilePerformance";
import { ScoreFormatError } from "../schema/normalize";
import type { ScoreJson } from "../schema/scoreJson";
import { createExcerptPlayer, type ExcerptEnvironment } from "./createExcerptPlayer";
import { beatDotRise, DOT_RADIUS } from "../cursor/beatDot";
import { drawnTop } from "../cursor/drawnTop";
import { pageMetrics } from "../geometry/metrics";
import { loadExcerpt } from "./loadExcerpt";
import { mountExcerpts } from "./mountExcerpts";
import { applyShadowStyles } from "./shadowStyles";
import { EXCERPT_CSS } from "./styles";

const quarters = [1, 2, 3, 4].map((degree) => ({ type: "note" as const, degree: degree as 1, duration: 480 }));
const bar = { events: quarters };
const SCORE: ScoreJson = {
  title: "Excerpt",
  settings: { tempo: 60 },
  measures: Array.from({ length: 8 }, () => ({})),
  parts: [{ id: "s", name: "Soprano", measures: Array.from({ length: 8 }, () => bar) }],
};

const silentOutput = (): AudioOutput => ({
  now: () => 0, resume: async () => {}, play: () => {}, click: vi.fn(), setVolume: vi.fn(), setPartVolume: vi.fn(), silence: vi.fn(), close: vi.fn(),
});

function environment(): ExcerptEnvironment & { resize: () => void } {
  let onChange = () => {};
  return {
    document,
    source: localPerformanceSource,
    createOutput: silentOutput,
    repeat: () => () => {},
    observeWidth: (_, callback) => {
      onChange = callback;
      return () => {};
    },
    resize: () => onChange(),
  };
}

/** What an excerpt draws sits in its shadow tree. */
const shadowOf = (scope: ParentNode): ShadowRoot => scope.querySelector(".nlp-shadow")!.shadowRoot!;
const mounted: HTMLElement[] = [];
const mount = (score = SCORE, options = {}, env = environment()) => {
  const target = document.body.appendChild(document.createElement("div"));
  mounted.push(target);
  return { target, env, player: createExcerptPlayer(target, score, options, env) };
};

afterEach(() => {
  mounted.splice(0).forEach((node) => node.remove());
  document.body.innerHTML = "";
  document.getElementById("nodelyra-player-fonts")?.remove();
});

describe("loadExcerpt", () => {
  it("is one page without a title block, as wide as asked and cut to its notation", () => {
    const loaded = loadExcerpt(SCORE, 500);
    expect(loaded.pages).toHaveLength(1);
    expect(loaded.view.setup.header.title_block).toBe(false);
    expect(loaded.view.setup.footer).toEqual({ left: "", center: "", right: "" });
    const { width, height } = loaded.view.setup.sheet!;
    expect(width * (96 / 25.4)).toBeGreaterThanOrEqual(500);
    expect(height * (96 / 25.4)).toBeLessThan(2000);
  });

  it("flows onto more lines when narrower, and ignores a page break", () => {
    const wide = loadExcerpt(SCORE, 900);
    const narrow = loadExcerpt({ ...SCORE, measures: SCORE.measures.map((m) => ({ ...m, break_after: "page" as const })) }, 260);
    expect(narrow.pages).toHaveLength(1);
    expect(narrow.pages[0].systems.length).toBeGreaterThan(wide.pages[0].systems.length);
  });

  it("keeps the title block when asked", () => {
    expect(loadExcerpt(SCORE, 500, { header: true }).view.setup.header.title_block).toBe(true);
  });

  it("leaves the room of the beat dot between the title block and the notation, not above the title", () => {
    const withTitle = loadExcerpt(SCORE, 500, { header: true }).view.setup;
    const without = loadExcerpt(SCORE, 500).view.setup;
    expect(withTitle.margins.top).toBeLessThan(without.margins.top);
    expect(withTitle.header.title_gap).toBeGreaterThanOrEqual(without.margins.top - withTitle.margins.top);
  });
});

describe("createExcerptPlayer", () => {
  it("draws the notation and a basic control bar, with no scrolling page area", () => {
    const { target } = mount();
    expect(shadowOf(target).querySelector("svg")).not.toBeNull();
    expect(shadowOf(target).querySelector("[aria-label='Play']")).not.toBeNull();
    expect(shadowOf(target).querySelector("[aria-label='Stop']")).not.toBeNull();
    expect(shadowOf(target).querySelector(".nlp-clock")).not.toBeNull();
    expect(shadowOf(target).querySelector("input[type=number]")).toBeNull();
    expect(shadowOf(target).querySelector("[aria-label='Loop']")).toBeNull();
    expect(shadowOf(target).querySelector(".nlp-pages")?.hasAttribute("tabindex")).toBe(false);
    expect(shadowOf(target).querySelectorAll(".nlp-page")).toHaveLength(1);
  });

  it("shows no bar with controls: false and the full bar with controls: full", () => {
    expect(shadowOf(mount(SCORE, { controls: false }).target).querySelector(".nlp-bar")).toBeNull();
    expect(shadowOf(mount(SCORE, { controls: "full" }).target).querySelector("input[type=number]")).not.toBeNull();
  });

  it("throws before touching the page when the JSON cannot be drawn", () => {
    const target = document.body.appendChild(document.createElement("div"));
    const bad = { ...SCORE, parts: [{ measures: [{ events: [{ type: "note", degree: 9, duration: 480 }] }] }] } as unknown as ScoreJson;
    expect(() => createExcerptPlayer(target, bad, {}, environment())).toThrow(ScoreFormatError);
    expect(target.children).toHaveLength(0);
  });

  it("plays, and starting one excerpt stops the other", async () => {
    const first = mount().player;
    const second = mount().player;
    await first.play();
    expect(first.snapshot.status).toBe("playing");
    await second.play();
    expect(second.snapshot.status).toBe("playing");
    expect(first.snapshot.status).toBe("idle");
  });

  it("lays the notation out again when its width changes, without stopping", async () => {
    const { target, env, player } = mount();
    await player.play();
    const before = shadowOf(target).querySelector(".nlp-page");
    Object.defineProperty(shadowOf(target).querySelector(".nlp")!, "clientWidth", { value: 300, configurable: true });
    env.resize();
    expect(shadowOf(target).querySelector(".nlp-page")).not.toBe(before);
    expect(player.snapshot.status).toBe("playing");
  });

  it("removes itself on destroy", () => {
    const { target, player } = mount();
    player.destroy();
    expect(target.querySelector(".nlp-shadow")).toBeNull();
  });
});

describe("mountExcerpts", () => {
  const block = (json: string, attributes = "") => `<script type="application/json" data-not-angka ${attributes}>${json}</script>`;

  it("puts a player after each JSON block, once", () => {
    document.body.innerHTML = block(JSON.stringify(SCORE)) + block(JSON.stringify(SCORE), "data-controls='none'");
    const { players } = mountExcerpts(document);
    expect(players).toHaveLength(2);
    expect(document.querySelectorAll(".nlp-shadow")).toHaveLength(2);
    const bars = [...document.querySelectorAll(".nlp-shadow")].filter((host) => host.shadowRoot!.querySelector(".nlp-bar"));
    expect(bars).toHaveLength(1);
    expect(mountExcerpts(document).players).toHaveLength(0);
  });

  it("shows the error in the page for bad JSON and still mounts the others", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    document.body.innerHTML = block("{not json") + block(JSON.stringify(SCORE));
    expect(mountExcerpts(document).players).toHaveLength(1);
    expect(document.querySelector("[role=alert]")?.textContent).toMatch(/JSON/i);
  });
});

describe("built-in style", () => {
  it("keeps its stylesheet in its own shadow tree, so the page's CSS cannot reach it and it cannot leak", () => {
    const { target } = mount();
    const shadow = shadowOf(target);
    const own = shadow.adoptedStyleSheets.length + shadow.querySelectorAll("style:not([data-playing-style])").length;
    expect(own).toBe(1); // a shared constructable sheet, or a <style> where the browser has none
    expect(EXCERPT_CSS).toContain(".nlp-excerpt{");
    expect(EXCERPT_CSS).toContain(":host{");
    expect(document.getElementById("nodelyra-player-styles")).toBeNull();
    expect(target.querySelector(".nlp")).toBeNull(); // nothing of it is in the page's own tree
  });

  it("declares Geist Mono on the page once (a shadow tree ignores @font-face), so no font file is needed", async () => {
    const { target } = mount();
    mount();
    await vi.waitFor(() => expect(document.querySelectorAll("#nodelyra-player-fonts")).toHaveLength(1));
    expect(document.getElementById("nodelyra-player-fonts")!.textContent).toMatch(/@font-face\{font-family:"Geist Mono";src:url\(data:font\/woff2;base64,/);
    const digit = [...shadowOf(target).querySelectorAll("svg text")].find((t) => t.textContent === "1")!;
    expect(digit.getAttribute("font-family")).toContain("Geist Mono");
  });

  it("sets the digits, chords and lyrics in the editor's own fonts, and the notation in its text colors", async () => {
    const { target } = mount({ ...SCORE, measures: SCORE.measures.map(() => ({ chords: [{ root: "C" as const }] })) });
    await vi.waitFor(() => expect(document.getElementById("nodelyra-player-fonts")).not.toBeNull());
    const fonts = document.getElementById("nodelyra-player-fonts")!.textContent!;
    for (const family of ["Geist Mono", "Plus Jakarta Sans", "Sofia Sans Extra Condensed"]) expect(fonts).toContain(`font-family:"${family}"`);
    const css = EXCERPT_CSS;
    expect(css).toContain("--nlp-ink:var(--nlp-fg);--nlp-rule:var(--nlp-muted);"); // as the editor's ink and rules
    const familyOf = (role: string) => shadowOf(target).querySelector(`[data-role=${role}]`)?.getAttribute("font-family") ?? "";
    expect(familyOf("chord")).toContain("Plus Jakarta Sans");
  });

  it("follows the theme on the host, so a page can set the colors there", () => {
    const { target, player } = mount(SCORE, { theme: "light" });
    player.setTheme("dark");
    expect(target.querySelector(".nlp-shadow")!.getAttribute("data-theme")).toBe("dark");
  });
});

describe("excerpt look", () => {
  it("draws digits in the player's ink variable and larger than a printed page, unless the score sets its size", () => {
    const { target } = mount(SCORE, { size: 14 });
    const digit = [...shadowOf(target).querySelectorAll("svg text")].find((t) => t.textContent === "1")!;
    expect(digit.getAttribute("fill")).toContain("--nlp-ink");
    const scale = Number(/scale\(([\d.]+)\)/.exec(digit.closest("g[transform]")!.getAttribute("transform")!)![1]);
    expect(scale).toBeCloseTo(14 / Number(digit.getAttribute("font-size")), 1); // note size 14 over the layout's digit size
    const own = loadExcerpt({ ...SCORE, settings: { ...SCORE.settings, page: { note_size: 14 } } }, 500);
    expect(own.view.setup.note_size).toBe(14);
  });
});

describe("digit size", () => {
  // Wide enough that 14px fits on one line: the default is not shrunk.
  const sizeOf = (score: ScoreJson, size?: number) => loadExcerpt(score, 2000, { size }).view.setup;

  it("is 14 by default, the score's own when it writes one, and the visitor's choice over both", () => {
    expect(sizeOf(SCORE).note_size).toBe(14);
    const own = { ...SCORE, settings: { ...SCORE.settings, page: { note_size: 14 } } };
    expect(sizeOf(own).note_size).toBe(14);
    expect(sizeOf(own, 22).note_size).toBe(22);
  });

  it("brings the lyrics along in proportion, and keeps both inside the editor's limits", () => {
    expect(sizeOf(SCORE).lyric_size).toBe(17); // 14 x 18/15, the page default's ratio
    expect(sizeOf(SCORE, 20).lyric_size).toBe(24);
    expect(sizeOf(SCORE, 27).lyric_size).toBe(32);
    expect(sizeOf(SCORE, 5).note_size).toBe(10);
    expect(sizeOf(SCORE, 99).note_size).toBe(28);
  });

  it("is chosen with the size option, setSize and data-size", () => {
    const digitSize = (host: Element) => {
      const text = [...shadowOf(host).querySelectorAll("svg text")].find((t) => t.textContent === "1")!;
      return Number(/scale\(([\d.]+)\)/.exec(text.closest("g[transform]")!.getAttribute("transform")!)![1]) * Number(text.getAttribute("font-size"));
    };
    const { target, player } = mount(SCORE, { size: 14 });
    expect(digitSize(target)).toBeCloseTo(14, 0);
    player.setSize(22);
    expect(digitSize(target)).toBeCloseTo(22, 0);
    document.body.innerHTML = `<script type="application/json" data-not-angka data-size="12">${JSON.stringify(SCORE)}</script>`;
    mountExcerpts(document);
    expect(digitSize(document.body)).toBeCloseTo(12, 0);
  });
});

describe("beat dot", () => {
  it.each([
    ["without chords", SCORE],
    ["with chords", { ...SCORE, measures: SCORE.measures.map(() => ({ chords: [{ root: "C" as const }] })) }],
  ])("has room above the first system, so it is never cut off (%s)", (_, score) => {
    const { pages, view } = loadExcerpt(score, 500);
    const first = pages[0].systems[0];
    const dotTop = pageMetrics(view.setup).margin.top + drawnTop(first) - beatDotRise(first) - DOT_RADIUS.downbeat;
    expect(dotTop).toBeGreaterThanOrEqual(0);
  });

  it("is drawn once playing starts", async () => {
    const { target, player } = mount();
    await player.play();
    expect(shadowOf(target).querySelector("[data-beat-dot]")).not.toBeNull();
  });
});

describe("excerpt background", () => {
  it("is the bar color, white in the light theme, with no tinted gradient", () => {
    const css = EXCERPT_CSS;
    expect(css).toMatch(/\.nlp-excerpt\{[^}]*background:var\(--nlp-bar\);/);
    expect(css).toContain("--nlp-bar:#ffffff");
    expect(css).not.toContain("linear-gradient");
  });
});

describe("score info", () => {
  it("shows the score's facts above the notation, as the editor prints them under the title", () => {
    const { target } = mount({ ...SCORE, settings: { key: "G", time: "3/4", tempo: 84 } });
    expect(shadowOf(target).querySelector(".nlp-info")?.textContent).toBe("do = G · 3/4 · ♩ = 84");
  });

  it("can be left out, and is not doubled when the whole title block is shown", () => {
    expect(shadowOf(mount(SCORE, { info: false }).target).querySelector(".nlp-info")).toBeNull();
    expect(shadowOf(mount(SCORE, { header: true }).target).querySelector(".nlp-info")).toBeNull();
  });

  it("is turned off with data-info=false", () => {
    document.body.innerHTML = `<script type="application/json" data-not-angka data-info="false">${JSON.stringify(SCORE)}</script>`;
    mountExcerpts(document);
    expect(shadowOf(document.body).querySelector(".nlp-info")).toBeNull();
  });

  it("is laid out again with the notation, and stays one line", () => {
    const { target, env } = mount();
    Object.defineProperty(shadowOf(target).querySelector(".nlp")!, "clientWidth", { value: 300, configurable: true });
    env.resize();
    expect(shadowOf(target).querySelectorAll(".nlp-info")).toHaveLength(1);
  });
});

describe("excerpt controls", () => {
  it("are small: 24px buttons with 13px icons", () => {
    const css = EXCERPT_CSS;
    expect(css).toMatch(/\.nlp\.nlp-excerpt \.nlp-button\{width:24px;height:24px;/);
    expect(css).toContain(".nlp.nlp-excerpt .nlp-button svg{width:13px;height:13px}");
  });
});

describe("fonts are optional", () => {
  it("are not added to the page with fonts: false", async () => {
    mount(SCORE, { fonts: false });
    await new Promise((resolve) => setTimeout(resolve, 20)); // long enough for a lazy import to have landed
    expect(document.getElementById("nodelyra-player-fonts")).toBeNull();
  });

  it("are left out with data-fonts=false", async () => {
    document.body.innerHTML = `<script type="application/json" data-not-angka data-fonts="false">${JSON.stringify(SCORE)}</script>`;
    mountExcerpts(document);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(document.getElementById("nodelyra-player-fonts")).toBeNull();
  });
});

describe("lazy mounting", () => {
  const blocks = (n: number, attributes = "") =>
    Array.from({ length: n }, () => `<script type="application/json" data-not-angka ${attributes}>${JSON.stringify(SCORE)}</script>`).join("");

  /** An observer the test fires by hand, one callback per watched element. */
  const fakeNear = () => {
    const waiting = new Map<HTMLElement, () => void>();
    return {
      waiting,
      observeNear: (element: HTMLElement, onNear: () => void) => {
        waiting.set(element, onNear);
        return () => void waiting.delete(element);
      },
    };
  };

  it("draws nothing until an excerpt is near the screen, keeping room for it meanwhile", () => {
    const near = fakeNear();
    document.body.innerHTML = blocks(3);
    const mounts = mountExcerpts(document, {}, near);
    expect(mounts.players).toHaveLength(0);
    expect(document.querySelectorAll(".nlp-shadow")).toHaveLength(0);
    const hosts = [...near.waiting.keys()];
    expect(hosts).toHaveLength(3);
    expect(hosts[0].style.minHeight).not.toBe("");

    near.waiting.get(hosts[1])!(); // the second one scrolls close
    expect(mounts.players).toHaveLength(1);
    expect(hosts[1].querySelector(".nlp-shadow")).not.toBeNull();
    expect(hosts[1].style.minHeight).toBe("");
    expect(hosts[0].querySelector(".nlp-shadow")).toBeNull();
  });

  it("draws at once with lazy: false and with data-lazy=false", () => {
    const near = fakeNear();
    document.body.innerHTML = blocks(1, 'data-lazy="false"') + blocks(1);
    expect(mountExcerpts(document, {}, near).players).toHaveLength(1);
    document.body.innerHTML = blocks(2);
    expect(mountExcerpts(document, { lazy: false }, near).players).toHaveLength(2);
  });

  it("reports bad JSON at once, but a score that cannot be drawn when its turn comes", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const near = fakeNear();
    const unreadable = { ...SCORE, parts: [{ measures: [{ events: [{ type: "note", degree: 9, duration: 480 }] }] }] };
    document.body.innerHTML = `<script type="application/json" data-not-angka>{nope</script><script type="application/json" data-not-angka>${JSON.stringify(unreadable)}</script>`;
    mountExcerpts(document, {}, near);
    expect(document.querySelectorAll("[role=alert]")).toHaveLength(1); // the syntax error
    [...near.waiting.values()][0]();
    expect(document.querySelectorAll("[role=alert]")).toHaveLength(2);
  });

  it("destroy cancels the waiting ones, destroys the drawn ones and removes their places", () => {
    const near = fakeNear();
    document.body.innerHTML = blocks(2);
    const mounts = mountExcerpts(document, {}, near);
    [...near.waiting.values()][0]();
    mounts.destroy();
    expect(near.waiting.size).toBe(0);
    expect(mounts.players).toHaveLength(0);
    expect(document.querySelectorAll(".nlp-host")).toHaveLength(0);
  });
});

describe("shared stylesheet", () => {
  class FakeSheet {
    css = "";
    replaceSync(css: string) {
      this.css = css;
    }
  }
  const fakeDocument = () => ({ defaultView: { CSSStyleSheet: FakeSheet }, createElement: document.createElement.bind(document) }) as unknown as Document;
  const fakeShadow = () => ({ adoptedStyleSheets: [] as FakeSheet[], append: vi.fn() }) as unknown as ShadowRoot & { adoptedStyleSheets: FakeSheet[] };

  it("is one sheet per page, adopted by every excerpt", () => {
    const doc = fakeDocument();
    const [first, second] = [fakeShadow(), fakeShadow()];
    applyShadowStyles(doc, first, "a{}");
    applyShadowStyles(doc, second, "a{}");
    expect(first.adoptedStyleSheets).toHaveLength(1);
    expect(second.adoptedStyleSheets[0]).toBe(first.adoptedStyleSheets[0]);
    expect(first.append).not.toHaveBeenCalled(); // no <style> copy
  });

  it("makes a new sheet when the css is different, and one per document", () => {
    const doc = fakeDocument();
    const [a, b, c] = [fakeShadow(), fakeShadow(), fakeShadow()];
    applyShadowStyles(doc, a, "a{}");
    applyShadowStyles(doc, b, "b{}");
    applyShadowStyles(fakeDocument(), c, "a{}");
    expect(b.adoptedStyleSheets[0]).not.toBe(a.adoptedStyleSheets[0]);
    expect(c.adoptedStyleSheets[0]).not.toBe(a.adoptedStyleSheets[0]);
  });

  it("falls back to a <style> element where the browser has no constructable stylesheets", () => {
    const host = document.createElement("div");
    const shadow = host.attachShadow({ mode: "open" });
    applyShadowStyles({ defaultView: null, createElement: document.createElement.bind(document) } as unknown as Document, shadow, "a{color:red}");
    expect(shadow.querySelector("style")?.textContent).toBe("a{color:red}");
  });
});

describe("even systems", () => {
  const q = 480;
  const note = (degree: 1 | 2 | 3 | 5 | 6, duration: number, lyric?: string, octave = 0) => ({
    type: "note" as const, degree, duration, ...(octave && { octave }), ...(lyric && { lyrics: [lyric] }),
  });
  /** The opening of Amazing Grace: a pickup and four bars in 3/4, as on the landing page. */
  const GRACE: ScoreJson = {
    settings: { key: "G", time: "3/4", tempo: 84, pickup: q },
    measures: [{}, { chords: [{ root: "G" }] }, { chords: [{ root: "G", quality: "7" }] }, { chords: [{ root: "C" }] }, { barline: "final", chords: [{ root: "G" }] }],
    parts: [{ name: "", measures: [
      { events: [note(5, q, "A-", -1)] },
      { events: [note(1, 2 * q, "ma-"), note(3, q / 2, "zing"), note(1, q / 2)] },
      { events: [note(3, 2 * q, "grace"), note(2, q, "how")] },
      { events: [note(1, 2 * q, "sweet"), note(6, q, "the", -1)] },
      { events: [note(5, 3 * q, "sound", -1)] } ] }],
  };
  // A chosen size is never shrunk, so these tests see the even spread itself.
  const counts = (score: ScoreJson, width: number) =>
    loadExcerpt(score, width, { size: 14 }).pages[0].systems.map((system) => new Set(system.measures.map((m) => m.measureIndex)).size);

  it("sets five bars as 3 and 2 where filling the line would leave one alone (4 and 1)", () => {
    expect(counts(GRACE, 410)).toEqual([3, 2]);
  });

  it("leaves a score that fits on one line on one line", () => {
    expect(counts(GRACE, 840)).toEqual([5]);
  });

  describe("one line when a little smaller is enough", () => {
    const layout = (score: ScoreJson, width: number, size?: number) => loadExcerpt(score, width, { size });

    it("shrinks Amazing Grace from 14px to fit one line in the landing card's width", () => {
      const fitted = layout(GRACE, 392);
      expect(fitted.pages[0].systems).toHaveLength(1);
      expect(fitted.view.setup.note_size).toBeGreaterThanOrEqual(11);
      expect(fitted.view.setup.note_size).toBeLessThan(14);
      expect(fitted.view.setup.lyric_size).toBeCloseTo(fitted.view.setup.note_size * 1.2, 0);
    });

    it("takes the largest size that fits, so a roomy width keeps 14px", () => {
      expect(layout(GRACE, 840).view.setup.note_size).toBe(14);
      const sizes = [392, 380, 370, 360].map((width) => layout(GRACE, width).view.setup.note_size);
      expect(sizes).toEqual([...sizes].sort((a, b) => b - a)); // narrower never gets larger
    });

    it("does not shrink below 80% of the size: narrower than that it takes two lines at 14px, spread evenly", () => {
      const narrow = layout(GRACE, 300);
      expect(narrow.view.setup.note_size).toBe(14);
      expect(narrow.pages[0].systems.length).toBeGreaterThan(1);
    });

    it("never shrinks a size that was chosen, a size the score writes, or a score whose author set line breaks", () => {
      const written = { ...GRACE, settings: { ...GRACE.settings, page: { note_size: 14 } } };
      expect(layout(written, 392).view.setup.note_size).toBe(14);
      expect(layout(GRACE, 392, 14).view.setup.note_size).toBe(14);
      expect(layout(GRACE, 392, 14).pages[0].systems.length).toBeGreaterThan(1);
      const own = { ...GRACE, measures: GRACE.measures.map((m, i) => (i === 3 ? { ...m, break_after: "line" as const } : m)) };
      expect(layout(own, 392).view.setup.note_size).toBe(14);
    });

    it("does not try when the score is many lines long", () => {
      const long = { ...SCORE, measures: Array.from({ length: 24 }, () => ({})), parts: [{ id: "s", name: "S", measures: Array.from({ length: 24 }, () => bar) }] };
      expect(layout(long, 392).view.setup.note_size).toBe(14);
    });
  });

  it("keeps the line breaks an author wrote", () => {
    const own = { ...GRACE, measures: GRACE.measures.map((m, i) => (i === 3 ? { ...m, break_after: "line" as const } : m)) };
    expect(counts(own, 410)).toEqual([4, 1]); // the author's choice, not evened out
  });

  it("at every width draws each bar once, within the width, on lines at most a bar apart", () => {
    for (let width = 180; width <= 900; width += 20) {
      for (const score of [GRACE, SCORE]) {
        const { pages, view } = loadExcerpt(score, width, { size: 14 });
        const perSystem = counts(score, width);
        expect(perSystem.reduce((a, b) => a + b, 0), `bars at ${width}`).toBe(score.measures.length);
        if (width >= 300) expect(Math.max(...perSystem) - Math.min(...perSystem), `spread at ${width}: ${perSystem}`).toBeLessThanOrEqual(1);
        const left = pageMetrics(view.setup).margin.left;
        for (const system of pages[0].systems) {
          const last = system.measures[system.measures.length - 1];
          expect((left + (last.x + last.width) * system.scale), `right edge at ${width}`).toBeLessThanOrEqual(width + 1);
        }
      }
    }
  });
});
