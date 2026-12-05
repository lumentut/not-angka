/** Class names the player uses. Style them from outside, or set the `--nlp-*` variables on the root. */
export const CLASS = {
  root: "nlp",
  excerpt: "nlp-excerpt",
  /** The element an excerpt's shadow tree hangs from: style it (or set `--nlp-*` on it) from the page. */
  shadowHost: "nlp-shadow",
  info: "nlp-info",
  pages: "nlp-pages",
  page: "nlp-page",
  bar: "nlp-bar",
  button: "nlp-button",
  clock: "nlp-clock",
  tempo: "nlp-tempo",
  parts: "nlp-parts",
  part: "nlp-part",
} as const;

const STYLE_ID = "nodelyra-player-styles";

/** The colors, light and dark. Variables, so a page can restyle the player without touching it. */
const LIGHT_VARS = `--nlp-accent:#1e64ef;--nlp-fg:#14171f;--nlp-muted:#5b6172;--nlp-bg:#f1f3f9;--nlp-bar:#ffffff;--nlp-border:#d9dde8;
--nlp-chord:#b9efc9;--nlp-playing-muted:#d4d6dd;--nlp-orchid:#eba6f5;--nlp-periwinkle:#778eec;--nlp-sky:#83dff6;--nlp-ivory:#eef2df;--nlp-sage:#cada98;`;
const DARK_VARS = `--nlp-accent:#6b95f5;--nlp-fg:#e7e9f1;--nlp-muted:#9aa1b5;--nlp-bg:#12151e;--nlp-bar:#1b1f2b;--nlp-border:#2c3243;--nlp-playing-muted:#4a4f5e;`;
/** The notation is drawn in the text and muted colors, as the editor draws it (set `--nlp-ink` or `--nlp-rule` to choose others). */
const EXCERPT_VARS = `--nlp-ink:var(--nlp-fg);--nlp-rule:var(--nlp-muted);`;

/** Everything that is not a color value: layout, controls, playing marks (shared by the player and the excerpt). */
const SHARED_RULES = `
.nlp{display:flex;flex-direction:column;height:30rem;min-height:14rem;overflow:hidden;border-radius:.75rem;border:1px solid var(--nlp-border);
background:var(--nlp-bg);color:var(--nlp-fg);font:14px/1.3 system-ui,-apple-system,"Segoe UI",sans-serif}
.nlp,.nlp *{box-sizing:border-box}
.nlp svg{max-width:none}
.nlp-pages{flex:1;min-height:0;overflow:auto;padding:12px;scrollbar-width:thin}
.nlp-page{display:block;margin:0 auto 12px;width:calc(var(--nlp-zoom,1)*100%);box-shadow:0 1px 3px rgb(0 0 0/.15)}
.nlp-page svg{display:block;width:100%;height:auto}
.nlp-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-height:40px;padding:4px 8px;border-top:1px solid var(--nlp-border);background:var(--nlp-bar)}
.nlp .nlp-button{display:inline-grid;place-items:center;width:30px;height:30px;min-height:0;margin:0;padding:0;border:0;border-radius:6px;background:none;box-shadow:none;color:var(--nlp-fg);font:inherit;line-height:1;text-transform:none;letter-spacing:normal;cursor:pointer}
.nlp .nlp-button:hover{background:color-mix(in srgb,var(--nlp-accent) 12%,transparent)}
.nlp .nlp-button[aria-pressed=true]{color:var(--nlp-accent);background:color-mix(in srgb,var(--nlp-accent) 14%,transparent)}
.nlp .nlp-button:focus-visible{outline:2px solid var(--nlp-accent);outline-offset:1px}
.nlp .nlp-button:disabled{opacity:.45;cursor:default}
.nlp .nlp-button svg{width:18px;height:18px;fill:currentColor}
.nlp-clock{min-width:5.5em;font:12px ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--nlp-muted)}
.nlp-tempo{display:flex;align-items:center;gap:4px;color:var(--nlp-muted);font-size:12px}
.nlp-tempo input{width:4.2em;height:26px;border:1px solid var(--nlp-border);border-radius:6px;background:transparent;color:var(--nlp-fg);padding:0 4px;font:inherit}
.nlp-parts{display:flex;gap:4px;margin-left:auto;flex-wrap:wrap}
.nlp-part{display:inline-flex;align-items:center;gap:2px;font-size:12px;color:var(--nlp-muted)}
.nlp-part button{height:24px;min-width:24px;padding:0 5px;border:1px solid var(--nlp-border);border-radius:5px;background:none;color:inherit;font:inherit;cursor:pointer}
.nlp-part button[aria-pressed=true]{background:var(--nlp-accent);border-color:var(--nlp-accent);color:#fff}
.nlp-error{color:#c0392b;font-size:12px}
.nlp [data-tone=default]{fill:color-mix(in srgb,var(--nlp-accent) 28%,transparent)}
.nlp [data-tone=orchid]{fill:var(--nlp-orchid)}.nlp [data-tone=periwinkle]{fill:var(--nlp-periwinkle)}
.nlp [data-tone=sky]{fill:var(--nlp-sky)}.nlp [data-tone=ivory]{fill:var(--nlp-ivory)}.nlp [data-tone=sage]{fill:var(--nlp-sage)}
.nlp[data-theme=dark] [data-tone=orchid],.nlp[data-theme=dark] [data-tone=periwinkle],.nlp[data-theme=dark] [data-tone=sky],.nlp[data-theme=dark] [data-tone=ivory],.nlp[data-theme=dark] [data-tone=sage]{fill-opacity:.5}
.nlp [data-tone=muted]{fill:var(--nlp-playing-muted)}
.nlp [data-cursor-line]{fill:color-mix(in srgb,var(--nlp-accent) 35%,transparent)}
.nlp [data-playing-chord]{fill:var(--nlp-chord)}
.nlp[data-theme=dark] [data-playing-chord]{fill-opacity:.45}
.nlp [data-beat-dot]{fill:var(--nlp-accent)}
@media (prefers-reduced-motion:no-preference){.nlp [data-beat-dot]{animation:nlp-beat 180ms ease-out;transform-box:fill-box;transform-origin:center}}
@keyframes nlp-beat{from{transform:scale(1.8);opacity:.6}to{transform:scale(1);opacity:1}}
`;

