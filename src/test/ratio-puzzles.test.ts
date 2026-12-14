import { describe, expect, it } from "vitest";

import {
  PUZZLE_BASES,
  checkBlank,
  checkPuzzle,
  makePuzzle,
  puzzleFor,
  sourceOf,
} from "@/lib/ratio-puzzles";

const example = () => {
  const puzzle = puzzleFor(1, 240, 41, () => 0.99);
  if (!puzzle) throw new Error("no puzzle");
  return puzzle;
};

describe("ratio table puzzles", () => {
  it("gives the needed columns plus stepping-stone distractors for 41% of 240", () => {
    expect(example().columns.map((c) => [c.percent, c.value])).toEqual([
      [100, 240],
      [50, 120],
      [40, 96],
      [10, 24],
      [5, 12],
      [1, 2.4],
    ]);
  });

  it("names the stepping stone when 40% + 10% + 1% is picked", () => {
    const feedback = checkPuzzle(example(), [40, 10, 1], "");
    expect(feedback.kind).toBe("percent-off");
    expect(feedback.message).toBe(
      "Your selected blocks total 51%! Check if you accidentally included a stepping-stone block (like 10%) that was only used to build another block.",
    );
  });

  it("accepts 40% + 1% with 98.4, and any other columns that add up to 41%", () => {
    expect(checkPuzzle(example(), [40, 1], "98.4").kind).toBe("correct");
    expect(checkPuzzle(example(), [10, 10, 10, 10, 1], "98.4").kind).toBe("correct");
    expect(checkPuzzle(example(), [40, 1], "98").kind).toBe("wrong-value");
    expect(checkPuzzle(example(), [40, 1], "").kind).toBe("no-answer");
  });

  it("never gives the value away in feedback", () => {
    for (const picks of [[40, 10, 1], [40], [40, 1]]) {
      expect(checkPuzzle(example(), picks, "7").message).not.toContain("98.4");
    }
  });

  it("makes unlimited puzzles with 5 or 6 columns from the friendly wholes", () => {
    for (let i = 0; i < 300; i++) {
      const puzzle = makePuzzle(i % 2 === 0 ? 1 : 2);
      expect(PUZZLE_BASES).toContain(puzzle.base);
      expect(puzzle.columns.length).toBeGreaterThanOrEqual(5);
      expect(puzzle.columns.length).toBeLessThanOrEqual(6);
      expect(puzzle.recipe.reduce((a, b) => a + b, 0)).toBe(puzzle.target);
      const percents = puzzle.columns.map((c) => c.percent);
      expect(puzzle.recipe.every((p) => percents.includes(p))).toBe(true);
      // There is always a column to leave out besides 100%.
      expect(percents.some((p) => p !== 100 && !puzzle.recipe.includes(p))).toBe(true);
    }
  });

  it("builds 75% from the 50% and 25% blocks, with 25% found by halving 50%", () => {
    for (const r of [0, 0.3, 0.7, 0.99]) {
      const puzzle = puzzleFor(1, 240, 75, () => r);
      expect(puzzle?.recipe).toEqual([50, 25]);
      expect(puzzle?.columns.find((c) => c.percent === 25)?.value).toBe(60);
      if (puzzle) expect(sourceOf(puzzle, 25)).toBe(50);
    }
  });

  it("uses 25% as a building block in other puzzles too", () => {
    expect(puzzleFor(1, 200, 35, () => 0.2)?.recipe).toEqual([25, 10]);
    expect(puzzleFor(1, 200, 76, () => 0.2)?.recipe).toEqual([50, 25, 1]);
    let withQuarter = 0;
    for (let i = 0; i < 300; i++) {
      if (makePuzzle(1).columns.some((c) => c.percent === 25)) withQuarter++;
    }
    expect(withQuarter).toBeGreaterThan(60);
  });

  it("level 2 hides 1 or 2 values, never the 100% column, and checks what is typed", () => {
    for (let i = 0; i < 200; i++) {
      const puzzle = makePuzzle(2);
      expect(puzzle.blanks.length).toBeGreaterThanOrEqual(1);
      expect(puzzle.blanks.length).toBeLessThanOrEqual(2);
      expect(puzzle.blanks).not.toContain(100);
    }
    expect(makePuzzle(1).blanks).toEqual([]);
    expect(checkBlank(example(), 40, "96")).toBe(true);
    expect(checkBlank(example(), 40, "24")).toBe(false);
  });
});
