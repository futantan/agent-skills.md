import { describe, expect, it } from "vitest";

import {
  buildInstallCommands,
  isRealCategory,
  isRealLicense,
  metaDescription,
  parseHubPage,
  currentRepoId,
  listOncePerRepository,
  renamedSkillId,
  repoFileLink,
  repoIdOfSkill,
  respelledSkillId,
  repoPath,
  skillGithubUrl,
  skillRawFolderUrl,
  skillHubPath,
  skillIndexing,
  skillPath,
  skillTitle,
  summarize,
} from "./skill-seo";

describe("skillPath", () => {
  it("encodes each id segment and keeps the slashes", () => {
    expect(skillPath("owner/repo/Agent Browser")).toBe(
      "/skills/owner/repo/Agent%20Browser"
    );
    expect(skillPath("owner/repo/股票")).toBe(
      "/skills/owner/repo/%E8%82%A1%E7%A5%A8"
    );
  });
});

describe("repoPath", () => {
  it("keeps the slash between owner and repo", () => {
    expect(repoPath("k-dense-ai/claude-scientific-skills")).toBe(
      "/repos/k-dense-ai/claude-scientific-skills"
    );
  });
});

describe("skillIndexing", () => {
  const id = "owner/repo/copy";

  it("gives an indexable skill a self canonical and no robots", () => {
    expect(skillIndexing({ id, indexable: true, primaryId: null })).toEqual({
      alternates: { canonical: "/skills/owner/repo/copy" },
    });
  });

  it("gives a copy a canonical to its primary and no robots", () => {
    expect(
      skillIndexing({ id, indexable: false, primaryId: "a/b/primary" })
    ).toEqual({ alternates: { canonical: "/skills/a/b/primary" } });
  });

  it("gives everything else noindex,follow and no canonical", () => {
    expect(skillIndexing({ id, indexable: false, primaryId: null })).toEqual({
      robots: { index: false, follow: true },
    });
  });

  it("prefers the self canonical if a row somehow has both", () => {
    expect(
      skillIndexing({ id, indexable: true, primaryId: "a/b/primary" })
    ).toEqual({ alternates: { canonical: "/skills/owner/repo/copy" } });
  });
});

describe("buildInstallCommands", () => {
  it("builds the skills CLI command per package manager", () => {
    expect(buildInstallCommands("owner/repo", "my-skill")).toEqual({
      npm: "npx skills add owner/repo --skill my-skill",
      pnpm: "pnpm dlx skills add owner/repo --skill my-skill",
      yarn: "yarn dlx skills add owner/repo --skill my-skill",
      bun: "bunx skills add owner/repo --skill my-skill",
    });
  });

  it("installs from the whole repo when no skill is named", () => {
    expect(buildInstallCommands("owner/repo").pnpm).toBe(
      "pnpm dlx skills add owner/repo"
    );
  });

  it("quotes a skill name with spaces", () => {
    expect(buildInstallCommands("owner/repo", "Agent Browser").npm).toBe(
      'npx skills add owner/repo --skill "Agent Browser"'
    );
  });
});

describe("isRealCategory", () => {
  it("rejects empty and Uncategorized in any case", () => {
    expect(isRealCategory("web-framework")).toBe(true);
    expect(isRealCategory("Uncategorized")).toBe(false);
    expect(isRealCategory(" uncategorized ")).toBe(false);
    expect(isRealCategory(null)).toBe(false);
  });
});

describe("isRealLicense", () => {
  it("rejects a missing license and GitHub's NOASSERTION", () => {
    expect(isRealLicense("MIT")).toBe(true);
    expect(isRealLicense("NOASSERTION")).toBe(false);
    expect(isRealLicense(null)).toBe(false);
  });
});

describe("parseHubPage", () => {
  it("defaults to page 1 and reads a positive integer", () => {
    expect(parseHubPage(undefined)).toBe(1);
    expect(parseHubPage("1")).toBe(1);
    expect(parseHubPage("12")).toBe(12);
  });

  it("returns null for anything else", () => {
    for (const value of ["0", "-1", "abc", "1.5", "2x", ""]) {
      expect(parseHubPage(value)).toBeNull();
    }
    expect(parseHubPage(["1", "2"])).toBeNull();
  });
});

describe("skillHubPath", () => {
  it("drops the query on page 1", () => {
    expect(skillHubPath(1)).toBe("/skills");
    expect(skillHubPath(3)).toBe("/skills?page=3");
  });
});

