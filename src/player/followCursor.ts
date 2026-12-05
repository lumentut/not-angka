const MARGIN = 24;

/**
 * Scrolls the player's own page area (never the host page) just enough to keep `line` in view,
 * smoothly unless the visitor prefers reduced motion.
 */
export function followCursor(scroller: HTMLElement, line: Element, reducedMotion: boolean): void {
  if (typeof scroller.scrollBy !== "function") return; // an environment without layout (a test DOM)
  const area = scroller.getBoundingClientRect();
  const mark = line.getBoundingClientRect();
  const behavior: ScrollBehavior = reducedMotion ? "auto" : "smooth";
  if (mark.top < area.top + MARGIN) scroller.scrollBy({ top: mark.top - area.top - MARGIN, behavior });
  else if (mark.bottom > area.bottom - MARGIN) scroller.scrollBy({ top: mark.bottom - area.bottom + MARGIN, behavior });
}
