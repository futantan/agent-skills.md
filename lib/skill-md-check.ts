// Checks a SKILL.md against the Agent Skills specification, for the validator
// page. Pure functions that run in the browser: nothing here reads the network.
// The documentation checklist is not decided here; that is lib/skill-facts.ts.

import { MAX_NAME_LENGTH } from "./skill-facts";

// https://agentskills.io/specification, read on 2026-12-24.
export const MAX_DESCRIPTION_LENGTH = 1024;
export const MAX_COMPATIBILITY_LENGTH = 500;
export const SPEC_FIELDS = [
  "name",
  "description",
  "license",
  "compatibility",
  "metadata",
  "allowed-tools",
];

// The fields Claude Code reads beyond the specification's six, from
// https://code.claude.com/docs/en/skills#frontmatter-reference, 2026-12-24.
export const CLAUDE_CODE_FIELDS = [
  "when_to_use",
  "argument-hint",
  "arguments",
  "disable-model-invocation",
  "user-invocable",
  "disallowed-tools",
  "model",
  "effort",
  "context",
  "agent",
  "background",
  "hooks",
  "paths",
  "shell",
];

export type FormatStatus = "pass" | "problem" | "note";

export type FormatResult = {
  status: FormatStatus;
  title: string;
  detail?: string;
  fix?: string;
  // Counted from 1, as editors do.
  line?: number;
};

type YamlError = { line: number; message: string; fix: string };

type YamlValue =
  // `type` is what YAML makes of a value without quotes.
  | {
      kind: "scalar";
      type: "text" | "number" | "boolean" | "date";
      text: string;
    }
  | { kind: "null" }
  | { kind: "list"; items: YamlValue[] }
  | { kind: "map"; entries: YamlEntry[] };

type YamlEntry = { key: string; line: number; value: YamlValue };

const NULL_VALUE: YamlValue = { kind: "null" };
const text = (value: string): YamlValue => ({
  kind: "scalar",
  type: "text",
  text: value,
});

const QUOTE_FIX =
  "Write >- after the field name and put the text on the next line, indented by two spaces. Quotes around the whole value work too.";

