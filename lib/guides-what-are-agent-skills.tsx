import type { Guide } from "@/lib/guides-types";
import { CodeBlock, Ext } from "@/lib/guides-ui";
import Link from "next/link";

export const whatAreAgentSkills: Guide = {
  slug: "what-are-agent-skills",
  title: "What are Agent Skills?",
  metaTitle: "What Are Agent Skills? SKILL.md Explained",
  description:
    "An Agent Skill is a folder with a SKILL.md file: a name, a description and instructions that an AI agent loads when a task calls for them. How the format works in Claude Code, Codex and other agents.",
  summary:
    "An Agent Skill is a folder with a SKILL.md file in it. The file names the skill, says when to use it, and tells an AI agent how to do one kind of task. The agent reads those instructions only when a task calls for them.",
  minutes: 5,
  sections: [
    {
      id: "a-skill-is-a-folder",
      title: "A skill is a folder",
      body: (
        <>
          <p>
            The only required file is <code>SKILL.md</code>. The folder can also
            hold scripts the agent may run, documents it may read, and assets
            such as templates. The specification names three optional
            directories for them.
          </p>
          <CodeBlock>{`release-notes/
├── SKILL.md       # required: metadata and instructions
├── scripts/       # optional: code the agent can run
├── references/    # optional: documents read when needed
└── assets/        # optional: templates, data files`}</CodeBlock>
          <p>
            Anthropic developed the format and released it as an open standard.
            The specification lives at{" "}
            <Ext href="https://agentskills.io/specification">
              agentskills.io
            </Ext>
            .
          </p>
          <p>
            Because a skill is plain files, it can sit in a Git repository, go
            through code review, and be copied from one machine to another. That
            is also why a directory of skills can exist: every entry in{" "}
            <Link href="/skills">this one</Link> is a <code>SKILL.md</code>{" "}
            found in a public GitHub repository, and{" "}
            <Link href="/methodology">the methodology page</Link> says how they
            are chosen.
          </p>
        </>
      ),
    },
    {
      id: "skill-md",
      title: "What goes in SKILL.md",
      body: (
        <>
          <p>
            Two parts: YAML frontmatter between <code>---</code> lines, then
            Markdown. Here is a small skill written for this guide.
          </p>
          <CodeBlock label="release-notes/SKILL.md" wrap>{`---
name: release-notes
description: Writes release notes from the commits since the last tag. Use when the user asks for release notes, a changelog entry, or a summary of what shipped.
---

# Release notes

1. Find the most recent tag.
2. Read the commits since that tag.
3. Group them under Added, Changed and Fixed. Leave out chores and merges.
4. Write one line per change, for a reader who has not seen the code.

Fill in the template at assets/template.md.`}</CodeBlock>
          <p>The specification requires two frontmatter fields:</p>
          <ul>
            <li>
              <code>name</code>: at most 64 characters, made of lowercase
              letters, numbers and hyphens. It cannot start or end with a hyphen
              or contain two in a row, and it must match the name of the folder.
            </li>
            <li>
              <code>description</code>: at most 1,024 characters, saying what
              the skill does and when to use it.
            </li>
          </ul>
          <p>
            Four more are optional: <code>license</code>,{" "}
            <code>compatibility</code> (what the skill needs from its
            environment), <code>metadata</code> (your own key-value pairs) and{" "}
            <code>allowed-tools</code> (tools the skill may use without asking,
            marked experimental).
          </p>
          <p>
            The body has no required structure. The specification suggests
            step-by-step instructions, examples of inputs and outputs, and
            common edge cases, and recommends keeping the file under 500 lines
            by moving detail into separate files.
          </p>
          <p>
            Products add their own fields. Claude Code, for example, reads{" "}
            <code>disable-model-invocation</code> and <code>context: fork</code>
            , and Codex keeps its extras in a separate{" "}
            <code>agents/openai.yaml</code> file. A skill that sticks to the six
            standard fields is the most portable: Claude Code’s documentation
            lists exactly those six as the ones accepted by claude.ai uploads
            and the Skills API.
          </p>
        </>
      ),
    },
    {
      id: "progressive-disclosure",
      title: "How an agent decides to load a skill",
      body: (
        <>
          <p>
            An agent does not read every installed skill up front. The
            specification describes three stages and calls the idea progressive
            disclosure:
          </p>
          <ol>
            <li>
              <strong>Discovery.</strong> At startup the agent loads the name
              and description of each skill, about 100 tokens apiece.
            </li>
            <li>
              <strong>Activation.</strong> When a task matches a description,
              the agent reads the body of that <code>SKILL.md</code>.
            </li>
            <li>
              <strong>Execution.</strong> It follows the instructions and opens
              referenced files or runs scripts only if the task needs them.
            </li>
          </ol>
          <p>
            Two things follow. You can keep many skills installed, because an
            idle one costs a line or two of context. And the description is all
            the agent sees while deciding, so good instructions behind a vague
            description never get read.
          </p>
          <p>
            Scripts are cheaper still. Anthropic’s documentation notes that when
            Claude runs a bundled script, only the output enters context, not
            the code.
          </p>
          <p>
            You can also skip the decision and call a skill by name:{" "}
            <code>/skill-name</code> in Claude Code, <code>$skill-name</code> in
            Codex, the <code>/</code> menu in Cursor (now called Grok Build).
          </p>
          <p>The products differ in ways worth knowing:</p>
          <ul>
            <li>
              <strong>Claude Code</strong> always lists every skill name. With
              many skills installed it drops descriptions to fit a budget of 1%
              of the model’s context window, starting with the skills you invoke
              least, and it cuts each entry off at 1,536 characters.
            </li>
            <li>
              <strong>Codex CLI</strong>, from version 0.176.0, leaves
              descriptions out of the model’s initial list by default and shows
              only names and locations. OpenAI’s advice is to name a skill after
              its task (<code>write-release-notes</code>, not{" "}
              <code>release</code>) or to mention it explicitly.
            </li>
            <li>
              A matching description is not a guarantee anywhere. The
              agentskills.io guide points out that agents tend to consult skills
              only for work they cannot already do with their basic tools.
            </li>
          </ul>
        </>
      ),
    },
    {
      id: "descriptions",
      title: "What a good description looks like",
      body: (
        <>
          <p>
            It says what the skill does and when to use it, in the words a user
            would type. The specification’s example of a poor one is{" "}
            <code>Helps with PDFs.</code> Here is a real one, from the{" "}
            <code>skill-creator</code> skill in Anthropic’s repository:
          </p>
          <CodeBlock
            label="anthropics/skills: skills/skill-creator/SKILL.md"
            wrap
          >{`---
name: skill-creator
description: Create new skills, modify and improve existing skills, and measure skill performance. Use when users want to create a skill from scratch, edit, or optimize an existing skill, run evals to test a skill, benchmark skill performance with variance analysis, or optimize a skill's description for better triggering accuracy.
---`}</CodeBlock>
          <p>
            The first sentence is the what. The second is the when, and it lists
            the requests that should trigger the skill. You can read the rest of
            it on{" "}
            <Link href="/skills/anthropics/skills/skill-creator">
              the skill-creator page
            </Link>
            .
          </p>
          <p>When you write your own:</p>
          <ul>
            <li>
              Put the main use case first. Listings get truncated, and the start
              is what survives.
            </li>
            <li>
              Describe what the user is trying to do, not how the skill works
              inside.
            </li>
            <li>
              Name the situations outright, including ones where the user never
              says the obvious keyword.
            </li>
            <li>
              Keep it to a few sentences. Every installed skill’s description
              shares the same context.
            </li>
            <li>
              Test it with prompts that should trigger the skill and with
              near-misses that should not.
            </li>
          </ul>
        </>
      ),
    },
    {
      id: "which-agents",
      title: "Which agents read skills",
      body: (
        <>
          <p>These are the ones whose documentation we checked:</p>
          <ul>
            <li>
              <strong>Claude Code</strong> reads skills from{" "}
              <code>.claude/skills/</code> in a project and{" "}
              <code>~/.claude/skills/</code> in your home folder.
            </li>
            <li>
              <strong>Claude apps and the Claude API.</strong> claude.ai takes a
              custom skill as a zip upload in settings. The API takes one
              through its Skills endpoints and runs it in the code execution
              container.
            </li>
            <li>
              <strong>Codex and ChatGPT.</strong> OpenAI’s documentation says
              its skills build on the open standard. Codex reads them from{" "}
              <code>.agents/skills</code>.
            </li>
            <li>
              <strong>Cursor</strong>, which was renamed Grok Build on November
              30, 2026, reads <code>.agents/skills/</code> and{" "}
              <code>.cursor/skills/</code>.
            </li>
          </ul>
          <p>
            Many more do. The <code>skills</code> command-line tool lists over
            seventy agents it can install to, GitHub Copilot, Gemini CLI,
            OpenCode, Cline, Goose and Windsurf among them.
          </p>
          <p>
            The exact folders, and the command that fills them, are in{" "}
            <Link href="/guides/install-agent-skills">
              How to install Agent Skills
            </Link>
            . If you are deciding between a skill and an MCP server, read{" "}
            <Link href="/guides/agent-skills-vs-mcp">Agent Skills vs MCP</Link>.
            To see what people have written, browse{" "}
            <Link href="/skills">all skills</Link>,{" "}
            <Link href="/repos">the repositories they come from</Link>, or{" "}
            <Link href="/collections">collections by topic</Link>.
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
      title: "Agent Skills overview",
      url: "https://agentskills.io/home",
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
      title: "Build skills (OpenAI documentation for ChatGPT and Codex)",
      url: "https://developers.openai.com/codex/skills",
    },
    {
      title: "Agent skills (Cursor, now Grok Build, documentation)",
      url: "https://cursor.com/docs/context/skills",
    },
    {
      title: "Cursor is now Grok Build (announcement)",
      url: "https://grok.com/news/cursor-is-now-grok-build",
    },
    {
      title: "Supported agents (vercel-labs/skills)",
      url: "https://github.com/vercel-labs/skills/blob/main/docs/agents.md",
    },
    {
      title: "skill-creator SKILL.md (anthropics/skills)",
      url: "https://github.com/anthropics/skills/blob/main/skills/skill-creator/SKILL.md",
    },
  ],
};
