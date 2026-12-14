// Pure rules for the Ratio Table Puzzles: making a puzzle, checking a missing value,
// and checking the columns a student picked. Kept free of React so it can be unit tested.
import { cleanInput, matchesStandard, parseValue, type Benchmark } from "./percent-strips";

/** Friendly wholes, so every column is a number students can work with. */
export const PUZZLE_BASES = [120, 200, 240, 300, 450, 600] as const;
export type PuzzleLevel = 1 | 2;

export type PuzzleColumn = {
  percent: number;
  value: number;
  /** The benchmark block this column is made of, and how many: 40% is four 10% blocks. */
  tile: Benchmark;
  tiles: number;
};

export type RatioPuzzle = {
  level: PuzzleLevel;
  base: number;
  target: number;
  /** Largest percent first. */
  columns: PuzzleColumn[];
  /** Level 2: the columns whose value the student types before picking. */
  blanks: number[];
  /** One way to build the target, used for tests only; any columns that add up are accepted. */
  recipe: number[];
};

const round = (n: number) => Math.round(n * 1e6) / 1e6;
const sum = (list: readonly number[]) => list.reduce((total, n) => total + n, 0);

/** The puzzle for one whole and target, or null when it would not fit in 5 or 6 columns. */
export function puzzleFor(
  level: PuzzleLevel,
  base: number,
  target: number,
  rand: () => number,
): RatioPuzzle | null {
  // 25% on its own would be a one-column puzzle.
  if (target <= 10 || target >= 100 || target % 10 === 0 || target === 25) return null;

  const tiles = new Map<number, { tile: Benchmark; tiles: number }>([[100, { tile: 100, tiles: 1 }]]);
  const recipe: number[] = [];
  const use = (tile: Benchmark, count: number) => {
    tiles.set(tile, { tile, tiles: 1 });
    // Two of a block may be left for the student to pick twice instead of being pre-built.
    if (count === 2 && rand() < 0.5) recipe.push(tile, tile);
    else {
      // The single block stays in the table as the stepping stone it was built from.
      tiles.set(tile * count, { tile, tiles: count });
      recipe.push(tile * count);
    }
  };

  let rest = target;
  // 75% is always half plus a quarter; 50-something always starts from half.
  if (rest >= 50 && (rest < 60 || rest === 75 || rand() < 0.5)) {
    use(50, 1);
    rest -= 50;
  }
  // A quarter is half of 50%, so it is a block to build with as well.
  if (rest >= 25 && rest < 50 && (target === 75 || rand() < 0.5)) {
    use(25, 1);
    rest -= 25;
  }
  if (rest >= 10) use(10, Math.floor(rest / 10));
  let left = rest % 10;
  if (left >= 5) {
    use(5, 1);
    left -= 5;
  }
  if (left > 0) use(1, left);

  // Extra benchmark columns nobody needs, so there is always something to leave out.
  const extras = rand() < 0.5 ? ([25, 50, 5, 10, 1] as const) : ([50, 5, 25, 10, 1] as const);
  for (const extra of extras) {
    if (tiles.size >= 5 && !(tiles.size === 5 && rand() >= 0.5)) break;
    if (!tiles.has(extra)) tiles.set(extra, { tile: extra, tiles: 1 });
  }
  if (tiles.size < 5 || tiles.size > 6) return null;
  if (![...tiles.keys()].some((p) => p !== 100 && !recipe.includes(p))) return null;

  const columns = [...tiles.entries()]
    .sort(([a], [b]) => b - a)
    .map(([percent, t]) => ({ percent, value: round((base * percent) / 100), ...t }));

  const blanks: number[] = [];
  if (level === 2) {
    const open = columns.filter((c) => c.percent !== 100);
    const built = open.filter((c) => c.tiles > 1);
    const first = (built.length > 0 ? built : open)[Math.floor(rand() * (built.length || open.length))];
    if (first) blanks.push(first.percent);
    const others = open.filter((c) => c.percent !== first?.percent);
    const second = others[Math.floor(rand() * others.length)];
    if (second && rand() < 0.5) blanks.push(second.percent);
  }
  return { level, base, target, columns, blanks, recipe };
}

export function makePuzzle(level: PuzzleLevel, rand: () => number = Math.random): RatioPuzzle {
  for (let attempt = 0; attempt < 500; attempt++) {
    const base = PUZZLE_BASES[Math.floor(rand() * PUZZLE_BASES.length)] ?? 240;
    const puzzle = puzzleFor(level, base, 11 + Math.floor(rand() * 89), rand);
    if (puzzle) return puzzle;
  }
  const fallback = puzzleFor(level, 240, 41, () => 0.99);
  if (!fallback) throw new Error("No ratio table puzzle could be made.");
  return fallback;
}

