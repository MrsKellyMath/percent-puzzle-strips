// Pure rules for the ratio table: which columns it shows, which ones the strips use,
// and which column each one was built from. Kept free of React so it can be unit tested.
import {
  BENCHMARKS,
  parseValue,
  stripPercent,
  stripValue,
  type Benchmark,
  type BlockValues,
} from "./percent-strips";

export type RatioStrip = { blocks: readonly Benchmark[]; label: string };

/** The column a column was built from, with the step when it is a whole-number one. */
export type RatioSource = { percent: number; op: string | null };

export type RatioColumn = {
  percent: number;
  /** null while nobody has stated or can work out the value. */
  value: number | null;
  /** True when the app worked the value out from blocks, not the student typing it. */
  computed: boolean;
  /** True when a strip uses this column to build its percent. */
  used: boolean;
  from: RatioSource | null;
};

/** A strip that joins different columns: the percent the student is building. */
export type RatioTarget = {
  strip: number;
  percent: number;
  value: number | null;
  computed: boolean;
  parts: number[];
};

export type RatioTable = { columns: RatioColumn[]; targets: RatioTarget[] };

const round = (n: number) => Math.round(n * 1e6) / 1e6;

/** Blocks of one size on a strip, in the order each size first appears. */
function groups(blocks: readonly Benchmark[]): { size: Benchmark; count: number }[] {
  const out: { size: Benchmark; count: number }[] = [];
  for (const b of blocks) {
    const found = out.find((g) => g.size === b);
    if (found) found.count += 1;
    else out.push({ size: b, count: 1 });
  }
  return out;
}

/** The whole-number step from one percent to another, e.g. 100 to 10 is "÷10". */
export function stepBetween(from: number, to: number): string | null {
  if (from === to) return null;
  if (from > to && from % to === 0) return `÷${from / to}`;
  if (to > from && to % from === 0) return `×${to / from}`;
  return null;
}

/** Keeps columns in the order they first appeared, so the table reads left to right. */
export function orderColumns(previous: readonly number[], present: readonly number[]): number[] {
  const kept = previous.filter((p) => present.includes(p));
  return [...kept, ...present.filter((p) => !kept.includes(p))];
}

/**
 * Builds the table from the typed block values and the strips. `order` is the order the
 * columns first appeared in; anything not in it yet goes on the right.
 */
export function buildRatioTable(
  values: BlockValues,
  standard: Benchmark | null,
  strips: readonly RatioStrip[],
  order: readonly number[] = [],
): RatioTable {
  const columns = new Map<number, RatioColumn>();
  const benchmarks = new Set<number>();
  const sizes: Benchmark[] = [
    ...(standard === null ? [] : [standard]),
    ...BENCHMARKS.filter((b) => b !== standard),
  ];
  for (const b of sizes) {
    const value = parseValue(values[b]);
    if (value === null) continue;
    columns.set(b, { percent: b, value, computed: false, used: false, from: null });
    benchmarks.add(b);
  }

  const targets: RatioTarget[] = [];
  strips.forEach((strip, index) => {
    const parts = groups(strip.blocks);
    const label = parseValue(strip.label);
    for (const { size, count } of parts) {
      const percent = size * count;
      let column = columns.get(percent);
      if (!column) {
        const one = parseValue(values[size]);
        // A label the student typed on the stack wins over working it out for them.
        const stated = parts.length === 1 ? label : null;
        const value = stated ?? (one !== null ? round(one * count) : null);
        column = {
          percent,
          value,
          computed: stated === null && count > 1 && one !== null,
          used: false,
          from: count > 1 && columns.has(size) ? { percent: size, op: `×${count}` } : null,
        };
        columns.set(percent, column);
        // A labelled stack is where its block's value came from when that block is the
        // starting number: 40% is 28, so 10% is 28 ÷ 4.
        const block = columns.get(size);
        if (count > 1 && parts.length === 1 && label !== null && size === standard && block) {
          column.from = null;
          block.from = { percent, op: `÷${count}` };
        }
      }
      column.used = true;
    }
    if (parts.length > 1) {
      const total = stripValue(strip.blocks, values);
      targets.push({
        strip: index + 1,
        percent: stripPercent(strip.blocks),
        value: total ?? label,
        computed: total !== null,
        parts: parts.map((g) => g.size * g.count),
      });
    }
  });

  const ordered = orderColumns(order, [...columns.keys()]);
  // A typed block comes from the nearest column typed before it with a whole-number step.
  ordered.forEach((percent, i) => {
    const column = columns.get(percent);
    if (!column || !benchmarks.has(percent) || percent === standard || column.from) return;
    const earlier = ordered.slice(0, i).filter((p) => benchmarks.has(p));
    let best: number | null = null;
    let bestFactor = Infinity;
    for (const p of earlier) {
      if (stepBetween(p, percent) === null) continue;
      const factor = Math.max(p, percent) / Math.min(p, percent);
      if (factor < bestFactor) {
        best = p;
        bestFactor = factor;
      }
    }
    const source = best ?? (standard !== null && columns.has(standard) ? standard : null);
    if (source !== null) column.from = { percent: source, op: stepBetween(source, percent) };
  });

  return {
    columns: ordered.flatMap((p) => {
      const column = columns.get(p);
      return column ? [column] : [];
    }),
    targets,
  };
}