describe("skillGithubUrl", () => {
  it("points at the folder holding a known SKILL.md", () => {
    expect(skillGithubUrl("o/r", "skills/pdf/SKILL.md")).toBe(
      "https://github.com/o/r/tree/HEAD/skills/pdf"
    );
  });

  it("encodes path segments, keeping the slashes", () => {
    expect(skillGithubUrl("o/r", "my skills/a#b/SKILL.md")).toBe(
      "https://github.com/o/r/tree/HEAD/my%20skills/a%23b"
    );
  });

  it("falls back to the repo for a root file or an unknown path", () => {
    expect(skillGithubUrl("o/r", "SKILL.md")).toBe("https://github.com/o/r");
    expect(skillGithubUrl("o/r", null)).toBe("https://github.com/o/r");
  });
});

describe("skillRawFolderUrl", () => {
  it("ends in a slash, so that a relative path can follow", () => {
    const root = "https://raw.githubusercontent.com/o/r/HEAD/";
    expect(skillRawFolderUrl("o/r", "my skills/a#b/SKILL.md")).toBe(
      `${root}my%20skills/a%23b/`
    );
    expect(skillRawFolderUrl("o/r", "SKILL.md")).toBe(root);
  });
});

describe("repoFileLink", () => {
  const link = (url: string, view?: "blob" | "raw") =>
    repoFileLink("owner/repo", "skills/pdf tools/SKILL.md", url, view);

  it("counts a relative address from the file's folder on GitHub", () => {
    const folder = "https://github.com/owner/repo/blob/HEAD/skills";
    expect(link("references/forms.md#fields")).toBe(
      `${folder}/pdf%20tools/references/forms.md#fields`
    );
    expect(link("./my file.md")).toBe(`${folder}/pdf%20tools/my%20file.md`);
    expect(link("../docx/SKILL.md")).toBe(`${folder}/docx/SKILL.md`);
  });

  it("counts a leading slash from the top of the repository", () => {
    expect(link("/docs/setup.md")).toBe(
      "https://github.com/owner/repo/blob/HEAD/docs/setup.md"
    );
  });

  it("gives the file itself for an image", () => {
    expect(link("flow.png", "raw")).toBe(
      "https://github.com/owner/repo/raw/HEAD/skills/pdf%20tools/flow.png"
    );
  });

  it("leaves full addresses and headings of the same file alone", () => {
    for (const url of [
      "https://example.com/a",
      "mailto:a@example.com",
      "//example.com/a",
      "#usage",
      "",
    ]) {
      expect(link(url)).toBe(url);
    }
  });

  it("gives no address outside the repository, or for one that is no URL", () => {
    expect(link("\\\\host:port")).toBeUndefined();
    expect(link("../../../../../other/README.md")).toBeUndefined();
  });
});

describe("summarize", () => {
  it("leaves short text alone, trimmed", () => {
    expect(summarize("  short text  ", 20)).toBe("short text");
  });

  it("cuts at a word boundary and marks the cut", () => {
    expect(summarize("one two three four", 10)).toBe("one two…");
  });

  it("cuts a single long word at the limit", () => {
    expect(summarize("x".repeat(30), 10)).toBe(`${"x".repeat(10)}…`);
  });
});

describe("skillTitle", () => {
  it("leads with the skill name and names the repo", () => {
    expect(skillTitle("axiom-swiftui", "charleswiltgen/axiom")).toBe(
      "axiom-swiftui skill by charleswiltgen/axiom"
    );
  });
});

describe("metaDescription", () => {
  it("joins lines into one and trims", () => {
    expect(metaDescription("  Use when\n  drawing\tdiagrams. ")).toBe(
      "Use when drawing diagrams."
    );
  });

  it("cuts long text at a word boundary near 160 characters", () => {
    const result = metaDescription("word ".repeat(60));
    expect(result).toBe(`${"word ".repeat(32).trim()}…`);
  });
});

describe("repoIdOfSkill", () => {
  it("names the repository of a skill, however deep the skill sits", () => {
    expect(repoIdOfSkill("openclaw/openclaw/bird")).toBe("openclaw/openclaw");
    expect(repoIdOfSkill("owner/repo/plugins/a/skill")).toBe("owner/repo");
  });

  it("is null for an id that names no skill", () => {
    expect(repoIdOfSkill("owner/repo")).toBeNull();
    expect(repoIdOfSkill("owner/repo/")).toBeNull();
    expect(repoIdOfSkill("owner")).toBeNull();
  });
});

