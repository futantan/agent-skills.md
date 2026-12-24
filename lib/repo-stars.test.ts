import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchRepoStars, starBatch } from "./repo-stars";

const QUARTER_HOUR = 15 * 60 * 1000;

describe("starBatch", () => {
  it("reaches every repository within a day of calls every 15 minutes", () => {
    const urls = Array.from({ length: 7_263 }, (_, i) => `url-${i}`);
    // A call never comes at the same second.
    const start = Date.UTC(2026, 11, 24, 13, 0, 7);
    const calls = Array.from({ length: 96 }, (_, i) =>
      starBatch(urls, start + i * QUARTER_HOUR + (i % 5) * 1000)
    );
    expect(new Set(calls.flat()).size).toBe(urls.length);
    expect(Math.max(...calls.map((batch) => batch.length))).toBe(80);
  });

  it("has nothing to do without repositories", () => {
    expect(starBatch([], Date.now())).toEqual([]);
  });
});

describe("fetchRepoStars", () => {
  afterEach(() => vi.unstubAllGlobals());

  const answer = (body: unknown, status = 200) =>
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json(body, { status }))
    );
  const urls = ["https://github.com/a/gone", "https://github.com/b/here"];

  it("leaves out a repository GitHub does not find and keeps the others", async () => {
    answer({
      data: { r0: null, r1: { stargazerCount: 7, forkCount: 2 } },
      errors: [{ type: "NOT_FOUND", path: ["r0"] }],
    });
    expect(await fetchRepoStars(urls, "token")).toEqual([
      { url: "https://github.com/b/here", stars: 7, forks: 2 },
    ]);
  });

  it("fails when GitHub sends no data, such as at the rate limit", async () => {
    answer({ errors: [{ type: "RATE_LIMITED" }] });
    await expect(fetchRepoStars(urls, "token")).rejects.toThrow();
  });
});
