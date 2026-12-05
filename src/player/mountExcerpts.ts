import { ScoreFormatError } from "../schema/normalize";
import type { ScoreJson } from "../schema/scoreJson";
import { createExcerptPlayer, type ExcerptOptions, type ExcerptPlayer } from "./createExcerptPlayer";
import { el } from "./dom";

/** What marks a block of JSON as an excerpt: `<script type="application/json" data-not-angka>`. */
export const EXCERPT_SELECTOR = "script[type='application/json'][data-not-angka]";

/** Excerpt options, and whether to wait until the excerpt is near the screen before drawing it. */
export type MountOptions = ExcerptOptions & { lazy?: boolean };

/** The part of the outside world mounting needs: to hear that an element is (nearly) on screen. */
export type MountEnvironment = {
  /** Calls `onNear` once, when `element` is within a screen of the viewport (at once if the browser cannot tell). Returns a cancel. */
  observeNear: (element: HTMLElement, onNear: () => void) => () => void;
};

/** How far outside the viewport an excerpt starts to be drawn, so it is ready before it scrolls in. */
const NEAR = "400px";
/** Room kept for an excerpt that is not drawn yet, so the text below it does not jump much when it is. */
const PLACEHOLDER_HEIGHT = "7rem";

const browserEnvironment = (doc: Document): MountEnvironment => ({
  observeNear(element, onNear) {
    const Observer = doc.defaultView?.IntersectionObserver;
    if (!Observer) {
      onNear();
      return () => {};
    }
    const observer = new Observer((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      onNear();
    }, { rootMargin: NEAR });
    observer.observe(element);
    return () => observer.disconnect();
  },
});

const CONTROLS: Record<string, ExcerptOptions["controls"]> = { basic: "basic", full: "full", none: false };
const THEMES = ["light", "dark", "auto"] as const;
const isOn = (value: string) => value !== "false";

/** The options written on the tag (`data-controls="full"`, `data-size="16"`, ...); what is not written is left out, so the host's options still apply. */
const optionsOf = ({ dataset }: HTMLElement): MountOptions => {
  const { controls, header, info, theme, loop, tempo, label, size, fonts, lazy } = dataset;
  return {
    ...(controls !== undefined && controls in CONTROLS && { controls: CONTROLS[controls] }),
    ...(header !== undefined && { header: isOn(header) }),
    ...(info !== undefined && { info: isOn(info) }),
    ...(THEMES.some((t) => t === theme) && { theme: theme as ExcerptOptions["theme"] }),
    ...(loop !== undefined && { loop: isOn(loop) }),
    ...(tempo && { tempo: Number(tempo) }),
    ...(label && { label }),
    ...(size && { size: Number(size) }),
    ...(fonts !== undefined && { fonts: isOn(fonts) }),
    ...(lazy !== undefined && { lazy: isOn(lazy) }),
  };
};

/** Shows why an excerpt is missing, right after its JSON (and in the console). */
function showFailure(script: HTMLElement, error: unknown): void {
  const known = error instanceof ScoreFormatError || error instanceof SyntaxError;
  const message = known ? (error as Error).message : "The score could not be shown.";
  script.after(el(script.ownerDocument, "p", { class: "nlp-error", role: "alert" }, message));
  console.error("[not-angka]", error);
}

const ownerOf = (root: ParentNode): Document => ("ownerDocument" in root && root.ownerDocument) || (root as Document);

/** The excerpts mounted by one call: the ones drawn so far (more appear as lazy ones come near), and a way to remove them all. */
export type ExcerptMounts = {
  readonly players: readonly ExcerptPlayer[];
  /** Cancel the ones waiting, destroy the drawn ones and remove their places from the page. */
  destroy(): void;
};

/**
 * Turns every `<script type="application/json" data-not-angka>` under `root` into an excerpt placed
 * right after it, so a blog author only pastes the JSON:
 *
 *     <script type="application/json" data-not-angka>{"measures": [...], "parts": [...]}</script>
 *
 * Excerpts are drawn when they come within a screen of the viewport (`lazy: false`, or
 * `data-lazy="false"`, draws them at once), so a page with many costs only the ones being read. JSON
 * that is not valid shows its error in the page at once; a score that cannot be drawn shows it when
 * its turn comes. The others still mount. A block is mounted once.
 */
export function mountExcerpts(
  root: ParentNode = document,
  options: MountOptions = {},
  environment: MountEnvironment = browserEnvironment(ownerOf(root)),
): ExcerptMounts {
  const doc = ownerOf(root);
  const players: ExcerptPlayer[] = [];
  const hosts: HTMLElement[] = [];
  const cancels: (() => void)[] = [];

  root.querySelectorAll<HTMLScriptElement>(EXCERPT_SELECTOR).forEach((script) => {
    if (script.dataset.notAngkaMounted !== undefined) return;
    script.dataset.notAngkaMounted = "";
    const { lazy = true, ...player } = { ...options, ...optionsOf(script) };

    let score: ScoreJson;
    try {
      score = JSON.parse(script.textContent ?? "") as ScoreJson;
    } catch (error) {
      showFailure(script, error);
      return;
    }

    const host = el(doc, "div", { class: "nlp-host" });
    script.after(host);
    hosts.push(host);
    const mount = () => {
      host.style.minHeight = "";
      try {
        players.push(createExcerptPlayer(host, score, player));
      } catch (error) {
        host.remove();
        showFailure(script, error);
      }
    };
    if (!lazy) return mount();
    host.style.minHeight = PLACEHOLDER_HEIGHT;
    cancels.push(environment.observeNear(host, mount));
  });

  return {
    players,
    destroy() {
      cancels.splice(0).forEach((cancel) => cancel());
      players.splice(0).forEach((player) => player.destroy());
      hosts.splice(0).forEach((host) => host.remove());
    },
  };
}
