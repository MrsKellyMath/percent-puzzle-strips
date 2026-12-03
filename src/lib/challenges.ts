// Practice challenges for the percent strips: making them, hinting and checking answers.
// Kept free of React so the rules can be unit tested.

import {
  BENCHMARKS,
  cleanInput,
  matchesStandard,
  parseValue,
  type Benchmark,
  type ValueState,
} from "@/lib/percent-strips";

export type Level = 1 | 2 | 3 | 4;

export type Challenge = {
  level: Level;
  unit: string;
  /** "amount": find how many `targetPct`% is. "percent": find what percent `targetValue` is. */
  kind: "amount" | "percent";
  /** The fact the student is given: `givenPct`% is `givenValue`. One block, or a stack of blocks. */
  givenPct: number;
  givenValue: number;
  targetPct: number;
  targetValue: number;
  /** What the student has to type: `targetValue` for "amount", `targetPct` for "percent". */
  answer: number;
};

export type AnswerResult =
  | "correct"
  | "empty"
  | "blocks"
  | "percent"
  | "given"
  | "amount"
  | "high"
  | "low";

const UNITS = ["cookies", "stickers", "marbles", "pencils", "books", "points", "beads", "cards"];
// A mix: multiples of 20 keep every answer whole, the others give some decimal answers.
const WHOLES = [20, 40, 60, 80, 120, 200, 300, 400, 600, 800, 10, 30, 50, 70, 90, 150, 250];
const round = (n: number) => Math.round(n * 1e6) / 1e6;
const JOINED = [20, 30, 35, 40, 45, 60, 70, 75, 80, 85, 90];
const BLOCK_SIZES: readonly Benchmark[] = [100, 50, 25, 10, 1];
// Stacks of equal blocks a "start from a part" challenge can give, e.g. 40% is four 10% blocks.
const STACKS = [15, 20, 30, 35, 40, 45, 60, 70, 75, 80, 90];
// What one block of a given stack is worth: always a whole number.
const BLOCK_VALUES = [2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 15, 20, 30];
const FIND_PERCENTS = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 65, 70, 75, 80, 85, 90];
const WHOLE_MULTIPLES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 15];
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
  const answer = round((whole * targetPct) / 100);
  return {
    level,
    unit,
    kind: "amount",
    givenPct,
    givenValue: round((whole * givenPct) / 100),
    targetPct,
    targetValue: answer,
    answer,
  };
}

/** The equal blocks a given percent is stacked from, or null when it is one block already. */
export function givenStack(percent: number): { size: Benchmark; count: number } | null {
  if ((BENCHMARKS as readonly number[]).includes(percent)) return null;
  for (const size of [25, 10, 5, 1] as const) {
    if (percent % size === 0) return { size, count: percent / size };
  }
  return null;
}

/** "40% is 36": a stack of equal blocks, each worth a whole number. */
function drawStack(unit: string, random: () => number): Challenge {
  const givenPct = pick(STACKS, random, 40);
  const stack = givenStack(givenPct) ?? { size: 10, count: 4 };
  const blockValue = pick(BLOCK_VALUES, random, 9);
  const targets = [100, 100, 50, 25, 20, 60].filter((t) => t !== givenPct && t !== stack.size);
  const targetPct = pick(targets, random, 100);
  const answer = round((blockValue * targetPct) / stack.size);
  return {
    level: 3,
    unit,
    kind: "amount",
    givenPct,
    givenValue: blockValue * stack.count,
    targetPct,
    targetValue: answer,
    answer,
  };
}

/** The blocks a student would join to show a percent of the whole. */
export function percentBlocks(percent: number): Benchmark[] {
  return percent % 10 === 0 || percent % 25 === 0
    ? blocksFor(percent)
    : blocksFor(percent, [100, 50, 25, 10, 5, 1]);
}

/** "What percent of 36 is 27?": every block needed for the answer is a whole number. */
function drawFindPercent(unit: string, random: () => number): Challenge {
  const targetPct = pick(FIND_PERCENTS, random, 75);
  const sizes = percentBlocks(targetPct);
  let step = 1;
  while (sizes.some((size) => (step * size) % 100 !== 0)) step++;
  const multiples = WHOLE_MULTIPLES.filter((k) => step * k >= 8);
  const whole = step * pick(multiples, random, 9);
  return {
    level: 4,
    unit,
    kind: "percent",
    givenPct: 100,
    givenValue: whole,
    targetPct,
    targetValue: round((whole * targetPct) / 100),
    answer: targetPct,
  };
}

