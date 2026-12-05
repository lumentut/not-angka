import type { Credit } from "../schema/types";

/** One drawn credit line. `label` is set on a credit's first line only; `labeled` on all of them. */
export type CreditRow = { label: string; text: string; labeled: boolean };

/** Every line a credit list draws, in order. Placeholders are filled by the caller. */
export function creditRows(credits: Credit[]): CreditRow[] {
  return credits.flatMap(({ label, value }) =>
    value.split("\n").map((text, index) => ({
      label: index === 0 ? label : "",
      text,
      labeled: label !== "",
    })),
  );
}

/** The rows as plain text: "Label : first line", then continuation lines as they are. */
export const creditLines = (credits: Credit[]): string[] =>
  creditRows(credits).map((r) => (r.label ? `${r.label} : ${r.text}` : r.text));

export const creditLineCount = (credits: Credit[]): number =>
  creditLines(credits).length;