const BLOCK_HEADER = /^[|>](?:[+-]?[1-9]?|[1-9][+-])(?:[ \t]+#.*)?$/;
const COMMENT_OR_NOTHING = /^[ \t]*(?:#.*)?$/;
// A key at the start of a line: quoted, or plain up to the first colon that
// ends the line or has a space after it.
const KEY =
  /^("(?:[^"\\]|\\.)*"|'(?:[^']|'')*'|(?:[^\s\-?:,[\]{}#&*!|>'"%@`]|[-?:](?=\S))(?:[^:#]|:(?=\S)|(?<=\S)#)*?)[ \t]*:(?=[ \t]|$)(.*)$/;

function resolvePlain(value: string): YamlValue {
  if (/^(?:~|null|Null|NULL|)$/.test(value)) {
    return NULL_VALUE;
  }
  const type = /^(?:true|True|TRUE|false|False|FALSE)$/.test(value)
    ? "boolean"
    : /^[-+]?(?:0b[01_]+|0x[\da-fA-F_]+|0o[0-7_]+|(?:\d[\d_]*(?:\.[\d_]*)?|\.\d[\d_]*)(?:[eE][-+]?\d+)?|\.(?:inf|Inf|INF))$|^\.(?:nan|NaN|NAN)$/.test(
          value
        )
      ? "number"
      : /^\d{4}-\d\d-\d\d(?:$|[Tt ])/.test(value)
        ? "date"
        : "text";
  return { kind: "scalar", type, text: value };
}

const ESCAPES: Record<string, string> = {
  n: "\n",
  t: "\t",
  r: "\r",
  "0": "\0",
  '"': '"',
  "/": "/",
  "\\": "\\",
  " ": " ",
};

function unescape(body: string) {
  return body.replace(
    /\\(?:x([\da-fA-F]{2})|u([\da-fA-F]{4})|U([\da-fA-F]{8})|(\n)|(.))/g,
    (
      whole,
      x?: string,
      u?: string,
      long?: string,
      lineBreak?: string,
      one = ""
    ) => {
      const code = parseInt(x ?? u ?? long ?? "", 16);
      if (lineBreak) {
        return "";
      }
      return code <= 0x10ffff
        ? String.fromCodePoint(code)
        : (ESCAPES[one] ?? whole);
    }
  );
}

// Lines of one value are joined by spaces; each empty line among them stays
// as a line break.
function foldLines(lines: string[]) {
  return lines.reduce((joined, line, index) => {
    if (index === 0) {
      return line;
    }
    if (line === "" && index < lines.length - 1) {
      return `${joined}\n`;
    }
    return joined.endsWith("\n") ? joined + line : `${joined} ${line}`;
  }, "");
}

// Reads the YAML that frontmatter uses: nested keys, lists, quoted, folded and
// literal text, inline [lists] and {maps}. It is not a full YAML parser:
// anchors, tags and `? ` keys are reported as errors. After an error it goes
// on, so that one mistake does not hide the next.
class YamlReader {
  readonly errors: YamlError[] = [];
  private position = 0;

  constructor(
    private readonly lines: string[],
    // The file's line number of lines[0].
    private readonly firstLine: number
  ) {}

  read(): YamlEntry[] {
    const entries: YamlEntry[] = [];
    while (this.skipBlank()) {
      const before = this.position;
      const value = this.readNode(this.indentOf(this.position));
      if (value.kind === "map") {
        entries.push(...value.entries);
      }
      if (this.position === before) {
        this.position += 1;
      }
    }
    return entries;
  }

  private fail(position: number, message: string, fix: string) {
    const line = this.firstLine + position;
    if (!this.errors.some((error) => error.line === line)) {
      this.errors.push({ line, message, fix });
    }
  }

  private indentOf(position: number) {
    return /^ */.exec(this.lines[position])![0].length;
  }

  // Moves to the next line with content; false at the end.
  private skipBlank() {
    while (
      this.position < this.lines.length &&
      COMMENT_OR_NOTHING.test(this.lines[this.position])
    ) {
      this.position += 1;
    }
    return this.position < this.lines.length;
  }

  // The key: value lines, list or text that starts on the current line.
  private readNode(indent: number): YamlValue {
    const content = this.lines[this.position].slice(indent);
    if (/^-(?:[ \t]|$)/.test(content)) {
      return this.readList(indent);
    }
    if (indent === 0 || KEY.test(content) || content.startsWith("\t")) {
      return this.readMap(indent);
    }
    this.position += 1;
    return this.readValue(content, this.position - 1, indent - 1);
  }

  private readMap(indent: number): YamlValue {
    const entries: YamlEntry[] = [];
    while (this.skipBlank()) {
      const position = this.position;
      const lineIndent = this.indentOf(position);
      const content = this.lines[position].slice(lineIndent);
      if (content.startsWith("\t")) {
        this.fail(
          position,
          "The line is indented with a tab. YAML allows only spaces.",
          "Replace the tab with two spaces."
        );
        this.position += 1;
        continue;
      }
      if (lineIndent < indent) {
        break;
      }
      if (lineIndent > indent) {
        this.fail(
          position,
          "The line is indented, but the line above does not start a list, a map or a longer text.",
          "Remove the spaces at the start of the line."
        );
        this.position += 1;
        continue;
      }
      const match = KEY.exec(content);
      if (!match) {
        const spaceless = /^([\w-]+):(\S.*)$/.exec(content);
        if (spaceless) {
          this.fail(
            position,
            `There is no space after the colon of “${spaceless[1]}”.`,
            `Write ${spaceless[1]}: ${spaceless[2]}`
          );
          entries.push({
            key: spaceless[1],
            line: this.firstLine + position,
            value: resolvePlain(spaceless[2].trim()),
          });
        } else {
          this.fail(
            position,
            "The line is not a “field: value” pair.",
            "If it continues the text above, indent it by two spaces. If the instructions start here, close the frontmatter above with a line that has only ---."
          );
        }
        this.position += 1;
        continue;
      }
      const key = /^["']/.test(match[1]) ? match[1].slice(1, -1) : match[1];
      const earlier = entries.find((entry) => entry.key === key);
      if (earlier) {
        this.fail(
          position,
          `“${key}” is already set on line ${earlier.line}.`,
          "Keep one of the two lines."
        );
      }
      this.position += 1;
      const value = this.readValue(match[2], position, indent, true);
      if (!earlier) {
        entries.push({ key, line: this.firstLine + position, value });
      }
    }
    return { kind: "map", entries };
  }

  private readList(indent: number): YamlValue {
    const items: YamlValue[] = [];
    while (this.skipBlank()) {
      const position = this.position;
      const line = this.lines[position];
      const item = /^-([ \t]+|$)(.*)$/.exec(line.slice(indent));
      if (this.indentOf(position) !== indent || !item) {
        break;
      }
      const content = item[2];
      if (/^-(?:[ \t]|$)/.test(content) || KEY.test(content)) {
        // `- key: value`: the keys below line up with the first one.
        const contentIndent = indent + 1 + item[1].length;
        this.lines[position] = " ".repeat(contentIndent) + content;
        items.push(this.readNode(contentIndent));
      } else {
        this.position += 1;
        items.push(this.readValue(content, position, indent));
      }
    }
    return { kind: "list", items };
  }

  // The value that starts with `rest` on the line at `position`; the reader
  // stands on the line below it.
  private readValue(
    rest: string,
    position: number,
    indent: number,
    ofKey = false
  ): YamlValue {
    const value = rest.trim();
    if (COMMENT_OR_NOTHING.test(rest)) {
      return this.readNested(indent, ofKey);
    }
    if (/^[|>]/.test(value)) {
      if (!BLOCK_HEADER.test(value)) {
        this.fail(
          position,
          `Text follows the ${value[0]} on the same line.`,
          `Leave only ${value[0]} after the colon and start the text on the next line, indented by two spaces.`
        );
      }
      return this.readBlock(value, indent);
    }
    if (/^["']/.test(value)) {
      return this.readQuoted(value, position, indent);
    }
    if (/^[[{]/.test(value)) {
      return this.readInline(value, position, indent);
    }
    if (/^[&*!%@`]|^[-?](?:[ \t]|$)/.test(value)) {
      this.fail(
        position,
        `The value starts with ${value[0]}, which has a meaning of its own in YAML.`,
        QUOTE_FIX
      );
      return text(this.readPlainLines(value, position, indent, false));
    }
    const plain = this.readPlainLines(value, position, indent, true);
    return resolvePlain(plain);
  }

  private readNested(indent: number, ofKey: boolean): YamlValue {
    const start = this.position;
    if (!this.skipBlank()) {
      return NULL_VALUE;
    }
    const nestedIndent = this.indentOf(this.position);
    const content = this.lines[this.position].slice(nestedIndent);
    // A list may stand at the same indent as the key it belongs to.
    if (
      nestedIndent > indent ||
      (ofKey && nestedIndent === indent && /^-(?:[ \t]|$)/.test(content))
    ) {
      return this.readNode(nestedIndent);
    }
    if (!content.startsWith("\t")) {
      this.position = start;
    }
    return NULL_VALUE;
  }

  // The indented lines below `|` or `>`.
  private readBlock(header: string, indent: number): YamlValue {
    const start = this.position;
    while (
      this.position < this.lines.length &&
      (!this.lines[this.position].trim() ||
        this.indentOf(this.position) > indent)
    ) {
      this.position += 1;
    }
    const block = this.lines.slice(start, this.position);
    const next = this.lines[this.position];
    if (next?.startsWith("\t")) {
      this.fail(
        this.position,
        "The line is indented with a tab. YAML allows only spaces.",
        "Replace the tab with two spaces."
      );
      this.position += 1;
    }
    const first = block.find((line) => line.trim());
    if (first === undefined) {
      return text("");
    }
    const stated = /[1-9]/.exec(header.split("#")[0]);
    const margin = stated
      ? Math.max(indent, 0) + Number(stated[0])
      : /^ */.exec(first)![0].length;
    const lines = block.map((line) => line.slice(margin));
    const kept = lines.join("\n").replace(/\n+$/, "");
    const joined = header.startsWith("|") ? kept : foldLines(kept.split("\n"));
    return text(/^.[1-9]?-/.test(header) ? joined : `${joined}\n`);
  }

  // `value` with the lines that continue it, up to where `isWhole` is true.
  private gather(
    value: string,
    indent: number,
    isWhole: (gathered: string) => boolean
  ) {
    const start = this.position;
    const parts = [value];
    while (!isWhole(parts.join("\n"))) {
      const next = this.lines[this.position];
      if (
        next === undefined ||
        (next.trim() && this.endsOpenValue(next, indent))
      ) {
        this.position = start;
        return null;
      }
      parts.push(next.trim());
      this.position += 1;
    }
    return parts.join("\n");
  }

  // YAML lets an open quote or bracket run on at the start of a line. A line
  // that reads as a field there means the closing one was forgotten.
  private endsOpenValue(line: string, indent: number) {
    return indent > 0
      ? /^ */.exec(line)![0].length <= indent
      : /^[\w-]+:(?:[ \t]|$)/.test(line);
  }

  private readQuoted(
    value: string,
    position: number,
    indent: number
  ): YamlValue {
    const quote = value[0];
    const whole =
      quote === '"' ? /^"((?:[^"\\]|\\[^])*)"/ : /^'((?:[^']|'')*)'(?!')/;
    const gathered = this.gather(value, indent, (candidate) =>
      whole.test(candidate)
    );
    if (gathered === null) {
      this.fail(
        position,
        `The value opens with ${quote} and the quote is never closed.`,
        `Add ${quote} at the end of the value, or remove the first one.`
      );
      return text(this.readPlainLines(value.slice(1), position, indent, false));
    }
    const match = whole.exec(gathered)!;
    const after = gathered.slice(match[0].length);
    if (after && !/^[ \t]+(?:#.*)?$/.test(after)) {
      this.fail(
        position,
        `Text follows the closing ${quote} of the value.`,
        `Put the closing ${quote} at the end of the line. A ${quote} inside the text is written ${quote === '"' ? '\\"' : "''"}.`
      );
      return text(this.readPlainLines(gathered, position, indent, false));
    }
    const lines = foldLines(match[1].split("\n"));
    return text(
      quote === '"'
        ? unescape(match[1].includes("\\\n") ? match[1] : lines)
        : lines.replaceAll("''", "'")
    );
  }

  private readInline(
    value: string,
    position: number,
    indent: number
  ): YamlValue {
    let result: ReturnType<typeof readFlow> = null;
    const gathered = this.gather(value, indent, (candidate) => {
      result = readFlow(candidate, 0);
      return result !== null;
    });
    if (gathered === null || result === null) {
      this.fail(
        position,
        `The value opens with ${value[0]} but is not a whole YAML ${value[0] === "[" ? "list" : "map"}.`,
        `Close it with ${value[0] === "[" ? "]" : "}"}, or put the whole value in double quotes if it is text.`
      );
      return text(value);
    }
    const { value: parsed, end } = result as { value: YamlValue; end: number };
    if (!/^(?:[ \t]+#.*|[ \t]*)$/.test(gathered.slice(end))) {
      this.fail(
        position,
        `Text follows the closing ${value[0] === "[" ? "]" : "}"} of the value.`,
        "Put the whole value in double quotes."
      );
      return text(value);
    }
    return parsed;
  }

  // Text without quotes, which may run on over deeper indented lines.
  private readPlainLines(
    value: string,
    position: number,
    indent: number,
    report: boolean
  ) {
    const parts = [this.plainLine(value, position, report)];
    let commented = parts[0] !== value;
    while (this.position < this.lines.length) {
      const line = this.lines[this.position];
      const content = line.trim();
      if (content && this.indentOf(this.position) <= indent) {
        if (!(line.startsWith("\t") && indent <= 0)) {
          break;
        }
      }
      if (content.startsWith("#")) {
        commented = true;
      } else if (content && commented) {
        if (report) {
          this.fail(
            this.position,
            "The text above ends at its #, which starts a comment, so this line belongs to nothing.",
            QUOTE_FIX
          );
        }
      } else {
        const kept = this.plainLine(content, this.position, report);
        commented = kept !== content;
        parts.push(kept);
      }
      this.position += 1;
    }
    return foldLines(parts).trimEnd();
  }

  // One line of such text, without the comment at its end.
  private plainLine(line: string, position: number, report: boolean) {
    const kept = line.replace(/[ \t]+#.*$/, "");
    const colon = /:(?=[ \t]|$)/.exec(kept);
    if (report && colon) {
      const from = Math.max(0, colon.index - 24);
      this.fail(
        position,
        `The text has a colon followed by a space (“${from > 0 ? "…" : ""}${kept.slice(from, colon.index + 1)}”), which YAML reads as a new field.`,
        QUOTE_FIX
      );
    }
    return kept;
  }
}

// An inline [list] or {map} that starts at `start`, or null when it is not
// whole.
function readFlow(
  source: string,
  start: number
): { value: YamlValue; end: number } | null {
  const isList = source[start] === "[";
  const close = isList ? "]" : "}";
  const items: YamlValue[] = [];
  const entries: YamlEntry[] = [];
  let index = start + 1;
  const skipSpace = () => {
    while (/\s/.test(source[index] ?? "")) {
      index += 1;
    }
  };
  const readItem = (): YamlValue | null => {
    skipSpace();
    if (/[[{]/.test(source[index] ?? "")) {
      const nested = readFlow(source, index);
      index = nested?.end ?? index;
      return nested?.value ?? null;
    }
    const rest = source.slice(index);
    const quoted = /^(?:"((?:[^"\\]|\\[^])*)"|'((?:[^']|'')*)')/.exec(rest);
    if (quoted) {
      index += quoted[0].length;
      return text(
        quoted[1] !== undefined
          ? unescape(quoted[1])
          : quoted[2].replaceAll("''", "'")
      );
    }
    if (/^["'&*!|>%@`]/.test(rest)) {
      return null;
    }
    const plain = /^(?:[^,[\]{}:]|:(?![\s,[\]{}]|$))*/.exec(rest)![0];
    index += plain.length;
    return resolvePlain(plain.trim());
  };

  for (;;) {
    skipSpace();
    if (source[index] === close) {
      const end = index + 1;
      return isList
        ? { value: { kind: "list", items }, end }
        : { value: { kind: "map", entries }, end };
    }
    const item = readItem();
    skipSpace();
    if (
      !item ||
      (item.kind === "null" && /[,\]}]/.test(source[index] ?? ","))
    ) {
      return null;
    }
    let value: YamlValue = NULL_VALUE;
    const isPair = source[index] === ":";
    if (isPair) {
      index += 1;
      const read = readItem();
      skipSpace();
      if (!read) {
        return null;
      }
      value = read;
    }
    const entry = {
      key: item.kind === "scalar" ? item.text : "",
      line: 0,
      value,
    };
    if (!isList) {
      entries.push(entry);
    } else {
      items.push(isPair ? { kind: "map", entries: [entry] } : item);
    }
    if (source[index] === ",") {
      index += 1;
    } else if (source[index] !== close) {
      return null;
    }
  }
}

