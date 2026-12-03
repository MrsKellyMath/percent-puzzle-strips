// Pure maths for the percent strips manipulative. Kept free of React so it can be unit tested.

export const BENCHMARKS = [100, 50, 25, 10, 5, 1] as const;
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

/** True when `value` for `pct` percent agrees with `standardValue` for `standardPct` percent. */
export function matchesStandard(
  standardPct: number,
  standardValue: number,
  pct: number,
  value: number,
): boolean {
  const expected = (standardValue * pct) / standardPct;
  return Math.abs(expected - value) <= 1e-9 * Math.max(1, Math.abs(expected));
}

/** Something the student has stated: `percent`% is `value`. */
export type Fact = { percent: number; value: number };

export function agrees(known: Fact, percent: number, value: number): boolean {
  return matchesStandard(known.percent, known.value, percent, value);
}

/** Blocks joined on a strip, with the total the student typed for the whole stack ("" for none). */
export type Stack = { blocks: readonly Benchmark[]; label: string };

/** The labelled stacks as facts, e.g. four 10% blocks labelled 28 says 40% is 28. */
export function stackFacts(stacks: readonly Stack[]): Fact[] {
  const facts: Fact[] = [];
  for (const stack of stacks) {
    const value = parseValue(stack.label);
    if (value !== null && stack.blocks.length > 0) {
      facts.push({ percent: stripPercent(stack.blocks), value });
    }
  }
  return facts;
}

/** The first thing already stated that a new value disagrees with, or null when it fits. */
export function conflictWith(
  state: ValueState,
  stacks: readonly Fact[],
  percent: number,
  value: number,
): Fact | null {
  const standardValue = state.standard === null ? null : parseValue(state.values[state.standard]);
  const known =
    state.standard !== null && standardValue !== null
      ? [{ percent: state.standard, value: standardValue }, ...stacks]
      : stacks;
  return known.find((fact) => !agrees(fact, percent, value)) ?? null;
}

export type SplitPlan = { kind: "equal"; size: Benchmark; count: number } | { kind: "mixed" };

/** How a labelled stack shares its total: equal groups when every block is the same size. */
export function splitPlan(blocks: readonly Benchmark[]): SplitPlan | null {
  const first = blocks[0];
  if (first === undefined) return null;
  return blocks.every((b) => b === first)
    ? { kind: "equal", size: first, count: blocks.length }
    : { kind: "mixed" };
}

/**
 * Types `text` on the `pct` blocks. The first value typed becomes the standard; a value on
 * another size that disagrees with it is rejected and nothing changes. Retyping the standard
 * keeps only the other values that still agree, and emptying it starts again. Before any
 * block has a value, the first one typed must agree with every labelled stack in `stacks`.
 */
export function applyValue(
  state: ValueState,
  pct: Benchmark,
  text: string,
  stacks: readonly Fact[] = [],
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
    const fresh = standard === null || standardValue === null;
    if (fresh && stacks.some((fact) => !agrees(fact, pct, value))) {
      return { ...state, rejected: true };
    }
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
