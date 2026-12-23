import { describe, expect, it } from "vitest";

import {
  CHECKLIST_CRITERIA,
  skillChecklist,
  skillFacts,
  skillTrigger,
  type SkillFactsInput,
} from "./skill-facts";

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
