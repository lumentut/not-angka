import { createWebAudioOutput, type AudioOutput } from "../playback/audioOutput";
import { createPlayerStore, type Repeat } from "../playback/createPlayerStore";
import { localPerformanceSource } from "../performance/compilePerformance";
import type { PerformanceSource } from "../playback/source";
import type { ScoreJson } from "../schema/scoreJson";
import { createActions, snapshotOf } from "./actions";
import { createControlBar, type ControlBar } from "./ControlBar";
import { createCursorPainter, type CursorPainter } from "./CursorPainter";
import { el } from "./dom";
import { followCursor } from "./followCursor";
import { loadScore, type LoadedScore } from "./loadScore";
import { renderPages, type PageView } from "./PageView";
import { playheadOf } from "./playhead";
import { injectFonts } from "./injectFonts";
import { CLASS, injectStyles } from "./styles";
import { resolveTheme, SCORE_STYLES } from "./theme";
import { DEFAULT_LABELS, type PlayerOptions, type ScorePlayer } from "./types";

/**
 * The parts of the player that touch the outside world, so a test (or a server-side host) can
 * swap them: where the notes come from, the sound device, the timer, and the document. A host
 * passes only the ones it replaces (for example `createOutput`, to give the player its own voice).
 */
export type PlayerEnvironment = {
  document: Document;
  source: PerformanceSource;
  createOutput: () => AudioOutput;
  repeat?: Repeat;
};

const browserEnvironment = (target: HTMLElement): PlayerEnvironment => ({
  document: target.ownerDocument,
  source: localPerformanceSource,
  createOutput: () => createWebAudioOutput(),
});

/** Tells one player's playing style from another's when several are on a page. */
let playerCount = 0;

/**
 * Shows a score as numbered notation inside `target` and plays it. The score is JSON (see
 * `ScoreJson`); the pages are SVG, the sound is Web Audio, there are no dependencies, and it works
 * in any framework: call it when your element is in the page and `destroy()` when it goes.
 *
 *     const player = createScorePlayer(element, score);
 *     player.play();
 */
export function createScorePlayer(
  target: HTMLElement,
  score: ScoreJson,
  options: PlayerOptions = {},
  overrides: Partial<PlayerEnvironment> = {},
): ScorePlayer {
  // Whatever the host does not replace is the browser's own (a host swaps just its sound device, say).
  const environment: PlayerEnvironment = { ...browserEnvironment(target), ...overrides };
  const doc = environment.document;
  const labels = { ...DEFAULT_LABELS, ...options.labels };
  const store = createPlayerStore({ source: environment.source, createOutput: environment.createOutput, repeat: environment.repeat });
  const reducedMotion = () => Boolean(doc.defaultView?.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  const prefersDark = () => Boolean(doc.defaultView?.matchMedia?.("(prefers-color-scheme: dark)").matches);
  let theme = resolveTheme(options.theme ?? "auto", prefersDark);
  let json = score;

  let loaded: LoadedScore;
  let pagesView: PageView;
  let painter: CursorPainter;
  let controlBar: ControlBar | null = null;

  const id = String(++playerCount);
  const root = el(doc, "div", { class: CLASS.root, "data-theme": theme, "data-nlp-id": id, role: "region", "aria-label": options.label ?? "Score player" });
  const playingStyle = el(doc, "style", { "data-playing-style": "" });
  root.append(playingStyle);
  root.style.height = options.height ?? "30rem";
  const setZoom = (zoom: number) => root.style.setProperty("--nlp-zoom", String(zoom));
  setZoom(options.zoom ?? 1);

  const act = createActions(store, () => loaded.score);
  const snapshot = () => snapshotOf(store.getState());

  const mount = (next: ScoreJson) => {
    json = next;
    loaded = loadScore(next);
    root.querySelector(`.${CLASS.pages}`)?.remove();
    controlBar?.element.remove();
    pagesView = renderPages(doc, loaded, SCORE_STYLES[theme], options.imageHref);
    painter = createCursorPainter(loaded, pagesView.cursorLayers, (line) => followCursor(pagesView.element, line, reducedMotion()), {
      scope: `.${CLASS.root}[data-nlp-id="${id}"]`,
      setStyle: (css) => void (playingStyle.textContent = css),
    });
    root.append(pagesView.element);
    controlBar = options.controls === false ? null : createControlBar(doc, act, labels, loaded.score.parts, loaded.view.meta.tempo, snapshot);
    if (controlBar) root.append(controlBar.element);
    controlBar?.update(snapshot());
    painter.paint(playheadOf(store.getState()));
  };

  injectStyles(doc);
  if (options.fonts !== false) void injectFonts(doc);
  act.setLoop(options.loop ?? false);
  act.setMetronome(options.metronome ?? false);
  if (options.tempo) act.setTempo(options.tempo);
  mount(score);
  target.append(root);

  const unsubscribe = store.subscribe((state) => {
    controlBar?.update(snapshotOf(state));
    painter.paint(playheadOf(state));
  });

  return {
    ...act,
    get snapshot() {
      return snapshot();
    },
    get parts() {
      return loaded.score.parts.map(({ id, name }) => ({ id, name }));
    },
    toggle() {
      const { status } = store.getState();
      if (status === "playing") act.pause();
      else if (status === "paused") act.resume();
      else void act.play();
    },
    subscribe(listener) {
      return store.subscribe((state) => listener(snapshotOf(state)));
    },
    update(next) {
      store.getState().stop();
      mount(next);
    },
    setZoom,
    setTheme(next) {
      theme = resolveTheme(next, prefersDark);
      root.dataset.theme = theme;
      mount(json);
    },
    destroy() {
      unsubscribe();
      store.getState().dispose();
      root.remove();
    },
  };
}
