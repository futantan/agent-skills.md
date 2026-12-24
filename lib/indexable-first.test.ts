import { describe, expect, it } from "vitest";

import { byIndexableSkills, indexableFirstWindow } from "./indexable-first";

describe("byIndexableSkills", () => {
  it("puts hubs with more indexable skills first, then larger ones", () => {
    const hubs = [
      { name: "large", count: 900, indexableCount: 0 },
      { name: "b", count: 10, indexableCount: 3 },
      { name: "a", count: 10, indexableCount: 3 },
      { name: "small", count: 4, indexableCount: 4 },
      { name: "medium", count: 40, indexableCount: 0 },
    ];
    expect(hubs.sort(byIndexableSkills).map(({ name }) => name)).toEqual([
      "small",
      "a",
      "b",
      "large",
      "medium",
    ]);
  });
});

describe("indexableFirstWindow", () => {
  const windowOf = (page: number, indexableCount: number) =>
    indexableFirstWindow({ page, pageSize: 50, indexableCount });

  it("fills a page from the indexable skills while they last", () => {
    expect(windowOf(2, 120)).toEqual({
      indexable: { offset: 50, limit: 50 },
      rest: { offset: 0, limit: 0 },
    });
  });

  it("fills up the page the indexable skills end on with the rest", () => {
    expect(windowOf(3, 120)).toEqual({
      indexable: { offset: 100, limit: 20 },
      rest: { offset: 0, limit: 30 },
    });
  });

  it("continues in the rest where the page before stopped", () => {
    expect(windowOf(4, 120)).toEqual({
      indexable: { offset: 150, limit: 0 },
      rest: { offset: 30, limit: 50 },
    });
  });

  it("reads only the rest when nothing is indexable", () => {
    expect(windowOf(2, 0)).toEqual({
      indexable: { offset: 50, limit: 0 },
      rest: { offset: 50, limit: 50 },
    });
  });

  it("covers every skill once across the pages", () => {
    const indexableCount = 7;
    const total = 23;
    const seen = [1, 2, 3, 4, 5].flatMap((page) => {
      const { indexable, rest } = indexableFirstWindow({
        page,
        pageSize: 5,
        indexableCount,
      });
      const slice = (from: number, count: number, w: typeof indexable) =>
        Array.from({ length: count }, (_, i) => from + i).slice(
          w.offset,
          w.offset + w.limit
        );
      return [
        ...slice(0, indexableCount, indexable),
        ...slice(indexableCount, total - indexableCount, rest),
      ];
    });
    expect(seen).toEqual(Array.from({ length: total }, (_, i) => i));
  });
});
