import { describe, expect, it } from "vitest";

import {
  monthLabel,
  NO_LICENSE,
  OTHER_LICENSES,
  percent,
  percentile,
  summarizeRepositories,
  UNRECOGNIZED_LICENSE,
  withRunningTotal,
} from "./stats";

const repo = (
  id: string,
  skillCount: number,
  stars = 0,
  license: string | null = null
) => ({ id, url: `https://github.com/${id}`, skillCount, stars, license });

describe("percent", () => {
  it("keeps one decimal", () => {
    expect(percent(11728, 83867)).toBe("14.0%");
    expect(percent(1, 3)).toBe("33.3%");
    expect(percent(0, 10)).toBe("0.0%");
    expect(percent(10, 10)).toBe("100.0%");
  });

  it("does not round a small share to nothing or a large one to all", () => {
    expect(percent(1, 10000)).toBe("under 0.1%");
    expect(percent(9999, 10000)).toBe("over 99.9%");
  });

  it("has no share of nothing", () => {
    expect(percent(0, 0)).toBe("0%");
  });
});

describe("percentile", () => {
  it("is the smallest value with that share at or below it", () => {
    expect(percentile([1, 1, 3, 9], 0.5)).toBe(1);
    expect(percentile([1, 2, 3, 9, 20], 0.5)).toBe(3);
    expect(percentile([1, 2, 3, 9, 20], 0.9)).toBe(20);
    expect(percentile([], 0.5)).toBe(0);
  });
});

describe("summarizeRepositories", () => {
  const rows = [
    repo("a/one", 1, 0),
    repo("b/five", 5, 9, "MIT"),
    repo("c/six", 6, 10, "MIT"),
    repo("d/hundred", 100, 999, "NOASSERTION"),
    repo("e/big", 501, 10000, "Apache-2.0"),
  ];
  const summary = summarizeRepositories(rows);

  it("totals repositories and skills", () => {
    expect(summary.repositories).toBe(5);
    expect(summary.skills).toBe(613);
    expect(summary.medianSkills).toBe(6);
  });

  it("puts each repository in one size range and one star range", () => {
    expect(summary.sizeBuckets.map((bucket) => bucket.repositories)).toEqual([
      1, 1, 1, 1, 0, 1,
    ]);
    expect(summary.starBuckets.map((bucket) => bucket.repositories)).toEqual([
      1, 1, 1, 1, 0, 1,
    ]);
    expect(summary.starBuckets.map((bucket) => bucket.skills)).toEqual([
      1, 5, 6, 100, 0, 501,
    ]);
  });

  it("ranks the largest and the most starred", () => {
    expect(summary.largest.map(({ id }) => id)).toEqual([
      "e/big",
      "d/hundred",
      "c/six",
      "b/five",
      "a/one",
    ]);
    expect(summary.largestSkills).toBe(613);
    expect(summary.mostStarred[0].id).toBe("e/big");
  });

  it("names a missing and an unrecognized license", () => {
    expect(summary.licenses).toEqual([
      { label: "MIT", repositories: 2, skills: 11 },
      { label: UNRECOGNIZED_LICENSE, repositories: 1, skills: 100 },
      { label: "Apache-2.0", repositories: 1, skills: 501 },
      { label: NO_LICENSE, repositories: 1, skills: 1 },
    ]);
  });

  it("sums the licenses beyond the ones shown", () => {
    const many = ["A", "B", "C", "D", "E", "F", "G", "H"].map(
      (license, index) => repo(`o/${license}`, index + 1, 0, license)
    );
    const { licenses } = summarizeRepositories(many);

    expect(licenses).toHaveLength(7);
    expect(licenses.at(-1)).toEqual({
      label: OTHER_LICENSES,
      repositories: 2,
      skills: 15,
    });
  });
});

describe("withRunningTotal", () => {
  it("adds up the months before", () => {
    expect(
      withRunningTotal([
        { month: "2026-01", skills: 4 },
        { month: "2026-02", skills: 6 },
      ])
    ).toEqual([
      { month: "2026-01", skills: 4, total: 4 },
      { month: "2026-02", skills: 6, total: 10 },
    ]);
  });
});

describe("monthLabel", () => {
  it("names the month", () => {
    expect(monthLabel("2026-03")).toBe("Mar 2026");
  });
});
