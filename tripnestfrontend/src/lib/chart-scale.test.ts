import { describe, expect, it } from "vitest";
import { chartScale, share } from "./chart-scale";

describe("chartScale", () => {
  it("clean ticks from 0 to at least the largest value", () => {
    expect(chartScale([120, 480, 30])).toEqual({ bottom: 0, top: 600, ticks: [0, 200, 400, 600] });
    expect(chartScale([1830])).toEqual({ bottom: 0, top: 2000, ticks: [0, 500, 1000, 1500, 2000] });
    expect(chartScale([7.5])).toEqual({ bottom: 0, top: 8, ticks: [0, 2, 4, 6, 8] });
  });

  it("a month that lost money goes below 0, and 0 stays a tick", () => {
    const scale = chartScale([120, 480, -150]);
    expect(scale).toEqual({ bottom: -200, top: 600, ticks: [-200, 0, 200, 400, 600] });
    expect(share(0, scale)).toBe(0.25);
  });

  it("only negative values: the top is 0", () => {
    expect(chartScale([-300])).toEqual({ bottom: -300, top: 0, ticks: [-300, -200, -100, 0] });
  });

  it("nothing at all: one tick at 0, no division by zero", () => {
    const scale = chartScale([0, 0]);
    expect(scale).toEqual({ bottom: 0, top: 1, ticks: [0] });
    expect(share(0, scale)).toBe(0);
  });

  it("no float noise in the ticks", () => {
    expect(chartScale([0.3]).ticks).toEqual([0, 0.1, 0.2, 0.3]);
  });
});
