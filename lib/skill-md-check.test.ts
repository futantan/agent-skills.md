import {
  EXAMPLE,
  EXAMPLE_FOLDER,
  TEMPLATE,
  TEMPLATE_FOLDER,
} from "@/app/tools/skill-md-validator/samples";
import { describe, expect, it } from "vitest";
import { skillChecklist } from "./skill-facts";
import { checkSkillMd, skillMdSource, suggestName } from "./skill-md-check";
import { parseFrontmatter } from "./skills-parser";

const BODY = "\n# Title\n\nDo the thing.\n";
const file = (frontmatter: string) => `---\n${frontmatter}\n---\n${BODY}`;
const VALID = "name: my-skill\ndescription: Does a thing. Use when asked.";

// What is not a pass, as "status line title".
const findings = (contents: string, folder = "my-skill") =>
  checkSkillMd(contents, folder)
    .filter(({ status }) => status !== "pass")
    .map(({ status, line, title }) => `${status} ${line ?? "-"} ${title}`);

const named = (name: string, folder = name) =>
  findings(file(`name: ${name}\ndescription: Does a thing.`), folder);
const with_ = (fields: string) => findings(file(`${VALID}\n${fields}`));
const problemsOf = (contents: string) =>
  findings(contents).filter((finding) => finding.startsWith("problem"));

describe("the samples on the page", () => {
  it("have no findings", () => {
    expect(findings(EXAMPLE, EXAMPLE_FOLDER)).toEqual([]);
    expect(findings(TEMPLATE, TEMPLATE_FOLDER)).toEqual([]);
  });

  it("include an example that meets the whole checklist", () => {
    const { name = "", description = "" } = parseFrontmatter(EXAMPLE);
    const checklist = skillChecklist({
      name,
      description,
      body: EXAMPLE,
      bodyPath: `${EXAMPLE_FOLDER}/SKILL.md`,
      repoLicense: null,
    });
    expect(checklist?.items.filter((item) => !item.passed)).toEqual([]);
  });
});

describe("frontmatter", () => {
  it("accepts Windows line endings", () => {
    expect(findings(file(VALID).replaceAll("\n", "\r\n"))).toEqual([]);
  });

  it("reports an empty file and nothing else", () => {
    expect(findings("")).toEqual(["problem - The file is empty"]);
    expect(findings("\n  \n")).toEqual(["problem - The file is empty"]);
  });

  it("reports a file without frontmatter", () => {
    expect(findings("# Title\n\nText\n---\n")).toEqual([
      "problem 1 There is no frontmatter",
    ]);
  });

  it("wants the opening --- on the first line", () => {
    expect(findings(`\n${file(VALID)}`)).toEqual([
      "problem 2 The frontmatter does not start on line 1",
    ]);
  });

  it("points at the line after which the closing --- belongs", () => {
    expect(findings(`---\n${VALID}\n${BODY}`)).toEqual([
      "problem 3 The frontmatter is not closed",
    ]);
  });

  it("notes a file without instructions", () => {
    expect(findings(`---\n${VALID}\n---\n`)).toEqual([
      "note - There are no instructions",
    ]);
  });
});

describe("name", () => {
  it("allows 64 characters, not 65", () => {
    expect(named("a".repeat(64))).toEqual([]);
    expect(named("a".repeat(65))).toEqual(["problem 2 name is too long"]);
  });

  it.each(["My-Skill", "my skill", "my_skill", "-my", "my-", "my--skill"])(
    "refuses %s",
    (name) => {
      expect(named(name)).toEqual([
        "problem 2 name has characters that are not allowed",
      ]);
    }
  );

  it("notes letters outside a-z, which the reference validator accepts", () => {
    expect(named("résumé")).toEqual(["note 2 name has letters outside a-z"]);
    // The same word with its accents as characters of their own.
    expect(named("résumé".normalize("NFD"))).toEqual([
      "note 2 name has letters outside a-z",
    ]);
  });

  it("notes a name that YAML reads as a number", () => {
    expect(named("2048")).toEqual(["note 2 YAML reads name as a number"]);
    expect(named('"2048"', "2048")).toEqual([]);
  });

  it("compares it with the folder", () => {
    expect(named("my-skill", "other")).toEqual([
      "problem 2 name does not match the folder",
    ]);
    expect(named("my-skill", "")).toEqual([
      "note 2 name must match the folder",
    ]);
  });

  it("is required, and so is the description", () => {
    expect(findings(file("license: MIT"))).toEqual([
      "problem - name is missing",
      "problem - description is missing",
    ]);
    expect(findings(file('name:\ndescription: ""'))).toEqual([
      "problem 2 name is empty",
      "problem 3 description is empty",
    ]);
  });

  it("suggests a valid one", () => {
    expect(suggestName("  My Résumé_Skill! ")).toBe("my-resume-skill");
    expect(suggestName("技能")).toBeNull();
  });
});