// The reference validator counts characters, not UTF-16 units.
const length = (value: string) => [...value].length;
const count = (value: number) => value.toLocaleString("en-US");
const isBlank = (value: YamlValue) =>
  value.kind === "null" || (value.kind === "scalar" && !value.text.trim());

const NAME_RULE =
  "Use lowercase letters a-z, digits and single hyphens, with no hyphen at either end.";

// The nearest name the specification allows, or null when nothing is left.
export function suggestName(name: string) {
  const suggestion = name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, MAX_NAME_LENGTH)
    .replace(/^-+|-+$/g, "");
  return suggestion || null;
}

function wrongType(entry: YamlEntry): FormatResult {
  const { kind } = entry.value;
  return {
    status: "problem",
    title: `${entry.key} is not text`,
    detail: `The value is a ${kind}, and the specification asks for text.`,
    fix: `Write ${entry.key} as one line of text.`,
    line: entry.line,
  };
}

// YAML reads `name: 123` as a number, and agents differ in what they do then.
function unquoted(entry: YamlEntry): FormatResult[] {
  const { value } = entry;
  return value.kind === "scalar" && value.type !== "text"
    ? [
        {
          status: "note",
          title: `YAML reads ${entry.key} as a ${value.type}`,
          fix: `Quote it: ${entry.key}: "${value.text}"`,
          line: entry.line,
        },
      ]
    : [];
}

