import type { Guide } from "@/lib/guides-types";
import { CodeBlock, TableScroll } from "@/lib/guides-ui";
import Link from "next/link";

export const skillMdVsAgentsMd: Guide = {
  slug: "skill-md-vs-agents-md",
  title: "SKILL.md vs AGENTS.md (and CLAUDE.md)",
  metaTitle: "SKILL.md vs AGENTS.md vs CLAUDE.md: Which to Use",
  description:
    "AGENTS.md and CLAUDE.md hold project rules for every session, SKILL.md one task read on demand. A comparison, what each agent reads, and how to split a file.",
  summary:
    "AGENTS.md holds what an agent should know about a project in every session: commands, conventions, layout. A SKILL.md holds instructions for one kind of task, read only when that task comes up. CLAUDE.md does the job of AGENTS.md for Claude Code. Most projects can use one always-on file and several skills.",
  minutes: 7,
  sections: [
    {
      id: "side-by-side",
      title: "Side by side",
      body: (
        <TableScroll>
          <thead>
            <tr>
              <th scope="col">
                <span className="sr-only">Aspect</span>
              </th>
              <th scope="col">SKILL.md</th>
              <th scope="col">AGENTS.md</th>
              <th scope="col">CLAUDE.md</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Holds</th>
              <td>How to do one kind of task</td>
              <td>What is true for the whole project</td>
              <td>The same, for Claude Code</td>
            </tr>
            <tr>
              <th scope="row">Loaded</th>
              <td>When a task matches, or when you call it</td>
              <td>Every session</td>
              <td>Every session</td>
            </tr>
            <tr>
              <th scope="row">Location</th>
              <td>Its own folder, inside a skills folder</td>
              <td>The repository root, and subfolders if needed</td>
              <td>
                The root or <code>.claude/</code>, subfolders, and{" "}
                <code>~/.claude/</code>
              </td>
            </tr>
            <tr>
              <th scope="row">Format</th>
              <td>
                YAML frontmatter with <code>name</code> and{" "}
                <code>description</code>, then Markdown
              </td>
              <td>Markdown, no required fields</td>
              <td>
                Markdown, with <code>@path</code> imports
              </td>
            </tr>
            <tr>
              <th scope="row">Can bundle files</th>
              <td>Yes: scripts, references, assets</td>
              <td>No, but it can mention any file in the repository</td>
              <td>No, but it can import other files</td>
            </tr>
            <tr>
              <th scope="row">Advised size</th>
              <td>Under 500 lines</td>
              <td>
                None in the format. Codex stops at 32 KiB in total by default
              </td>
              <td>Under 200 lines</td>
            </tr>
            <tr>
              <th scope="row">Defined by</th>
              <td>The Agent Skills specification</td>
              <td>agents.md, under the Linux Foundation</td>
              <td>Anthropic</td>
            </tr>
          </tbody>
        </TableScroll>
      ),
    },
    {
      id: "when-to-use-which",
      title: "When to use which",
      body: (
        <>
          <p>
            Ask one question about each instruction: does the agent need it for
            a task that has nothing to do with it? GitHub and Anthropic give the
            same advice in their documentation. Rules for almost every task go
            in the always-on file, detail for some tasks goes in a skill.
          </p>
          <p>
            <strong>Put it in AGENTS.md or CLAUDE.md:</strong>
          </p>
          <ul>
            <li>The commands that install, build, test and lint.</li>
            <li>
              Conventions the agent cannot guess, such as “use pnpm, never npm”.
            </li>
            <li>Where things live, and folders it must leave alone.</li>
            <li>How to write commits and pull requests.</li>
          </ul>
          <p>
            <strong>Put it in a SKILL.md:</strong>
          </p>
          <ul>
            <li>
              A procedure with steps: a release, a migration, an incident
              report.
            </li>
            <li>
              Reference material for some tasks only: an API style guide, a
              database schema.
            </li>
            <li>Work that needs its own script or template.</li>
            <li>Anything you want to use in several repositories or share.</li>
          </ul>
          <p>
            A rule for one folder fits neither well. Put it in an{" "}
            <code>AGENTS.md</code> inside that folder. And if something must
            never happen, block it with a hook, a permission rule or CI. Claude
            Code’s documentation calls an instruction in either file “a request,
            not a guarantee”.
          </p>
        </>
      ),
    },
    {
      id: "together",
      title: "How they work together",
      body: (
        <>
          <p>
            The always-on file stays short and names the skills that matter. The
            skills hold the detail.
          </p>
          <CodeBlock>{`my-project/
├── AGENTS.md                      # read every session
├── CLAUDE.md                      # one line: @AGENTS.md
├── .agents/skills/
│   └── database-migration/
│       ├── SKILL.md               # read for migrations
│       └── scripts/check.sh
└── services/payments/
    └── AGENTS.md                  # rules for this folder`}</CodeBlock>
          <p>
            A line such as “For schema changes, use the database-migration
            skill” is worth its place. An agent chooses a skill from its name
            and description, and Codex CLI leaves descriptions out of its first
            list from version 0.176.0. The line tells it that the skill exists
            and when it applies.
          </p>
          <p>
            Do not copy the same rule into both files. Two copies drift apart,
            and the agent then has two answers.
          </p>
        </>
      ),
    },
    {
      id: "what-each-agent-reads",
      title: "What each agent reads",
      body: (
        <>
          <TableScroll>
            <thead>
              <tr>
                <th scope="col">Agent</th>
                <th scope="col">Always-on file in a project</th>
                <th scope="col">Skills in a project</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Claude Code</th>
                <td>
                  <code>CLAUDE.md</code>. From version 2.1.277 also{" "}
                  <code>AGENTS.md</code>, if there is no <code>CLAUDE.md</code>
                </td>
                <td>
                  <code>.claude/skills/</code>
                </td>
              </tr>
              <tr>
                <th scope="row">Codex</th>
                <td>
                  <code>AGENTS.md</code>, or <code>AGENTS.override.md</code>{" "}
                  before it
                </td>
                <td>
                  <code>.agents/skills/</code>
                </td>
              </tr>
              <tr>
                <th scope="row">GitHub Copilot CLI and cloud agent</th>
                <td>
                  <code>AGENTS.md</code>, <code>CLAUDE.md</code>,{" "}
                  <code>GEMINI.md</code> and{" "}
                  <code>.github/copilot-instructions.md</code>
                </td>
                <td>
                  <code>.github/skills/</code>, <code>.claude/skills/</code>,{" "}
                  <code>.agents/skills/</code>
                </td>
              </tr>
              <tr>
                <th scope="row">Cursor (now Grok Build), Agents Window</th>
                <td>
                  <code>AGENTS.md</code> and <code>.cursor/rules/</code>
                </td>
                <td>
                  <code>.agents/skills/</code>, <code>.cursor/skills/</code>,
                  and <code>.claude/skills/</code> for compatibility
                </td>
              </tr>
              <tr>
                <th scope="row">Grok Build, Terminal UI</th>
                <td>
                  <code>AGENTS.md</code>, <code>CLAUDE.md</code> and{" "}
                  <code>.grok/rules/</code>
                </td>
                <td>
                  <code>.grok/skills/</code>, and Claude Code’s skills
                </td>
              </tr>
            </tbody>
          </TableScroll>
          <p>
            Copilot depends on where you use it. GitHub’s support table lists{" "}
            <code>AGENTS.md</code> for chat in VS Code, and leaves it out for
            chat on GitHub.com and in Visual Studio, JetBrains IDEs, Eclipse and
            Xcode.
          </p>
          <p>
            The documents describe a second <code>AGENTS.md</code> in a
            subfolder differently:
          </p>
          <ul>
            <li>
              The agents.md site says the closest file to the edited code wins,
              and GitHub’s page says the nearest one takes precedence.
            </li>
            <li>
              VS Code’s reference says Copilot combines the files that apply.
              Cursor also combines them, and the more specific one takes
              precedence.
            </li>
            <li>
              Codex joins the files from the root down to the folder you start
              it in, so later ones override earlier ones.
            </li>
          </ul>
          <p>
            Write the subfolder’s file so that it works both ways: add rules,
            and say it outright when one replaces a rule from the root.
          </p>
          <p>
            To keep one source for all agents, put <code>@AGENTS.md</code> in a{" "}
            <code>CLAUDE.md</code> beside it. For skills, keep the folder in{" "}
            <code>.agents/skills/</code> and link it into{" "}
            <code>.claude/skills/</code>, since Claude Code follows a linked
            skill folder. The{" "}
            <Link href="/guides/install-agent-skills">
              <code>skills</code> tool
            </Link>{" "}
            makes the same links for skills you install with it.
          </p>
        </>
      ),
    },
    {
      id: "split-a-long-agents-md",
      title: "Move a long AGENTS.md into skills",
      body: (
        <>
          <ol>
            <li>
              Mark each section “always” or “sometimes”. Sections with numbered
              steps are usually “sometimes”.
            </li>
            <li>
              Make a skill folder for each “sometimes” section and name it after
              the task.
            </li>
            <li>
              Move the text over. Write a description that says when the task
              comes up; the old heading is rarely enough.
            </li>
            <li>Leave one line in AGENTS.md that points to the skill.</li>
            <li>
              Start a new session and ask for the task without naming the skill.
              If the agent misses it, improve the description.
            </li>
          </ol>
          <p>Before, every session pays for the migration steps:</p>
          <CodeBlock label="AGENTS.md, before" wrap>{`# Project guide

## Commands
- Install: pnpm install
- Test: pnpm test

## Style
- TypeScript strict mode. No default exports.

## Database migrations
1. Edit db/schema.ts.
2. Run pnpm db:generate and read the SQL it writes.
3. Never rename a column in one step. Add, copy, then drop.
4. Add an index in its own migration.
5. Run pnpm db:migrate against the local database.
6. Run pnpm test db before you commit.`}</CodeBlock>
          <p>After, the project file keeps one line about them:</p>
          <CodeBlock label="AGENTS.md, after" wrap>{`# Project guide

## Commands
- Install: pnpm install
- Test: pnpm test

## Style
- TypeScript strict mode. No default exports.

## Skills
- For any schema change, use the database-migration skill.`}</CodeBlock>
          <CodeBlock
            label=".agents/skills/database-migration/SKILL.md"
            wrap
          >{`---
name: database-migration
description: Changes the database schema and writes the migration. Use when a task adds, renames or removes a table, column or index, or when a migration fails.
---

# Database migration

1. Edit db/schema.ts.
2. Run pnpm db:generate and read the SQL it writes.
3. Never rename a column in one step. Add, copy, then drop.
4. Add an index in its own migration.
5. Run pnpm db:migrate against the local database.
6. Run pnpm test db before you commit.`}</CodeBlock>
          <p>
            Some products help. Claude Code’s <code>/doctor</code> offers to
            move guidance from <code>CLAUDE.md</code> into skills, and{" "}
            <code>/migrate-to-skills</code> in Cursor converts its dynamic rules
            and slash commands. Check the new file with the{" "}
            <Link href="/tools/skill-md-validator">SKILL.md validator</Link>.
            Fields and limits are in{" "}
            <Link href="/guides/skill-md-format">SKILL.md format</Link>.
          </p>
        </>
      ),
    },
    {
      id: "questions",
      title: "Questions people ask",
      body: (
        <>
          <h3>Is it AGENT.md or AGENTS.md?</h3>
          <p>
            <code>AGENTS.md</code>, with an S. The agents.md site tells projects
            with an older <code>AGENT.md</code> to rename it and leave a
            symbolic link behind. Skills work the other way round: the file is{" "}
            <code>SKILL.md</code>, without an S, inside a folder called{" "}
            <code>skills</code>.
          </p>
          <h3>Does Claude Code read AGENTS.md?</h3>
          <p>
            Yes, from version 2.1.277, when there is no <code>CLAUDE.md</code>{" "}
            or <code>CLAUDE.local.md</code> in the working directory or above
            it. If there is one, Claude Code reads that instead. Import{" "}
            <code>AGENTS.md</code> from it, or set Project instructions to{" "}
            <code>claude-md-and-agents-md</code> in <code>/config</code>.
          </p>
          <h3>Which one wins when they conflict?</h3>
          <p>
            We found no rule for a skill against <code>AGENTS.md</code> in the
            pages listed below. The agents.md site says your own prompt
            overrides everything. Keep each rule in one place and the question
            does not come up.
          </p>
          <p>
            To see what teams put in skills, browse{" "}
            <Link href="/skills">the directory</Link> or{" "}
            <Link href="/collections">collections by topic</Link>.
          </p>
        </>
      ),
    },
  ],
  sources: [
    { title: "AGENTS.md", url: "https://agents.md/" },
    {
      title: "Agent Skills specification",
      url: "https://agentskills.io/specification",
    },
    {
      title: "How Claude remembers your project (CLAUDE.md and AGENTS.md)",
      url: "https://code.claude.com/docs/en/memory",
    },
    {
      title: "Extend Claude with skills (Claude Code documentation)",
      url: "https://code.claude.com/docs/en/skills",
    },
    {
      title: "Extend Claude Code (features overview, CLAUDE.md vs Skill)",
      url: "https://code.claude.com/docs/en/features-overview",
    },
    {
      title: "Custom instructions with AGENTS.md (OpenAI, Codex)",
      url: "https://developers.openai.com/codex/guides/agents-md",
    },
    {
      title: "Build skills (OpenAI documentation for ChatGPT and Codex)",
      url: "https://developers.openai.com/codex/skills",
    },
    {
      title: "Support for different types of custom instructions (GitHub)",
      url: "https://docs.github.com/en/copilot/reference/custom-instructions-support",
    },
    {
      title: "Adding repository custom instructions for GitHub Copilot",
      url: "https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/add-custom-instructions/add-repository-instructions",
    },
    {
      title: "Adding agent skills for GitHub Copilot",
      url: "https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills",
    },
    {
      title: "Custom instructions reference (Visual Studio Code)",
      url: "https://code.visualstudio.com/docs/agents/reference/custom-instructions-reference",
    },
    {
      title: "Rules and AGENTS.md (Cursor, now Grok Build, Agents Window)",
      url: "https://cursor.com/docs/context/rules",
    },
    {
      title: "Agent skills (Cursor, now Grok Build, Agents Window)",
      url: "https://cursor.com/docs/context/skills",
    },
    {
      title: "AGENTS.md (Grok Build Terminal UI)",
      url: "https://docs.grok.com/build/features/project-rules",
    },
    {
      title: "Skills, plugins and marketplaces (Grok Build Terminal UI)",
      url: "https://docs.grok.com/build/features/skills-plugins-marketplaces",
    },
  ],
};
