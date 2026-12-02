import { describe, expect, it } from "vitest";
import { pageList, paginate } from "./paginate";

describe("paginate", () => {
  const items = Array.from({ length: 25 }, (_, i) => i + 1);

  it("cuts the list into pages", () => {
    expect(paginate(items, "2", 10)).toMatchObject({ items: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20], page: 2, pageCount: 3, total: 25 });
  });

  it("falls back to page 1 for bad values and to the last page when too high", () => {
    expect(paginate(items, "abc", 10).page).toBe(1);
    expect(paginate(items, "-4", 10).page).toBe(1);
    expect(paginate(items, "99", 10)).toMatchObject({ page: 3, items: [21, 22, 23, 24, 25] });
  });

  it("has one page for an empty list", () => {
    expect(paginate([], undefined, 10)).toMatchObject({ items: [], page: 1, pageCount: 1 });
  });
});

describe("pageList", () => {
  it("shows first, last, the current page and its neighbours", () => {
    expect(pageList(6, 12)).toEqual([1, "gap", 5, 6, 7, "gap", 12]);
  });

  it("shows a single skipped page instead of a gap", () => {
    expect(pageList(3, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(pageList(1, 4)).toEqual([1, 2, 3, 4]);
    expect(pageList(1, 6)).toEqual([1, 2, "gap", 6]);
  });

  it("lists every page when there are few", () => {
    expect(pageList(2, 3)).toEqual([1, 2, 3]);
    expect(pageList(1, 1)).toEqual([1]);
  });
});
