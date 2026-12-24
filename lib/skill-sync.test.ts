import { describe, expect, it } from "vitest";

import { skillsToRemove } from "./skill-sync";

const ids = (count: number, prefix = "o/r/skill") =>
  Array.from({ length: count }, (_, i) => `${prefix}-${i + 1}`);

describe("skillsToRemove", () => {
  it("removes the stored skills a sync no longer finds", () => {
    const stored = ids(10);

    expect(skillsToRemove(stored, [...stored.slice(0, 8), "o/r/new"])).toEqual({
      remove: ["o/r/skill-9", "o/r/skill-10"],
      kept: [],
    });
    expect(skillsToRemove(stored, stored)).toEqual({ remove: [], kept: [] });
  });

  it("keeps everything when most of a repository goes missing at once", () => {
    // anthropics/skills: 19 skills moved into skills/, the sync at the root
    // found only the template.
    const stored = ids(19);

    expect(skillsToRemove(stored, ["o/r/template-skill"])).toEqual({
      remove: [],
      kept: stored,
    });
  });

  it("believes a loss of exactly half, and of more than half below five", () => {
    const ten = ids(10);
    expect(skillsToRemove(ten, ten.slice(0, 5)).remove).toEqual(ten.slice(5));
    expect(skillsToRemove(ten, ten.slice(0, 4)).kept).toEqual(ten.slice(4));

    // A small repository that renames its skills.
    const four = ids(4);
    expect(skillsToRemove(four, ["o/r/renamed"]).remove).toEqual(four);
    expect(skillsToRemove(ids(5), []).kept).toEqual(ids(5));
  });
});
