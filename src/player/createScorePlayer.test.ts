import { afterEach, describe, expect, it, vi } from "vitest";

import type { AudioOutput, ToneRequest } from "../playback/audioOutput";
import { localPerformanceSource } from "../performance/compilePerformance";
import { ScoreFormatError } from "../schema/normalize";
import type { ScoreJson } from "../schema/scoreJson";
import { createScorePlayer, type PlayerEnvironment } from "./createScorePlayer";

// Two bars in 4/4 at 60 BPM (a quarter note lasts one second): 1 2 3 4 | 5 (whole), with chords.
const quarters = [1, 2, 3, 4].map((degree) => ({ type: "note" as const, degree: degree as 1, duration: 480 }));
const SCORE: ScoreJson = {
  title: "Test",
  settings: { tempo: 60 },
  measures: [
    { chords: [{ root: "C", accidental: null, at: 0, quality: "", bass: null }] },
    { barline: "final", chords: [{ root: "G", accidental: null, at: 0, quality: "", bass: null }] },
  ],
  parts: [
    { id: "s", name: "Soprano", measures: [{ events: quarters }, { events: [{ type: "note", degree: 5, duration: 1920 }] }] },
    { id: "a", name: "Alto", measures: [{ events: quarters }, { events: [{ type: "note", degree: 3, duration: 1920 }] }] },
  ],
};

/** A sound device whose clock the test moves, and a timer it fires by hand. */
function fakeEnvironment() {
  const played: ToneRequest[] = [];
  const ticks: (() => void)[] = [];
  let time = 10;
  const output: AudioOutput & { closed: boolean } = {
    closed: false,
    now: () => time,
    resume: async () => {},
    play: (tone) => void played.push(tone),
    click: vi.fn(),
    setVolume: vi.fn(),
    setPartVolume: vi.fn(),
    silence: vi.fn(),
    close: () => void (output.closed = true),
  };
  const environment: PlayerEnvironment = {
    document,
    source: localPerformanceSource,
    createOutput: () => output,
    repeat: (tick) => {
      ticks.push(tick);
      return () => void ticks.splice(ticks.indexOf(tick), 1);
    },
  };
  return {
    environment,
    output,
    played,
    advance: (seconds: number) => {
      time += seconds;
      [...ticks].forEach((tick) => tick());
    },
  };
}

const mounted: HTMLElement[] = [];
function setup(options = {}, score: ScoreJson = SCORE) {
  const host = document.createElement("div");
  document.body.append(host);
  mounted.push(host);
  const fake = fakeEnvironment();
  const player = createScorePlayer(host, score, options, fake.environment);
  const button = (name: string) => host.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)!;
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
  return { host, player, button, settle, ...fake };
}

describe("an environment that replaces only the sound device", () => {
  it("plays through it, with the browser's own note source and timer for the rest", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    mounted.push(host);
    const { output, played } = fakeEnvironment();
    const player = createScorePlayer(host, SCORE, {}, { createOutput: () => output });
    await player.play();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(played.length).toBeGreaterThan(0);
    player.destroy();
  });
});

afterEach(() => {
  mounted.splice(0).forEach((host) => host.remove());
  document.head.querySelectorAll("#nodelyra-player-styles").forEach((s) => s.remove());
});

