import { CommandBlock } from "@/components/command-block";
import type { Guide } from "@/lib/guides-types";
import { Ext, TableScroll } from "@/lib/guides-ui";
import Link from "next/link";

export const installAgentSkills: Guide = {
  slug: "install-agent-skills",
  title: "How to install Agent Skills",
  metaTitle: "How to Install Agent Skills in Claude Code, Codex and Cursor",
  description:
    "Install an Agent Skill with npx skills add or by copying its folder. Where skills live on disk for Claude Code, Codex and Cursor, how to check one is picked up, and what to read first.",
  summary:
    "Installing a skill means putting its folder where your agent looks for skills. One command does it, and copying the folder by hand works just as well. Either way, read the skill first: your agent will follow it.",
  minutes: 6,
  sections: [
    {
      id: "npx-skills-add",
      title: "The one-line install",
      body: (
        <>
          <p>
            Every skill page in this directory shows a command of the form{" "}
            <code>
              npx skills add {"{owner}/{repo}"} --skill {"{name}"}
            </code>
            . For the{" "}
            <Link href="/skills/anthropics/skills/skill-creator">
              skill-creator
            </Link>{" "}
            skill it is:
          </p>
          <div className="my-6">
            <CommandBlock>{`npx skills add anthropics/skills --skill skill-creator`}</CommandBlock>
          </div>
          <p>
            <code>skills</code> is an open-source command-line tool from Vercel
            Labs, and <code>npx</code> runs it without installing it. It needs
            Node.js 22.20 or later. The command fetches the GitHub repository{" "}
            <code>anthropics/skills</code>, finds the skill named{" "}
            <code>skill-creator</code>, and installs it for the coding agents it
            detects on your machine. If it finds none, it asks you to choose.
          </p>
          <p>
            Leave out <code>--skill</code> and it offers every skill in the
            repository, which is the command on{" "}
            <Link href="/repos/anthropics/skills">a repository page</Link>.
          </p>
          <p>The options you are most likely to need:</p>
          <ul>
            <li>
              <code>--list</code> shows the skills in a repository without
              installing anything.
            </li>
            <li>
              <code>-a claude-code</code> installs for one agent. Repeat it for
              more.
            </li>
            <li>
              <code>-g</code> installs for your user, across projects. The
              default is the current project.
            </li>
            <li>
              <code>--copy</code> writes real copies instead of symlinks.
            </li>
            <li>
              <code>-y</code> skips the prompts, for scripts and CI.
            </li>
          </ul>
          <p>
            By default the tool keeps one copy of a project skill in{" "}
            <code>.agents/skills/</code> and links it into the folder of any
            agent that looks elsewhere, such as <code>.claude/skills/</code>. It
            records what it installed in <code>skills-lock.json</code>, so a
            teammate can restore the same set with{" "}
            <code>npx skills install</code>.
          </p>
          <p>
            Afterwards, <code>npx skills list</code> shows what is installed,{" "}
            <code>npx skills check</code> looks for upstream changes,{" "}
            <code>npx skills update</code> applies them and{" "}
            <code>npx skills remove</code> uninstalls.
          </p>
        </>
      ),
    },
    {
      id: "skill-folders",
      title: "Where skills live on disk",
      body: (
        <>
          <p>
            Each agent scans a project folder, shared with everyone who clones
            the repository, and a personal folder that follows you across
            projects. Every skill is its own subfolder, for example{" "}
            <code>.claude/skills/skill-creator/SKILL.md</code>.
          </p>
          <TableScroll>
            <thead>
              <tr>
                <th scope="col">Agent</th>
                <th scope="col">Project folder</th>
                <th scope="col">Personal folder</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Claude Code</th>
                <td>
                  <code>.claude/skills/</code>
                </td>
                <td>
                  <code>~/.claude/skills/</code>
                </td>
              </tr>
              <tr>
                <th scope="row">Codex</th>
                <td>
                  <code>.agents/skills/</code>
                </td>
                <td>
                  <code>~/.agents/skills/</code>
                </td>
              </tr>
              <tr>
                <th scope="row">Cursor (now Grok Build), Agents Window</th>
                <td>
                  <code>.agents/skills/</code>
                  <br />
                  <code>.cursor/skills/</code>
                </td>
                <td>
                  <code>~/.agents/skills/</code>
                  <br />
                  <code>~/.cursor/skills/</code>
                </td>
              </tr>
              <tr>
                <th scope="row">Grok Build, Terminal UI</th>
                <td>
                  <code>.grok/skills/</code>
                </td>
                <td>
                  <code>~/.grok/skills/</code>
                  <br />
                  <code>~/.agents/skills/</code>
                </td>
              </tr>
              <tr>
                <th scope="row">
                  GitHub Copilot, Gemini CLI, OpenCode, Cline, Windsurf
                </th>
                <td>
                  <code>.agents/skills/</code>
                </td>
                <td>
                  <code>~/.agents/skills/</code>
                </td>
              </tr>
            </tbody>
          </TableScroll>
          <p>
            The first four rows come from each product’s own documentation. The
            last row is where the <code>skills</code> tool installs for those
            agents; its{" "}
            <Ext href="https://github.com/vercel-labs/skills/blob/main/docs/agents.md">
              supported agents table
            </Ext>{" "}
            has the rest.
          </p>
          <p>A few details that save time:</p>
          <ul>
            <li>
              <strong>Claude Code</strong> also loads{" "}
              <code>.claude/skills/</code> from every parent directory up to the
              repository root. When a personal and a project skill share a name,
              the personal one runs.
            </li>
            <li>
              <strong>Codex</strong> scans <code>.agents/skills</code> in every
              directory from where you start it up to the repository root. It
              also ships a <code>$skill-installer</code> skill that installs
              from OpenAI’s curated set or another repository.
            </li>
            <li>
              <strong>Cursor</strong>, renamed Grok Build on November 30, 2026,
              also loads skills from <code>.claude/skills/</code> and{" "}
              <code>.codex/skills/</code>, and from the same folders in your
              home directory, for compatibility.
            </li>
            <li>
              <strong>claude.ai</strong> has no folder. You upload a custom
              skill as a zip file in settings.
            </li>
          </ul>
        </>
      ),
    },
    {
      id: "copy-the-folder",
      title: "Install by copying the folder",
      body: (
        <>
          <p>
            No tool is required. Put the skill’s folder in one of the locations
            above:
          </p>
          <div className="my-6">
            <CommandBlock>{`git clone https://github.com/anthropics/skills.git anthropic-skills
mkdir -p ~/.claude/skills
cp -R anthropic-skills/skills/skill-creator ~/.claude/skills/`}</CommandBlock>
          </div>
          <p>
            For Codex the target would be <code>~/.agents/skills/</code>. Two
            things to get right:
          </p>
          <ul>
            <li>
              Copy the whole folder, not only <code>SKILL.md</code>. The
              instructions refer to scripts and reference files by relative
              path.
            </li>
            <li>
              Keep the folder name equal to the <code>name</code> in the
              frontmatter. The specification requires them to match.
            </li>
          </ul>
          <p>
            Each skill page here links to the folder on GitHub and offers the
            skill as a download, so you can fetch one skill without cloning a
            large repository.
          </p>
        </>
      ),
    },
    {
      id: "verify",
      title: "Check that the skill is picked up",
      body: (
        <>
          <p>First confirm the files are where you meant them to be:</p>
          <div className="my-6">
            <CommandBlock>{`npx skills list -p -a claude-code   # project
npx skills list -g -a claude-code   # your user`}</CommandBlock>
          </div>
          <p>Then ask the agent:</p>
          <ul>
            <li>
              <strong>Claude Code:</strong> run <code>/skills</code>, or type{" "}
              <code>/</code> and the skill’s name. Claude Code watches its skill
              folders, so a new skill shows up in a running session; if it does
              not, run <code>/reload-skills</code>.
            </li>
            <li>
              <strong>Codex:</strong> run <code>/skills</code>, or type{" "}
              <code>$</code> to mention a skill. Codex detects changes on its
              own; restart it if a skill does not appear.
            </li>
            <li>
              <strong>Cursor / Grok Build:</strong> open Customize in the
              sidebar and go to Skills, or type <code>/</code> in Agent chat.
            </li>
          </ul>
          <p>
            Last, try it for real. Ask for something the description covers
            without naming the skill, and watch whether the agent loads it. If
            it does not:
          </p>
          <ul>
            <li>
              Check the frontmatter. <code>---</code> must be the first line,
              and the block must be valid YAML with a <code>name</code> and a{" "}
              <code>description</code>. Claude Code still loads a skill whose
              YAML does not parse, but with no description to match against;{" "}
              <code>claude --debug</code> shows the parse error.
            </li>
            <li>
              Check the scope. A skill in one project’s folder does not exist in
              another project.
            </li>
            <li>
              In Codex CLI 0.176.0 or later, descriptions are not in the model’s
              initial list by default. Mention the skill with <code>$name</code>
              .
            </li>
            <li>
              With many skills installed, Claude Code drops some descriptions to
              fit its listing budget. Fewer skills, or shorter descriptions,
              bring them back.
            </li>
          </ul>
        </>
      ),
    },
    {
      id: "before-you-install",
      title: "Read it before you install it",
      body: (
        <>
          <p>
            A skill is a set of instructions your agent will follow, sometimes
            with scripts it will run, using whatever access the agent has: your
            files, your shell, your credentials. Anthropic’s documentation says
            to treat it like installing software and to use skills only from
            sources you trust, because a malicious one can direct the agent to
            run code or send data somewhere.
          </p>
          <p>Before you install someone else’s skill:</p>
          <ol>
            <li>
              <strong>
                Read <code>SKILL.md</code> to the end.
              </strong>{" "}
              Skill pages in this directory show the file and link to its folder
              on GitHub. Does what it tells the agent to do match what the
              description promises?
            </li>
            <li>
              <strong>Open every script and referenced file.</strong> Look for
              network calls, reads outside the project (keys, tokens,{" "}
              <code>.env</code> files) and commands that have nothing to do with
              the stated purpose.
            </li>
            <li>
              <strong>Look for content fetched at run time.</strong> A skill
              that tells the agent to download instructions from a URL can
              change after you reviewed it.
            </li>
            <li>
              <strong>
                Check <code>allowed-tools</code>.
              </strong>{" "}
              In Claude Code this field lets the listed tools run without asking
              once the skill is invoked. <code>Bash(git status *)</code> is
              narrow; a bare <code>Bash</code> is not.
            </li>
            <li>
              <strong>
                In Claude Code skills, look for a <code>!</code> followed by a
                command in backticks.
              </strong>{" "}
              Claude Code runs that command as the skill loads, without a
              prompt, when your permission rules or the skill’s own{" "}
              <code>allowed-tools</code> allow it, and puts the output into what
              Claude reads.
            </li>
            <li>
              <strong>Pin what you reviewed.</strong>{" "}
              <code>npx skills add owner/repo@v1.2.3 --skill name</code>{" "}
              installs from a tag, and a full commit SHA works too. An update
              brings new instructions, so read the diff before you run{" "}
              <code>npx skills update</code>.
            </li>
          </ol>
          <p>
            The <code>skills</code> tool checks public GitHub skills against the
            security audits on skills.sh unless you pass{" "}
            <code>--bypass-audit</code>. That helps, and it does not replace
            reading the skill. Nor does a listing here: this directory indexes
            skills and{" "}
            <Link href="/methodology">chooses which ones to show</Link>, but it
            does not audit their code.
          </p>
          <p>
            New to the format? Start with{" "}
            <Link href="/guides/what-are-agent-skills">
              What are Agent Skills?
            </Link>{" "}
            If the skill you are looking at needs an outside service, see{" "}
            <Link href="/guides/agent-skills-vs-mcp">Agent Skills vs MCP</Link>.
            Then pick something from <Link href="/skills">the directory</Link>{" "}
            or <Link href="/collections">a collection</Link>, and{" "}
            <Link href="/submit">submit a repository</Link> if yours is missing.
          </p>
        </>
      ),
    },
  ],
  sources: [
    {
      title: "skills CLI README (vercel-labs/skills)",
      url: "https://github.com/vercel-labs/skills/blob/main/README.md",
    },
    {
      title: "skills CLI reference (vercel-labs/skills)",
      url: "https://github.com/vercel-labs/skills/blob/main/docs/commands.md",
    },
    {
      title: "Supported agents (vercel-labs/skills)",
      url: "https://github.com/vercel-labs/skills/blob/main/docs/agents.md",
    },
    {
      title: "Troubleshooting and configuration (vercel-labs/skills)",
      url: "https://github.com/vercel-labs/skills/blob/main/docs/troubleshooting.md",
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
      title: "Agent Skills specification",
      url: "https://agentskills.io/specification",
    },
  ],
};
