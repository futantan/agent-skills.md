// Facts and a documentation checklist for a skill page, computed from the
// stored SKILL.md and the row beside it. Nothing here reads the network or the
// database, and nothing is a judgement: every value can be checked against the
// file the page shows.

import {
  MIN_BODY_WORDS,
  countWords,
  stripFrontmatter,
} from "./skill-selection";
import { isRealLicense } from "./skill-seo";
import { parseFrontmatter } from "./skills-parser";

export const WORDS_PER_MINUTE = 200;
export const MIN_NUMBERED_STEPS = 3;
// The specification's advice for the size of SKILL.md itself.
export const MAX_BODY_LINES = 500;
export const MAX_NAME_LENGTH = 64;

// Frontmatter keys that say what a skill needs. The first two are in the
// specification; the others are in common use.
export const REQUIREMENT_FIELDS = [
  "allowed-tools",
  "compatibility",
  "tools",
  "requires",
  "dependencies",
];

// Folders the Agent Skills specification and common practice use for the
// files a skill bundles next to its SKILL.md.
export const BUNDLED_FOLDERS = [
  "scripts",
  "references",
  "reference",
  "assets",
  "templates",
  "examples",
  "resources",
];

export type SkillFactsInput = {
  name: string;
  description: string;
  // SKILL.md as stored, frontmatter included. Null when none was fetched.
  body: string | null;
  bodyPath: string | null;
  // GitHub's SPDX id for the repository, or NOASSERTION.
  repoLicense: string | null;
};

export type SkillFrontmatterFacts = {
  // Top-level keys in the order the file has them.
  fields: string[];
  // The description in full, also when it runs over several lines.
  description: string | null;
  license: string | null;
  version: string | null;
  compatibility: string | null;
  allowedTools: string[];
  // The REQUIREMENT_FIELDS that are present with a value.
  requirementFields: string[];
};

export type SkillBodyFacts = {
  words: number;
  lines: number;
  readingMinutes: number;
  // Headings outside code blocks.
  sections: number;
  // Items of numbered lists outside code blocks.
  numberedSteps: number;
  codeBlocks: number;
  // Most used first.
  codeLanguages: string[];
  referencedFiles: string[];
  frontmatter: SkillFrontmatterFacts;
};

export type SkillFacts = {
  // The part of the description that says when to use the skill.
  trigger: string | null;
  // Folder of SKILL.md inside the repository; "" for the repository root.
  folder: string | null;
  body: SkillBodyFacts | null;
};

