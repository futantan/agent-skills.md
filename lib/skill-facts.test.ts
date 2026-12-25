import { describe, expect, it } from "vitest";

import {
  CHECKLIST_CRITERIA,
  skillAnswer,
  skillChecklist,
  skillFacts,
  skillTrigger,
  type SkillAnswerInput,
  type SkillFactsInput,
} from "./skill-facts";
import { buildInstallCommands } from "./skill-seo";

const FENCE = "```";

function input(overrides: Partial<SkillFactsInput> = {}): SkillFactsInput {
  return {
    name: "demo",
    description: "Demo skill for the tests.",
    body: null,
    bodyPath: null,
    repoLicense: null,
    ...overrides,
  };
}

const bodyFactsOf = (body: string) => {
  const facts = skillFacts(input({ body })).body;
  if (!facts) {
    throw new Error("expected body facts");
  }
  return facts;
};

const words = (count: number) =>
  Array.from({ length: count }, (_, index) => `w${index}`).join(" ");

describe("skillTrigger", () => {
  it("returns the sentence that says when to use the skill", () => {
    expect(
      skillTrigger(
        "Extracts text from PDFs. Use when working with PDF documents or forms. Requires poppler."
      )
    ).toBe("Use when working with PDF documents or forms.");
  });

  it("returns null for a description that only says what the skill does", () => {
    expect(
      skillTrigger("Guide on forms with Conform and validation with Zod.")
    ).toBeNull();
    expect(
      skillTrigger("Wraps the tools you use to deploy apps to production.")
    ).toBeNull();
  });

  it("keeps a sentence whole when the phrase has a subject", () => {
    expect(
      skillTrigger(
        "Vue 3 guidelines. This skill should be used when writing Vue 3 code."
      )
    ).toBe("This skill should be used when writing Vue 3 code.");
  });

  it("drops the clause before the phrase", () => {
    expect(
      skillTrigger("Builds charts; use when the user asks for a plot.")
    ).toBe("Use when the user asks for a plot.");
  });

  it("does not end a sentence at an abbreviation", () => {
    expect(
      skillTrigger(
        "Use when handling office files, e.g. Word documents. Not a PDF tool."
      )
    ).toBe("Use when handling office files, e.g. Word documents.");
  });

  it("joins every sentence that names a trigger and skips the others", () => {
    expect(
      skillTrigger(
        'Runs the release. Use when cutting a version. Covers changelogs. Triggers on "ship it".'
      )
    ).toBe('Use when cutting a version. Triggers on "ship it".');
  });

  it("takes a sentence that opens with When", () => {
    expect(
      skillTrigger("Deploys apps. When the user says ship it, run this.")
    ).toBe("When the user says ship it, run this.");
  });

  it("reads a Chinese description", () => {
    expect(
      skillTrigger(
        "小红书笔记素材创作技能。当用户需要创建小红书笔记素材时使用这个技能。技能包含撰写内容。"
      )
    ).toBe("当用户需要创建小红书笔记素材时使用这个技能。");
  });
});

const DOCUMENT = [
  "---",
  "name: demo",
  "description: Demo skill. Use when testing.",
  "license: MIT",
  "allowed-tools: Bash(git add:*, git commit:*) Read",
  "metadata:",
  '  version: "1.2"',
  "---",
  "# Demo",
  "",
  "Run it:",
  "",
  "1. First",
  "",
  `   ${FENCE}bash`,
  "   python scripts/run.py",
  "   # not a heading",
  "   1. not a step",
  `   ${FENCE}`,
  "",
  "2. Second",
  "3. Third",
  "",
  "~~~python",
  `print("${FENCE}")`,
  "~~~",
  "",
  "See [the guide](references/guide.md#top) and [the site](https://example.com/a.md).",
  "",
];

