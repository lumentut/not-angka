/** Control icons: one SVG each, drawn with `currentColor`. */
const icon = (path: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;

export const ICONS = {
  play: icon("M8 5v14l11-7z"),
  pause: icon("M6 5h4v14H6zm8 0h4v14h-4z"),
  stop: icon("M6 6h12v12H6z"),
  loop: icon("M7 7h10v3l4-4-4-4v3H5v6h2zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2z"),
  metronome: icon("M12 2 8 4 5 21h14L16 4zm0 4.2L13.6 6l1.9 13h-7l1.9-13zM11 9v6h2V9z"),
} as const;
