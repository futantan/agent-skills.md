import { describe, expect, it } from "vitest";

import { timedCache } from "./timed-cache";

function setup(maxWeight = 10) {
  const clock = { now: 0 };
  const loads: string[] = [];
  const get = timedCache<string[]>({
    ttlMs: 60,
    errorTtlMs: 5,
    maxWeight,
    weigh: (value) => value.length,
    now: () => clock.now,
  });
  const load = (key: string, value: string[]) =>
    get(key, async () => {
      loads.push(key);
      return value;
    });
  return { clock, loads, get, load };
}

describe("timedCache", () => {
  it("loads a key once until it expires", async () => {
    const { clock, loads, load } = setup();

    expect(await load("a", ["first"])).toEqual(["first"]);
    clock.now = 59;
    expect(await load("a", ["second"])).toEqual(["first"]);
    clock.now = 60;
    expect(await load("a", ["third"])).toEqual(["third"]);

    expect(loads).toEqual(["a", "a"]);
  });

  it("shares one load between callers that ask at the same time", async () => {
    const { loads, load } = setup();

    const [first, second] = await Promise.all([
      load("a", ["x"]),
      load("a", ["y"]),
    ]);

    expect(first).toBe(second);
    expect(loads).toEqual(["a"]);
  });

  it("keeps keys apart", async () => {
    const { load } = setup();

    await load("a", ["a"]);

    expect(await load("b", ["b"])).toEqual(["b"]);
  });

  it("remembers a failure for the shorter time only", async () => {
    const { clock, get } = setup();
    let attempts = 0;
    const failing = () =>
      get("a", async () => {
        attempts += 1;
        throw new Error(`attempt ${attempts}`);
      });

    await expect(failing()).rejects.toThrow("attempt 1");
    clock.now = 4;
    await expect(failing()).rejects.toThrow("attempt 1");
    clock.now = 5;
    await expect(failing()).rejects.toThrow("attempt 2");
  });

  it("forgets only the keys it is asked to, and their weight", async () => {
    const { loads, get, load } = setup(4);

    await load("a\n1", ["1", "2"]);
    await load("a\n2", ["1", "2"]);
    get.forget((key) => key.startsWith("a\n"));
    // Room for both again: the forgotten weight no longer counts.
    await load("b", ["1", "2"]);
    await load("a\n1", ["again"]);
    await load("b", ["again"]);

    expect(loads).toEqual(["a\n1", "a\n2", "b", "a\n1"]);
  });

  it("does not keep a load that was forgotten while it ran", async () => {
    const { loads, get, load } = setup();
    let finish: (value: string[]) => void = () => {};
    const slow = get(
      "a",
      () =>
        new Promise<string[]>((resolve) => {
          finish = resolve;
        })
    );

    get.forget(() => true);
    finish(["stale"]);

    expect(await slow).toEqual(["stale"]);
    expect(await load("a", ["fresh"])).toEqual(["fresh"]);
    expect(loads).toEqual(["a"]);
  });

  it("drops the values loaded longest ago once over the weight limit", async () => {
    const { loads, load } = setup(5);

    await load("a", ["1", "2", "3"]);
    await load("b", ["1", "2"]);
    // 3 + 2 + 2 is over 5: "a" goes, "b" and "c" stay.
    await load("c", ["1", "2"]);
    await load("b", ["again"]);
    await load("c", ["again"]);
    await load("a", ["again"]);

    expect(loads).toEqual(["a", "b", "c", "a"]);
  });

  it("does not keep a value heavier than the limit", async () => {
    const { loads, load } = setup(2);

    await load("a", ["1", "2", "3"]);
    await load("a", ["1", "2", "3"]);

    expect(loads).toEqual(["a", "a"]);
  });
});