describe("createScorePlayer", () => {
  it("shows the pages and the controls inside the element, without touching anything else", () => {
    const { host, button } = setup();
    expect(host.querySelectorAll("svg[data-page]")).toHaveLength(1);
    expect(host.querySelector('svg [data-role="digit"]')).not.toBeNull();
    expect(host.querySelector('[role="region"]')).toHaveAttribute("aria-label", "Score player");
    expect(button("Play")).toBeEnabled();
    expect(button("Stop")).toBeDisabled();
    expect(host.querySelector(".nlp-clock")).toHaveTextContent("0:00");
  });

  it("adds its stylesheet once, however many players are on the page", () => {
    setup();
    setup();
    expect(document.querySelectorAll("#nodelyra-player-styles")).toHaveLength(1);
  });

  it("plays when Play is pressed, books the notes and paints the playhead", async () => {
    const { host, button, played, advance, settle } = setup();
    button("Play").click();
    await settle();
    expect(button("Pause")).toBeEnabled();
    advance(0.2);
    expect(played.map((t) => t.pitch).slice(0, 2)).toEqual([60, 60]); // soprano and alto, both on 1
    const layer = host.querySelector('[data-layer="cursor"]')!;
    expect(layer.querySelectorAll("[data-playing]").length).toBeGreaterThanOrEqual(2);
    expect(layer.querySelector("[data-cursor-line]")).not.toBeNull();
    expect(layer.querySelector("[data-playing-chord]")).not.toBeNull();
    expect(layer.querySelector('[data-beat-dot="downbeat"]')).not.toBeNull();
    expect(host.querySelector(".nlp-clock")).toHaveTextContent("/ 0:08");
  });

  it("follows the music: the playing note changes as time passes, and the chord with it", async () => {
    const { host, button, advance, settle } = setup();
    button("Play").click();
    await settle();
    advance(0.2);
    const first = host.querySelector("[data-playing]")!.getAttribute("data-playing");
    advance(4.5); // into the second bar
    const second = host.querySelector("[data-playing]")!.getAttribute("data-playing");
    expect(second).not.toBe(first);
    expect(host.querySelector("[data-playing-chord]")!.getAttribute("data-playing-chord")).toContain("m2");
  });

  it("pauses and resumes from the same place, and stop returns to the start", async () => {
    const { host, button, player, advance, settle } = setup();
    button("Play").click();
    await settle();
    advance(2);
    button("Pause").click();
    expect(player.snapshot.status).toBe("paused");
    expect(button("Play")).toBeEnabled();
    button("Play").click();
    expect(player.snapshot.status).toBe("playing");
    button("Stop").click();
    expect(player.snapshot.status).toBe("idle");
    expect(host.querySelectorAll("[data-playing]")).toHaveLength(0);
    expect(host.querySelector(".nlp-clock")).toHaveTextContent("0:00");
  });

  it("ends at the end of the score, and loops when asked", async () => {
    const plain = setup();
    plain.player.play();
    await plain.settle();
    plain.advance(20);
    expect(plain.player.snapshot.status).toBe("idle");

    const looping = setup({ loop: true });
    expect(looping.button("Loop")).toHaveAttribute("aria-pressed", "true");
    looping.player.play();
    await looping.settle();
    looping.advance(7.9);
    looping.advance(1);
    expect(looping.player.snapshot.status).toBe("playing");
  });

  it("mutes and solos parts: a muted part's notes are painted gray and not played", async () => {
    const { host, button, played, advance, settle, player } = setup();
    button("Mute Alto").click();
    expect(button("Mute Alto")).toHaveAttribute("aria-pressed", "true");
    expect(player.snapshot.mix.muted).toEqual(["a"]);
    button("Play").click();
    await settle();
    advance(0.2);
    expect(host.querySelector('[data-tone="muted"]')).not.toBeNull();
    expect(played.length).toBeGreaterThan(0);
    expect(played.every((t) => t.partId === "s")).toBe(true);
    button("Solo Soprano").click();
    expect(player.snapshot.mix.solo).toEqual(["s"]);
  });

  it("lets a program drive it: setTempo, setLoop, subscribe and toggle", async () => {
    const { player, settle } = setup({ controls: false });
    const seen: string[] = [];
    const stop = player.subscribe((s) => seen.push(s.status));
    player.setTempo(120);
    expect(player.snapshot.tempo).toBe(120);
    player.setLoop(true);
    expect(player.snapshot.loop).toBe(true);
    player.toggle();
    await settle();
    expect(seen).toContain("playing");
    player.toggle();
    expect(player.snapshot.status).toBe("paused");
    stop();
  });

  it("can leave the controls out and take another theme, label and words", () => {
    const { host } = setup({ controls: false, theme: "dark", label: "Partitur", height: "20rem" });
    expect(host.querySelector(".nlp-bar")).toBeNull();
    const root = host.querySelector<HTMLElement>(".nlp")!;
    expect(root.dataset.theme).toBe("dark");
    expect(root).toHaveAttribute("aria-label", "Partitur");
    expect(root.style.height).toBe("20rem");
    const translated = setup({ labels: { play: "Putar", stop: "Berhenti" } });
    expect(translated.button("Putar")).toBeTruthy();
    expect(translated.button("Berhenti")).toBeTruthy();
  });

  it("shows another score with update(), and says why bad JSON could not be drawn", () => {
    const { host, player } = setup();
    player.update({ ...SCORE, title: "Other", parts: [SCORE.parts[0]] });
    expect(host.querySelectorAll(".nlp-page")).toHaveLength(1);
    expect(player.parts.map((p) => p.name)).toEqual(["Soprano"]);
    expect(host.querySelector(".nlp-parts")).toBeNull(); // one part needs no mixer
    expect(() => player.update({ measures: [], parts: [] })).toThrow(ScoreFormatError);
  });

  it("releases the sound device and removes itself on destroy", async () => {
    const { host, player, output, settle } = setup();
    player.play();
    await settle();
    player.destroy();
    expect(output.closed).toBe(true);
    expect(host.querySelector(".nlp")).toBeNull();
  });

  it("refuses a score that cannot be drawn before putting anything on the page", () => {
    const host = document.createElement("div");
    expect(() => createScorePlayer(host, { measures: [], parts: [] }, {}, fakeEnvironment().environment)).toThrow(ScoreFormatError);
    expect(host.children).toHaveLength(0);
  });

  it("sets the music and part volumes on the sound device, and reports them", async () => {
    const { player, output, settle } = setup({ controls: false });
    await player.play();
    await settle();
    player.setVolume("music", 0.4);
    player.setPartVolume("a", 0.25);
    expect(output.setVolume).toHaveBeenCalledWith("music", 0.4);
    expect(output.setPartVolume).toHaveBeenCalledWith("a", 0.25);
    expect(player.snapshot.volumes.music).toBe(0.4);
    expect(player.snapshot.partVolumes).toEqual({ a: 0.25 });
  });

  it("counts how many times it ran to its end, not stopped", async () => {
    const { player, advance, settle } = setup({ controls: false });
    await player.play();
    await settle();
    player.stop();
    expect(player.snapshot.ends).toBe(0);
    await player.play();
    await settle();
    advance(9); // past the 8 s the score lasts
    expect(player.snapshot.ends).toBe(1);
  });

  it("scales the pages with setZoom, from the zoom option", () => {
    const { host, player } = setup({ zoom: 1.5 });
    const root = host.querySelector<HTMLElement>(".nlp")!;
    expect(root.style.getPropertyValue("--nlp-zoom")).toBe("1.5");
    player.setZoom(0.75);
    expect(root.style.getPropertyValue("--nlp-zoom")).toBe("0.75");
  });

  it("switches theme while showing: the look and the page colors change, the playhead stays", async () => {
    const { host, player, settle } = setup({ theme: "light", controls: false });
    const paper = () => host.querySelector("svg[data-page]")!.outerHTML;
    const light = paper();
    await player.play();
    await settle();
    player.setTheme("dark");
    expect(host.querySelector(".nlp")).toHaveAttribute("data-theme", "dark");
    expect(paper()).not.toBe(light);
    expect(host.querySelector("[data-playing]")).not.toBeNull();
  });

  it("draws the playing digits and the chord in effect bold, as the editor does, and stops when it stops", async () => {
    const { host, player, advance, settle } = setup({ controls: false });
    const style = () => host.querySelector("style[data-playing-style]")!.textContent!;
    expect(style()).toBe("");
    await player.play();
    await settle();
    advance(0.2);
    const scope = `.nlp[data-nlp-id="${host.querySelector(".nlp")!.getAttribute("data-nlp-id")}"]`;
    expect(style()).toContain(`${scope} [data-role="digit"][data-owner=`);
    expect(style()).toContain("font-weight:700");
    expect(style()).toMatch(/\[data-role="chord"\]\[data-owner="c:m1:0"\]\{font-weight:700\}/);
    player.stop();
    expect(style()).toBe("");
  });

  it("scopes the bold to its own player when two show the same score", async () => {
    const first = setup({ controls: false });
    const second = setup({ controls: false });
    await first.player.play();
    await first.settle();
    first.advance(0.2);
    const id = (h: HTMLElement) => h.querySelector(".nlp")!.getAttribute("data-nlp-id");
    expect(id(first.host)).not.toBe(id(second.host));
    expect(second.host.querySelector("style[data-playing-style]")!.textContent).toBe("");
  });
});
