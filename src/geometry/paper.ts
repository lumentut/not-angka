import type { Orientation, PaperSize } from "../schema/types";

export const DEFAULT_PAPER: PaperSize = "a4";

/** Portrait page sizes in millimetres. Labels follow the Indonesian names. */
export const PAPER_SIZES: Record<
  PaperSize,
  { label: string; width: number; height: number }
> = {
  a4: { label: "A4 (Standard)", width: 210, height: 297 },
  letter: { label: "Letter (Kuarto)", width: 215.9, height: 279.4 },
  f4: { label: "F4 (Folio)", width: 215, height: 330 },
  legal: { label: "Legal", width: 215.9, height: 355.6 },
};

export const PAPER_OPTIONS = Object.keys(PAPER_SIZES) as PaperSize[];

/** A sheet's size in millimetres. */
export type SheetMm = { width: number; height: number };

/** Sheet size in millimetres for the given orientation. */
export function paperSizeMm(
  paper: PaperSize,
  orientation: Orientation,
): SheetMm {
  const { width, height } = PAPER_SIZES[paper];
  return orientation === "landscape"
    ? { width: height, height: width }
    : { width, height };
}
