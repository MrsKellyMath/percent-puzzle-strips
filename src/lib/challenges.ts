// Practice challenges for the percent strips: making them, hinting and checking answers.
// Kept free of React so the rules can be unit tested.

import {
  cleanInput,
  matchesStandard,
  parseValue,
  type Benchmark,
  type ValueState,
} from "@/lib/percent-strips";

export type Level = 1 | 2 | 3;

export type Challenge = {
  level: Level;
  unit: string;
  /** The fact the student is given: `givenPct`% is `givenValue`. */
  givenPct: Benchmark;
  givenValue: number;
  /** The percent the student has to find. */
  targetPct: number;
  answer: number;
};

export type AnswerResult = "correct" | "empty" | "blocks" | "percent" | "given" | "high" | "low";

const UNITS = ["cookies", "stickers", "marbles", "pencils", "books", "points", "beads", "cards"];
// A mix: multiples of 20 keep every answer whole, the others give some decimal answers.
const WHOLES = [20, 40, 60, 80, 120, 200, 300, 400, 600, 800, 10, 30, 50, 70, 90, 150, 250];
const round = (n: number) => Math.round(n * 1e6) / 1e6;
const JOINED = [20, 30, 35, 40, 45, 60, 70, 75, 80, 85, 90];
const BLOCK_SIZES = [100, 50, 25, 10, 1] as const;
const COUNT_WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

function pick<T>(list: readonly T[], random: () => number, fallback: T): T {
  return list[Math.floor(random() * list.length)] ?? fallback;
}

function build(
  level: Level,
  unit: string,
  whole: number,
  givenPct: Benchmark,
  targetPct: number,
): Challenge {
  return {
    level,
    unit,
    givenPct,
    givenValue: round((whole * givenPct) / 100),
    targetPct,
    answer: round((whole * targetPct) / 100),
  };
}

function draw(level: Level, random: () => number): Challenge {
  const unit = pick(UNITS, random, "cookies");
  const whole = pick(WHOLES, random, 200);
  if (level === 1) {
    return build(1, unit, whole, 100, pick([50, 25, 10, 1], random, 10));
  }
  if (level === 2) return build(2, unit, whole, 100, pick(JOINED, random, 30));
  const givenPct = pick<Benchmark>([10, 25, 50, 1], random, 10);
  if (givenPct === 1) {
    const hundred = pick([200, 300, 400, 500, 600, 800, 20, 50, 150], random, 300);
    return build(3, unit, hundred, 1, pick([10, 20, 25, 50, 100], random, 100));
  }
  const targets = [100, 100, 20, 30, 40, 50, 60, 75].filter((t) => t !== givenPct);
  return build(3, unit, whole, givenPct, pick(targets, random, 100));
}

/** A new challenge for a level, never the same question twice in a row. */
export function makeChallenge(
  level: Level,
  random: () => number,
  previous?: Challenge | null,
): Challenge {
  let next = draw(level, random);
  for (let tries = 0; tries < 8 && previous && questionText(next) === questionText(previous); tries++) {
    next = draw(level, random);
  }
  return next;
}

export function questionText(c: Challenge): string {
  return `${c.givenPct}% of the ${c.unit} is ${c.givenValue} ${c.unit}. What is ${c.targetPct}% of the ${c.unit}?`;
}

/** The fewest benchmark blocks that join to make a percent, biggest first. */
export function blocksFor(percent: number): Benchmark[] {
  const best: (Benchmark[] | undefined)[] = [[]];
  for (let p = 1; p <= percent; p++) {
    for (const size of BLOCK_SIZES) {
      const rest = best[p - size];
      const current = best[p];
      if (rest && (!current || rest.length + 1 < current.length)) best[p] = [size, ...rest];
    }
  }
  return [...(best[percent] ?? [])].sort((a, b) => b - a);
}

function describeBlocks(blocks: readonly Benchmark[]): string {
  const parts: string[] = [];
  for (const size of BLOCK_SIZES) {
    const count = blocks.filter((b) => b === size).length;
    if (count === 0) continue;
    parts.push(`${COUNT_WORDS[count] ?? count} ${size}% block${count === 1 ? "" : "s"}`);
  }
  return parts.length > 1
    ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1] ?? ""}`
    : (parts[0] ?? "");
}

function stepFor(given: Benchmark, size: Benchmark): string {
  if (size > given && size % given === 0) {
    return `${size}% is ${size / given} lots of ${given}%, so multiply by ${size / given}.`;
  }
  if (size < given && given % size === 0) {
    return `${size}% is ${given}% split into ${given / size} equal parts, so divide by ${given / size}.`;
  }
  return `To get ${size}%, find 100% first (${100 / given} lots of ${given}%), then split it into ${100 / size} equal parts.`;
}

/** Hints from gentle to specific. They show the method, never the answer. */
export function hintsFor(c: Challenge): string[] {
  const blocks = blocksFor(c.targetPct);
  const needed = [...new Set(blocks)].filter((b) => b !== c.givenPct);
  const hints = [
    `Start with what you know. Tap a ${c.givenPct}% block and type ${c.givenValue}.`,
    blocks.length === 1
      ? `You need the value of the ${c.targetPct}% block.`
      : `You can make ${c.targetPct}% with ${describeBlocks(blocks)}.`,
    needed.length === 0
      ? `You already know the ${c.givenPct}% block, so you only need to add the blocks up.`
      : `${needed.map((b) => stepFor(c.givenPct, b)).join(" ")} Type each answer on its block.`,
  ];
  if (blocks.length > 1) {
    hints.push(`Drag ${describeBlocks(blocks)} onto a strip. The strip adds them up for you.`);
  }
  return hints;
}

/** Judges a typed answer, and spots the common slips so the feedback can name them. */
export function checkAnswer(c: Challenge, text: string, blocks: ValueState): AnswerResult {
  const value = parseValue(cleanInput(text));
  if (value === null) return "empty";
  if (Math.abs(value - c.answer) < 1e-9) return "correct";
  const standardValue = blocks.standard === null ? null : parseValue(blocks.values[blocks.standard]);
  if (
    blocks.standard !== null &&
    standardValue !== null &&
    !matchesStandard(c.givenPct, c.givenValue, blocks.standard, standardValue)
  ) {
    return "blocks";
  }
  if (value === c.targetPct) return "percent";
  if (value === c.givenValue) return "given";
  return value > c.answer ? "high" : "low";
}
