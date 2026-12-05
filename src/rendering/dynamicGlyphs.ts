/**
 * Dynamics (p, m, f and their combinations) drawn as vector shapes, not text: they look the same
 * on every device, in print and in an exported SVG, whatever fonts are installed.
 *
 * The letters are the outlines of Bold Italic Tinos (SIL Open Font License 1.1, see
 * THIRD_PARTY.md), the open font with the same design and metrics as Times New Roman, so a dynamic
 * reads as Times New Roman bold italic. Outlines are in font units (2048 to the em, y up, the
 * baseline at 0) as `M`, `L`, `Q` and `Z` with absolute coordinates; `advance` is the pen's step
 * to the next letter, `left` and `right` the ink's extent.
 */
import type { DynamicLevel } from "../schema/types";

type Letter = { d: string; advance: number; left: number; right: number };

const UNITS_PER_EM = 2048;
const LETTERS: Record<"p" | "m" | "f", Letter> = {
  p: {
    d: "M962 631Q962 453 897 304Q832 154 714 67Q596 -20 449 -20Q363 -20 294 13L292 -16L280 -111L242 -347L402 -371L390 -436L-146 -436L-134 -371L-30 -347L184 855L85 880L97 940L442 940L436 802Q561 965 703 965Q820 965 891 875Q962 785 962 631ZM699 587Q699 692 668 752Q638 813 588 813Q520 813 420 680L322 127Q346 103 380 91Q413 79 438 79Q510 79 570 150Q631 220 665 340Q699 459 699 587Z",
    advance: 1024,
    left: -146,
    right: 962,
  },
  m: {
    d: "M1220 725Q1220 822 1148 822Q1113 822 1066 782Q1018 742 980 680Q943 618 933 563L834 0L567 0L669 569Q691 685 691 725Q691 822 617 822Q569 822 508 756Q447 689 411 594L305 0L39 0L187 849L98 874L111 940L439 940L436 772Q508 870 589 918Q670 965 770 965Q859 965 910 912Q960 860 961 767Q1102 965 1299 965Q1387 965 1439 910Q1491 854 1491 754Q1491 717 1474 622L1379 90L1495 66L1482 0L1096 0L1198 569Q1220 685 1220 725Z",
    advance: 1593,
    left: 39,
    right: 1495,
  },
  // Tinos' f with the ball terminal and the hooked tail of Times New Roman's.
  f: {
    d: "M222 836L60 836L72 905L241 944L264 1066Q301 1264 408 1353Q515 1442 693 1442Q790 1442 850 1462Q960 1485 1015 1395Q1045 1295 960 1250Q880 1215 830 1275Q795 1318 740 1332Q710 1334 681 1332Q628 1332 595 1278Q562 1225 538 1098L509 940L715 940L697 836L491 836L297 -290Q280 -400 170 -430Q60 -455 -50 -400Q-130 -355 -135 -280Q-138 -215 -80 -212Q-30 -210 -22 -258Q-18 -290 -5 -320Z",
    advance: 682,
    left: -170,
    right: 1045,
  },
};

/** How far the letters reach below the baseline (the tail of p and f) and above it (f), in ems. */
export const DESCENT_EM = 460 / UNITS_PER_EM;
export const ASCENT_EM = 1485 / UNITS_PER_EM;

const lettersOf = (level: DynamicLevel): Letter[] => [...level].map((c) => LETTERS[c as keyof typeof LETTERS]);

/** The ink of a dynamic, in font units: from its first letter's left edge to its last letter's right. */
const extentOf = (letters: readonly Letter[]) => {
  const stepped = letters.slice(0, -1).reduce((sum, l) => sum + l.advance, 0);
  return { left: letters[0].left, width: stepped + letters.at(-1)!.right - letters[0].left };
};

/** The width a dynamic takes, in layout px. */
export const dynamicWidth = (level: DynamicLevel, size: number): number =>
  (extentOf(lettersOf(level)).width / UNITS_PER_EM) * size;

/** The box a dynamic is drawn in, centred on `x`, resting on the baseline `y`. */
export function dynamicBox(level: DynamicLevel, x: number, y: number, size: number) {
  const width = dynamicWidth(level, size);
  return { x: x - width / 2, y: y - ASCENT_EM * size, width, height: (ASCENT_EM + DESCENT_EM) * size };
}

const round = (n: number) => Math.round(n * 100) / 100;

/** SVG path data (a solid shape) of a dynamic centred on `x`, resting on the baseline `y`. */
export function dynamicPath(level: DynamicLevel, x: number, y: number, size: number): string {
  const letters = lettersOf(level);
  const scale = size / UNITS_PER_EM;
  const { left, width } = extentOf(letters);
  let pen = x - (width * scale) / 2 - left * scale; // where the first letter's origin goes
  const parts: string[] = [];
  for (const letter of letters) {
    const at = pen;
    parts.push(
      letter.d.replace(/([MLQ])([^MLQZ]*)/g, (_, command: string, numbers: string) => {
        const pairs = numbers.trim().split(/[ ]+/).map(Number);
        return command + pairs.map((n, i) => round(i % 2 === 0 ? at + n * scale : y - n * scale)).join(" ");
      }),
    );
    pen += letter.advance * scale;
  }
  return parts.join("");
}
