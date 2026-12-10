import type { Primitive } from "../rendering/primitives";

/** The Segno and the Coda sign (ADR 0082): drawn shapes, as no app font is sure to hold them. */
export type SignKind = "segno" | "coda";

/** A sign, its left edge at `x`. */
export type Sign = { kind: SignKind; x: number };

/** The signs a measure carries, in the order they are written. */
export const SIGN_KINDS: readonly SignKind[] = ["segno", "coda"];

export const SIGN_WIDTH = 11;
const HEIGHT = 13;
const STROKE = 1.2;
const DOT_RADIUS = 1.1;

/** Each sign around its centre (cx, cy). */
const SHAPES: Record<SignKind, (cx: number, cy: number) => Primitive[]> = {
  segno: (cx, cy) => [
    // The "S", then the slash through it with a dot on either side.
    path("segno", `M ${cx + 3} ${cy - 4} C ${cx + 1} ${cy - 7} ${cx - 5} ${cy - 5} ${cx - 2} ${cy - 2} L ${cx + 2} ${cy + 1} C ${cx + 5} ${cy + 4} ${cx - 1} ${cy + 8} ${cx - 3} ${cy + 4}`),
    path("segno", `M ${cx + 4.5} ${cy - HEIGHT / 2} L ${cx - 4.5} ${cy + HEIGHT / 2}`),
    dot(cx - 4, cy + 0.5),
    dot(cx + 4, cy - 0.5),
  ],
  coda: (cx, cy) => [
    path("coda", `M ${cx} ${cy - 4.5} C ${cx + 5} ${cy - 4.5} ${cx + 5} ${cy + 4.5} ${cx} ${cy + 4.5} C ${cx - 5} ${cy + 4.5} ${cx - 5} ${cy - 4.5} ${cx} ${cy - 4.5} Z`),
    path("coda", `M ${cx} ${cy - HEIGHT / 2} L ${cx} ${cy + HEIGHT / 2}`),
    path("coda", `M ${cx - SIGN_WIDTH / 2} ${cy} L ${cx + SIGN_WIDTH / 2} ${cy}`),
  ],
};

const path = (role: SignKind, d: string): Primitive => ({ kind: "path", role, d, width: STROKE, tone: "ink" });

const dot = (cx: number, cy: number): Primitive => ({ kind: "circle", role: "segno", cx, cy, r: DOT_RADIUS, tone: "ink" });

/** The sign as drawing instructions, centred on the label band's line `y`. */
export const renderSign = (sign: Sign, y: number): Primitive[] => SHAPES[sign.kind](sign.x + SIGN_WIDTH / 2, y);
