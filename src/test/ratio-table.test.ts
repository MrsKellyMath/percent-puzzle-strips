import { describe, expect, it } from "vitest";

import { buildRatioTable, orderColumns, stepBetween } from "@/lib/ratio-table";

describe("ratio table", () => {
  it("shows typed blocks and stacks as columns, and highlights only the ones a strip joins", () => {
    const table = buildRatioTable(
      { 100: "240", 10: "24", 1: "2.4" },
      100,
      [{ blocks: [10, 10, 10, 10, 1], label: "" }],
      [100, 10, 40, 1],
    );
    expect(table.columns.map((c) => [c.percent, c.value, c.used])).toEqual([
      [100, 240, false],
      [10, 24, false],
      [40, 96, true],
      [1, 2.4, true],
    ]);
    expect(table.targets).toEqual([
      { strip: 1, percent: 41, value: 98.4, computed: true, parts: [40, 1] },
    ]);
  });

  it("draws each column from the column it was built from", () => {
    const table = buildRatioTable(
      { 100: "240", 10: "24", 1: "2.4" },
      100,
      [{ blocks: [10, 10, 10, 10, 1], label: "" }],
      [100, 10, 40, 1],
    );
    expect(table.columns.map((c) => c.from)).toEqual([
      null,
      { percent: 100, op: "÷10" },
      { percent: 10, op: "×4" },
      { percent: 10, op: "÷10" },
    ]);
  });

  it("has no combined target when a strip holds one kind of block", () => {
    const table = buildRatioTable({ 100: "50", 10: "5" }, 100, [
      { blocks: [10, 10, 10], label: "" },
    ]);
    expect(table.targets).toEqual([]);
    expect(table.columns.find((c) => c.percent === 30)).toMatchObject({ value: 15, used: true });
  });

  it("starts from a labelled stack: 40% is 28, so the 10% block comes from it", () => {
    const table = buildRatioTable(
      { 10: "7" },
      10,
      [{ blocks: [10, 10, 10, 10], label: "28" }],
      [40, 10],
    );
    expect(table.columns).toEqual([
      { percent: 40, value: 28, computed: false, used: true, from: null },
      { percent: 10, value: 7, computed: false, used: false, from: { percent: 40, op: "÷4" } },
    ]);
  });

  it("leaves a value blank until the blocks on the strip have one", () => {
    const table = buildRatioTable({ 100: "240" }, 100, [{ blocks: [10, 10, 1], label: "" }]);
    expect(table.columns.find((c) => c.percent === 20)?.value).toBeNull();
    expect(table.targets[0]?.value).toBeNull();
  });

  it("keeps columns in the order they appeared and names whole-number steps", () => {
    expect(orderColumns([100, 10, 40], [1, 10, 100])).toEqual([100, 10, 1]);
    expect(stepBetween(100, 25)).toBe("÷4");
    expect(stepBetween(5, 10)).toBe("×2");
    expect(stepBetween(25, 10)).toBeNull();
  });
});