describe("respelledSkillId", () => {
  const skills = [
    {
      id: "o/r/Telegram Bot Builder",
      name: "Telegram Bot Builder",
      indexable: true,
    },
    { id: "o/r/pdf", name: "pdf", indexable: true },
    { id: "o/r/make_model", name: "make_model", indexable: false },
    { id: "o/r/make-model", name: "make-model", indexable: true },
    { id: "o/r/a b", name: "a b", indexable: false },
    { id: "o/r/a_b", name: "a_b", indexable: false },
  ];

  it("finds the skill whose name gives the slug of the address", () => {
    expect(respelledSkillId("telegram-bot-builder", skills)).toBe(
      "o/r/Telegram Bot Builder"
    );
    expect(respelledSkillId("telegram bot builder", skills)).toBe(
      "o/r/Telegram Bot Builder"
    );
  });

  it("takes the indexable skill when two names give the same slug", () => {
    expect(respelledSkillId("make model", skills)).toBe("o/r/make-model");
  });

  it("is null when no skill or more than one fits", () => {
    expect(respelledSkillId("docx", skills)).toBeNull();
    expect(respelledSkillId("a-b", skills)).toBeNull();
    expect(respelledSkillId("---", skills)).toBeNull();
  });
});

describe("renamedSkillId", () => {
  const url = "https://github.com/openclaw/openclaw";
  const copy = {
    id: "steipete/clawdis/gog",
    repoId: "steipete/clawdis",
    repoUrl: url,
    primaryId: "openclaw/openclaw/gog",
    primaryRepoId: "openclaw/openclaw",
    primaryRepoUrl: url,
  };

  it("names the primary of a skill whose repository was renamed", () => {
    expect(renamedSkillId(copy)).toBe("openclaw/openclaw/gog");
  });

  it("leaves a copy in another repository alone", () => {
    expect(
      renamedSkillId({
        ...copy,
        primaryId: "fork/openclaw/gog",
        primaryRepoId: "fork/openclaw",
        primaryRepoUrl: "https://github.com/fork/openclaw",
      })
    ).toBeNull();
  });

  it("leaves a different skill of the same repository alone", () => {
    expect(
      renamedSkillId({ ...copy, primaryId: "openclaw/openclaw/gog-v2" })
    ).toBeNull();
    expect(
      renamedSkillId({
        ...copy,
        primaryId: "steipete/clawdis/gog-copy",
        primaryRepoId: "steipete/clawdis",
      })
    ).toBeNull();
  });

  it("leaves a skill without a primary alone", () => {
    expect(
      renamedSkillId({
        ...copy,
        primaryId: null,
        primaryRepoId: null,
        primaryRepoUrl: null,
      })
    ).toBeNull();
  });
});

describe("listOncePerRepository", () => {
  const url = "https://github.com/openclaw/openclaw";
  const repo = (id: string, skillCount: number, repoUrl = url) => ({
    id,
    url: repoUrl,
    skillCount,
  });

  it("keeps the id with the most skills and the order of the rest", () => {
    const other = repo(
      "obra/superpowers",
      14,
      "https://github.com/obra/superpowers"
    );
    expect(
      listOncePerRepository([
        repo("steipete/clawdis", 17),
        other,
        repo("openclaw/openclaw", 82),
      ]).map(({ id }) => id)
    ).toEqual(["obra/superpowers", "openclaw/openclaw"]);
  });

  it("prefers the current GitHub name on a tie, whichever comes first", () => {
    const ids = (repos: ReturnType<typeof repo>[]) =>
      listOncePerRepository(repos).map(({ id }) => id);
    expect(
      ids([repo("steipete/clawdis", 5), repo("openclaw/openclaw", 5)])
    ).toEqual(["openclaw/openclaw"]);
    expect(
      ids([repo("openclaw/openclaw", 5), repo("steipete/clawdis", 5)])
    ).toEqual(["openclaw/openclaw"]);
  });
});

describe("currentRepoId", () => {
  it("reads owner and name from the GitHub url", () => {
    expect(currentRepoId("https://github.com/PostHog/posthog/")).toBe(
      "PostHog/posthog"
    );
  });
});
