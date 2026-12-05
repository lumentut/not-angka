import { createWebAudioOutput } from "../playback/audioOutput";
import { createPlayerStore } from "../playback/createPlayerStore";
import { localPerformanceSource } from "../performance/compilePerformance";
import type { ScoreJson } from "../schema/scoreJson";
import { createActions, snapshotOf } from "./actions";
import { BASIC_CONTROLS, createControlBar, FULL_CONTROLS, type ControlBar } from "./ControlBar";
import { createInfoLine } from "./InfoLine";
import { createCursorPainter, type CursorPainter } from "./CursorPainter";
import { el } from "./dom";
import { claimPlayback } from "./exclusivePlayback";
import { loadExcerpt } from "./loadExcerpt";
import type { LoadedScore } from "./loadScore";
import { renderPages, type PageView } from "./PageView";
import { playheadOf } from "./playhead";
import type { PlayerEnvironment } from "./createScorePlayer";
import { injectFonts } from "./injectFonts";
import { applyShadowStyles } from "./shadowStyles";
import { CLASS, EXCERPT_CSS } from "./styles";
import { EXCERPT_STYLE, resolveTheme } from "./theme";
import { DEFAULT_LABELS, type PlayerControls, type PlayerOptions, type ScorePlayer } from "./types";

/** Used until the element has a width (it is not in the page yet, or has no layout). */
const FALLBACK_WIDTH = 640;
const BORDER = 2;
/** A width change smaller than this does not lay the notation out again. */
const RESIZE_THRESHOLD = 2;

export type ExcerptOptions = Pick<PlayerOptions, "theme" | "loop" | "metronome" | "label" | "tempo" | "labels" | "fonts"> & {
  /** "basic" (default): play/pause/resume, stop and the time. "full": adds loop, tempo, metronome and the mixer. `false`: none. */
  controls?: "basic" | "full" | false;
  /** Show the title block above the notation (default false: an excerpt sits under the post's own heading). */
  header?: boolean;
  /** Show the score's facts above the notation, "do = G · 3/4 · ♩ = 84" (default true; not with `header`, which has them). */
  info?: boolean;
  /** Digit size in px, 10 to 28 (default 14, or the score's own `page.note_size`); lyrics follow in proportion. */
  size?: number;
};

/** What a host can do with an excerpt: play it, read its state, show another, remove it. */
export type ExcerptPlayer = PlayerControls &
  Pick<ScorePlayer, "snapshot" | "toggle" | "subscribe" | "update" | "setTheme" | "destroy"> & {
    /** Draw the notation at another digit size (px, 10 to 28); the excerpt lays out again, playing continues. */
    setSize(size: number): void;
  };

/** The outside world of an excerpt: the player's, plus a way to hear that its box changed width. */
export type ExcerptEnvironment = PlayerEnvironment & {
  observeWidth: (element: HTMLElement, onChange: () => void) => () => void;
};

const browserEnvironment = (target: HTMLElement): ExcerptEnvironment => ({
  document: target.ownerDocument,
  source: localPerformanceSource,
  createOutput: () => createWebAudioOutput(),
  observeWidth(element, onChange) {
    const Observer = element.ownerDocument.defaultView?.ResizeObserver;
    if (!Observer) return () => {};
    const observer = new Observer(onChange);
    observer.observe(element);
    return () => observer.disconnect();
  },
});

let excerptCount = 0;

/**
 * A short piece of numbered notation for a blog post or article: the JSON you give is drawn at the
 * width of `target` (no paper, no page chrome, no scrolling), re-flowed when the width changes,
 * with a Play button under it. The playhead and the playing notes are painted as in the full player.
 *
 *     createExcerptPlayer(element, { measures: [...], parts: [...] });
 *
 * Throws `ScoreFormatError` before touching the page when the JSON cannot be drawn. Starting one
 * excerpt stops any other that is playing on the page.
 */
