import { describe, expect, it } from "vitest";

import { chartPlaces, placeDigits, placeName, shiftHelp } from "@/lib/place-value";

const places = (value: number, shift: number) =>
  placeDigits(value, shift).digits.map((d) => `${d.digit}@${placeName(d.place)}`);

describe("place value help", () => {
  it("finds 10% by dividing 100% by 10", () => {
    expect(shiftHelp(10, [{ percent: 100, value: 50 }])).toEqual({
      fromPct: 100,
      fromValue: 50,
      toPct: 10,
      places: 1,
    });
  });

  it("finds 1% by dividing 100% by 100, or 10% by 10 when 100% is not known", () => {
    expect(shiftHelp(1, [{ percent: 100, value: 50 }])?.places).toBe(2);
    expect(shiftHelp(1, [{ percent: 10, value: 7 }])).toEqual({
      fromPct: 10,
      fromValue: 7,
      toPct: 1,
      places: 1,
    });
  });

  it("is only offered for 10% and 1% blocks, and only when there is a number to divide", () => {
    expect(shiftHelp(25, [{ percent: 100, value: 50 }])).toBeNull();
    expect(shiftHelp(10, [{ percent: 50, value: 25 }])).toBeNull();
    expect(shiftHelp(10, [])).toBeNull();
  });

  it("dividing by 10 moves every digit one place to the right", () => {
    expect(places(50, 0)).toEqual(["5@Tens", "0@Ones"]);
    expect(places(50, 1)).toEqual(["5@Ones", "0@Tenths"]);
    expect(places(4.5, 1)).toEqual(["4@Tenths", "5@Hundredths"]);
  });

  it("dividing by 100 moves every digit two places and fills the empty places with zeros", () => {
    const { digits, zeros } = placeDigits(8, 2);
    expect(digits.map((d) => d.place)).toEqual([-2]);
    expect(zeros).toEqual([0, -1]);
    expect(placeDigits(250, 2).zeros).toEqual([]);
  });

  it("the chart has a column for every place the digits pass through", () => {
    expect(chartPlaces(50, 2)).toEqual([2, 1, 0, -1, -2]);
    expect(chartPlaces(4.5, 2)).toEqual([2, 1, 0, -1, -2, -3]);
    expect(chartPlaces(1200, 1)).toEqual([3, 2, 1, 0, -1, -2]);
  });
});
