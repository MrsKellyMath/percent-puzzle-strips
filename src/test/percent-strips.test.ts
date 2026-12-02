import { describe, expect, it } from "vitest";

import { cleanInput, fits, stripPercent, stripValue } from "@/lib/percent-strips";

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
});