export function createExcerptPlayer(
  target: HTMLElement,
  score: ScoreJson,
  options: ExcerptOptions = {},
  environment: ExcerptEnvironment = browserEnvironment(target),
): ExcerptPlayer {
  const doc = environment.document;
  const labels = { ...DEFAULT_LABELS, ...options.labels };
  const store = createPlayerStore({ source: environment.source, createOutput: environment.createOutput, repeat: environment.repeat });
  const prefersDark = () => Boolean(doc.defaultView?.matchMedia?.("(prefers-color-scheme: dark)").matches);
  let theme = resolveTheme(options.theme ?? "auto", prefersDark);
  let json = score;
  let laidOutAt = 0;
  let size = options.size;

  let loaded: LoadedScore;
  let pagesView: PageView;
  let painter: CursorPainter;
  let controlBar: ControlBar | null = null;

  const id = `x${++excerptCount}`;
  // The player lives in a shadow tree: the page's CSS cannot reach in, and ours cannot leak out.
  const shadowHost = el(doc, "div", { class: CLASS.shadowHost, "data-theme": theme });
  const shadow = shadowHost.attachShadow({ mode: "open" });
  const root = el(doc, "div", { class: `${CLASS.root} ${CLASS.excerpt}`, "data-theme": theme, "data-nlp-id": id, role: "region", "aria-label": options.label ?? "Score excerpt" });
  const playingStyle = el(doc, "style", { "data-playing-style": "" });
  root.append(playingStyle);
  applyShadowStyles(doc, shadow, EXCERPT_CSS);
  shadow.append(root);

  const act = createActions(store, () => loaded.score);
  const snapshot = () => snapshotOf(store.getState());
  const availableWidth = () => (root.clientWidth || FALLBACK_WIDTH + BORDER) - BORDER;

  /** Lays the notation out at the current width, keeping the control bar and playback as they are. */
  const layout = () => {
    laidOutAt = availableWidth();
    loaded = loadExcerpt(json, laidOutAt, { header: options.header, size });
    root.querySelector(`.${CLASS.pages}`)?.remove();
    root.querySelector(`.${CLASS.info}`)?.remove();
    pagesView = renderPages(doc, loaded, EXCERPT_STYLE);
    pagesView.element.removeAttribute("tabindex"); // nothing in it scrolls: no tab stop
    painter = createCursorPainter(loaded, pagesView.cursorLayers, () => {}, {
      scope: `.${CLASS.root}[data-nlp-id="${id}"]`,
      setStyle: (css) => void (playingStyle.textContent = css),
    });
    root.prepend(pagesView.element);
    const info = options.info === false || options.header ? null : createInfoLine(doc, loaded);
    if (info) root.prepend(info);
    painter.paint(playheadOf(store.getState()));
  };

  const mountControls = () => {
    controlBar?.element.remove();
    controlBar = options.controls === false
      ? null
      : createControlBar(doc, act, labels, loaded.score.parts, loaded.view.meta.tempo, snapshot, options.controls === "full" ? FULL_CONTROLS : BASIC_CONTROLS);
    if (controlBar) root.append(controlBar.element);
    controlBar?.update(snapshot());
  };

  if (options.fonts !== false) void injectFonts(doc);
  act.setLoop(options.loop ?? false);
  act.setMetronome(options.metronome ?? false);
  if (options.tempo) act.setTempo(options.tempo);
  target.append(shadowHost); // in the page first: the notation is laid out at the width it gets there
  try {
    layout();
    mountControls();
  } catch (error) {
    shadowHost.remove();
    store.getState().dispose();
    throw error;
  }

  const self: Pick<ExcerptPlayer, "stop"> = { stop: act.stop };
  let release: (() => void) | null = null;
  const unsubscribe = store.subscribe((state) => {
    if (state.status === "playing" && !release) release = claimPlayback(self);
    if ((state.status === "idle" || state.status === "error") && release) {
      release();
      release = null;
    }
    controlBar?.update(snapshotOf(state));
    painter.paint(playheadOf(state));
  });
  const stopObserving = environment.observeWidth(root, () => {
    if (Math.abs(availableWidth() - laidOutAt) >= RESIZE_THRESHOLD) layout();
  });

  return {
    ...act,
    get snapshot() {
      return snapshot();
    },
    toggle() {
      const { status } = store.getState();
      if (status === "playing") act.pause();
      else if (status === "paused") act.resume();
      else void act.play();
    },
    subscribe: (listener) => store.subscribe((state) => listener(snapshotOf(state))),
    update(next) {
      store.getState().stop();
      json = next;
      layout();
      mountControls();
    },
    setSize(next) {
      size = next;
      layout();
    },
    setTheme(next) {
      theme = resolveTheme(next, prefersDark);
      root.dataset.theme = theme;
      shadowHost.dataset.theme = theme;
    },
    destroy() {
      stopObserving();
      unsubscribe();
      release?.();
      store.getState().dispose();
      shadowHost.remove();
    },
  };
}
