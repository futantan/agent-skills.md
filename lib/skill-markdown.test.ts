import { describe, expect, it } from "vitest";

import { skillMarkdown } from "./skill-markdown";

const skill = {
  id: "o/r/Agent Browser",
  repoId: "o/r",
  name: "Agent Browser",
  description: "Drives a browser.\nUse for web tasks.",
  tags: [],
  body: "---\r\nname: Agent Browser\r\ndescription: x\r\n---\r\n\r\n# Browser\r\n\r\nOpen a page.\r\n",
  bodyPath: "skills/agent-browser/SKILL.md",
  goneAt: null,
  repoStars: 44608,
  repoLicense: "MIT",
};

describe("skillMarkdown", () => {
  it("puts the facts first and SKILL.md, without frontmatter, after them", () => {
    expect(skillMarkdown(skill)).toBe(
      [
        "# Agent Browser",
        "",
        "> Drives a browser. Use for web tasks.",
        "",
        "- Repository: [o/r](https://github.com/o/r/tree/HEAD/skills/agent-browser) (★ 44,608, MIT)",
        '- Install: `npx skills add o/r --skill "Agent Browser"`',
        "- Files: relative paths below start from https://raw.githubusercontent.com/o/r/HEAD/skills/agent-browser/",
        "- Page: https://agent-skills.md/skills/o/r/Agent%20Browser",
        "",
        "---",
        "",
        "# Browser",
        "",
        "Open a page.",
        "",
      ].join("\n")
    );
  });

  it("gives a removed skill a notice and the repository, not a command", () => {
    const markdown = skillMarkdown({
      ...skill,
      goneAt: new Date("2026-12-24T10:54:49Z"),
    });
    expect(markdown).toContain(
      "- Repository: [o/r](https://github.com/o/r) (★ 44,608, MIT)\n- Removed: no longer in the repository (checked 2026-12-24); what follows is the copy stored before\n"
    );
    expect(markdown).not.toContain("npx skills add");
    expect(markdown).not.toContain("- Files:");
    expect(markdown).toContain("Open a page.");
  });

  it("promises no stored copy of a removed skill whose file was never stored", () => {
    const markdown = skillMarkdown({
      ...skill,
      body: null,
      goneAt: new Date("2026-12-24T10:54:49Z"),
    });
    expect(markdown).toContain(
      "- Removed: no longer in the repository (checked 2026-12-24)\n"
    );
    expect(markdown).not.toContain("copy stored before");
  });

  it("lists tags and leaves out a license GitHub could not name", () => {
    const markdown = skillMarkdown({
      ...skill,
      tags: ["browser", "testing"],
      repoLicense: "NOASSERTION",
    });
    expect(markdown).toContain("- Tags: browser, testing\n");
    expect(markdown).toContain("(★ 44,608)\n");
  });

  it("names the first eight other repositories and counts the rest", () => {
    const repo = (n: number) => ({
      url: `https://github.com/owner/repo-${n}`,
      stars: 10_000 - n,
    });
    const one = skillMarkdown(skill, [repo(1)]);
    const ten = skillMarkdown(
      skill,
      Array.from({ length: 10 }, (_, i) => repo(i + 1))
    );

    expect(one).toContain(
      "- Also in 1 other repository: [owner/repo-1](https://github.com/owner/repo-1) (★ 9,999)\n"
    );
    expect(ten).toContain("- Also in 10 other repositories: [owner/repo-1]");
    expect(ten).toContain(
      "[owner/repo-8](https://github.com/owner/repo-8) (★ 9,992), and 2 more\n"
    );
    expect(ten).not.toContain("owner/repo-9");
  });

  it("ends after the facts when no SKILL.md was stored", () => {
    const markdown = skillMarkdown({ ...skill, body: null, bodyPath: null });
    expect(markdown).not.toContain("---");
    expect(markdown.endsWith("Agent%20Browser\n")).toBe(true);
  });
});
