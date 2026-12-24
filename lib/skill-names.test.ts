import { describe, expect, it } from "vitest";

import {
  countCopies,
  countRepositories,
  groupVersions,
  hasNamePage,
  isSkillNameSlug,
  listRepositories,
  pickPrimary,
  relatedNames,
  skillNameDescription,
  skillNameFaq,
  skillNamePath,
  skillNameSlug,
  skillNamesPath,
  skillNameTitle,
  titleWithSiteName,
  versionSummary,
  versionText,
} from "./skill-names";

function row(
  repoId: string,
  description: string,
  extra: {
    id?: string;
    repoUrl?: string;
    stars?: number;
    indexable?: boolean;
    canonicalSkillId?: string;
  } = {}
) {
  return {
    id: extra.id ?? `${repoId}/pdf`,
    repoId,
    repoUrl: extra.repoUrl ?? `https://github.com/${repoId}`,
    description,
    stars: extra.stars ?? 0,
    indexable: extra.indexable ?? false,
    canonicalSkillId: extra.canonicalSkillId ?? null,
  };
}

describe("skill name slugs", () => {
  it("lowers the name and addresses its page with it", () => {
    expect(skillNameSlug("Find-Skills")).toBe("find-skills");
    expect(skillNamePath("find-skills")).toBe("/skill/find-skills");
  });

  it("accepts what a URL segment carries unencoded, and nothing else", () => {
    expect(isSkillNameSlug("pdf")).toBe(true);
    expect(isSkillNameSlug("next.js-16_app")).toBe(true);
    expect(isSkillNameSlug("3d")).toBe(true);
    expect(isSkillNameSlug("agent development")).toBe(false);
    expect(isSkillNameSlug("-pdf")).toBe(false);
    expect(isSkillNameSlug(".pdf")).toBe(false);
    expect(isSkillNameSlug("PDF")).toBe(false);
    expect(isSkillNameSlug("pdf/docx")).toBe(false);
    expect(isSkillNameSlug("")).toBe(false);
  });

  it("numbers the index pages after the first", () => {
    expect(skillNamesPath(1)).toBe("/skill");
    expect(skillNamesPath(3)).toBe("/skill?page=3");
  });
});

describe("hasNamePage", () => {
  const page = { slug: "pdf", repositories: 5, indexable: true };

  it("needs five repositories, a full page and a plain slug", () => {
    expect(hasNamePage(page)).toBe(true);
    expect(hasNamePage({ ...page, repositories: 4 })).toBe(false);
    expect(hasNamePage({ ...page, indexable: false })).toBe(false);
    expect(hasNamePage({ ...page, slug: "pdf tools" })).toBe(false);
  });
});

describe("countRepositories", () => {
  it("counts a renamed repository once, whatever the case of its url", () => {
    expect(
      countRepositories([
        row("old/name", "a", { repoUrl: "https://github.com/New/Name" }),
        row("New/Name", "a", { repoUrl: "https://github.com/New/Name" }),
        row("new/name", "a", { repoUrl: "https://github.com/new/name" }),
        row("other/repo", "a"),
      ])
    ).toBe(2);
  });
});

describe("versionText", () => {
  it("is empty for a YAML block marker left as the description", () => {
    for (const marker of [">", "|", ">-", "|-", " >- \n", "|+", ">2"]) {
      expect(versionText(marker)).toBe("");
    }
    expect(versionText("  ")).toBe("");
  });

  it("keeps text that only starts like a marker, with single spaces", () => {
    expect(versionText("> Reads\n  PDF   files. ")).toBe("> Reads PDF files.");
    expect(versionText("|-|")).toBe("|-|");
  });

  it("reads an escaped quote as the quote", () => {
    expect(versionText("asks \\\"how do I\\\" or \\'why\\'")).toBe(
      "asks \"how do I\" or 'why'"
    );
    expect(versionText("a path C:\\\\tmp")).toBe("a path C:\\\\tmp");
  });
});

