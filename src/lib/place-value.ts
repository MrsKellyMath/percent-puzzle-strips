// Place value maths for the "digits slide when you divide by 10" pop-up.
// Kept free of React so it can be unit tested.

import type { Fact } from "@/lib/percent-strips";

/** Which known block to divide, and by how many tens, to reach a 10% or 1% block. */
export type ShiftHelp = { fromPct: 100 | 10; fromValue: number; toPct: 10 | 1; places: 1 | 2 };

/**
 * The division by 10 or 100 that finds `pct`% from what is already known, or null when
 * `pct` is not 10 or 1, or nothing known leads there by dividing by 10 or 100.
 */
export function shiftHelp(pct: number, known: readonly Fact[]): ShiftHelp | null {
  const valueOf = (percent: number) =>
    known.find((fact) => fact.percent === percent && fact.value > 0)?.value ?? null;
  const whole = valueOf(100);
  const tenth = valueOf(10);
  if (pct === 10 && whole !== null) return { fromPct: 100, fromValue: whole, toPct: 10, places: 1 };
  if (pct === 1 && whole !== null) return { fromPct: 100, fromValue: whole, toPct: 1, places: 2 };
  if (pct === 1 && tenth !== null) return { fromPct: 10, fromValue: tenth, toPct: 1, places: 1 };
  return null;
}

/** A digit and the place it sits in: 2 hundreds, 1 tens, 0 ones, -1 tenths, -2 hundredths. */
export type PlacedDigit = { id: number; digit: string; place: number };

function digitsOf(value: number): { whole: string; decimals: string } {
  const [whole = "0", decimals = ""] = value
    .toFixed(8)
    .replace(/\.?0+$/, "")
    .split(".");
  return { whole, decimals };
}

/**
 * Where each digit of `value` sits after dividing by 10 `shift` times: every digit moves
 * `shift` places to the right. `zeros` are the empty places from the ones down to the
 * first digit, which need a 0 written in them.
 */
export function placeDigits(
  value: number,
  shift: number,
): { digits: PlacedDigit[]; zeros: number[] } {
  const { whole, decimals } = digitsOf(value);
  const all = whole + decimals;
  const digits = [...all].map((digit, id) => ({ id, digit, place: whole.length - 1 - id - shift }));
  const top = digits[0]?.place ?? 0;
  const zeros: number[] = [];
  for (let place = 0; place > top; place--) zeros.push(place);
  return { digits, zeros };
}

/** The columns the chart needs, highest place first, with room for `shift` moves right. */
export function chartPlaces(value: number, shift: number): number[] {
  const { whole, decimals } = digitsOf(value);
  const high = Math.max(2, whole.length - 1);
  const low = Math.min(-2, -decimals.length - shift);
  return Array.from({ length: high - low + 1 }, (_, i) => high - i);
}

const WHOLE_NAMES = [
  "Ones",
  "Tens",
  "Hundreds",
  "Thousands",
  "Ten thousands",
  "Hundred thousands",
  "Millions",
  "Ten millions",
];
const DECIMAL_NAMES = [
  "Tenths",
  "Hundredths",
  "Thousandths",
  "Ten-thousandths",
  "Hundred-thousandths",
  "Millionths",
];

export function placeName(place: number): string {
  const name = place >= 0 ? WHOLE_NAMES[place] : DECIMAL_NAMES[-place - 1];
  return name ?? "";
}
