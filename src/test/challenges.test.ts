import { describe, expect, it } from "vitest";

import {
  blocksFor,
  checkAnswer,
  givenStack,
  hintsFor,
  makeChallenge,
  percentBlocks,
  questionText,
  type Challenge,
  type Level,
} from "@/lib/challenges";

const cookies: Challenge = {
  level: 2,
  unit: "cookies",
  givenPct: 100,
  givenValue: 50,
  kind: "amount",
  targetPct: 30,
  targetValue: 15,
  answer: 15,
};
// "40% is 36": four 10% blocks, each worth 9.
const stack: Challenge = {
  level: 3,
  unit: "cookies",
  kind: "amount",
  givenPct: 40,
  givenValue: 36,
  targetPct: 100,
  targetValue: 90,
  answer: 90,
};
// "What percent of 36 is 27?"
const findPercent: Challenge = {
  level: 4,
  unit: "cookies",
  kind: "percent",
  givenPct: 100,
  givenValue: 36,
  targetPct: 75,
  targetValue: 27,
  answer: 75,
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
    for (const level of [1, 2, 3, 4] as Level[]) {
      for (let i = 0; i < 200; i++) {
        const c = makeChallenge(level, random);
        expect(c.targetValue * c.givenPct).toBeCloseTo(c.givenValue * c.targetPct, 6);
        expect(c.answer).toBe(c.kind === "percent" ? c.targetPct : c.targetValue);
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

  it("starts some level 3 challenges from a stack whose blocks are whole numbers", () => {
    expect(givenStack(40)).toEqual({ size: 10, count: 4 });
    expect(givenStack(75)).toEqual({ size: 25, count: 3 });
    expect(givenStack(15)).toEqual({ size: 5, count: 3 });
    expect(givenStack(10)).toBeNull();

    let seed = 11;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    let stacks = 0;
    let singles = 0;
    for (let i = 0; i < 300; i++) {
      const c = makeChallenge(3, random);
      const given = givenStack(c.givenPct);
      if (!given) {
        singles++;
        continue;
      }
      stacks++;
      expect(Number.isInteger(c.givenValue / given.count)).toBe(true);
      expect(c.targetPct).not.toBe(given.size);
    }
    expect(stacks).toBeGreaterThan(50);
    expect(singles).toBeGreaterThan(50);
  });

  it("hints for a stack say to label it and split it, never the block value or the answer", () => {
    const hints = hintsFor(stack);
    expect(hints[0]).toContain("four 10% blocks");
    expect(hints[0]).toContain("type 36 on the stack's label");
    expect(hints[1]).toContain("Split 36 into 4 equal groups");
    expect(hints.join(" ")).not.toContain("90");
    expect(hints.join(" ")).not.toMatch(/\b9\b/);
  });

  it("asks what percent of 36 is 27 and accepts only 75", () => {
    expect(questionText(findPercent)).toBe(
      "There are 36 cookies in all. What percent of the cookies is 27 cookies?",
    );
    expect(checkAnswer(findPercent, "75", noBlocks)).toBe("correct");
    expect(checkAnswer(findPercent, "27", noBlocks)).toBe("amount");
    expect(checkAnswer(findPercent, "36", noBlocks)).toBe("amount");
    expect(checkAnswer(findPercent, "80", noBlocks)).toBe("high");
    expect(checkAnswer(findPercent, "50", noBlocks)).toBe("low");
    expect(hintsFor(findPercent).join(" ")).not.toContain("75");
  });

  it("find-the-percent challenges only need blocks worth whole numbers", () => {
    expect(percentBlocks(75)).toEqual([50, 25]);
    expect(percentBlocks(15)).toEqual([10, 5]);
    let seed = 3;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < 300; i++) {
      const c = makeChallenge(4, random);
      expect(c.kind).toBe("percent");
      expect(Number.isInteger(c.targetValue)).toBe(true);
      for (const size of percentBlocks(c.targetPct)) {
        expect(Number.isInteger((c.givenValue * size) / 100)).toBe(true);
      }
    }
  });
});