describe("versionSummary", () => {
  it("reads past the first sentence, where versions part ways", () => {
    expect(versionSummary("Cut AI tells.\n  Must always apply.")).toBe(
      "Cut AI tells. Must always apply."
    );
    expect(versionSummary(">-")).toBe("");
    const long = versionSummary(`${"word ".repeat(60)}end`);
    expect(long.length).toBeLessThanOrEqual(200);
    expect(long.endsWith("…")).toBe(true);
  });
});

describe("pickPrimary", () => {
  const candidate = (
    id: string,
    stars: number,
    copies: number,
    indexable = true
  ) => ({ id, stars, copies, indexable });

  it("takes the most starred skill that has a full page", () => {
    const rows = [
      candidate("a/a/pdf", 900, 50, false),
      candidate("b/b/pdf", 10, 9),
      candidate("c/c/pdf", 200, 0),
    ];
    expect(pickPrimary(rows)?.id).toBe("c/c/pdf");
  });

  it("breaks a tie on stars with copies, then with the id", () => {
    expect(
      pickPrimary([
        candidate("a/a/pdf", 100, 1),
        candidate("z/z/pdf", 100, 4),
        candidate("m/m/pdf", 100, 4),
      ])?.id
    ).toBe("m/m/pdf");
  });

  it("has nothing to pick when no skill has a full page", () => {
    expect(pickPrimary([candidate("a/a/pdf", 100, 1, false)])).toBeNull();
  });
});

describe("countCopies", () => {
  it("counts the rows that name each skill as their primary", () => {
    const copies = countCopies([
      { canonicalSkillId: "a/a/pdf" },
      { canonicalSkillId: null },
      { canonicalSkillId: "a/a/pdf" },
      { canonicalSkillId: "b/b/pdf" },
    ]);
    expect(Object.fromEntries(copies)).toEqual({ "a/a/pdf": 2, "b/b/pdf": 1 });
  });
});

describe("groupVersions", () => {
  it("joins a copy to its primary although their descriptions differ", () => {
    const { versions, unidentified } = groupVersions([
      row("a/a", "Reads PDF files.", { stars: 50 }),
      row("b/b", "Reads PDFs, edited.", { canonicalSkillId: "a/a/pdf" }),
      row("c/c", "Something else.", { stars: 900 }),
    ]);
    expect(
      versions.map(({ best, repositories }) => [best.id, repositories])
    ).toEqual([
      ["a/a/pdf", 2],
      ["c/c/pdf", 1],
    ]);
    expect(unidentified).toEqual([]);
  });

  it("joins rows whose descriptions differ only in whitespace", () => {
    const { versions } = groupVersions([
      row("a/a", "Reads PDF\n  files."),
      row("b/b", " Reads PDF files. "),
      row("c/c", "Reads PDF files"),
    ]);
    expect(versions.map(({ repositories }) => repositories)).toEqual([2, 1]);
  });

  it("follows a chain of primaries and descriptions into one version", () => {
    const { versions } = groupVersions([
      row("a/a", "First wording."),
      row("b/b", "Second wording.", { canonicalSkillId: "a/a/pdf" }),
      row("c/c", "Second wording."),
    ]);
    expect(versions).toHaveLength(1);
    expect(versions[0].repositories).toBe(3);
  });

  it("joins two copies of a primary that is stored under another name", () => {
    const { versions } = groupVersions([
      row("a/a", "One wording.", { canonicalSkillId: "x/x/pdf-reader" }),
      row("b/b", "Another wording.", { canonicalSkillId: "x/x/pdf-reader" }),
    ]);
    expect(versions).toHaveLength(1);
  });

  it("counts rows with a lost description apart, not as one version", () => {
    const { versions, unidentified } = groupVersions([
      row("a/a", "Reads PDF files."),
      row("b/b", ">"),
      row("c/c", ">"),
      row("d/d", "|-"),
    ]);
    expect(versions).toHaveLength(1);
    expect(versions[0].repositories).toBe(1);
    expect(unidentified.map(({ id }) => id)).toEqual([
      "b/b/pdf",
      "c/c/pdf",
      "d/d/pdf",
    ]);
  });

  it("places a lost description by its primary, and reads the text there", () => {
    const { versions, unidentified } = groupVersions([
      row("a/a", ">", { stars: 80, canonicalSkillId: "b/b/pdf" }),
      row("b/b", "Reads PDF files.", { stars: 5 }),
    ]);
    expect(unidentified).toEqual([]);
    expect(versions).toHaveLength(1);
    expect(versions[0].best.id).toBe("a/a/pdf");
    expect(versions[0].description).toBe("Reads PDF files.");
  });

  it("links a version to its full page before its most starred copy", () => {
    const { versions } = groupVersions([
      row("a/a", "Reads PDF files.", { stars: 900 }),
      row("b/b", "Reads PDF files.", { stars: 20, indexable: true }),
    ]);
    expect(versions[0].best.id).toBe("b/b/pdf");
  });

  it("prefers the current name of a renamed repository at equal stars", () => {
    const { versions } = groupVersions([
      row("a/old", "Reads PDF files.", {
        repoUrl: "https://github.com/z/new",
        stars: 7,
      }),
      row("z/new", "Reads PDF files.", { stars: 7 }),
    ]);
    expect(versions[0].best.id).toBe("z/new/pdf");
    expect(versions[0].repositories).toBe(1);
  });

  it("puts the version more repositories carry first, whatever its stars", () => {
    const { versions } = groupVersions([
      row("a/a", "Rare wording.", { stars: 5000 }),
      row("b/b", "Common wording.", { stars: 3 }),
      row("c/c", "Common wording.", { stars: 1 }),
    ]);
    expect(versions.map(({ description }) => description)).toEqual([
      "Common wording.",
      "Rare wording.",
    ]);
  });
});