/** The full player's stylesheet, added to the page; the colors are set on its root by theme. */
export const PLAYER_CSS = `
.nlp{${LIGHT_VARS}}
.nlp[data-theme=dark]{${DARK_VARS}}
${SHARED_RULES}`;

/**
 * An excerpt's stylesheet, inside its shadow tree, so the host page's CSS cannot restyle it and it
 * cannot restyle the page. The colors sit on `:host`, which any rule of the page outranks: a page
 * recolors the excerpt with `--nlp-accent` and the rest on `.nlp-shadow`, or `--nlp-ink`.
 */
export const EXCERPT_CSS = `
:host{all:initial;display:block;max-width:100%;margin:1.25em 0;${LIGHT_VARS}${EXCERPT_VARS}}
:host([data-theme=dark]){${DARK_VARS}}
${SHARED_RULES}
.nlp-excerpt{height:auto;min-height:0;max-width:100%;border-radius:14px;border-color:color-mix(in srgb,var(--nlp-accent) 28%,var(--nlp-border));
background:var(--nlp-bar);
box-shadow:0 1px 2px rgb(0 0 0/.04),0 8px 24px -12px color-mix(in srgb,var(--nlp-accent) 35%,transparent)}
.nlp-excerpt .nlp-info{padding:12px 14px 0;font:500 12px/1.5 "Plus Jakarta Sans",ui-sans-serif,system-ui,sans-serif;color:var(--nlp-fg)}
.nlp-excerpt .nlp-pages{flex:none;overflow:visible;padding:4px 14px 0}
.nlp-excerpt .nlp-page{margin:0;box-shadow:none}
.nlp-excerpt .nlp-bar{gap:8px;min-height:34px;padding:4px 14px 8px;border-top:0;background:none}
.nlp.nlp-excerpt .nlp-button{width:24px;height:24px;border-radius:50%;background:color-mix(in srgb,var(--nlp-accent) 10%,transparent);color:var(--nlp-accent)}
.nlp.nlp-excerpt .nlp-button:hover{background:color-mix(in srgb,var(--nlp-accent) 20%,transparent)}
.nlp.nlp-excerpt .nlp-button svg{width:13px;height:13px}
.nlp.nlp-excerpt .nlp-bar .nlp-button:first-child{background:var(--nlp-accent);color:#fff;box-shadow:0 2px 6px color-mix(in srgb,var(--nlp-accent) 45%,transparent)}
.nlp.nlp-excerpt .nlp-bar .nlp-button:first-child:hover{background:color-mix(in srgb,var(--nlp-accent) 88%,#000)}
.nlp-excerpt .nlp-clock{font-size:12px;min-width:5em}
`;

/** Adds a `<style>` with this id to the page head, once (a second player on the page reuses it). */
export function addStyleOnce(doc: Document, id: string, css: string): void {
  if (doc.getElementById(id)) return;
  const style = doc.createElement("style");
  style.id = id;
  style.textContent = css;
  doc.head.append(style);
}

/** Adds the full player's stylesheet to the page once. */
export const injectStyles = (doc: Document): void => addStyleOnce(doc, STYLE_ID, PLAYER_CSS);
