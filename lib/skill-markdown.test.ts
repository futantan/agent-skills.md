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

  it("lists tags and leaves out a license GitHub could not name", () => {
    const markdown = skillMarkdown({
      ...skill,
      tags: ["browser", "testing"],
      repoLicense: "NOASSERTION",
    });
    expect(markdown).toContain("- Tags: browser, testing\n");
    expect(markdown).toContain("(★ 44,608)\n");
  });

  it("ends after the facts when no SKILL.md was stored", () => {
    const markdown = skillMarkdown({ ...skill, body: null, bodyPath: null });
    expect(markdown).not.toContain("---");
    expect(markdown.endsWith("Agent%20Browser\n")).toBe(true);
  });
});