function checkName(entry: YamlEntry | undefined): FormatResult[] {
  if (!entry || isBlank(entry.value)) {
    return [
      {
        status: "problem",
        title: entry ? "name is empty" : "name is missing",
        detail: "The specification requires it.",
        fix: "Add a line such as name: my-skill, with the name of the skill's folder.",
        line: entry?.line,
      },
    ];
  }
  if (entry.value.kind !== "scalar") {
    return [wrongType(entry)];
  }
  const { line } = entry;
  const name = entry.value.text.trim().normalize("NFKC");
  const suggestion = suggestName(name);
  const fix =
    suggestion && suggestion !== name ? `Use name: ${suggestion}` : NAME_RULE;
  const results: FormatResult[] = [];

  const size = length(name);
  if (size > MAX_NAME_LENGTH) {
    results.push({
      status: "problem",
      title: "name is too long",
      detail: `It has ${count(size)} characters; the limit is ${MAX_NAME_LENGTH}.`,
      fix: `Shorten it by ${count(size - MAX_NAME_LENGTH)}.`,
      line,
    });
  }
  const invalid = [
    ...new Set([...name].filter((one) => !/[\p{L}\p{N}-]/u.test(one))),
  ];
  const faults = [
    name !== name.toLowerCase() ? "it has uppercase letters" : null,
    invalid.length
      ? `it has ${invalid.map((one) => (one === " " ? "a space" : `“${one}”`)).join(", ")}`
      : null,
    /^-|-$/.test(name) ? "it starts or ends with a hyphen" : null,
    name.includes("--") ? "it has two hyphens in a row" : null,
  ].filter((fault) => fault !== null);
  if (faults.length) {
    results.push({
      status: "problem",
      title: "name has characters that are not allowed",
      detail: `In “${name}”, ${faults.join(", and ")}.`,
      fix,
      line,
    });
  } else if (/[^a-z0-9-]/.test(name)) {
    results.push({
      status: "note",
      title: "name has letters outside a-z",
      detail:
        "The specification lists a-z, 0-9 and hyphens. Its reference validator also accepts other lowercase letters, but some agents may not.",
      fix: suggestion ? `To be safe, use name: ${suggestion}` : NAME_RULE,
      line,
    });
  }
  if (!results.length) {
    results.push({
      status: "pass",
      title: "name is present and well formed",
      detail: `${count(size)} of ${MAX_NAME_LENGTH} characters.`,
      line,
    });
  }
  const reserved = /anthropic|claude/i.exec(name);
  if (reserved) {
    results.push({
      status: "note",
      title: `name contains “${reserved[0].toLowerCase()}”`,
      detail:
        "The specification allows it. Anthropic reserves the word, for skills uploaded to claude.ai or the Claude API.",
      fix: "Choose another name if you plan to upload the skill there.",
      line,
    });
  }
  return [...results, ...unquoted(entry)];
}