describe("listRepositories", () => {
  const noPages = () => false;

  it("lists a renamed repository once, under its current name", () => {
    expect(
      listRepositories(
        [
          {
            repoId: "old/name",
            repoUrl: "https://github.com/new/name",
            stars: 300,
          },
          {
            repoId: "new/name",
            repoUrl: "https://github.com/new/name",
            stars: 250,
          },
          {
            repoId: "top/repo",
            repoUrl: "https://github.com/top/repo",
            stars: 275,
          },
        ],
        noPages
      )
    ).toEqual([
      { id: "top/repo", stars: 275 },
      { id: "new/name", stars: 250 },
    ]);
  });

  it("keeps the stored id when the current name has no page", () => {
    const rows = [
      { repoId: "b/old", repoUrl: "https://github.com/z/new", stars: 4 },
      { repoId: "a/older", repoUrl: "https://github.com/z/new", stars: 9 },
    ];
    expect(listRepositories(rows, noPages)).toEqual([
      { id: "a/older", stars: 9 },
    ]);
    expect(listRepositories(rows, (id) => id === "z/new")).toEqual([
      { id: "z/new", stars: 9 },
    ]);
  });
});

describe("relatedNames", () => {
  const entries = [
    { slug: "pdf", repositories: 90 },
    { slug: "pdf-editor", repositories: 6 },
    { slug: "pdf-editor-pro", repositories: 5 },
    { slug: "pdfx", repositories: 70 },
    { slug: "docx", repositories: 80 },
    { slug: "xlsx", repositories: 85 },
    { slug: "unrelated", repositories: 99 },
  ];

  it("lists the family first, then names from the primary's repository", () => {
    const related = relatedNames(
      "pdf-editor",
      entries,
      new Set(["docx", "xlsx", "pdf", "pdf-editor", "not-a-page"])
    );
    expect(related.map(({ slug }) => slug)).toEqual([
      "pdf",
      "pdf-editor-pro",
      "xlsx",
      "docx",
    ]);
  });

  it("stops at the limit", () => {
    const related = relatedNames("pdf", entries, new Set(["docx", "xlsx"]), 3);
    expect(related.map(({ slug }) => slug)).toEqual([
      "pdf-editor",
      "pdf-editor-pro",
      "xlsx",
    ]);
  });
});

