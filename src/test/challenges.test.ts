import { describe, expect, it } from "vitest";

import {
  blocksFor,
  checkAnswer,
  hintsFor,
  makeChallenge,
  type Challenge,
  type Level,
} from "@/lib/challenges";

const cookies: Challenge = {
  level: 2,
  unit: "cookies",
  givenPct: 100,
  givenValue: 50,
  targetPct: 30,
  answer: 15,
};
const noBlocks = { values: {}, standard: null };

describe("challenges", () => {
  it("builds a percent from the fewest benchmark blocks", () => {
    expect(blocksFor(30)).toEqual([10, 10, 10]);
    expect(blocksFor(75)).toEqual([50, 25]);
    expect(blocksFor(35)).toEqual([25, 10]);
    expect(blocksFor(25)).toEqual([25]);
  });

  it("accepts only the right answer: 30% of 50 cookies is 15", () => {
    expect(checkAnswer(cookies, "15", noBlocks)).toBe("correct");
    expect(checkAnswer(cookies, "", noBlocks)).toBe("empty");
    expect(checkAnswer(cookies, "20", noBlocks)).toBe("high");
    expect(checkAnswer(cookies, "5", noBlocks)).toBe("low");
  });

  it("names the common slips", () => {
    expect(checkAnswer(cookies, "30", noBlocks)).toBe("percent");
    expect(checkAnswer(cookies, "50", noBlocks)).toBe("given");
    expect(checkAnswer(cookies, "12", { values: { 100: "40" }, standard: 100 })).toBe("blocks");
    expect(checkAnswer(cookies, "12", { values: { 10: "5" }, standard: 10 })).toBe("low");
  });

  it("gives hints that never contain the answer", () => {
    const hints = hintsFor(cookies);
    expect(hints).toHaveLength(4);
    expect(hints[1]).toContain("three 10% blocks");
    expect(hints.join(" ")).not.toContain("15");
  });

  it("makes challenges whose given and answer agree, with some decimal answers", () => {
    let seed = 7;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    let decimals = 0;
    let wholes = 0;
    for (const level of [1, 2, 3] as Level[]) {
      for (let i = 0; i < 200; i++) {
        const c = makeChallenge(level, random);
        expect(c.answer * c.givenPct).toBeCloseTo(c.givenValue * c.targetPct, 6);
        expect(String(c.answer).length).toBeLessThanOrEqual(6);
        expect(String(c.givenValue).length).toBeLessThanOrEqual(6);
        expect(c.targetPct).not.toBe(c.givenPct);
        if (Number.isInteger(c.answer)) wholes++;
        else decimals++;
      }
    }
    expect(decimals).toBeGreaterThan(0);
    expect(wholes).toBeGreaterThan(0);
  });
});