function checkFolder(
  entry: YamlEntry | undefined,
  folder: string
): FormatResult[] {
  if (!entry || entry.value.kind !== "scalar" || isBlank(entry.value)) {
    return [];
  }
  const name = entry.value.text.trim().normalize("NFKC");
  const { line } = entry;
  if (!folder) {
    return [
      {
        status: "note",
        title: "name must match the folder",
        detail: `Keep the file at ${name}/SKILL.md. Enter the folder's name under the text to check it.`,
        line,
      },
    ];
  }
  return folder.normalize("NFKC") === name
    ? [{ status: "pass", title: "name matches the folder", line }]
    : [
        {
          status: "problem",
          title: "name does not match the folder",
          detail: `The name is “${name}” and the folder is “${folder}”.`,
          fix: "Rename one of them so that both are the same.",
          line,
        },
      ];
}

function checkDescription(entry: YamlEntry | undefined): FormatResult[] {
  if (!entry || isBlank(entry.value)) {
    return [
      {
        status: "problem",
        title: entry ? "description is empty" : "description is missing",
        detail: "The specification requires it.",
        fix: "Add description: with what the skill does and when to use it.",
        line: entry?.line,
      },
    ];
  }
  if (entry.value.kind !== "scalar") {
    return [wrongType(entry)];
  }
  const { line } = entry;
  const description = entry.value.text;
  const size = length(description);
  const limit = count(MAX_DESCRIPTION_LENGTH);
  const results: FormatResult[] = [
    size > MAX_DESCRIPTION_LENGTH
      ? {
          status: "problem",
          title: "description is too long",
          detail: `It has ${count(size)} characters; the limit is ${limit}.`,
          fix: `Cut ${count(size - MAX_DESCRIPTION_LENGTH)} or more. Move detail into the instructions below the frontmatter.`,
          line,
        }
      : {
          status: "pass",
          title: "description is present and within the limit",
          detail: `${count(size)} of ${limit} characters.`,
          line,
        },
  ];
  const tag = /<\/?[a-z][^<>]*>/i.exec(description);
  if (tag) {
    results.push({
      status: "note",
      title: "description contains a tag",
      detail: `Anthropic does not allow XML tags such as ${tag[0]} here, for skills uploaded to claude.ai or the Claude API.`,
      fix: "Write it without the angle brackets.",
      line,
    });
  }
  return [...results, ...unquoted(entry)];
}

