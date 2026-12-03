import { describe, expect, it } from "vitest";

import {
  BENCHMARKS,
  applyValue,
  cleanInput,
  conflictWith,
  fits,
  splitPlan,
  stackFacts,
  stripPercent,
  stripValue,
} from "@/lib/percent-strips";

describe("percent strips", () => {
  it("three 10% blocks worth 5 each make 30% and 15", () => {
    const values = { 100: "50", 10: "5" } as const;
    expect(stripPercent([10, 10, 10])).toBe(30);
    expect(stripValue([10, 10, 10], values)).toBe(15);
  });

  it("has no total until every block on the strip has a value", () => {
    expect(stripValue([10, 1], { 10: "5" })).toBeNull();
    expect(stripValue([], { 10: "5" })).toBeNull();
  });

  it("adds decimal values without rounding noise", () => {
    expect(stripValue([10, 1, 1], { 10: "0.8", 1: "0.08" })).toBe(0.96);
  });

  it("does not let a strip go past 100%", () => {
    expect(fits([50, 25], 25)).toBe(true);
    expect(fits([50, 25, 10, 10], 10)).toBe(false);
  });

  it("only keeps numbers typed on a block", () => {
    expect(cleanInput("12a.5.3")).toBe("12.53");
    expect(cleanInput("0,5")).toBe("0.5");
  });

  it("makes the first number typed the standard and rejects values that do not match it", () => {
    const first = applyValue({ values: {}, standard: null }, 10, "7");
    expect(first).toEqual({ values: { 10: "7" }, standard: 10, rejected: false });

    const wrong = applyValue(first, 100, "60");
    expect(wrong.rejected).toBe(true);
    expect(wrong.values).toEqual({ 10: "7" });

    const right = applyValue(first, 100, "70");
    expect(right.rejected).toBe(false);
    expect(right.values).toEqual({ 10: "7", 100: "70" });
    expect(applyValue(right, 1, "0.7").rejected).toBe(false);
    expect(applyValue(right, 25, "17").rejected).toBe(true);
  });

  it("retyping the standard keeps only the values that still match", () => {
    const state = { values: { 10: "7", 100: "70", 50: "35" }, standard: 10 } as const;
    expect(applyValue(state, 10, "8")).toEqual({
      values: { 10: "8" },
      standard: 10,
      rejected: false,
    });
    expect(applyValue(state, 10, "")).toEqual({ values: {}, standard: null, rejected: false });
  });

  it("has a 5% block that follows the same rules", () => {
    expect(BENCHMARKS).toContain(5);
    const tens = applyValue({ values: {}, standard: null }, 10, "7");
    expect(applyValue(tens, 5, "3.5").rejected).toBe(false);
    expect(applyValue(tens, 5, "3").rejected).toBe(true);
  });

  it("four 10% blocks labelled 28 bananas split into four equal groups of 7", () => {
    const stack = { blocks: [10, 10, 10, 10], label: "28" } as const;
    const facts = stackFacts([stack]);
    expect(facts).toEqual([{ percent: 40, value: 28 }]);
    expect(splitPlan(stack.blocks)).toEqual({ kind: "equal", size: 10, count: 4 });

    const empty = { values: {}, standard: null };
    expect(applyValue(empty, 10, "6", facts).rejected).toBe(true);
    const right = applyValue(empty, 10, "7", facts);
    expect(right).toEqual({ values: { 10: "7" }, standard: 10, rejected: false });
    expect(stripValue(stack.blocks, right.values)).toBe(28);
  });

  it("a stack of different block sizes cannot be split into equal groups", () => {
    expect(splitPlan([25, 10, 5])).toEqual({ kind: "mixed" });
    expect(splitPlan([])).toBeNull();
  });

  it("refuses a stack label that does not match what is already known", () => {
    const state = { values: { 10: "7" }, standard: 10 } as const;
    expect(conflictWith(state, [], 40, 30)).toEqual({ percent: 10, value: 7 });
    expect(conflictWith(state, [], 40, 28)).toBeNull();
    const none = { values: {}, standard: null };
    expect(conflictWith(none, [{ percent: 40, value: 28 }], 20, 15)).toEqual({
      percent: 40,
      value: 28,
    });
    expect(conflictWith(none, [], 40, 28)).toBeNull();
  });
});
