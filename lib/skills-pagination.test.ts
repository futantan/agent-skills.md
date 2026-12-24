import { describe, expect, it } from "vitest";

import { buildPaginationItems } from "./skills-pagination";

describe("buildPaginationItems", () => {
  it("links to every page of a list of up to ten pages", () => {
    const all = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    expect(buildPaginationItems(1, 10)).toEqual(all);
    expect(buildPaginationItems(10, 10)).toEqual(all);
    expect(buildPaginationItems(2, 3)).toEqual([1, 2, 3]);
  });

  it("links to five pages around the current one, the first and the last", () => {
    const gap = "ellipsis";
    expect(buildPaginationItems(1, 11)).toEqual([1, 2, 3, 4, 5, gap, 11]);
    expect(buildPaginationItems(20, 45)).toEqual([
      1,
      gap,
      18,
      19,
      20,
      21,
      22,
      gap,
      45,
    ]);
    expect(buildPaginationItems(44, 45)).toEqual([1, gap, 41, 42, 43, 44, 45]);
  });

  it("has no items for a single page", () => {
    expect(buildPaginationItems(1, 1)).toEqual([]);
  });
});
