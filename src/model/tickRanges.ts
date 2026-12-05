/**
 * Stretches of a bar in ticks from its start: `from` up to `to` (null = the bar's end). Shared by
 * parts merged over part of a bar (ADR 0012) and parts hidden over part of one (ADR 0013).
 */
export type TickRange = { from: number; to: number | null };

/** The end of a range as a number (null = the bar's end, past every tick). */
export const endOf = (range: TickRange): number => range.to ?? Number.POSITIVE_INFINITY;
const asEnd = (tick: number): number | null => (Number.isFinite(tick) ? tick : null);

/** Whether `outer` covers all of `inner`. */
export const coversRange = (outer: TickRange, inner: TickRange): boolean =>
  outer.from <= inner.from && endOf(outer) >= endOf(inner);

/** Whether two ranges share any tick. */
export const overlapsRange = (a: TickRange, b: TickRange): boolean => a.from < endOf(b) && b.from < endOf(a);

/** Whether a tick lies in the range. */
export const holdsTickIn = (range: TickRange, tick: number): boolean => range.from <= tick && tick < endOf(range);

/** The range of one bar that a stretch from `from` in the first bar to `to` in the last covers. */
export function rangeInBar(stretch: Partial<TickRange>, indices: readonly number[], measureIndex: number): TickRange {
  const first = measureIndex === indices[0];
  const last = measureIndex === indices[indices.length - 1];
  return { from: first ? (stretch.from ?? 0) : 0, to: last ? (stretch.to ?? null) : null };
}

/** An item's range less `range`: none, one or two pieces (the rest of the item is kept). */
export function cutRange<T extends TickRange>(item: T, range: TickRange): T[] {
  if (endOf(range) <= item.from || endOf(item) <= range.from) return [item];
  return [
    ...(item.from < range.from ? [{ ...item, to: range.from }] : []),
    ...(endOf(range) < endOf(item) ? [{ ...item, from: endOf(range) }] : []),
  ];
}

/** Items with the same key whose ranges touch or overlap, joined into one. */
export function joinRanges<T extends TickRange>(items: readonly T[], key: (item: T) => string): T[] {
  const sorted = items.toSorted((a, b) => key(a).localeCompare(key(b)) || a.from - b.from);
  return sorted.reduce<T[]>((out, item) => {
    const last = out.at(-1);
    if (!last || key(last) !== key(item) || item.from > endOf(last)) return [...out, item];
    return [...out.slice(0, -1), { ...last, to: asEnd(Math.max(endOf(last), endOf(item))) }];
  }, []);
}
