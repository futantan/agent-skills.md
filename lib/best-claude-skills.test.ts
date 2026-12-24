import { describe, expect, it, vi } from "vitest";

// The module also holds the page's query; the counting needs no database.
vi.mock("@/db", () => ({ db: {} }));

import {
  countOwners,
  type ListedSkill,
  RANKED_SKILLS,
  rankByOwners,
  TASK_SKILLS,
  TASKS,
} from "./best-claude-skills";

const skill: ListedSkill = {
  name: "web-artifacts-builder",
  formerNames: ["artifacts-builder"],
  repo: "anthropics/skills",
  id: "anthropics/skills/web-artifacts-builder",
  openings: ["Suite of tools", "Older wording"],
  job: "web artifacts",
};

const row = (
  repository: string,
  name = skill.name,
  description = "Suite of tools for artifacts."
) => ({ repository, name, description });

describe("countOwners", () => {
  it("counts an owner once, whatever the letter case or number of copies", () => {
    expect(
      countOwners(skill, [row("Ada/one"), row("ada/two"), row("bob/one")])
    ).toBe(2);
  });

  it("counts copies under a former name or with an older description", () => {
    expect(
      countOwners(skill, [
        row("ada/one", "Artifacts-Builder"),
        row("bob/one", skill.name, "older  wording of the skill"),
      ])
    ).toBe(2);
  });

  it("leaves out another skill that has the same name", () => {
    expect(
      countOwners(skill, [row("ada/one", skill.name, "Something else")])
    ).toBe(0);
  });

  it("leaves out the publisher, forks and an owner's other accounts", () => {
    expect(
      countOwners(skill, [
        row("anthropics/claude-code"),
        row("shafran123/skills"),
        row("openclaw/skills"),
        row("moltbot/skills"),
      ])
    ).toBe(1);
  });
});

it("ranks by owners, then by name, up to the limit", () => {
  const ranked = rankByOwners(
    [
      { name: "b", owners: 2 },
      { name: "a", owners: 2 },
      { name: "c", owners: 9 },
      { name: "d", owners: 1 },
    ],
    3
  );
  expect(ranked.map(({ name }) => name)).toEqual(["c", "a", "b"]);
});

it("knows every skill picked for a task", () => {
  const names = [...RANKED_SKILLS, ...TASK_SKILLS].map(({ name }) => name);
  expect(new Set(names).size).toBe(names.length);
  expect(names).toEqual(
    expect.arrayContaining(
      TASKS.flatMap(({ picks }) => picks.map(({ name }) => name))
    )
  );
});