describe("description", () => {
  const described = (description: string) =>
    findings(file(`name: my-skill\ndescription: ${description}`));

  it("allows 1,024 characters, not 1,025", () => {
    expect(described("a".repeat(1024))).toEqual([]);
    expect(described("a".repeat(1025))).toEqual([
      "problem 3 description is too long",
    ]);
  });

  it("counts characters, not UTF-16 units", () => {
    expect(described("🚀".repeat(1024))).toEqual([]);
  });

  it("reads text over several lines", () => {
    const half = "a".repeat(512);
    for (const header of [">-\n  ", "|-\n  ", ""]) {
      // 512 + a space or line break + 511 or 512.
      expect(described(`${header}${half}\n  ${half.slice(1)}`)).toEqual([]);
      expect(described(`${header}${half}\n  ${half}`)).toEqual([
        "problem 3 description is too long",
      ]);
    }
  });

  it("accepts a colon in quotes or a block, not in plain text", () => {
    expect(described('"Use when: asked"')).toEqual([]);
    expect(described("'It''s for: this'")).toEqual([]);
    expect(described(">\n  Use when: asked")).toEqual([]);
    expect(described("See https://example.com at 10:30")).toEqual([]);
    expect(described("Use when: asked")).toEqual([
      "problem 3 The YAML is not valid",
    ]);
  });

  it("notes an XML tag", () => {
    expect(described("Opens <branch> now")).toEqual([
      "note 3 description contains a tag",
    ]);
    expect(described("Keeps it 1 < 2 and 3 > 2")).toEqual([]);
  });
});

describe("YAML", () => {
  it.each([
    ["a tab as indentation", "metadata:\n\tversion: x", 5],
    ["a quote that is not closed", 'license: "MIT', 4],
    ["text after the closing quote", 'license: "MIT" or later', 4],
    ["a list that is not closed", "allowed-tools: [Read, Grep", 4],
    ["text after a list", "argument-hint: [file] [format]", 4],
    ["a glob that YAML takes for an alias", "paths: *.ts", 4],
    ["no space after the colon", "license:MIT", 4],
    ["a line that is no field", "some words", 4],
    ["a field given twice", "license: MIT\nlicense: MIT", 5],
    ["an indented field", 'license: "MIT"\n compatibility: git', 5],
  ])("reports %s", (_, fields, line) => {
    expect(problemsOf(file(`${VALID}\n${fields}`))).toContain(
      `problem ${line} The YAML is not valid`
    );
  });

  it("accepts comments, nested lists and maps", () => {
    const hooks = [
      "# a comment",
      "hooks:",
      "  PreToolUse:",
      '    - matcher: "Bash"',
      "      hooks:",
      "        - type: command",
      "          command: ./check.sh # why",
      "paths:",
      '- "src/**/*.ts"',
      'metadata: { author: me, "tags": "a, b" }',
    ].join("\n");
    expect(with_(hooks)).toEqual(["note 5 2 fields are for Claude Code"]);
  });

  it("goes on after an error", () => {
    expect(
      findings(file("name: My Skill\ndescription: Use when: asked"), "my-skill")
    ).toEqual([
      "problem 3 The YAML is not valid",
      "problem 2 name has characters that are not allowed",
      "problem 2 name does not match the folder",
    ]);
  });
});

describe("optional fields", () => {
  it("allows 500 characters of compatibility, not 501", () => {
    expect(with_(`compatibility: ${"a".repeat(500)}`)).toEqual([]);
    expect(with_(`compatibility: ${"a".repeat(501)}`)).toEqual([
      "problem 4 compatibility is too long",
    ]);
    expect(with_("compatibility:")).toEqual([
      "problem 4 compatibility is empty",
    ]);
  });

  it("checks their types", () => {
    expect(with_("metadata: v1")).toEqual(["problem 4 metadata is not a map"]);
    expect(with_("license:\n  - MIT")).toEqual([
      "problem 4 license is not text",
    ]);
    expect(with_("metadata:\n  author: me\n  version: 1.0")).toEqual([
      "note 6 metadata has values that are not text",
    ]);
    expect(with_("allowed-tools:\n  - Read")).toEqual([
      "note 4 allowed-tools is a list",
    ]);
    expect(with_("allowed-tools: Bash(git:*) Read")).toEqual([]);
  });

  it("tells a misspelling from an unknown field and a Claude Code one", () => {
    expect(with_("allowed_tools: Read")).toEqual([
      "problem 4 allowed_tools is not a field",
    ]);
    expect(with_("licence: MIT\nversion: 1.0.0\nmodel: opus")).toEqual([
      "problem 4 licence is not a field",
      "problem 5 version is not a field",
      "note 6 model is a Claude Code field",
    ]);
  });

  it("does not take a variant for a misspelling", () => {
    const [variant] = checkSkillMd(
      file(`${VALID}\ndescription-ja: テスト`)
    ).filter(({ title }) => title === "description-ja is not a field");
    expect(variant.fix).toContain("metadata");
  });
});

describe("skillMdSource", () => {
  const raw = "https://raw.githubusercontent.com/o/r/main/skills/pdf/SKILL.md";

  it.each([
    "https://github.com/o/r/blob/main/skills/pdf/SKILL.md?plain=1#L3",
    "github.com/o/r/blob/main/skills/pdf/SKILL.md",
    "https://github.com/o/r/raw/main/skills/pdf/SKILL.md",
    "https://github.com/o/r/tree/main/skills/pdf",
    raw,
  ])("reads %s", (link) => {
    expect(skillMdSource(link)).toEqual({ url: raw, folder: "pdf" });
  });

  it("knows no folder at the root of a repository", () => {
    for (const branch of ["main", "refs/heads/main"]) {
      const url = `https://raw.githubusercontent.com/o/r/${branch}/SKILL.md`;
      expect(skillMdSource(url)).toEqual({ url, folder: "" });
    }
  });

  it.each([
    "",
    "not a link",
    "https://github.com/o/r",
    "https://github.com/o/r/blob/main/README.md",
    "https://example.com/o/r/blob/main/SKILL.md",
    "https://github.com.evil.com/o/r/blob/main/SKILL.md",
  ])("refuses %j", (link) => {
    expect(skillMdSource(link)).toBeNull();
  });
});
