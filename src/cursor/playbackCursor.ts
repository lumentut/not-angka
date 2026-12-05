import type { ElementBox } from "../layout/elementBoxes";
import type { Page } from "../layout/LayoutEngine";
import { drawnTop } from "./drawnTop";
import { onPage } from "./pageBoxes";
import { eventKey } from "./target";

/** A vertical line through a whole system (from the top of what it draws), in page-notation px. */
export type CursorLine = { x: number; y: number; height: number };

/** What the playback cursor draws on one page. */
export type CursorMarks = { notes: ElementBox[]; line: CursorLine | null };

export const NO_CURSOR: CursorMarks = { notes: [], line: null };

/**
 * Extra width each side of a playing note's highlight, in layout units (it scales with the note
 * size): wider than the selection box, which hugs the digit.
 */
export const PLAYING_PAD_X = 4;

/** A box widened by `pad` on each side, keeping its centre. */
const widened = (box: ElementBox, pad: number): ElementBox => ({
  ...box,
  x: box.x - pad,
  width: box.width + 2 * pad,
});

/**
 * Where the playing events are drawn on `page`: a box per note or rest (wider than its selection
 * box), and a line through the system at the event that began most recently (the last of
 * `eventIds`, which are in start order).
 */
export function cursorMarks(page: Page, eventIds: readonly string[]): CursorMarks {
  if (eventIds.length === 0) return NO_CURSOR;
  const rank = new Map(eventIds.map((id, i) => [eventKey(id), i]));
  const notes: ElementBox[] = [];
  let lead: { rank: number; box: ElementBox; line: CursorLine } | null = null;
  for (const system of page.systems)
    for (const box of system.boxes) {
      const order = rank.get(box.key);
      if (order === undefined) continue;
      const placed = onPage(box, system);
      notes.push(widened(placed, PLAYING_PAD_X * system.scale));
      if (!lead || order > lead.rank) {
        // From where the system's drawing starts (under the beat dot), not from its empty headroom.
        const top = drawnTop(system);
        const line = { x: placed.x + placed.width / 2, y: top, height: system.y + system.height * system.scale - top };
        lead = { rank: order, box: placed, line };
      }
    }
  return { notes, line: lead?.line ?? null };
}
