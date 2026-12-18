import type { ElementBox } from "../layout/elementBoxes";
import type { Page, PlacedSystem } from "../layout/LayoutEngine";
import { holdsTick } from "../layout/measureSegments";
import { NOTATION } from "../layout/notationMetrics";
import { chordCenter } from "../layout/markings";
import { beatX } from "../layout/systemLayout";
import { eventKey, targetKey } from "./target";

/** A box in a system's layout units, in page-notation px (systems are stacked by `y`, scaled). */
export const onPage = (b: ElementBox, s: Pick<PlacedSystem, "y" | "scale">): ElementBox => ({
  key: b.key,
  x: b.x * s.scale,
  y: s.y + b.y * s.scale,
  width: b.width * s.scale,
  height: b.height * s.scale,
});

/** Every element box of a page, in page-notation px. */
export const pageBoxes = (page: Page): ElementBox[] =>
  page.systems.flatMap((s) => s.boxes.map((b) => onPage(b, s)));

/** Where an element is drawn: its page and box, or null when it is not on any page. */
export function findBox(
  pages: readonly Page[],
  key: string,
): { pageIndex: number; box: ElementBox } | null {
  for (const [pageIndex, page] of pages.entries()) {
    const box = pageBoxes(page).find((b) => b.key === key);
    if (box) return { pageIndex, box };
  }
  return null;
}

/** Where the chord editor opens for a chord at `at` in a bar, whether or not it has one yet (`exact`: over the note that starts at `at`, not its beat). */
export function chordSlot(
  pages: readonly Page[],
  measureId: string,
  at: number,
  exact = false,
): { pageIndex: number; box: ElementBox } | null {
  for (const [pageIndex, page] of pages.entries())
    for (const system of page.systems) {
      const bounds = system.measures.find((m) => m.measureId === measureId && holdsTick(m, at));
      if (!bounds) continue;
      const width = 72 / system.scale; // the editor keeps its page size at any note size
      const height = 20 / system.scale;
      // a chord snaps to its beat; `exact` keeps an off-beat note's own place (a label over that note)
      const x = (exact && bounds.centers.get(at)) || beatX(bounds, at);
      const slot: ElementBox = {
        key: targetKey({ kind: "chord", measureId, at }),
        x: x - width / 2,
        y: chordCenter(system.headroom) - height / 2,
        width,
        height,
      };
      return { pageIndex, box: onPage(slot, system) };
    }
  return null;
}

/** The place a syllable of `line` goes under a note, whether or not it has one yet. */
export function lyricSlot(
  pages: readonly Page[],
  eventId: string,
  line: number,
): { pageIndex: number; box: ElementBox } | null {
  const key = eventKey(eventId);
  for (const [pageIndex, page] of pages.entries())
    for (const system of page.systems) {
      const note = system.boxes.find((b) => b.key === key);
      if (!note) continue;
      const rowTop = note.y - 2; // event boxes are inset by 2 from the row's top
      const width = 64 / system.scale; // the editor box keeps its page size at any note size
      const slot: ElementBox = {
        key: `l:${eventId}:${line}`,
        x: note.x + note.width / 2 - width / 2,
        y: rowTop + NOTATION.noteRowHeight + line * system.lyricLineHeight,
        width,
        height: system.lyricLineHeight + 4,
      };
      return { pageIndex, box: onPage(slot, system) };
    }
  return null;
}

/** The keys a rubber-band rectangle selects: notes and syllables, or measures if it holds none. */
export function keysInRect(
  boxes: readonly ElementBox[],
  rect: { x: number; y: number; width: number; height: number },
): string[] {
  const hit = boxes.filter(
    (b) =>
      b.x < rect.x + rect.width &&
      b.x + b.width > rect.x &&
      b.y < rect.y + rect.height &&
      b.y + b.height > rect.y,
  );
  const elements = hit.filter((b) => !b.key.startsWith("m:"));
  return (elements.length ? elements : hit).map((b) => b.key);
}
