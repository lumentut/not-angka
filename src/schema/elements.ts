/**
 * Custom text and images placed on the pages (ADR 0081). They are a design layer over the score:
 * nothing here refers to a bar or a note, so editing the music never moves them. Positions and
 * sizes are page px (96 per inch, before zoom) on a page of size `frame`, the page they were last
 * edited on; on another paper size or orientation they keep their relative place
 * (`placeElement`). `x`, `y` is the top-left corner of the box before rotation; rotation turns it
 * about its centre, in degrees clockwise. The array order is the stacking order, first = lowest.
 * Keep in sync with the backend's `serializers/page_elements.py`.
 */
import type { DisplayFont, LyricsFont } from "./types";

export type ElementLayer = "front" | "back";
/** Every font the app uses (names and stacks: `elements/fonts.ts`). */
export type ElementFont =
  | "arial"
  | "times"
  | "georgia"
  | "verdana"
  | "courier"
  | "roboto"
  | "inter"
  | "jakarta_sans"
  | "geist_mono"
  | DisplayFont
  | Exclude<LyricsFont, "times_new_roman">;
export type ElementAlign = "left" | "center" | "right";
export type ElementVerticalAlign = "top" | "middle" | "bottom";
export type PageSize = { width: number; height: number };

export type ElementTextStyle = {
  font: ElementFont;
  /** Px, on a page of size `frame`. */
  size: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  /** "#rrggbb". */
  color: string;
  align: ElementAlign;
  valign: ElementVerticalAlign;
};

type ElementBase = {
  id: string;
  /** 1-based page. Beyond the last page it is drawn on the last one (and goes back when the page returns). */
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  frame: PageSize;
  rotation: number;
  /** 0-1. */
  opacity: number;
  /** In front of the notation, or behind it. */
  layer: ElementLayer;
  /** Cannot be moved, resized or deleted until unlocked. */
  locked: boolean;
  /** False = not drawn anywhere (screen, print, export, player). */
  visible: boolean;
};

export type TextElement = ElementBase & { type: "text"; content: string; style: ElementTextStyle };

export type ImageMime = "image/png" | "image/jpeg" | "image/webp" | "image/svg+xml";
export type ImageElement = ElementBase & {
  type: "image";
  /** The uploaded file: its id (never a URL, hosts resolve it), its own size and type. */
  image: { asset_id: string; width: number; height: number; mime: ImageMime };
  keep_ratio: boolean;
};

export type PageElement = TextElement | ImageElement;