describe("skillNameTitle", () => {
  it("names the install, the source and the repositories when it fits", () => {
    expect(skillNameTitle("find-skills", 37)).toBe(
      "find-skills Skill: Install, GitHub Source, 37 Repositories"
    );
    expect(skillNameTitle("pdf", 1234)).toBe(
      "pdf Skill: Install, GitHub Source, 1,234 Repositories"
    );
  });

  it("shortens for a long name, down to the name alone", () => {
    const title = (length: number) =>
      skillNameTitle("n".repeat(length), 12).replace(/^n+/, "{name}");
    expect(title(18)).toBe(
      "{name} Skill: Install, GitHub Source, 12 Repositories"
    );
    expect(title(19)).toBe("{name} Skill: Install, GitHub, 12 Repositories");
    expect(title(25)).toBe("{name} Skill: Install, GitHub, 12 Repositories");
    expect(title(26)).toBe("{name} Skill: Install and GitHub Source");
    expect(title(32)).toBe("{name} Skill: Install and GitHub Source");
    expect(title(33)).toBe("{name} Skill");
  });

  it("adds the site name only where both fit", () => {
    expect(titleWithSiteName("pdf Skill", "Agent-Skills.md")).toBe(
      "pdf Skill | Agent-Skills.md"
    );
    const long = skillNameTitle("find-skills", 37);
    expect(titleWithSiteName(long, "Agent-Skills.md")).toBe(long);
  });
});

describe("skillNameFaq", () => {
  const summary = {
    slug: "find-skills",
    name: "Find-Skills",
    description: "Helps users discover\n  agent skills. Use when asked.",
    repoId: "vercel-labs/skills",
    githubUrl: "https://github.com/vercel-labs/skills/tree/HEAD/skills/find",
    stars: 30827,
    repositories: 37,
    versions: 4,
    largestVersion: 32,
    unidentified: 2,
    installCommand: "npx skills add vercel-labs/skills --skill Find-Skills",
  };

  it("answers each question with this name's figures", () => {
    const [what, where, install, versions] = skillNameFaq(summary);
    expect(what.question).toBe("What is the find-skills skill?");
    expect(what.answer).toContain(
      "Its description says: Helps users discover agent skills. The most starred repository that publishes it is vercel-labs/skills, with 30,827 GitHub stars."
    );
    expect(where.answer).toContain(summary.githubUrl);
    expect(where.answer).toContain("37 repositories in this directory publish");
    expect(where.link?.href).toBe(summary.githubUrl);
    expect(install.answer).toContain(summary.installCommand);
    expect(install.answer).toContain("Claude Code");
    expect(versions.answer).toBe(
      "Yes. The 37 repositories carry 4 versions that differ in their description, and the most common one is in 32 repositories. 2 more repositories have a description we could not read, so they are not counted as a version."
    );
  });

  it("says so when every readable copy is one version", () => {
    const [what, , , versions] = skillNameFaq({
      ...summary,
      description: ">",
      versions: 1,
      largestVersion: 36,
      unidentified: 1,
    });
    expect(what.answer).not.toContain("Its description says");
    expect(versions.answer).toBe(
      "No. Every copy whose description we could read is the same version, found in 36 repositories. 1 more repository has a description we could not read, so it is not counted as a version."
    );
  });

  it("describes the page in one line of search result length", () => {
    const description = skillNameDescription(summary);
    expect(description).toBe(
      "Install the find-skills skill from vercel-labs/skills (30,827 GitHub stars). 37 repositories carry it in 4 versions. Helps users discover agent skills."
    );
    expect(
      skillNameDescription({ ...summary, repositories: 1, versions: 1 })
    ).toContain("1 repository carries it in 1 version.");
  });
});