/** The first line of every puzzle. */
export function promptText(puzzle: RatioPuzzle): string {
  return `100% = ${puzzle.base}. Build ${puzzle.target}% of ${puzzle.base}.`;
}

/**
 * The column a column was built from: the single block for a stack, 50% for 25%
 * (cut in half) when the table has it, otherwise 100%.
 */
export function sourceOf(puzzle: RatioPuzzle, percent: number): number {
  const column = puzzle.columns.find((c) => c.percent === percent);
  if (column && column.tiles > 1) return column.tile;
  return percent === 25 && puzzle.columns.some((c) => c.percent === 50) ? 50 : 100;
}

/** True when the number typed for a missing column is right. */
export function checkBlank(puzzle: RatioPuzzle, percent: number, text: string): boolean {
  const value = parseValue(cleanInput(text).replace(/\.$/, ""));
  return value !== null && matchesStandard(100, puzzle.base, percent, value);
}

/** What to say about a wrong number in a missing column, without giving the number away. */
export function blankMessage(puzzle: RatioPuzzle, percent: number, text: string): string {
  const source = sourceOf(puzzle, percent);
  const known = puzzle.blanks.includes(source) ? 100 : source;
  const how =
    known < percent
      ? `How many ${known}%s make ${percent}%?`
      : `How many ${percent}%s fit in ${known}%?`;
  return `${text} doesn't work for ${percent}%. Look at the ${known}% column. ${how} Work out what ${percent}% must be and try again.`;
}

export type PuzzleFeedback = {
  kind: "empty" | "percent-off" | "no-answer" | "wrong-value" | "correct";
  message: string;
};

/**
 * Checks the picked columns (a percent appears once per copy) and the typed answer.
 * `noun` is what the student tapped: "blocks" on level 1, "columns" on level 2.
 */
export function checkPuzzle(
  puzzle: RatioPuzzle,
  picks: readonly number[],
  answer: string,
  noun: "blocks" | "columns" = "blocks",
): PuzzleFeedback {
  const { target, base } = puzzle;
  const one = noun === "blocks" ? "block" : "column";
  if (picks.length === 0) {
    return { kind: "empty", message: `Tap the ${noun} that add up to ${target}% first.` };
  }
  const total = sum(picks);
  if (total !== target) {
    const stone = puzzle.columns.find(
      (c) => c.tiles > 1 && picks.includes(c.percent) && picks.includes(c.tile),
    )?.tile;
    const said = `Your selected ${noun} total ${total}%!`;
    if (stone !== undefined && total > target) {
      return {
        kind: "percent-off",
        message: `${said} Check if you accidentally included a stepping-stone ${one} (like ${stone}%) that was only used to build another ${one}.`,
      };
    }
    return {
      kind: "percent-off",
      message:
        total > target
          ? `${said} That is more than ${target}%. Which ${one} can come out?`
          : `${said} That is less than ${target}%. Which ${one} is still missing?`,
    };
  }
  const value = parseValue(cleanInput(answer).replace(/\.$/, ""));
  if (value === null) {
    return {
      kind: "no-answer",
      message: `Your ${noun} make ${target}%. Now type the value of ${target}% in the Combined Target box.`,
    };
  }
  if (!matchesStandard(100, base, target, value)) {
    return {
      kind: "wrong-value",
      message:
        value === target
          ? `${target} is the percent. The Combined Target needs the value: add the values under your green columns.`
          : `Your ${noun} do make ${target}%, but ${value} is not their total. Add the values under your green columns again.`,
    };
  }
  return { kind: "correct", message: `Yes! ${target}% of ${base} is ${value}.` };
}

/** Hints in order, method only: none of them names a column to pick or a value. */
export function puzzleHints(puzzle: RatioPuzzle): string[] {
  const { target } = puzzle;
  return [
    `Which percents in the table add up to ${target}%? Start with the biggest one that fits inside ${target}%.`,
    puzzle.columns.some((c) => c.tiles > 1)
      ? `Some columns were only stepping stones for building another column. Pick a stepping stone only if ${target}% still needs it.`
      : "You can tap a column more than once when you need two of it.",
    `When your columns add up to ${target}%, add the values underneath them to get the value of ${target}%.`,
  ];
}