function checkOptional(entry: YamlEntry): FormatResult[] {
  const { key, line, value } = entry;
  const pass: FormatResult = {
    status: "pass",
    title: `${key} has the right type`,
    line,
  };
  if (key === "metadata") {
    if (value.kind !== "map") {
      return [
        {
          status: "problem",
          title: "metadata is not a map",
          detail: "The specification asks for keys with a text value each.",
          fix: 'Put each pair on a line of its own below metadata:, indented by two spaces, such as version: "1.0".',
          line,
        },
      ];
    }
    const other = value.entries.filter(
      (item) => item.value.kind !== "scalar" || item.value.type !== "text"
    );
    return other.length
      ? [
          {
            status: "note",
            title: "metadata has values that are not text",
            detail: `The specification asks for text. YAML reads these as something else: ${other.map((item) => item.key).join(", ")}.`,
            fix: 'Put each value in quotes, such as version: "1.0".',
            line: other[0].line || line,
          },
        ]
      : [pass];
  }
  if (key === "allowed-tools" && value.kind === "list") {
    return [
      {
        status: "note",
        title: "allowed-tools is a list",
        detail:
          "Claude Code reads a list. The specification asks for one line of text with spaces between the tools.",
        fix: "For other agents, write it as allowed-tools: Read Grep",
        line,
      },
    ];
  }
  if (isBlank(value)) {
    return [
      {
        status: key === "compatibility" ? "problem" : "note",
        title: `${key} is empty`,
        fix: "Give it a value or remove the line.",
        line,
      },
    ];
  }
  if (value.kind !== "scalar") {
    return [wrongType(entry)];
  }
  const size = length(value.text);
  if (key === "compatibility" && size > MAX_COMPATIBILITY_LENGTH) {
    return [
      {
        status: "problem",
        title: "compatibility is too long",
        detail: `It has ${count(size)} characters; the limit is ${MAX_COMPATIBILITY_LENGTH}.`,
        fix: `Cut ${count(size - MAX_COMPATIBILITY_LENGTH)} or more.`,
        line,
      },
    ];
  }
  const loose = unquoted(entry);
  return loose.length ? loose : [pass];
}