describe("skillFacts", () => {
  it("reads structure, code and frontmatter from a SKILL.md", () => {
    const facts = bodyFactsOf(DOCUMENT.join("\n"));
    expect(facts.sections).toBe(1);
    expect(facts.numberedSteps).toBe(3);
    expect(facts.codeBlocks).toBe(2);
    expect(facts.codeLanguages).toEqual(["bash", "python"]);
    expect(facts.referencedFiles).toEqual([
      "references/guide.md",
      "scripts/run.py",
    ]);
    // From "# Demo" to the line of the link.
    expect(facts.lines).toBe(20);
    expect(facts.frontmatter).toEqual({
      fields: ["name", "description", "license", "allowed-tools", "metadata"],
      description: "Demo skill. Use when testing.",
      license: "MIT",
      version: "1.2",
      compatibility: null,
      allowedTools: ["Bash(git add:*, git commit:*)", "Read"],
      requirementFields: ["allowed-tools"],
    });
  });

  it("gives the same facts for CRLF line endings", () => {
    expect(skillFacts(input({ body: DOCUMENT.join("\r\n") }))).toEqual(
      skillFacts(input({ body: DOCUMENT.join("\n") }))
    );
  });

  it("counts words without the frontmatter, and a minute per 200", () => {
    const frontmatter =
      "---\nname: demo\ndescription: Five more words here.\n---\n";
    expect(bodyFactsOf(`${frontmatter}one two three`)).toMatchObject({
      words: 3,
      readingMinutes: 1,
    });
    expect(bodyFactsOf(frontmatter + words(200)).readingMinutes).toBe(1);
    expect(bodyFactsOf(frontmatter + words(201)).readingMinutes).toBe(2);
  });

  it("reads a file without frontmatter as all body", () => {
    const facts = bodyFactsOf("# Title\n\nJust three words.\n\n## Part\n");
    expect(facts.words).toBe(7);
    expect(facts.sections).toBe(2);
    expect(facts.frontmatter).toEqual({
      fields: [],
      description: null,
      license: null,
      version: null,
      compatibility: null,
      allowedTools: [],
      requirementFields: [],
    });
  });

  it("has no body facts without a file, or with frontmatter alone", () => {
    expect(skillFacts(input()).body).toBeNull();
    expect(
      skillFacts(input({ body: "---\nname: demo\ndescription: x\n---\n" })).body
    ).toBeNull();
  });

  it("closes a fence only on one at least as long", () => {
    const facts = bodyFactsOf(
      [
        "````markdown",
        `${FENCE}bash`,
        "echo hi",
        FENCE,
        "# inside",
        "````",
        "# outside",
      ].join("\n")
    );
    expect(facts.codeBlocks).toBe(1);
    expect(facts.codeLanguages).toEqual(["markdown"]);
    expect(facts.sections).toBe(1);
  });

  it("does not open a block on inline triple backticks", () => {
    const facts = bodyFactsOf(
      `Write ${FENCE}code${FENCE} inline.\n\n# Heading\n\n${FENCE}\nplain\n${FENCE}\n`
    );
    expect(facts.codeBlocks).toBe(1);
    expect(facts.codeLanguages).toEqual([]);
    expect(facts.sections).toBe(1);
  });

  it("lists code languages by use, then by first appearance", () => {
    const block = (language: string) => `${FENCE}${language}\nx\n${FENCE}\n`;
    const facts = bodyFactsOf(
      [block("sh"), block("Python"), block("json"), block("python")].join("\n")
    );
    expect(facts.codeLanguages).toEqual(["python", "sh", "json"]);
  });

  it("keeps bundled paths and relative links, not URLs or other folders", () => {
    const facts = bodyFactsOf(
      [
        "Run `${CLAUDE_SKILL_DIR}/scripts/a.py` then ./scripts/a.py again.",
        "Read [b](./references/b.md) and [other](../other/SKILL.md).",
        "Not src/scripts/c.js, not https://example.com/scripts/d.py,",
        "not [anchor](#top), not [mail](mailto:a@b.co), not [root](/docs/e.md).",
        "Templates sit in assets/report.template.html.",
      ].join("\n")
    );
    expect(facts.referencedFiles).toEqual([
      "../other/SKILL.md",
      "assets/report.template.html",
      "references/b.md",
      "scripts/a.py",
    ]);
  });

  it.each([
    ["allowed-tools: Read, Grep, Bash(ls *)", ["Read", "Grep", "Bash(ls *)"]],
    ["allowed-tools: [Bash, Read]", ["Bash", "Read"]],
    ['allowed-tools: ["Read", "Grep"]', ["Read", "Grep"]],
    ['allowed-tools: "Read Write"', ["Read", "Write"]],
    ["allowed-tools:\n  - Read\n  - Bash(ls *)", ["Read", "Bash(ls *)"]],
    ["allowed-tools:\n- Read\n- Write", ["Read", "Write"]],
  ])("reads the tools of %j", (field, tools) => {
    const facts = bodyFactsOf(
      `---\nname: demo\n${field}\ndescription: x\n---\nbody`
    );
    expect(facts.frontmatter.allowedTools).toEqual(tools);
    expect(facts.frontmatter.fields).toEqual([
      "name",
      "allowed-tools",
      "description",
    ]);
  });

  it("prefers a top-level version to metadata.version", () => {
    const withBoth = bodyFactsOf(
      "---\nname: demo\nversion: 2.0.0\nmetadata:\n  version: 1.0.0\n---\nbody"
    );
    expect(withBoth.frontmatter.version).toBe("2.0.0");
    const nested = bodyFactsOf(
      "---\nname: demo\nmetadata:\n  author: me\n  version: 1.0.0\n---\nbody"
    );
    expect(nested.frontmatter.version).toBe("1.0.0");
    // A version of something else, nested under another key.
    const other = bodyFactsOf(
      "---\nname: demo\nrequires:\n  version: 3\n---\nbody"
    );
    expect(other.frontmatter.version).toBeNull();
  });

  it("reads a folded compatibility and ignores an empty requirement", () => {
    const facts = bodyFactsOf(
      "---\nname: demo\ncompatibility: >-\n  Requires git\n  and docker.\ntools: []\n---\nbody"
    );
    expect(facts.frontmatter.compatibility).toBe("Requires git and docker.");
    expect(facts.frontmatter.requirementFields).toEqual(["compatibility"]);
  });

  it("names the folder of SKILL.md", () => {
    expect(skillFacts(input({ bodyPath: "skills/pdf/SKILL.md" })).folder).toBe(
      "skills/pdf"
    );
    expect(skillFacts(input({ bodyPath: "SKILL.md" })).folder).toBe("");
    expect(skillFacts(input()).folder).toBeNull();
  });

  it("takes the trigger from the stored description when the row's is cut", () => {
    const body = [
      "---",
      "name: demo",
      "description: 'Tunes costs through memory",
      "  settings. Use when reading a bill.'",
      "---",
      "body",
    ].join("\n");
    const facts = skillFacts(
      input({ description: "'Tunes costs through memory", body })
    );
    expect(facts.trigger).toBe("Use when reading a bill.");
    // Without a stored file the row is all there is.
    expect(
      skillFacts(input({ description: "Tunes costs. Use when billed." }))
        .trigger
    ).toBe("Use when billed.");
  });
});

