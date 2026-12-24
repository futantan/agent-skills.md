import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fetchSkillsFromRepo,
  MAX_SKILL_FILES_PER_REPO,
  parseFrontmatter,
  skillFilePaths,
} from "./skills-parser";

const API = "https://api.github.com/repos/acme/tools";

const json = (body: unknown) => Response.json(body);

// Next.js hands fetch callers one branch of a tee'd body. Cancelling it only
// settles once the other branch is cancelled too, so failures are built the
// same way here: code that awaits cancel() on them never returns.
const failure = (status: number) => {
  const [body] = new Response("{}").body!.tee();
  return new Response(body, { status });
};
const notFound = () => failure(404);
const rateLimited = () => failure(403);

const skillFile = (name: string) =>
  json({
    type: "file",
    content: Buffer.from(
      `---\nname: ${name}\ndescription: Does ${name}.\n---\n`
    ).toString("base64"),
  });

const dirs = (...names: string[]) =>
  json(names.map((name) => ({ type: "dir", name, path: `skills/${name}` })));

// Answers each GitHub URL from the table and records the order of requests.
const stubGitHub = (routes: Record<string, () => Response>) => {
  const requested: string[] = [];
  vi.stubGlobal("fetch", async (url: string) => {
    requested.push(url.replace(`${API}/`, ""));
    return (routes[url.replace(`${API}/`, "")] ?? notFound)();
  });
  return requested;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetchSkillsFromRepo", () => {
  it.each([
    ['[Code Review, "ci", c++]', ["Code Review", "ci", "c++"]],
    ["web, testing docs", ["web", "testing", "docs"]],
    ["[]", []],
    ["- seo", ["seo"]],
  ])("reads the tags %s", async (tags, expected) => {
    stubGitHub({
      "contents/skills": () => dirs("jira"),
      "contents/skills/jira/SKILL.md": () =>
        json({
          type: "file",
          content: Buffer.from(
            `---\nname: jira\ndescription: Does jira.\nmetadata:\n  tags: ${tags}\n---\n`
          ).toString("base64"),
        }),
    });

    const { skills } = await fetchSkillsFromRepo("acme/tools/skills");

    expect(skills[0].tags).toEqual(expected);
  });

  it("skips a directory that has no SKILL.md", async () => {
    stubGitHub({
      "contents/skills": () => dirs("jira", "notes", "slack"),
      "contents/skills/jira/SKILL.md": () => skillFile("jira"),
      "contents/skills/slack/SKILL.md": () => skillFile("slack"),
    });

    const { skills } = await fetchSkillsFromRepo("acme/tools/skills");

    expect(skills.map((skill) => skill.name)).toEqual(["jira", "slack"]);
  });

  it("stops at the first failure that is not a missing file", async () => {
    const requested = stubGitHub({
      "contents/skills": () => dirs("jira", "notes", "slack"),
      "contents/skills/jira/SKILL.md": () => skillFile("jira"),
      "contents/skills/notes/SKILL.md": rateLimited,
      "contents/skills/slack/SKILL.md": () => skillFile("slack"),
    });

    await expect(
      fetchSkillsFromRepo("acme/tools/skills")
    ).rejects.toMatchObject({ status: 403 });
    expect(requested).not.toContain("contents/skills/slack/SKILL.md");
  });

  it("refuses a repo with more skills than one sync can fetch", async () => {
    const paths = Array.from(
      { length: MAX_SKILL_FILES_PER_REPO + 1 },
      (_, index) => `skills/group/skill-${index}/SKILL.md`
    );
    const requested = stubGitHub({
      "contents/skills": () => dirs("group"),
      "git/trees/main?recursive=1": () =>
        json({ tree: paths.map((path) => ({ path, type: "blob" })) }),
    });

    await expect(fetchSkillsFromRepo("acme/tools")).rejects.toThrow(
      /more than one sync can fetch/
    );
    expect(requested).not.toContain("contents/skills/group/skill-0/SKILL.md");
  });
});

describe("fetchSkillsFromRepo without an explicit path", () => {
  const tree = (...paths: string[]) =>
    json({ tree: paths.map((path) => ({ path, type: "blob" })) });

  it("reads the skills that sit deeper than one folder, after the folders", async () => {
    const requested = stubGitHub({
      "contents/skills": () => dirs("jira", "marketing"),
      "contents/skills/jira/SKILL.md": () => skillFile("jira"),
      "contents/skills/marketing/seo/SKILL.md": () => skillFile("seo"),
      "contents/skills/marketing/ads/copy/SKILL.md": () => skillFile("copy"),
      "git/trees/main?recursive=1": () =>
        tree(
          "docs/ja/skills/jira/SKILL.md",
          "skills/jira/SKILL.md",
          "skills/marketing/ads/copy/SKILL.md",
          "skills/marketing/seo/SKILL.md"
        ),
    });

    const { skills, skillsPath } = await fetchSkillsFromRepo("acme/tools");

    expect(skills.map((skill) => skill.name)).toEqual(["jira", "seo", "copy"]);
    expect(skillsPath).toBe("skills");
    expect(
      requested.filter((url) => url === "contents/skills/jira/SKILL.md")
    ).toHaveLength(1);
    expect(requested).not.toContain("contents/docs/ja/skills/jira/SKILL.md");
  });

  it("keeps the folders' skills when the tree holds more than one sync can read", async () => {
    const paths = Array.from(
      { length: MAX_SKILL_FILES_PER_REPO + 1 },
      (_, index) => `skills/group/skill-${index}/SKILL.md`
    );
    const requested = stubGitHub({
      "contents/skills": () => dirs("jira", "group"),
      "contents/skills/jira/SKILL.md": () => skillFile("jira"),
      "git/trees/main?recursive=1": () => tree(...paths),
    });

    const { skills } = await fetchSkillsFromRepo("acme/tools");

    expect(skills.map((skill) => skill.name)).toEqual(["jira"]);
    expect(requested).not.toContain("contents/skills/group/skill-0/SKILL.md");
  });

  it("does not read the tree for an explicit path", async () => {
    const requested = stubGitHub({
      "contents/skills": () => dirs("jira"),
      "contents/skills/jira/SKILL.md": () => skillFile("jira"),
    });

    await fetchSkillsFromRepo("acme/tools/skills");

    expect(requested).toEqual([
      "contents/skills",
      "contents/skills/SKILL.md",
      "contents/skills/jira/SKILL.md",
    ]);
  });
});

