// Pure maths for the percent strips manipulative. Kept free of React so it can be unit tested.

export const BENCHMARKS = [100, 50, 25, 10, 1] as const;
export type Benchmark = (typeof BENCHMARKS)[number];

/** One typed value per block size: every block of that size shows the same value. */
export type BlockValues = Partial<Record<Benchmark, string>>;

/** Keeps digits and a single decimal point so a block only ever holds a number. */
export function cleanInput(text: string): string {
  let out = "";
  let seenDot = false;
  for (const ch of text.replace(/,/g, ".")) {
    if (ch >= "0" && ch <= "9") out += ch;
    else if (ch === "." && !seenDot) {
      out += ch;
      seenDot = true;
    }
  }
  return out.slice(0, 8);
}

export function parseValue(text: string | undefined): number | null {
  if (text === undefined) return null;
  const trimmed = text.trim();
  if (trimmed === "" || trimmed === ".") return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

export function stripPercent(blocks: readonly Benchmark[]): number {
  return blocks.reduce<number>((sum, b) => sum + b, 0);
}

/** A strip is one whole, so blocks can never add up to more than 100%. */
export function fits(blocks: readonly Benchmark[], next: Benchmark): boolean {
  return stripPercent(blocks) + next <= 100;
}

/** Total value of a strip, or null while any block on it still has no value. */
export function stripValue(blocks: readonly Benchmark[], values: BlockValues): number | null {
  if (blocks.length === 0) return null;
  let total = 0;
  for (const b of blocks) {
    const v = parseValue(values[b]);
    if (v === null) return null;
    total += v;
  }
  return Math.round(total * 1e6) / 1e6;
}

/** The typed values plus the block size typed first, which every other value must agree with. */
export type ValueState = { values: BlockValues; standard: Benchmark | null };

/** True when `value` on a `pct` block agrees with `standardValue` on a `standardPct` block. */
export function matchesStandard(
  standardPct: Benchmark,
  standardValue: number,
  pct: Benchmark,
  value: number,
): boolean {
  const expected = (standardValue * pct) / standardPct;
  return Math.abs(expected - value) <= 1e-9 * Math.max(1, Math.abs(expected));
}

/**
 * Types `text` on the `pct` blocks. The first value typed becomes the standard; a value on
 * another size that disagrees with it is rejected and nothing changes. Retyping the standard
 * keeps only the other values that still agree, and emptying it starts again.
 */
export function applyValue(
  state: ValueState,
  pct: Benchmark,
  text: string,
): ValueState & { rejected: boolean } {
  const clean = cleanInput(text).replace(/\.$/, "");
  const value = parseValue(clean);
  const standard = state.standard;
  const standardValue = standard === null ? null : parseValue(state.values[standard]);

  if (value === null) {
    if (standard === null || standardValue === null || pct === standard) {
      return { values: {}, standard: null, rejected: false };
    }
    const values = { ...state.values };
    delete values[pct];
    return { values, standard, rejected: false };
  }

  if (standard === null || standardValue === null || pct === standard) {
    const values: BlockValues = { [pct]: clean };
    for (const other of BENCHMARKS) {
      const otherText = state.values[other];
      const otherValue = parseValue(otherText);
      if (other === pct || otherText === undefined || otherValue === null) continue;
      if (matchesStandard(pct, value, other, otherValue)) values[other] = otherText;
    }
    return { values, standard: pct, rejected: false };
  }

  if (!matchesStandard(standard, standardValue, pct, value)) {
    return { ...state, rejected: true };
  }
  return { values: { ...state.values, [pct]: clean }, standard, rejected: false };
}
