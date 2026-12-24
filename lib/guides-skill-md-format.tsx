import type { Guide } from "@/lib/guides-types";
import { CodeBlock, TableScroll } from "@/lib/guides-ui";
import Link from "next/link";

// The counts in this guide are a snapshot of the stored SKILL.md files, taken
// on the day the text names. Recount all of them together, never one alone.
export const skillMdFormat: Guide = {
  slug: "skill-md-format",
  title: "SKILL.md format: fields, example and template",
  metaTitle: "SKILL.md Format: Fields, Example and Template",
  description:
    "The SKILL.md format with a complete example, every frontmatter field and its limits, a template to copy, and the mistakes we counted in 8,779 public files.",
  summary:
    "A SKILL.md file is a Markdown file that teaches an AI agent one kind of task. It opens with YAML frontmatter that gives the skill a name and a description, and continues with instructions. The agent uses the frontmatter to choose the skill and reads the instructions only when a task needs them.",
  minutes: 9,
  sections: [
    {
      id: "where-it-sits",
      title: "Where the file sits",
      body: (
        <>
          <p>
            Every skill has its own folder, and the file inside it is always
            called <code>SKILL.md</code>, in capitals. The folder carries the
            skill’s name and sits in a skills folder that your agent scans:
          </p>
          <TableScroll>
            <thead>
              <tr>
                <th scope="col">Agent</th>
                <th scope="col">Skills folder in a project</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Claude Code</th>
                <td>
                  <code>.claude/skills/</code>
                </td>
              </tr>
              <tr>
                <th scope="row">Codex</th>
                <td>
                  <code>.agents/skills/</code>
                </td>
              </tr>
              <tr>
                <th scope="row">GitHub Copilot</th>
                <td>
                  <code>.github/skills/</code>, <code>.claude/skills/</code> or{" "}
                  <code>.agents/skills/</code>
                </td>
              </tr>
              <tr>
                <th scope="row">Cursor (now Grok Build), Agents Window</th>
                <td>
                  <code>.agents/skills/</code> or <code>.cursor/skills/</code>
                </td>
              </tr>
            </tbody>
          </TableScroll>
          <p>
            Personal folders and the install command are in{" "}
            <Link href="/guides/install-agent-skills">
              How to install Agent Skills
            </Link>
            . If skills are new to you, start with{" "}
            <Link href="/guides/what-are-agent-skills">
              What are Agent Skills?
            </Link>
          </p>
        </>
      ),
    },
    {
      id: "example",
      title: "A complete SKILL.md example",
      body: (
        <>
          <p>
            We wrote this one for the guide. It follows the Agent Skills
            specification and assumes a script and a reference file in the same
            folder.
          </p>
          <CodeBlock label="check-markdown-links/SKILL.md" wrap>{`---
name: check-markdown-links
description: Finds broken links in Markdown files and proposes replacements. Use when the user asks to check links, fix a 404 in the docs, or review documentation before a release.
license: MIT
compatibility: Requires Python 3.11+ and internet access
metadata:
  author: example-org
  version: "1.0"
---

# Check Markdown links

1. Use the folder the user named. If there is none, use docs/.
2. Run: python scripts/check_links.py <folder>
   It prints the file, line, URL and status of each broken link.
3. For a relative link, find where the file moved in this repository.
4. For an external link, look for the page's new address. Never guess one.
5. Show the proposed changes and wait for approval before editing.

## Output

One line per link: file:line, old URL, new URL or "no replacement found".

## Edge cases

- A 403 or 429 may mean the site blocks scripts. Report it as unchecked.
- Links to skip are listed in references/exceptions.md.`}</CodeBlock>
        </>
      ),
    },
    {
      id: "frontmatter-fields",
      title: "Every frontmatter field",
      body: (
        <>
          <p>
            The block between the two <code>---</code> lines is YAML. The
            specification defines six fields and requires the first two.
          </p>
          <TableScroll>
            <thead>
              <tr>
                <th scope="col">Field</th>
                <th scope="col">Type and limit</th>
                <th scope="col">What agents do with it</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">
                  <code>name</code>
                </th>
                <td>
                  Required text, 1 to 64 characters: lowercase letters, digits
                  and single hyphens, none at either end. Same as the folder.
                </td>
                <td>
                  All of them read it. Claude Code and Grok Build’s Terminal UI
                  use the folder name when it is missing.
                </td>
              </tr>
              <tr>
                <th scope="row">
                  <code>description</code>
                </th>
                <td>Required text, 1 to 1,024 characters.</td>
                <td>
                  All of them read it. Codex CLI leaves it out of the model’s
                  first list since version 0.176.0.
                </td>
              </tr>
              <tr>
                <th scope="row">
                  <code>license</code>
                </th>
                <td>
                  Text: a license name, or the name of a bundled license file.
                </td>
                <td>
                  For people. Claude Code and the Terminal UI accept it and do
                  nothing with it.
                </td>
              </tr>
              <tr>
                <th scope="row">
                  <code>compatibility</code>
                </th>
                <td>
                  Text, 1 to 500 characters: products, packages or network
                  access the skill needs.
                </td>
                <td>Accepted with no effect by the same two.</td>
              </tr>
              <tr>
                <th scope="row">
                  <code>metadata</code>
                </th>
                <td>
                  A map of text keys to text values. Quote numbers:{" "}
                  <code>version: &quot;1.0&quot;</code>.
                </td>
                <td>
                  For your own tools. The Terminal UI shows <code>author</code>{" "}
                  and <code>short-description</code>.
                </td>
              </tr>
              <tr>
                <th scope="row">
                  <code>allowed-tools</code>
                </th>
                <td>
                  Text: tool names separated by spaces. Marked experimental.
                </td>
                <td>
                  Claude Code and Copilot let the listed tools run without
                  asking. The Terminal UI accepts it with no effect.
                </td>
              </tr>
            </tbody>
          </TableScroll>
          <p>
            Products add fields of their own. These are the ones their
            documentation lists:
          </p>
          <TableScroll>
            <thead>
              <tr>
                <th scope="col">Field</th>
                <th scope="col">Type and use</th>
                <th scope="col">Read by</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">
                  <code>disable-model-invocation</code>
                </th>
                <td>
                  True or false. When true, the skill runs only if you call it.
                </td>
                <td>Claude Code, Copilot CLI, VS Code, Grok Build</td>
              </tr>
              <tr>
                <th scope="row">
                  <code>user-invocable</code>
                </th>
                <td>
                  True or false. When false, it leaves the <code>/</code> menu.
                </td>
                <td>Claude Code, Copilot CLI, VS Code, Terminal UI</td>
              </tr>
              <tr>
                <th scope="row">
                  <code>argument-hint</code>
                </th>
                <td>Text shown while you type the command.</td>
                <td>Claude Code, Copilot CLI, VS Code, Terminal UI</td>
              </tr>
              <tr>
                <th scope="row">
                  <code>paths</code>
                </th>
                <td>File patterns that make the skill available.</td>
                <td>Claude Code, Grok Build</td>
              </tr>
              <tr>
                <th scope="row">
                  <code>when_to_use</code>
                </th>
                <td>Text added to the description.</td>
                <td>Claude Code, Terminal UI</td>
              </tr>
              <tr>
                <th scope="row">
                  <code>context</code>
                </th>
                <td>
                  <code>fork</code> runs the skill in a subagent.
                </td>
                <td>Claude Code, VS Code</td>
              </tr>
              <tr>
                <th scope="row">
                  <code>model</code>, <code>effort</code>, <code>agent</code>,{" "}
                  <code>background</code>, <code>arguments</code>,{" "}
                  <code>disallowed-tools</code>, <code>hooks</code>,{" "}
                  <code>shell</code>
                </th>
                <td>How and with what the skill runs.</td>
                <td>Claude Code</td>
              </tr>
              <tr>
                <th scope="row">
                  <code>icon</code>, <code>color</code>
                </th>
                <td>The badge of a skill used as a custom mode.</td>
                <td>Grok Build’s Agents Window</td>
              </tr>
            </tbody>
          </TableScroll>
          <p>
            In the 8,779 files we counted (<a href="#mistakes">see below</a>),
            43% have only the two required fields. The most used optional ones
            are <code>metadata</code> (19%), <code>license</code> (18%) and{" "}
            <code>allowed-tools</code> (12%). <code>compatibility</code> is in
            4%.
          </p>
        </>
      ),
    },
    {
      id: "description",
      title: "Write a description that gets the skill picked",
      body: (
        <>
          <p>
            Say what the skill does, then when to use it, in words a user would
            type. The specification calls <code>Helps with PDFs.</code> a poor
            description. A better one has two parts:
          </p>
          <CodeBlock
            wrap
          >{`description: Extracts tables from PDF files into CSV. Use when the user has a PDF report, invoice or statement and wants its numbers in a spreadsheet.`}</CodeBlock>
          <ul>
            <li>
              <strong>Main use first.</strong> Claude Code cuts the text at
              1,536 characters in its list of skills, counting{" "}
              <code>when_to_use</code>.
            </li>
            <li>
              <strong>Name it after the task.</strong> Codex CLI may see only
              the name, so OpenAI suggests <code>write-release-notes</code> over{" "}
              <code>release</code>.
            </li>
            <li>
              <strong>Write “Extracts”, then “Use when”.</strong> Anthropic asks
              for the third person, agentskills.io for an instruction such as
              “Use this skill when”. One sentence of each satisfies both.
            </li>
          </ul>
          <p>
            The median description in our files has 200 characters, a fifth of
            the limit. More advice and a real example are in{" "}
            <Link href="/guides/what-are-agent-skills#descriptions">
              What a good description looks like
            </Link>
            .
          </p>
        </>
      ),
    },
    {
      id: "body",
      title: "The body and its length",
      body: (
        <>
          <p>
            Everything after the frontmatter is Markdown with no required
            headings. The specification recommends numbered steps, examples of
            input and output, and common edge cases.
          </p>
          <p>
            It also advises fewer than 500 lines and 5,000 tokens, because the
            agent loads the whole body once it picks the skill. Put the rules
            that matter most at the top: when a long Claude Code conversation is
            compacted, only the first 5,000 tokens of a used skill are kept.
          </p>
          <p>
            Most real files are far below that. The median body has 133 lines
            and 782 words, and nine in ten have 422 lines or fewer.
          </p>
        </>
      ),
    },
    {
      id: "bundled-files",
      title: "Scripts, references and assets",
      body: (
        <>
          <p>
            Move detail out of the body and into files beside it. The
            specification suggests three folders:
          </p>
          <ul>
            <li>
              <code>scripts/</code> for code the agent runs. Say which
              dependencies it needs, and print errors that help. 15% of our
              files point to one.
            </li>
            <li>
              <code>references/</code> for documents it reads when needed, one
              subject per file. 29% point to one.
            </li>
            <li>
              <code>assets/</code> for templates, images and data. 3% point to
              one.
            </li>
          </ul>
          <p>
            Write paths relative to the skill’s folder, with forward slashes,
            and link every file from <code>SKILL.md</code> itself. Claude may
            read only part of a file that it reaches through another reference.
            Say when to open each one: “Read references/errors.md if the API
            returns an error.”
          </p>
        </>
      ),
    },
    {
      id: "agent-differences",
      title: "What differs between agents",
      body: (
        <>
          <ul>
            <li>
              <strong>Claude Code</strong> requires no field at all and ignores
              the ones it does not know. A <code>name</code> that differs from
              the folder works, and both names call the skill.
            </li>
            <li>
              <strong>claude.ai and the Claude API</strong> accept the six
              standard fields only. Any other field makes the upload fail. The
              name cannot contain <code>claude</code> or <code>anthropic</code>,
              and neither the name nor the description may contain XML tags. On
              the API, a skill’s scripts have no network access.
            </li>
            <li>
              <strong>Codex</strong> documents <code>name</code> and{" "}
              <code>description</code> in <code>SKILL.md</code> and says nothing
              about the other four. Its own settings go in{" "}
              <code>agents/openai.yaml</code>, where{" "}
              <code>allow_implicit_invocation: false</code> stops automatic use.
            </li>
            <li>
              <strong>GitHub Copilot</strong> requires both fields. In VS Code,
              a name with invalid characters makes the skill fail to load
              without a message.
            </li>
            <li>
              <strong>Cursor</strong>, renamed Grok Build in November 2026,
              requires both fields in the Agents Window. Its Terminal UI
              requires neither and ignores extra keys.
            </li>
          </ul>
          <p>The documents also disagree with each other:</p>
          <ul>
            <li>
              <strong>Name and folder.</strong> The specification, VS Code and
              Cursor say they must match. GitHub’s how-to says they typically
              do.
            </li>
            <li>
              <strong>Characters in a name.</strong> GitHub’s Copilot CLI
              reference allows underscores, dots, colons and spaces. VS Code
              says colons and dots stop the skill from loading.
            </li>
            <li>
              <strong>
                Separators in <code>allowed-tools</code>.
              </strong>{" "}
              Spaces in the specification, commas or a YAML list in Copilot CLI,
              any of the three in Claude Code.
            </li>
            <li>
              <strong>
                <code>user-invocable: false</code>.
              </strong>{" "}
              In Claude Code and VS Code the agent can still use the skill. In
              Grok Build’s Terminal UI it is hidden from the agent too.
            </li>
          </ul>
          <p>
            The strictest reading fits all of these documents: six fields at
            most, a lowercase name with hyphens, and the same name on the
            folder.
          </p>
        </>
      ),
    },
    {
      id: "template",
      title: "SKILL.md template",
      body: (
        <>
          <p>
            Save this as <code>your-skill-name/SKILL.md</code> and replace the
            text. Remove the <code>#</code> from an optional line to use it.
          </p>
          <CodeBlock copy label="your-skill-name/SKILL.md" wrap>{`---
name: your-skill-name
description: Does one thing to one kind of input. Use when the user asks for this, that, or mentions a related word.
# license: MIT
# compatibility: Requires git and internet access
# metadata:
#   author: your-name
#   version: "1.0"
---

# Your skill name

## Steps

1. Check what you need before you start, and ask if it is missing.
2. Do the first step. Name the exact command or file.
3. Do the next step.
4. Check the result, and say how.

## Output

Describe the result, or show a short example of it.

## Edge cases

- When this happens, do that.

## More detail

- Read references/details.md when the task needs it.`}</CodeBlock>
          <p>
            Then paste it into the{" "}
            <Link href="/tools/skill-md-validator">SKILL.md validator</Link> to
            check the fields and their limits.
          </p>
        </>
      ),
    },
    {
      id: "mistakes",
      title: "Common mistakes in 8,779 SKILL.md files",
      body: (
        <>
          <p>
            On December 24, 2026 we parsed every different <code>SKILL.md</code>{" "}
            stored in this directory: 8,779 files from 830 public GitHub
            repositories. Of these files, 7,719 are in repositories with 1,000
            stars or more.
          </p>
          <TableScroll>
            <thead>
              <tr>
                <th scope="col">Mistake</th>
                <th scope="col">Files</th>
                <th scope="col">Fix</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">The description has no “use when” clause</th>
                <td>3,573 (40.7%)</td>
                <td>Add a sentence that starts with “Use when”.</td>
              </tr>
              <tr>
                <th scope="row">A field outside the standard six</th>
                <td>3,102 (35.3%)</td>
                <td>
                  Fine in the product that reads it, refused by claude.ai. Put{" "}
                  <code>version</code> and <code>author</code> under{" "}
                  <code>metadata</code>.
                </td>
              </tr>
              <tr>
                <th scope="row">A body over 500 lines</th>
                <td>522 (5.9%)</td>
                <td>
                  Split it. In 342 of them we found no path to a script,
                  reference or asset.
                </td>
              </tr>
              <tr>
                <th scope="row">A name that breaks the naming rule</th>
                <td>293 (3.3%)</td>
                <td>
                  Write <code>code-review</code>, without capitals, spaces or
                  colons.
                </td>
              </tr>
              <tr>
                <th scope="row">A name that differs from its folder</th>
                <td>228 (2.6%)</td>
                <td>Rename one of the two.</td>
              </tr>
              <tr>
                <th scope="row">Frontmatter that is not valid YAML</th>
                <td>54 (0.6%)</td>
                <td>
                  Quote the description. In 49 of them it has a colon followed
                  by a space.
                </td>
              </tr>
              <tr>
                <th scope="row">A description over 1,024 characters</th>
                <td>17 (0.2%)</td>
                <td>Move the detail into the body.</td>
              </tr>
            </tbody>
          </TableScroll>
          <p>
            Two limits to these numbers. We list a skill only when its file has
            a name and a description, so files without them are missing here and
            we cannot say how common they are. We also find each file by its
            name, so the real share of names that differ from the folder is
            probably higher.
          </p>
          <p>
            The first row looks for phrases such as “use when” and “triggers
            on”; <Link href="/methodology">the methodology page</Link> has the
            exact rule. To see how others write theirs, open any page in{" "}
            <Link href="/skills">the skills directory</Link>. If you are
            deciding between a skill and a project file, read{" "}
            <Link href="/guides/skill-md-vs-agents-md">
              SKILL.md vs AGENTS.md
            </Link>
            .
          </p>
        </>
      ),
    },
  ],
  sources: [
    {
      title: "Agent Skills specification",
      url: "https://agentskills.io/specification",
    },
    {
      title: "Optimizing skill descriptions (agentskills.io)",
      url: "https://agentskills.io/skill-creation/optimizing-descriptions",
    },
    {
      title: "Extend Claude with skills (Claude Code documentation)",
      url: "https://code.claude.com/docs/en/skills",
    },
    {
      title: "Agent Skills overview (Claude platform documentation)",
      url: "https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview",
    },
    {
      title: "Skill authoring best practices (Claude platform documentation)",
      url: "https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices",
    },
    {
      title: "Build skills (OpenAI documentation for ChatGPT and Codex)",
      url: "https://developers.openai.com/codex/skills",
    },
    {
      title: "Adding agent skills for GitHub Copilot",
      url: "https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills",
    },
    {
      title: "GitHub Copilot CLI command reference (skills reference)",
      url: "https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-command-reference",
    },
    {
      title: "Agent Skills reference (Visual Studio Code)",
      url: "https://code.visualstudio.com/docs/agents/reference/agent-skills-reference",
    },
    {
      title: "Agent skills (Cursor, now Grok Build, Agents Window)",
      url: "https://cursor.com/docs/context/skills",
    },
    {
      title: "Skills, plugins and marketplaces (Grok Build Terminal UI)",
      url: "https://docs.grok.com/build/features/skills-plugins-marketplaces",
    },
    {
      title: "Cursor is now Grok Build (announcement)",
      url: "https://grok.com/news/cursor-is-now-grok-build",
    },
  ],
};