function editDistance(left: string, right: string) {
  let row = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= right.length; j += 1) {
      next.push(
        Math.min(
          row[j] + 1,
          next[j - 1] + 1,
          row[j - 1] + (left[i - 1] === right[j - 1] ? 0 : 1)
        )
      );
    }
    row = next;
  }
  return row[right.length];
}

// The known field a wrong one was probably meant to be.
function meantField(key: string) {
  const plain = (field: string) => field.toLowerCase().replace(/[^a-z]/g, "");
  const known = [...SPEC_FIELDS, ...CLAUDE_CODE_FIELDS];
  return (
    known.find((field) => plain(field) === plain(key)) ??
    known.find(
      (field) =>
        field.length > 4 &&
        editDistance(plain(field), plain(key)) <= (field.length > 7 ? 2 : 1)
    )
  );
}

const listed = (entries: YamlEntry[]) =>
  entries.map(({ key, line }) => `${key} (line ${line})`).join(", ");

function checkFields(entries: YamlEntry[]): FormatResult[] {
  const extra = entries.filter(({ key }) => !SPEC_FIELDS.includes(key));
  if (!extra.length) {
    return entries.length
      ? [
          {
            status: "pass",
            title: "Every field is in the specification",
            detail: entries.map(({ key }) => key).join(", "),
          },
        ]
      : [];
  }
  const claudeCode = extra.filter(({ key }) =>
    CLAUDE_CODE_FIELDS.includes(key)
  );
  const unknown = extra.filter((entry) => !claudeCode.includes(entry));
  // With the real field present, a similar one is a variant, such as
  // description-ja beside description.
  const present = entries.map(({ key }) => key);
  const misspelled = unknown.filter(({ key }) => {
    const meant = meantField(key);
    return meant && !present.includes(meant);
  });
  const rest = unknown.filter((entry) => !misspelled.includes(entry));
  const results = misspelled.map(
    ({ key, line }): FormatResult => ({
      status: "problem",
      title: `${key} is not a field`,
      detail: "It looks like a misspelling. Agents ignore it.",
      fix: `Did you mean ${meantField(key)}?`,
      line,
    })
  );
  if (rest.length) {
    results.push({
      status: "problem",
      title:
        rest.length === 1
          ? `${rest[0].key} is not a field`
          : `${rest.length} fields are not in the specification`,
      detail: `${rest.length > 1 ? `${listed(rest)}. ` : ""}The specification has no such field, and claude.ai refuses to upload a skill that has one.`,
      fix: `Move ${rest.length > 1 ? "them" : "it"} under metadata:, indented by two spaces, or remove ${rest.length > 1 ? "them" : "it"}.`,
      line: rest[0].line,
    });
  }
  if (claudeCode.length) {
    results.push({
      status: "note",
      title:
        claudeCode.length === 1
          ? `${claudeCode[0].key} is a Claude Code field`
          : `${claudeCode.length} fields are for Claude Code`,
      detail: `${claudeCode.length > 1 ? `${listed(claudeCode)}. ` : ""}Claude Code reads more fields than the specification has. Other agents may ignore this, and claude.ai refuses to upload a skill that has it.`,
      fix: "Keep it for a skill used in Claude Code only.",
      line: claudeCode[0].line,
    });
  }
  return results;
}

type Frontmatter = {
  results: FormatResult[];
  lines: string[];
  firstLine: number;
  hasBody: boolean;
};