function draw(level: Level, random: () => number): Challenge {
  const unit = pick(UNITS, random, "cookies");
  const whole = pick(WHOLES, random, 200);
  if (level === 1) {
    return build(1, unit, whole, 100, pick([50, 25, 10, 1], random, 10));
  }
  if (level === 2) return build(2, unit, whole, 100, pick(JOINED, random, 30));
  if (level === 4) return drawFindPercent(unit, random);
  if (random() < 0.5) return drawStack(unit, random);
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
  if (c.kind === "percent") {
    return `There are ${c.givenValue} ${c.unit} in all. What percent of the ${c.unit} is ${c.targetValue} ${c.unit}?`;
  }
  return `${c.givenPct}% of the ${c.unit} is ${c.givenValue} ${c.unit}. What is ${c.targetPct}% of the ${c.unit}?`;
}

/** The fewest benchmark blocks that join to make a percent, biggest first. */
export function blocksFor(
  percent: number,
  sizes: readonly Benchmark[] = BLOCK_SIZES,
): Benchmark[] {
  const best: (Benchmark[] | undefined)[] = [[]];
  for (let p = 1; p <= percent; p++) {
    for (const size of sizes) {
      const rest = best[p - size];
      const current = best[p];
      if (rest && (!current || rest.length + 1 < current.length)) best[p] = [size, ...rest];
    }
  }
  return [...(best[percent] ?? [])].sort((a, b) => b - a);
}

function describeBlocks(blocks: readonly Benchmark[]): string {
  const parts: string[] = [];
  for (const size of BENCHMARKS) {
    const count = blocks.filter((b) => b === size).length;
    if (count === 0) continue;
    parts.push(`${COUNT_WORDS[count] ?? count} ${size}% block${count === 1 ? "" : "s"}`);
  }
  return parts.length > 1
    ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1] ?? ""}`
    : (parts[0] ?? "");
}

function stepFor(given: number, size: Benchmark): string {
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
  if (c.kind === "percent") {
    return [
      `Start with what you know. Tap the 100% block and type ${c.givenValue}.`,
      `Estimate first. Work out the 50% block. Is ${c.targetValue} ${c.unit} more or less than half?`,
      "Work out more benchmark blocks. Each one is 100% split into equal parts: 25% is 4 parts, 10% is 10 parts and 5% is 20 parts.",
      `Join blocks on a strip until the strip's total is ${c.targetValue} ${c.unit}. The percent on that strip is your answer.`,
    ];
  }
  const stack = givenStack(c.givenPct);
  const known = stack ? stack.size : c.givenPct;
  const blocks = blocksFor(c.targetPct);
  const needed = [...new Set(blocks)].filter((b) => b !== known);
  const hints = stack
    ? [
        `Start with what you know. On a strip, join ${describeBlocks(Array.from({ length: stack.count }, () => stack.size))} to make ${c.givenPct}%. Then type ${c.givenValue} on the stack's label.`,
        `Split ${c.givenValue} into ${stack.count} equal groups, one for each ${stack.size}% block. Type what one group is on a ${stack.size}% block.`,
      ]
    : [`Start with what you know. Tap a ${c.givenPct}% block and type ${c.givenValue}.`];
  hints.push(
    blocks.length === 1
      ? `You need the value of the ${c.targetPct}% block.`
      : `You can make ${c.targetPct}% with ${describeBlocks(blocks)}.`,
    needed.length === 0
      ? `You already know the ${known}% block, so you only need to add the blocks up.`
      : `${needed.map((b) => stepFor(known, b)).join(" ")} Type each answer on its block.`,
  );
  if (blocks.length > 1) {
    hints.push(
      `Drag ${describeBlocks(blocks)} onto ${stack ? "another strip" : "a strip"}. The strip adds them up for you.`,
    );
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
  if (c.kind === "percent") {
    if (value === c.targetValue || value === c.givenValue) return "amount";
    return value > c.answer ? "high" : "low";
  }
  if (value === c.targetPct) return "percent";
  if (value === c.givenValue) return "given";
  return value > c.answer ? "high" : "low";
}