// A SKILL.md that meets every criterion; each test below breaks one thing.
function skillFile({
  frontmatter = [
    "name: demo",
    "description: Demo skill. Use when testing the checklist.",
    "license: MIT",
    "allowed-tools: Read",
    "version: 1.0.0",
  ],
  steps = ["1. One", "2. Two", "3. Three"],
  code = [`${FENCE}bash`, "echo hi", FENCE],
  filler = [words(200)],
}: {
  frontmatter?: string[];
  steps?: string[];
  code?: string[];
  filler?: string[];
} = {}) {
  return [
    "---",
    ...frontmatter,
    "---",
    "# Demo",
    ...steps,
    ...code,
    ...filler,
  ].join("\n");
}

const passing = (overrides: Partial<SkillFactsInput> = {}) =>
  input({
    body: skillFile(),
    bodyPath: "skills/demo/SKILL.md",
    repoLicense: "MIT",
    ...overrides,
  });

function failedIds(skill: SkillFactsInput) {
  const checklist = skillChecklist(skill);
  if (!checklist) {
    throw new Error("expected a checklist");
  }
  return checklist.items.filter((item) => !item.passed).map(({ id }) => id);
}

const withoutField = (field: string) =>
  skillFile().replace(new RegExp(`^${field}:.*\\n`, "m"), "");