function stripQuotes(value: string) {
  const quoted =
    value.length >= 2 &&
    ((value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'")));
  return quoted ? value.slice(1, -1) : value;
}

type FrontmatterEntry = {
  // What follows the colon on the key's own line.
  inline: string;
  // The lines below that belong to the key: indented ones and list items.
  nested: string[];
};

// Top-level keys of the frontmatter with their raw values. parseFrontmatter in
// lib/skills-parser.ts reads name, description and metadata only, so the other
// keys are read here; neither is a YAML parser.
function frontmatterEntries(contents: string) {
  const lines = contents.split("\n");
  const entries = new Map<string, FrontmatterEntry>();
  if (lines[0]?.trim() !== "---") {
    return entries;
  }
  let current: FrontmatterEntry | null = null;
  for (const rawLine of lines.slice(1)) {
    const line = rawLine.trim();
    if (line === "---") {
      break;
    }
    if (!line || line.startsWith("#")) {
      continue;
    }
    const indented = /^\s/.test(rawLine);
    if (indented || line.startsWith("- ")) {
      current?.nested.push(line);
      continue;
    }
    const key = /^([A-Za-z_][\w.-]*)\s*:(.*)$/.exec(line);
    if (!key) {
      current = null;
      continue;
    }
    current = { inline: key[2].trim(), nested: [] };
    entries.set(key[1], current);
  }
  return entries;
}

const BLOCK_SCALAR_HEADER = /^[|>][+\-\d]*$/;

// A key's value when it is text: on the key's line, or a block scalar below
// it. A list or a mapping is not text.
function scalarValue(entry: FrontmatterEntry | undefined) {
  if (!entry) {
    return null;
  }
  if (BLOCK_SCALAR_HEADER.test(entry.inline)) {
    return entry.nested.join(" ").trim() || null;
  }
  if (!entry.inline || /^[[{]/.test(entry.inline)) {
    return null;
  }
  return stripQuotes(entry.inline).trim() || null;
}

// Splits on commas and spaces that are not inside parentheses, so that
// `Bash(git add:*, git commit:*) Read` is two tools.
function splitOutsideParentheses(value: string) {
  const parts: string[] = [];
  let depth = 0;
  let part = "";
  for (const character of value) {
    if (character === "(") {
      depth += 1;
    } else if (character === ")") {
      depth = Math.max(0, depth - 1);
    }
    if (depth === 0 && /[,\s]/.test(character)) {
      parts.push(part);
      part = "";
    } else {
      part += character;
    }
  }
  return [...parts, part];
}

// A key's value when it is a list: `a, b`, `a b`, `[a, b]` or `- a` lines.
function listValue(entry: FrontmatterEntry | undefined) {
  if (!entry) {
    return [];
  }
  const inline = entry.inline.replace(/^\[(.*)\]$/, "$1");
  const items = inline
    ? splitOutsideParentheses(inline)
    : entry.nested
        .filter((line) => line.startsWith("- "))
        .map((line) => line.slice(2));
  // Quotes go item by item: `"Read", "Grep"` and `"Read, Grep"` are both two.
  return [
    ...new Set(items.map((item) => item.replace(/^["']|["']$/g, "").trim())),
  ].filter(Boolean);
}

function hasValue({ inline, nested }: FrontmatterEntry) {
  return nested.length > 0 || !/^(?:\[\s*\]|""|''|)$/.test(inline);
}

// Unlike other values, a description may be plain text that continues on the
// lines below its key.
function descriptionValue(entry: FrontmatterEntry | undefined) {
  if (!entry || BLOCK_SCALAR_HEADER.test(entry.inline)) {
    return scalarValue(entry);
  }
  const text = [entry.inline, ...entry.nested].join(" ").trim();
  return stripQuotes(text).trim() || null;
}

function frontmatterFacts(contents: string): SkillFrontmatterFacts {
  const entries = frontmatterEntries(contents);
  return {
    fields: [...entries.keys()],
    description: descriptionValue(entries.get("description")),
    license: scalarValue(entries.get("license")),
    version:
      scalarValue(entries.get("version")) ??
      (parseFrontmatter(contents).metadata?.version?.trim() || null),
    compatibility: scalarValue(entries.get("compatibility")),
    allowedTools: listValue(entries.get("allowed-tools")),
    requirementFields: REQUIREMENT_FIELDS.filter((field) => {
      const entry = entries.get(field);
      return entry !== undefined && hasValue(entry);
    }),
  };
}

type MarkdownScan = {
  sections: number;
  numberedSteps: number;
  codeBlocks: number;
  codeLanguages: string[];
  // The text outside code blocks.
  prose: string;
};

// One pass over the lines. A fence may be indented, as it is inside a list
// item, and closes on a line of the same character at least as long.
function scanMarkdown(text: string): MarkdownScan {
  const languageCounts = new Map<string, number>();
  const prose: string[] = [];
  let sections = 0;
  let numberedSteps = 0;
  let codeBlocks = 0;
  let fence: { character: string; length: number } | null = null;

  for (const line of text.split("\n")) {
    const marker = /^\s*(?:>\s*)*(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (
        marker &&
        marker[1][0] === fence.character &&
        marker[1].length >= fence.length &&
        !marker[2].trim()
      ) {
        fence = null;
      }
      continue;
    }
    // Backticks after a backtick fence make it inline code, not a block.
    if (marker && !(marker[1][0] === "`" && marker[2].includes("`"))) {
      fence = { character: marker[1][0], length: marker[1].length };
      codeBlocks += 1;
      const language = /^[\w+#.-]+/.exec(
        marker[2].trim().replace(/^\{\.?/, "")
      );
      if (language) {
        const name = language[0].toLowerCase();
        languageCounts.set(name, (languageCounts.get(name) ?? 0) + 1);
      }
      continue;
    }
    if (/^ {0,3}#{1,6}\s+\S/.test(line)) {
      sections += 1;
    } else if (/^\s*(?:>\s*)*\d{1,3}[.)]\s+\S/.test(line)) {
      numberedSteps += 1;
    }
    prose.push(line);
  }

  return {
    sections,
    numberedSteps,
    codeBlocks,
    // A stable sort: equal counts stay in the order of first use.
    codeLanguages: [...languageCounts]
      .sort((left, right) => right[1] - left[1])
      .map(([name]) => name),
    prose: prose.join("\n"),
  };
}

const FILE_EXTENSION = /\.[A-Za-z0-9]{1,8}$/;
const MARKDOWN_LINK = /\[[^\]\n]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"\n]*")?\s*\)/g;
// `scripts/x.py` at the start of a path, after `./`, or after a variable such
// as `${CLAUDE_SKILL_DIR}/`, `$SKILL_DIR/`, `{baseDir}/` or `<skill-dir>/`. A
// path below another folder, as in `src/scripts/x.py`, is the reader's file.
const BUNDLED_PATH = new RegExp(
  String.raw`(?<![\w./~-])(?:\.\/|\$\{[\w.]+\}\/|\$\w+\/|\{[\w.-]+\}\/|<[\w.-]+>\/)?((?:${BUNDLED_FOLDERS.join("|")})\/[\w./-]*[\w-]\.[A-Za-z0-9]{1,8})(?![\w/])`,
  "g"
);

function normalizePath(path: string) {
  const segments: string[] = [];
  for (const segment of path.split("/")) {
    if (segment === "..") {
      if (!segments.length || segments.at(-1) === "..") {
        segments.push("..");
      } else {
        segments.pop();
      }
    } else if (segment && segment !== ".") {
      segments.push(segment);
    }
  }
  return segments.join("/");
}

// Files the text points at: targets of relative Markdown links, and paths
// below a bundled folder wherever they appear, code blocks included, since a
// script is usually named in the command that runs it.
function referencedFiles(text: string, prose: string) {
  const linked = [...prose.matchAll(MARKDOWN_LINK)]
    .map((match) => match[1].replace(/[?#].*$/, ""))
    .filter(
      (target) =>
        target &&
        !/^[a-z][a-z0-9+.-]*:/i.test(target) &&
        !target.startsWith("/") &&
        !target.startsWith("~") &&
        !/[${}<>*]/.test(target) &&
        FILE_EXTENSION.test(target)
    );
  const bundled = [...text.matchAll(BUNDLED_PATH)].map((match) => match[1]);
  return [...new Set([...linked, ...bundled].map(normalizePath))]
    .filter((path) => path && path !== "SKILL.md")
    .sort();
}

function bodyFacts(storedBody: string): SkillBodyFacts | null {
  const contents = storedBody.replaceAll("\r\n", "\n");
  const text = stripFrontmatter(contents);
  const words = countWords(text);
  if (words === 0) {
    return null;
  }
  const { prose, ...scan } = scanMarkdown(text);
  return {
    words,
    lines: text.split("\n").length,
    readingMinutes: Math.max(1, Math.ceil(words / WORDS_PER_MINUTE)),
    ...scan,
    referencedFiles: referencedFiles(text, prose),
    frontmatter: frontmatterFacts(contents),
  };
}

// "Use when", "should be used when", "Triggers on", "Activate for" and the
// like, or a sentence that opens with "When". Only a few filler words may sit
// between the verb and the condition, so "tools you use to deploy" is not one.
const TRIGGER_PHRASE = new RegExp(
  [
    String.raw`\b(?:use|used|invoke[sd]?|activate[sd]?|appl(?:y|ies|ied)|load(?:ed)?|trigger(?:s|ed)?)(?:\s+(?:this|the|it|skill|only|also|always|proactively|automatically)){0,3}\s+(?:when|whenever|if|for|on|after|before|while|during)\b`,
    String.raw`\btriggers?(?:\s+(?:phrases|words|terms|keywords))?\s*(?::|include\b)`,
    String.raw`^when(?:ever)?\b`,
    // Chinese and Japanese: "use when…", "suitable for…", "trigger…".
    String.raw`当[^。；]{1,80}?时|適用於|适用于|适用场景|使用场景|触发|觸發|のときに使用|場合に使用|ときに使う`,
  ].join("|"),
  "iu"
);

// Sentence ends: western punctuation before a capital, or CJK punctuation.
const SENTENCE_BREAK = /(?<=[.!?])\s+(?=["'“(\[]?\p{Lu})|(?<=[。！？])\s*/u;
const ABBREVIATION_END = /\b(?:e\.g|i\.e|vs|cf)\.$/i;

function sentencesOf(text: string) {
  const sentences: string[] = [];
  for (const piece of text.split(SENTENCE_BREAK)) {
    const previous = sentences.at(-1);
    if (previous !== undefined && ABBREVIATION_END.test(previous)) {
      sentences[sentences.length - 1] = `${previous} ${piece}`;
    } else if (piece.trim()) {
      sentences.push(piece.trim());
    }
  }
  return sentences;
}

// A clause that ends just before the trigger phrase, as in "Builds charts;
// use when …", is left out.
function fromTriggerClause(sentence: string) {
  const match = TRIGGER_PHRASE.exec(sentence);
  if (!match) {
    return null;
  }
  const before = sentence.slice(0, match.index);
  const cut = /[;:,—–]\s*$|\s-\s*$/.test(before) ? match.index : 0;
  const clause = sentence.slice(cut).trim();
  return clause.charAt(0).toUpperCase() + clause.slice(1);
}

export function skillTrigger(description: string) {
  const clauses = sentencesOf(description.replace(/\s+/g, " ").trim())
    .map(fromTriggerClause)
    .filter((clause) => clause !== null);
  return clauses.length ? clauses.join(" ") : null;
}

function skillFolder(bodyPath: string | null) {
  if (!bodyPath) {
    return null;
  }
  return bodyPath.split("/").slice(0, -1).join("/");
}

// The stored SKILL.md's own description is preferred to the row's: the row is
// written by the repository sync, which may have read another file or cut a
// description that runs over several lines.
export function skillFacts(input: SkillFactsInput): SkillFacts {
  const body = input.body ? bodyFacts(input.body) : null;
  return {
    trigger: skillTrigger(body?.frontmatter.description ?? input.description),
    folder: skillFolder(input.bodyPath),
    body,
  };
}

type ChecklistContext = {
  input: SkillFactsInput;
  facts: SkillFacts;
  body: SkillBodyFacts;
};

type Verdict = { passed: boolean; reason: string };

export type ChecklistCriterion = {
  id: string;
  // What a skill that passes does.
  label: string;
  // How the check is decided, for /methodology.
  method: string;
  check: (context: ChecklistContext) => Verdict;
};

const count = (value: number, singular: string, plural = `${singular}s`) =>
  `${value.toLocaleString("en-US")} ${value === 1 ? singular : plural}`;

function excerpt(text: string, limit: number) {
  if (text.length <= limit) {
    return text;
  }
  const cut = text.slice(0, limit);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > limit / 2 ? cut.slice(0, lastSpace) : cut).replace(/[\s.,;:]+$/, "")}…`;
}

const SPEC_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const NO_LICENSE = /^(?:unknown|none|n\/?a)$/i;

// Each criterion is decided from the stored SKILL.md and row alone, and its
// reason names what was found, so a reader can check it against the file.
// /methodology renders this list: change a rule here and the page follows.
export const CHECKLIST_CRITERIA: readonly ChecklistCriterion[] = [
  {
    id: "when-to-use",
    label: "Says when to use it",
    method:
      'The description has a clause such as "Use when…", "Use this skill for…", "should be used when…", "Triggers on…", or a sentence that opens with "When…". An agent reads only the name and description before deciding whether to load a skill, so this clause is what makes it load at the right moment.',
    check: ({ facts }) =>
      facts.trigger
        ? {
            passed: true,
            reason: `The description says: “${excerpt(facts.trigger, 80)}”`,
          }
        : {
            passed: false,
            reason:
              "The description has no “use when”, “triggers on” or similar clause.",
          },
  },
  {
    id: "example",
    label: "Shows a command or code example",
    method:
      "The body has at least one fenced code block, opened by three backticks or three tildes, wherever it sits: at the top level, inside a list or inside a quote.",
    check: ({ body }) =>
      body.codeBlocks > 0
        ? {
            passed: true,
            reason: `${count(body.codeBlocks, "fenced code block")} in the body.`,
          }
        : { passed: false, reason: "The body has no fenced code block." },
  },
  {
    id: "steps",
    label: "Gives numbered steps",
    method: `The body has at least ${MIN_NUMBERED_STEPS} numbered list items (lines that start with "1." or "1)") outside code blocks.`,
    check: ({ body }) =>
      body.numberedSteps >= MIN_NUMBERED_STEPS
        ? {
            passed: true,
            reason: `${count(body.numberedSteps, "numbered list item")} in the body.`,
          }
        : {
            passed: false,
            reason: `${count(body.numberedSteps, "numbered list item")} in the body; the check asks for ${MIN_NUMBERED_STEPS}.`,
          },
  },
  {
    id: "length",
    label: "Keeps SKILL.md a readable length",
    method: `The body, without frontmatter, has at least ${MIN_BODY_WORDS} words and at most ${MAX_BODY_LINES} lines. ${MIN_BODY_WORDS} words is the least this directory asks of a page it offers to search engines; ${MAX_BODY_LINES} lines is the limit the Agent Skills specification advises before moving detail into separate files.`,
    check: ({ body }) => {
      const size = `${count(body.words, "word")} on ${count(body.lines, "line")}`;
      if (body.words < MIN_BODY_WORDS) {
        return {
          passed: false,
          reason: `${size}; the check asks for at least ${MIN_BODY_WORDS} words.`,
        };
      }
      if (body.lines > MAX_BODY_LINES) {
        return {
          passed: false,
          reason: `${size}; the specification advises at most ${MAX_BODY_LINES} lines.`,
        };
      }
      return {
        passed: true,
        reason: `${size}, within ${MIN_BODY_WORDS} words to ${MAX_BODY_LINES} lines.`,
      };
    },
  },
  {
    id: "name",
    label: "Follows the naming rule",
    method: `The name is at most ${MAX_NAME_LENGTH} characters of lowercase letters, digits and single hyphens, with no hyphen at either end, and is the name of the folder that holds SKILL.md. Both are rules of the Agent Skills specification. A SKILL.md at the root of its repository is checked for the characters only.`,
    check: ({ input, facts }) => {
      const { name } = input;
      if (!SPEC_NAME.test(name)) {
        return {
          passed: false,
          reason: `“${excerpt(name, 40)}” is not all lowercase letters, digits and single hyphens.`,
        };
      }
      if (name.length > MAX_NAME_LENGTH) {
        return {
          passed: false,
          reason: `The name has ${name.length} characters; the specification allows ${MAX_NAME_LENGTH}.`,
        };
      }
      const folderName = facts.folder?.split("/").at(-1);
      if (folderName && folderName !== name) {
        return {
          passed: false,
          reason: `The name is “${name}” but its folder is “${excerpt(folderName, 40)}”.`,
        };
      }
      return {
        passed: true,
        reason: folderName
          ? `“${name}” is lowercase with hyphens and matches its folder.`
          : `“${name}” is lowercase with hyphens.`,
      };
    },
  },
  {
    id: "license",
    label: "States a license",
    method:
      "The frontmatter has a license field, or GitHub detects a license for the repository. A repository whose license GitHub cannot classify does not count.",
    check: ({ input, body }) => {
      const declared = body.frontmatter.license;
      if (declared && !NO_LICENSE.test(declared)) {
        return {
          passed: true,
          reason: `The frontmatter says: ${excerpt(declared, 60)}.`,
        };
      }
      return isRealLicense(input.repoLicense)
        ? {
            passed: true,
            reason: `GitHub detects ${input.repoLicense} for the repository.`,
          }
        : {
            passed: false,
            reason:
              "No license field in the frontmatter, and GitHub detects none for the repository.",
          };
    },
  },
  {
    id: "requirements",
    label: "Declares what it needs",
    method: `The frontmatter has a value for at least one of ${REQUIREMENT_FIELDS.join(", ")}: the tools the skill may run or the environment it expects.`,
    check: ({ body }) =>
      body.frontmatter.requirementFields.length > 0
        ? {
            passed: true,
            reason: `The frontmatter has ${body.frontmatter.requirementFields.join(" and ")}.`,
          }
        : {
            passed: false,
            reason:
              "The frontmatter has no allowed-tools, compatibility or similar field.",
          },
  },
  {
    id: "version",
    label: "Carries a version",
    method:
      "The frontmatter has a version, either as a top-level field or as metadata.version, the place the specification suggests.",
    check: ({ body }) =>
      body.frontmatter.version
        ? {
            passed: true,
            reason: `Version ${excerpt(body.frontmatter.version, 30)} in the frontmatter.`,
          }
        : { passed: false, reason: "No version in the frontmatter." },
  },
];

export type ChecklistItem = Verdict & Pick<ChecklistCriterion, "id" | "label">;

export type SkillChecklist = {
  items: ChecklistItem[];
  passed: number;
  total: number;
};

// Null for a skill without a stored SKILL.md: there is nothing to check.
export function skillChecklist(
  input: SkillFactsInput,
  facts: SkillFacts = skillFacts(input)
): SkillChecklist | null {
  const { body } = facts;
  if (!body) {
    return null;
  }
  const items = CHECKLIST_CRITERIA.map(({ id, label, check }) => ({
    id,
    label,
    ...check({ input, facts, body }),
  }));
  return {
    items,
    passed: items.filter((item) => item.passed).length,
    total: items.length,
  };
}

const ANSWER_MAX_WORDS = 60;
const ANSWER_TOOLS_SHOWN = 3;
const ANSWER_NOTE_WORDS = 12;

const sentenceList = (items: string[]) =>
  items.length > 1
    ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`
    : items.join("");

const countInWords = (value: number, singular: string) =>
  value === 1 ? `one ${singular}` : count(value, singular);

// Scripts that write no spaces between words: a count of words means nothing.
const UNSPACED_LETTER =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/gu;

// removed: the skill is gone from its repository, so there is no file on
// GitHub to send the reader to and nothing to install.
function answerContents(
  { body }: SkillFactsInput,
  facts: SkillFacts,
  removed: boolean
) {
  if (!body) {
    return removed
      ? "This directory stores no copy of its SKILL.md."
      : "This directory stores no copy of its SKILL.md, so read the file on GitHub before you install.";
  }
  if (!facts.body) {
    return "Its SKILL.md has frontmatter and no instructions below it.";
  }
  const { words, lines, codeBlocks, referencedFiles } = facts.body;
  const unspaced = body.match(UNSPACED_LETTER)?.length ?? 0;
  const size = unspaced > words ? count(lines, "line") : count(words, "word");
  const scripts = referencedFiles.filter((path) =>
    /(?:^|\/)scripts\//.test(path)
  ).length;
  const others = referencedFiles.length - scripts;
  const files = [
    ...(scripts > 0 ? [countInWords(scripts, "script")] : []),
    ...(others > 0
      ? [countInWords(others, scripts > 0 ? "other file" : "file")]
      : []),
  ];
  return `Its SKILL.md ${sentenceList([
    `is ${size} long`,
    ...(codeBlocks > 0
      ? [`has ${countInWords(codeBlocks, "code block")}`]
      : []),
    ...(files.length > 0 ? [`refers to ${sentenceList(files)}`] : []),
  ])}.`;
}

function answerNeeds({ body }: SkillFacts) {
  if (!body) {
    return "";
  }
  const { allowedTools, compatibility, requirementFields } = body.frontmatter;
  // `Bash(git add:*)` and `Bash(npm test)` are both the Bash tool.
  const tools = [
    ...new Set(allowedTools.map((tool) => tool.replace(/\(.*$/, ""))),
  ].filter((tool) => /^[A-Za-z][\w:.*-]*$/.test(tool));
  // The name of an MCP tool is an address; it is counted, not spelled out.
  const named = tools.filter((tool) => !tool.startsWith("mcp__"));
  if (tools.length > 0 && named.length === 0) {
    return `It asks for ${countInWords(tools.length, "MCP tool")}.`;
  }
  if (tools.length > Math.min(named.length, ANSWER_TOOLS_SHOWN)) {
    return `It asks for ${tools.length} tools, including ${sentenceList(named.slice(0, ANSWER_TOOLS_SHOWN))}.`;
  }
  if (tools.length > 0) {
    return `It asks for the ${sentenceList(tools)} ${tools.length === 1 ? "tool" : "tools"}.`;
  }
  const note = compatibility ? sentencesOf(compatibility)[0] : undefined;
  if (note && countWords(note) <= ANSWER_NOTE_WORDS) {
    return `Its compatibility note says “${note.replace(/[.。]$/, "")}”.`;
  }
  return requirementFields.length > 0
    ? "It lists its requirements in the frontmatter."
    : "Its frontmatter declares no required tools or setup.";
}

function answerLicense({ repoLicense }: SkillFactsInput, facts: SkillFacts) {
  const declared = facts.body?.frontmatter.license;
  if (declared && !NO_LICENSE.test(declared)) {
    // A sentence such as "Complete terms in LICENSE.txt" names no license, and
    // the repository's own may not apply to the skill then.
    const name = declared.replace(/\s+license$/i, "");
    return /^[\w.+-]+$/.test(name) ? `The skill's license is ${name}.` : "";
  }
  return isRealLicense(repoLicense)
    ? `The repository's license is ${repoLicense}.`
    : "";
}

export type SkillAnswerInput = {
  skill: SkillFactsInput;
  facts: SkillFacts;
  repo: string;
  stars: number;
  // Other repositories that carry a copy of this skill.
  copyRepos: number;
  // The repository this skill is a copy of, when it is one.
  primaryRepo: string | null;
  // Null for a skill that was removed from its repository.
  installCommand: string | null;
};

// The first paragraph of a skill's facts: what it is, who publishes it, what
// it needs and how to install it, in 30 to 60 words. What is not known is left
// out. The install command appears in it once, as given; a skill removed from
// its repository has none, and the paragraph says so instead.
export function skillAnswer({
  skill,
  facts,
  repo,
  stars,
  copyRepos,
  primaryRepo,
  installCommand,
}: SkillAnswerInput) {
  const starred = stars > 0 ? ` (${count(stars, "star")})` : "";
  const intro = `${skill.name} is an agent skill published on GitHub in ${repo}${starred}.`;
  const contents = answerContents(skill, facts, !installCommand);
  const license = answerLicense(skill, facts);
  const needs = answerNeeds(facts);
  let copies = "";
  if (copyRepos > 0) {
    copies =
      copyRepos === 1
        ? "One other repository carries a copy."
        : `${count(copyRepos, "other repository", "other repositories")} carry a copy.`;
  } else if (primaryRepo) {
    copies = `The same skill is also published in ${primaryRepo}.`;
  }
  const install = installCommand
    ? `Install it with ${installCommand}.`
    : "It has since been removed from that repository, so the command that installed it no longer works.";

  const paragraph = (sentences: string[]) =>
    sentences.filter(Boolean).join(" ");
  // Too long: the license goes first, then what the skill needs. Both are
  // among the facts below the paragraph.
  const versions = [
    paragraph([intro, contents, needs, license, copies, install]),
    paragraph([intro, contents, needs, copies, install]),
  ];
  return (
    versions.find((text) => countWords(text) <= ANSWER_MAX_WORDS) ??
    paragraph([intro, contents, copies, install])
  );
}
