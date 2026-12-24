import { CommandBlock } from "@/components/command-block";
import type { Guide } from "@/lib/guides-types";
import { CodeBlock, TableScroll } from "@/lib/guides-ui";
import Link from "next/link";

export const agentSkillsVsMcp: Guide = {
  slug: "agent-skills-vs-mcp",
  title: "Agent Skills vs MCP",
  metaTitle: "Agent Skills vs MCP: What Each Is and When to Use It",
  description:
    "A skill is a folder of instructions that teaches an agent how to do a task. An MCP server is a program that gives it tools and data from another system. When each fits, and how they combine.",
  summary:
    "A skill is a folder of instructions that teaches an agent how to do a task. An MCP server is a running program that gives an agent tools and data from another system. If the missing piece is know-how, write a skill. If it is access, connect a server. Most real setups use both.",
  minutes: 5,
  sections: [
    {
      id: "side-by-side",
      title: "Side by side",
      body: (
        <>
          <TableScroll>
            <thead>
              <tr>
                <th scope="col">
                  <span className="sr-only">Aspect</span>
                </th>
                <th scope="col">Agent Skill</th>
                <th scope="col">MCP server</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">What it is</th>
                <td>
                  A folder with a <code>SKILL.md</code> and optional scripts and
                  reference files
                </td>
                <td>A program that speaks the Model Context Protocol</td>
              </tr>
              <tr>
                <th scope="row">Gives the agent</th>
                <td>Instructions, reference material, scripts to run</td>
                <td>Tools to call, resources to read, prompt templates</td>
              </tr>
              <tr>
                <th scope="row">How it is used</th>
                <td>
                  The agent reads the files and acts with the tools it already
                  has
                </td>
                <td>
                  The agent’s host application connects as a client and sends
                  JSON-RPC requests
                </td>
              </tr>
              <tr>
                <th scope="row">Where it runs</th>
                <td>
                  Nowhere by itself; its scripts run in the agent’s environment
                </td>
                <td>
                  In its own process, on your machine (stdio) or remote
                  (Streamable HTTP)
                </td>
              </tr>
              <tr>
                <th scope="row">Authentication</th>
                <td>None of its own</td>
                <td>
                  Part of a remote connection: tokens or API keys, with OAuth
                  recommended
                </td>
              </tr>
              <tr>
                <th scope="row">You write</th>
                <td>Markdown</td>
                <td>Code, usually with an MCP SDK</td>
              </tr>
            </tbody>
          </TableScroll>
        </>
      ),
    },
    {
      id: "what-a-skill-is",
      title: "What a skill is",
      body: (
        <>
          <p>
            A skill is files. <code>SKILL.md</code> starts with a name and a
            description, then gives instructions in Markdown. The agent keeps
            the name and description in view, reads the instructions when a task
            matches, and opens bundled scripts or reference files only if it
            needs them.{" "}
            <Link href="/guides/what-are-agent-skills">
              What are Agent Skills?
            </Link>{" "}
            covers the format.
          </p>
          <p>
            A skill adds no new abilities to the agent’s environment. It tells
            the agent how to use the ones it has: the shell, the file tools, and
            whatever else is connected.
          </p>
        </>
      ),
    },
    {
      id: "what-mcp-is",
      title: "What MCP is",
      body: (
        <>
          <p>
            The Model Context Protocol is an open standard for connecting AI
            applications to external systems. The application, called the host,
            opens one client connection to each MCP server. A server can offer
            three things:
          </p>
          <ul>
            <li>
              <strong>Tools</strong>: functions the model decides to call, each
              with a JSON Schema for its inputs. Search issues, run a query,
              send a message.
            </li>
            <li>
              <strong>Resources</strong>: read-only data the application can
              attach as context, such as a file or a database schema.
            </li>
            <li>
              <strong>Prompts</strong>: instruction templates the user picks.
            </li>
          </ul>
          <p>
            A server runs as a local process that talks over standard input and
            output, or as a remote service over HTTP. Adding a remote one to
            Claude Code is one command:
          </p>
          <div className="my-6">
            <CommandBlock>{`claude mcp add --transport http notion https://mcp.notion.com/mcp`}</CommandBlock>
          </div>
        </>
      ),
    },
    {
      id: "when-to-use-which",
      title: "When one fits better",
      body: (
        <>
          <p>
            <strong>Write a skill</strong> when the agent could do the work but
            does it wrong, or differently each time:
          </p>
          <ul>
            <li>
              A procedure: how your team deploys, reviews a pull request or
              writes a migration.
            </li>
            <li>
              Conventions and reference: an API style guide, a schema, a file
              format the model handles badly.
            </li>
            <li>
              Knowledge needed only sometimes. A skill’s body takes up no
              context until it is used.
            </li>
            <li>
              Anything you want people to read, diff and edit. There is no
              server to run, and the same folder works in every agent that reads
              the format.
            </li>
          </ul>
          <p>
            <strong>Connect an MCP server</strong> when the agent cannot reach
            something at all:
          </p>
          <ul>
            <li>
              Another system: a database, an issue tracker, Slack, a browser.
            </li>
            <li>
              Access that needs credentials. The server handles the connection
              and its authentication, so neither has to be written into
              instructions.
            </li>
            <li>
              Operations with defined inputs. A tool’s schema says exactly what
              a call may contain, and a host can ask you before running it.
            </li>
            <li>
              An environment where scripts cannot do the job. On the Claude API,
              for example, skills run in a sandboxed container with no network
              access, so a skill’s script cannot call an outside service there.
            </li>
          </ul>
          <p>
            Context cost rarely decides it. In Claude Code both are cheap while
            idle: skill descriptions load at the start and bodies on use, and
            MCP tool names load at the start with full schemas fetched on
            demand. Other hosts load things differently, so check yours.
          </p>
        </>
      ),
    },
    {
      id: "how-they-combine",
      title: "How they combine",
      body: (
        <>
          <p>
            The common pattern is a server for access and a skill for judgment.
            Say you want an agent to triage bug reports. An MCP server for the
            issue tracker gives it tools to search issues, add labels and post
            comments. A skill tells it how your team judges severity, which
            labels exist, when to ask for a reproduction, and what the comment
            should say. Without the server the agent cannot touch the tracker.
            Without the skill it guesses.
          </p>
          <p>Products support the pairing directly:</p>
          <ul>
            <li>
              <strong>A skill can name the server it needs.</strong> In Codex,
              the optional <code>agents/openai.yaml</code> file inside a skill
              declares MCP dependencies.
            </li>
            <li>
              <strong>Plugins ship both together.</strong> A Claude Code plugin
              bundles skills, hooks, subagents and MCP servers into one
              installable unit, and OpenAI’s plugins bundle skills with MCP
              server configuration.
            </li>
            <li>
              <strong>A server can deliver skills.</strong> MCP has a Skills
              extension that lets a server list skills and serve their files as
              resources, so the instructions travel with the service they
              describe. The MCP site says host support is still being
              implemented. Claude Code has it from version 2.1.331, where such a
              skill is named <code>server:skill</code>.
            </li>
          </ul>
          <CodeBlock label="agents/openai.yaml, from OpenAI’s documentation">{`dependencies:
  tools:
    - type: "mcp"
      value: "openaiDeveloperDocs"
      description: "OpenAI Docs MCP server"
      transport: "streamable_http"
      url: "https://developers.openai.com/mcp"`}</CodeBlock>
          <p>
            There are also skills about MCP. Anthropic’s{" "}
            <Link href="/skills/anthropics/skills/mcp-builder">
              mcp-builder
            </Link>{" "}
            is a skill that guides an agent through writing an MCP server, which
            is a fair summary of the relationship: the skill holds the method,
            the server is the thing that gets built and connected.
          </p>
          <p>
            To try a skill, see{" "}
            <Link href="/guides/install-agent-skills">
              How to install Agent Skills
            </Link>
            , then browse <Link href="/skills">the directory</Link>,{" "}
            <Link href="/repos">repositories</Link> or{" "}
            <Link href="/collections">collections</Link>. If you maintain skills
            that are not listed,{" "}
            <Link href="/submit">submit the repository</Link>.
          </p>
        </>
      ),
    },
  ],
  sources: [
    {
      title: "What is the Model Context Protocol?",
      url: "https://modelcontextprotocol.io/docs/getting-started/intro",
    },
    {
      title: "MCP architecture overview",
      url: "https://modelcontextprotocol.io/docs/learn/architecture",
    },
    {
      title: "Understanding MCP servers",
      url: "https://modelcontextprotocol.io/docs/learn/server-concepts",
    },
    {
      title: "MCP Skills extension",
      url: "https://modelcontextprotocol.io/extensions/skills/overview",
    },
    {
      title: "Agent Skills specification",
      url: "https://agentskills.io/specification",
    },
    {
      title: "Extend Claude Code (features overview, MCP vs Skill)",
      url: "https://code.claude.com/docs/en/features-overview",
    },
    {
      title: "Connect Claude Code to tools via MCP",
      url: "https://code.claude.com/docs/en/mcp",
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
      title: "mcp-builder SKILL.md (anthropics/skills)",
      url: "https://github.com/anthropics/skills/blob/main/skills/mcp-builder/SKILL.md",
    },
  ],
};