describe("skillChecklist", () => {
  it("has no checklist for a skill without a stored SKILL.md", () => {
    expect(skillChecklist(input())).toBeNull();
  });

  it("passes every criterion for a file that meets them all", () => {
    const checklist = skillChecklist(passing());
    expect(checklist?.total).toBe(CHECKLIST_CRITERIA.length);
    expect(checklist?.passed).toBe(CHECKLIST_CRITERIA.length);
    expect(checklist?.items.map(({ id }) => id)).toEqual(
      CHECKLIST_CRITERIA.map(({ id }) => id)
    );
  });

  it("counts what passed", () => {
    const checklist = skillChecklist(
      passing({ name: "Demo Skill", body: withoutField("version") })
    );
    expect(checklist?.passed).toBe(CHECKLIST_CRITERIA.length - 2);
    expect(checklist?.total).toBe(CHECKLIST_CRITERIA.length);
  });

  it("gives every result a reason, and every criterion a method", () => {
    const results = [
      ...skillChecklist(passing())!.items,
      ...skillChecklist(
        passing({ body: "# Bare\n\nNo frontmatter here.", repoLicense: null })
      )!.items,
    ];
    for (const item of results) {
      expect(item.reason.length).toBeGreaterThan(10);
    }
    for (const criterion of CHECKLIST_CRITERIA) {
      expect(criterion.label).not.toBe("");
      expect(criterion.method.length).toBeGreaterThan(20);
    }
    const ids = CHECKLIST_CRITERIA.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("fails when-to-use for a description that names no trigger", () => {
    const body = skillFile().replace(" Use when testing the checklist.", "");
    expect(failedIds(passing({ body }))).toEqual(["when-to-use"]);
  });

  it("fails example without a code block", () => {
    expect(failedIds(passing({ body: skillFile({ code: [] }) }))).toEqual([
      "example",
    ]);
  });

  it("fails steps below three numbered items", () => {
    const body = skillFile({ steps: ["1. One", "2. Two", "- Three"] });
    expect(failedIds(passing({ body }))).toEqual(["steps"]);
  });

  it("does not count numbered lines inside a code block as steps", () => {
    const body = skillFile({
      steps: [],
      code: [FENCE, "1. One", "2. Two", "3. Three", FENCE],
    });
    expect(failedIds(passing({ body }))).toEqual(["steps"]);
  });

  it("fails length under 200 words or over 500 lines, not at the limits", () => {
    // "# Demo", three steps of two words and "echo hi" make 10 words; the
    // fence lines make 2 more.
    const short = skillFile({ filler: [words(187)] });
    expect(failedIds(passing({ body: short }))).toEqual(["length"]);
    const enough = skillFile({ filler: [words(188)] });
    expect(failedIds(passing({ body: enough }))).toEqual([]);

    // Seven lines come before the filler.
    const lines = (count: number) =>
      Array.from({ length: count }, () => "one two three");
    expect(
      failedIds(passing({ body: skillFile({ filler: lines(493) }) }))
    ).toEqual([]);
    expect(
      failedIds(passing({ body: skillFile({ filler: lines(494) }) }))
    ).toEqual(["length"]);
  });

  it.each([
    ["Pair Programming", "skills/pair-programming/SKILL.md"],
    ["pdf--tools", "skills/pdf--tools/SKILL.md"],
    ["-pdf", "skills/-pdf/SKILL.md"],
    ["n8n:create-pr", "skills/create-pr/SKILL.md"],
    ["a".repeat(65), `skills/${"a".repeat(65)}/SKILL.md`],
    ["pdf", "skills/pdf-tools/SKILL.md"],
  ])("fails name for %j in %j", (name, bodyPath) => {
    expect(failedIds(passing({ name, bodyPath }))).toEqual(["name"]);
  });

  it.each([
    ["pdf", "skills/pdf/SKILL.md"],
    ["a".repeat(64), `${"a".repeat(64)}/SKILL.md`],
    ["web3-tools", "SKILL.md"],
  ])("passes name for %j in %j", (name, bodyPath) => {
    expect(failedIds(passing({ name, bodyPath }))).toEqual([]);
  });

  it("takes a license from the frontmatter or from GitHub", () => {
    const undeclared = withoutField("license");
    expect(failedIds(passing({ body: undeclared }))).toEqual([]);
    expect(failedIds(passing({ repoLicense: null }))).toEqual([]);
    expect(failedIds(passing({ body: undeclared, repoLicense: null }))).toEqual(
      ["license"]
    );
    // GitHub found a license file it could not classify.
    expect(
      failedIds(passing({ body: undeclared, repoLicense: "NOASSERTION" }))
    ).toEqual(["license"]);
  });

  it("fails requirements when no field names them", () => {
    expect(failedIds(passing({ body: withoutField("allowed-tools") }))).toEqual(
      ["requirements"]
    );
    const emptyList = skillFile().replace("allowed-tools: Read", "tools: []");
    expect(failedIds(passing({ body: emptyList }))).toEqual(["requirements"]);
    const compatibility = skillFile().replace(
      "allowed-tools: Read",
      "compatibility: Requires git"
    );
    expect(failedIds(passing({ body: compatibility }))).toEqual([]);
  });

  it("fails version when the frontmatter has none", () => {
    expect(failedIds(passing({ body: withoutField("version") }))).toEqual([
      "version",
    ]);
  });
});

// The paragraph for a skill, with the install command its page would build.
function answer(
  skill: Partial<SkillFactsInput>,
  published: Partial<SkillAnswerInput> = {}
) {
  const row = input(skill);
  return skillAnswer({
    skill: row,
    facts: skillFacts(row),
    repo: "acme/skills",
    stars: 0,
    copyRepos: 0,
    primaryRepo: null,
    installCommand: buildInstallCommands("acme/skills", row.name).npm,
    ...published,
  });
}

const markdown = (frontmatter: string[], ...lines: string[]) =>
  ["---", "name: demo", ...frontmatter, "---", ...lines].join("\n");

const SCRIPTS = "scripts/a.py scripts/b.py scripts/c.py";

describe("skillAnswer", () => {
  it("says what the skill is, who publishes it, what it needs and how to install it", () => {
    expect(
      answer(
        {
          name: "pdf",
          body: markdown(
            ["allowed-tools: Bash(git add:*), Bash(ls), Read"],
            SCRIPTS,
            "[guide](guide.md)",
            ...[FENCE, "x", FENCE],
            ...[FENCE, "y", FENCE]
          ),
          repoLicense: "MIT",
        },
        { stars: 190114, copyRepos: 13 }
      )
    ).toBe(
      "pdf is an agent skill published on GitHub in acme/skills (190,114 stars). Its SKILL.md is 10 words long, has 2 code blocks and refers to 3 scripts and one other file. It asks for the Bash and Read tools. The repository's license is MIT. 13 other repositories carry a copy. Install it with npx skills add acme/skills --skill pdf."
    );
  });

  it("says that a skill was removed instead of how to install it", () => {
    const text = answer(
      { name: "pdf", body: markdown([], SCRIPTS) },
      { installCommand: null }
    );
    expect(text).toMatch(
      /^pdf is an agent skill published on GitHub in acme\/skills\. .* It has since been removed from that repository, so the command that installed it no longer works\.$/
    );
    expect(text).not.toContain("npx skills add");
  });

  it("sends no one to GitHub for a removed skill without a stored copy", () => {
    expect(
      answer({ repoLicense: "NOASSERTION" }, { installCommand: null })
    ).toBe(
      "demo is an agent skill published on GitHub in acme/skills. This directory stores no copy of its SKILL.md. It has since been removed from that repository, so the command that installed it no longer works."
    );
  });

  it("leaves out what is unknown: no body, license, star or copy", () => {
    expect(answer({ repoLicense: "NOASSERTION" })).toBe(
      "demo is an agent skill published on GitHub in acme/skills. This directory stores no copy of its SKILL.md, so read the file on GitHub before you install. Install it with npx skills add acme/skills --skill demo."
    );
  });

  it("writes one as a word, and quotes a name with spaces in the command", () => {
    const text = answer(
      { name: "Pair Programming", body: `${FENCE}\nscripts/a.py\n${FENCE}` },
      { stars: 1, copyRepos: 1 }
    );
    expect(text).toContain("Pair Programming is an agent skill");
    expect(text).toContain("(1 star)");
    expect(text).toContain("has one code block and refers to one script.");
    expect(text).toContain("One other repository carries a copy.");
    expect(text).toContain('--skill "Pair Programming".');
  });

  it("measures a text without spaces between words in lines", () => {
    const text = answer({
      name: "全屋定制不踩雷",
      body: "# 全屋定制\n\n先看板材，再看五金。\n",
    });
    expect(text).toContain("全屋定制不踩雷 is an agent skill");
    expect(text).toMatch(/is \d+ lines long\./);
  });

  it("names the repository a copy comes from", () => {
    expect(
      answer({ body: "text" }, { primaryRepo: "anthropics/skills" })
    ).toContain("The same skill is also published in anthropics/skills.");
  });

  it.each([
    [[], "Its frontmatter declares no required tools or setup."],
    [["allowed-tools: Read"], "It asks for the Read tool."],
    [
      ["allowed-tools: Read, Grep, Glob, Bash"],
      "It asks for 4 tools, including Read, Grep and Glob.",
    ],
    [
      ["allowed-tools: mcp__a__b, Read"],
      "It asks for 2 tools, including Read.",
    ],
    [["allowed-tools: mcp__a__b"], "It asks for one MCP tool."],
    [
      ["compatibility: Requires git. Works offline."],
      "Its compatibility note says “Requires git”.",
    ],
    [
      [`compatibility: ${words(40)}`],
      "It lists its requirements in the frontmatter.",
    ],
  ])("says what a skill with %j needs", (frontmatter, sentence) => {
    expect(answer({ body: markdown(frontmatter, "text") })).toContain(sentence);
  });

  it("takes the skill's own license before the repository's", () => {
    const withLicense = (license: string) =>
      answer({
        body: markdown([`license: ${license}`], "text"),
        repoLicense: "MIT",
      });
    expect(withLicense("Apache-2.0 license")).toContain(
      "The skill's license is Apache-2.0."
    );
    // Neither names a license nor lets the repository's stand for the skill.
    expect(withLicense("Complete terms in LICENSE.txt")).not.toContain(
      "license is"
    );
  });

  it("stays within 30 to 60 words and has the command once", () => {
    const shortest = answer({ body: "text" });
    const longest = answer(
      {
        name: "A Very Long Skill Name With Many Words",
        body: markdown(
          ["allowed-tools: Read, Grep, Glob, Bash", "license: MIT"],
          SCRIPTS,
          "[guide](guide.md) [more](more.md)",
          ...[FENCE, "x", FENCE],
          ...[FENCE, "y", FENCE]
        ),
      },
      { stars: 12345, copyRepos: 13 }
    );
    for (const text of [shortest, longest, answer({})]) {
      const count = text.split(/\s+/).length;
      expect(count).toBeGreaterThanOrEqual(30);
      expect(count).toBeLessThanOrEqual(60);
      expect(text.split("npx skills add")).toHaveLength(2);
    }
    expect(longest).toContain("13 other repositories carry a copy.");
  });
});