describe("skillFilePaths", () => {
  const blobs = (...paths: string[]) =>
    paths.map((path) => ({ path, type: "blob" }));

  it("lists the SKILL.md files below a folder, shallowest first, without symlinks", () => {
    const tree = [
      ...blobs(
        "docs/ja-JP/skills/pdf/SKILL.md",
        "skills/pdf/SKILL.md",
        "SKILL.md",
        "skills/pdf/README.md",
        "plugins/a/SKILL.md",
        "b/SKILL.md"
      ),
      { path: "skills/dir/SKILL.md", type: "tree" },
      { path: "a/SKILL.md", type: "blob", mode: "120000" },
    ];

    expect(skillFilePaths(tree, "")).toEqual([
      "b/SKILL.md",
      "plugins/a/SKILL.md",
      "skills/pdf/SKILL.md",
      "docs/ja-JP/skills/pdf/SKILL.md",
    ]);
    expect(skillFilePaths(tree, "skills")).toEqual(["skills/pdf/SKILL.md"]);
  });
});

describe("parseFrontmatter", () => {
  it("reads a block scalar description as one paragraph", () => {
    const frontmatter = parseFrontmatter(
      [
        "---",
        "name: text-to-sql",
        "description: |",
        "  Query databases in plain language.",
        "  Use when: the user has a .sqlite file",
        "",
        "  # not a comment",
        "license: MIT",
        "metadata:",
        "  author: acme",
        "---",
        "# Body",
      ].join("\n")
    );

    expect(frontmatter).toEqual({
      name: "text-to-sql",
      description:
        "Query databases in plain language. Use when: the user has a .sqlite file # not a comment",
      metadata: { author: "acme" },
    });
  });

  it("reads a folded description that ends the frontmatter", () => {
    const frontmatter = parseFrontmatter(
      "---\nname: pdf\ndescription: >-\n  Fills in\n  PDF forms.\n---\n"
    );

    expect(frontmatter.description).toBe("Fills in PDF forms.");
  });

  it("keeps a one-line description that starts with a block marker", () => {
    const frontmatter = parseFrontmatter(
      "---\nname: pipes\ndescription: | splits columns\n---\n"
    );

    expect(frontmatter.description).toBe("| splits columns");
  });

  it("reads a plain description that goes on over indented lines", () => {
    const frontmatter = parseFrontmatter(
      [
        "---",
        "name: django-pro",
        "description: Master Django with async views, and",
        "  Channels. Use for: ORM work,",
        "",
        "  or code review.",
        "metadata:",
        "  author: acme",
        "---",
      ].join("\n")
    );

    expect(frontmatter).toEqual({
      name: "django-pro",
      description:
        "Master Django with async views, and Channels. Use for: ORM work, or code review.",
      metadata: { author: "acme" },
    });
  });

  it("reads a quoted description to its closing quote on a later line", () => {
    const frontmatter = parseFrontmatter(
      [
        "---",
        'description: "Designs rooms. Use for',
        '  layout or \\"mood boards\\". Not for',
        '  permits."',
        "  stray: line",
        "name: interior",
        "---",
      ].join("\n")
    );

    expect(frontmatter).toEqual({
      name: "interior",
      description:
        'Designs rooms. Use for layout or "mood boards". Not for permits.',
    });
  });

  it("reads the escapes of each kind of quote", () => {
    expect(
      parseFrontmatter(
        '---\ndescription: "Say \\"hi\\" in C:\\\\tmp, one\\nline, a \\d digit"\n---\n'
      ).description
    ).toBe('Say "hi" in C:\\tmp, one line, a \\d digit');
    expect(
      parseFrontmatter(
        "---\ndescription: 'The manager''s \\\"own\\\" commands'\n---\n"
      ).description
    ).toBe('The manager\'s \\"own\\" commands');
  });

  it("joins a double-quoted line that ends in a backslash without a space", () => {
    const frontmatter = parseFrontmatter(
      '---\ndescription: "Reads work\\\n  books and sheets."\n---\n'
    );

    expect(frontmatter.description).toBe("Reads workbooks and sheets.");
  });

  it("drops a quote that never closes and keeps the keys after it", () => {
    const frontmatter = parseFrontmatter(
      '---\ndescription: "Fills in forms\nname: forms\n---\n'
    );

    expect(frontmatter).toEqual({
      name: "forms",
      description: "Fills in forms",
    });
  });

  it("keeps quotes that are part of a plain description", () => {
    expect(
      parseFrontmatter(
        '---\ndescription: Use when asked to "ship it" or "release"\n---\n'
      ).description
    ).toBe('Use when asked to "ship it" or "release"');
    expect(
      parseFrontmatter('---\ndescription: "Ship" and "release" skills\n---\n')
        .description
    ).toBe('"Ship" and "release" skills');
  });
});
