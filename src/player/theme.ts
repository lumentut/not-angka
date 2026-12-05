import type { SvgStyle } from "../export/svgExport";

export type Theme = "light" | "dark" | "auto";

/** The colors the score is drawn in (ink and paper), for a theme already resolved to light or dark. */
export const SCORE_STYLES: Record<Exclude<Theme, "auto">, SvgStyle> = {
  light: { ink: "#14171f", rule: "#5b6172", page: "#ffffff" },
  dark: { ink: "#e7e9f1", rule: "#9aa1b5", page: "#1b1f2b" },
};

/** An excerpt's ink and rules are CSS variables of the player, so the page can recolor it and a theme change needs no redraw. */
export const EXCERPT_STYLE: SvgStyle = { ink: "var(--nlp-ink,#14171f)", rule: "var(--nlp-rule,#5b6172)", page: "transparent" };

/** "auto" follows the visitor's system setting at the time the player is made. */
export function resolveTheme(theme: Theme, prefersDark: () => boolean): Exclude<Theme, "auto"> {
  if (theme !== "auto") return theme;
  return prefersDark() ? "dark" : "light";
}