function findFrontmatter(contents: string): Frontmatter | FormatResult {
  const lines = contents.split("\n");
  const first = lines.findIndex((line) => line.trim());
  if (first === -1) {
    return {
      status: "problem",
      title: "The file is empty",
      fix: "Paste a SKILL.md, or start from the template.",
    };
  }
  if (!/^---[ \t]*$/.test(lines[first])) {
    return {
      status: "problem",
      title: "There is no frontmatter",
      detail:
        "SKILL.md must start with a line that has only ---, then name and description, then another ---.",
      fix: "Add the frontmatter above the text. The template shows how.",
      line: first + 1,
    };
  }
  const results: FormatResult[] = [];
  if (first > 0) {
    results.push({
      status: "problem",
      title: "The frontmatter does not start on line 1",
      detail: "Agents look for the opening --- on the first line only.",
      fix: "Remove the empty lines above it.",
      line: first + 1,
    });
  }
  const start = first + 1;
  const close = lines.findIndex(
    (line, index) => index >= start && /^---[ \t]*$/.test(line)
  );
  if (close === -1) {
    // Without an end, the fields most likely stop at the first empty line or
    // heading.
    const stop = lines.findIndex(
      (line, index) => index >= start && (!line.trim() || /^#+ /.test(line))
    );
    const end = stop === -1 ? lines.length : stop;
    results.push({
      status: "problem",
      title: "The frontmatter is not closed",
      detail: "No line below the opening --- has only --- on it.",
      fix: `Add --- on a line of its own after line ${end}.`,
      line: end,
    });
    return {
      results,
      lines: lines.slice(start, end),
      firstLine: start + 1,
      hasBody: lines.slice(end).some((line) => line.trim()),
    };
  }
  if (!results.length) {
    results.push({
      status: "pass",
      title: "The frontmatter opens and closes",
      detail: `Lines 1 to ${close + 1}.`,
      line: 1,
    });
  }
  return {
    results,
    lines: lines.slice(start, close),
    firstLine: start + 1,
    hasBody: lines.slice(close + 1).some((line) => line.trim()),
  };
}

// `folder` is the name of the folder that holds the file; empty when unknown.
export function checkSkillMd(contents: string, folder = ""): FormatResult[] {
  const found = findFrontmatter(contents.replace(/\r\n?/g, "\n"));
  if ("status" in found) {
    return [found];
  }
  const reader = new YamlReader([...found.lines], found.firstLine);
  const entries = reader.read();
  const field = (key: string) => entries.find((entry) => entry.key === key);

  const yaml: FormatResult[] = reader.errors.length
    ? reader.errors
        .sort((left, right) => left.line - right.line)
        .map(({ line, message, fix }) => ({
          status: "problem",
          title: "The YAML is not valid",
          detail: message,
          fix,
          line,
        }))
    : [{ status: "pass", title: "The frontmatter is valid YAML" }];

  return [
    ...found.results,
    ...yaml,
    ...checkName(field("name")),
    ...checkFolder(field("name"), folder.trim()),
    ...checkDescription(field("description")),
    ...entries
      .filter(({ key }) =>
        ["license", "compatibility", "metadata", "allowed-tools"].includes(key)
      )
      .flatMap(checkOptional),
    ...checkFields(entries),
    ...(found.hasBody
      ? []
      : [
          {
            status: "note",
            title: "There are no instructions",
            detail: "The file ends with the frontmatter.",
            fix: "Write the instructions for the agent below the closing ---.",
          } satisfies FormatResult,
        ]),
  ];
}

export type SkillMdSource = {
  // On raw.githubusercontent.com.
  url: string;
  // The folder that holds the file; empty at the root of the repository.
  folder: string;
};

// The raw address of a SKILL.md, from the address of its page on GitHub, of
// its folder there, or from the raw address itself. Null for anything else.
export function skillMdSource(link: string): SkillMdSource | null {
  let url: URL;
  try {
    const trimmed = link.trim();
    url = new URL(
      /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
    );
  } catch {
    return null;
  }
  const [owner, repo, ...rest] = url.pathname.split("/").filter(Boolean);
  let path: string[];
  if (url.hostname === "raw.githubusercontent.com") {
    path = rest;
  } else if (/^(?:www\.)?github\.com$/.test(url.hostname)) {
    const [view, ...below] = rest;
    if (view === "tree") {
      path = [...below, "SKILL.md"];
    } else if (view === "blob" || view === "raw") {
      path = below;
    } else {
      return null;
    }
  } else {
    return null;
  }
  // At least a branch and the file.
  if (path.length < 2 || !/^skill\.md$/i.test(path.at(-1)!)) {
    return null;
  }
  const inRepository =
    path[0] === "refs" ? path.slice(3, -1) : path.slice(1, -1);
  let folder = inRepository.at(-1) ?? "";
  try {
    folder = decodeURIComponent(folder);
  } catch {
    // Not percent-encoded text: the folder keeps the name as written.
  }
  return {
    url: `https://raw.githubusercontent.com/${[owner, repo, ...path].join("/")}`,
    folder,
  };
}
