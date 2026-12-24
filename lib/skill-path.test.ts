import { describe, expect, it } from "vitest";

import {
  findSkillFileBySlug,
  isPathInsideSkillFolder,
  resolveSkillFilePath,
  resolveSkillPrefixFromTree,
} from "./skill-path";

const tree = (...paths: string[]) =>
  paths.map((path) => ({ path, type: "blob" as const, sha: "0" }));

describe("resolveSkillFilePath", () => {
  it("prefers the repo's configured skills path", () => {
    const entries = tree("skills/jira/SKILL.md", "other/jira/SKILL.md");

    expect(
      resolveSkillFilePath({ entries, basePath: "skills", skillName: "jira" })
    ).toBe("skills/jira/SKILL.md");
  });

  it("finds a skill nested anywhere in the tree", () => {
    const entries = tree("cli-tool/components/skills/jira/SKILL.md");

    expect(
      resolveSkillFilePath({ entries, basePath: "", skillName: "jira" })
    ).toBe("cli-tool/components/skills/jira/SKILL.md");
  });

  it("uses the part after the last colon for namespaced names", () => {
    const entries = tree(".claude/skills/gh-stack/SKILL.md");

    expect(
      resolveSkillFilePath({ entries, basePath: "", skillName: "n8n:gh-stack" })
    ).toBe(".claude/skills/gh-stack/SKILL.md");
  });

  it("returns null rather than guessing a file that does not exist", () => {
    const entries = tree(
      "skills/other/SKILL.md",
      "skills/jira/nested/SKILL.md"
    );

    expect(
      resolveSkillFilePath({ entries, basePath: "skills", skillName: "jira" })
    ).toBeNull();
  });
});

describe("findSkillFileBySlug", () => {
  it("matches a display name to its folder", () => {
    expect(
      findSkillFileBySlug(
        tree("skills/figma-developer/SKILL.md", "skills/other/SKILL.md"),
        "Figma Developer"
      )
    ).toBe("skills/figma-developer/SKILL.md");
  });

  it("returns the only SKILL.md of a single-skill repo", () => {
    expect(findSkillFileBySlug(tree("SKILL.md"), "Anything")).toBe("SKILL.md");
  });

  it("returns null when the match is missing or ambiguous", () => {
    const entries = tree(
      "a/figma-developer/SKILL.md",
      "b/figma-developer/SKILL.md"
    );

    expect(findSkillFileBySlug(entries, "Figma Developer")).toBeNull();
    expect(findSkillFileBySlug(entries, "Other")).toBeNull();
  });
});

describe("resolveSkillPrefixFromTree", () => {
  it("resolves a root-level SKILL.md against the repository root", () => {
    const entries = tree("SKILL.md", "README.md", "docs/guide.md");

    expect(
      resolveSkillPrefixFromTree({
        entries,
        basePath: "",
        skillDir: "using-lwc",
        bodyPath: "SKILL.md",
      })
    ).toBe("");
  });

  it("falls back to the tree when a stored bodyPath no longer exists", () => {
    const entries = tree("skills/jira/SKILL.md");

    expect(
      resolveSkillPrefixFromTree({
        entries,
        basePath: "skills",
        skillDir: "jira",
        bodyPath: "old/SKILL.md",
      })
    ).toBe("skills/jira");
  });
});

describe("isPathInsideSkillFolder", () => {
  it("accepts repository-root paths for a root-level skill", () => {
    expect(isPathInsideSkillFolder("SKILL.md", "")).toBe(true);
    expect(isPathInsideSkillFolder("docs/guide.md", "")).toBe(true);
  });

  it("requires nested skill paths to stay under their folder", () => {
    expect(isPathInsideSkillFolder("skills/jira/SKILL.md", "skills/jira")).toBe(
      true
    );
    expect(
      isPathInsideSkillFolder("skills/jira-extra/SKILL.md", "skills/jira")
    ).toBe(false);
  });
});
