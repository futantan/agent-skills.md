import { describe, expect, it } from "vitest";

import { toApiSkill } from "./public-api";

const skill = {
  id: "o/r/pdf",
  repoId: "o/r",
  name: "pdf",
  description: "Fills PDF forms.",
  category: null,
  tags: [],
  authorName: null,
  authorUrl: null,
  repoUrl: "https://github.com/o/r",
  repoStars: 12,
  repoForks: 3,
  repoLicense: "MIT",
  body: "---\nname: pdf\n---\nFill the form.\n",
  bodyPath: "skills/pdf/SKILL.md",
  goneAt: null,
} as unknown as Parameters<typeof toApiSkill>[0];

describe("toApiSkill", () => {
  it("gives a skill its folder on GitHub and its install commands", () => {
    const json = toApiSkill(skill);

    expect(json.githubUrl).toBe("https://github.com/o/r/tree/HEAD/skills/pdf");
    expect(json.removedUpstream).toBeNull();
    expect(json.install?.npm).toBe("npx skills add o/r --skill pdf");
  });

  it("gives a removed skill the date of the check and no command", () => {
    const json = toApiSkill({
      ...skill,
      goneAt: new Date("2026-12-24T10:54:49Z"),
    });

    expect(json.githubUrl).toBe("https://github.com/o/r");
    expect(json.removedUpstream).toBe("2026-12-24");
    expect(json.install).toBeNull();
    expect(json.skillMd).toContain("Fill the form.");
    expect(json.movedTo).toBeNull();
  });

  it("names the skill a removed one moved to, with its addresses", () => {
    const json = toApiSkill(
      { ...skill, goneAt: new Date("2026-12-24T10:54:49Z") },
      [],
      "o/other/pdf"
    );

    expect(json.movedTo).toEqual({
      id: "o/other/pdf",
      url: "https://agent-skills.md/skills/o/other/pdf",
      markdownUrl: "https://agent-skills.md/skills/o/other/pdf.md",
      apiUrl: "https://agent-skills.md/api/v1/skills/o/other/pdf",
    });
  });
});
