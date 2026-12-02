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
