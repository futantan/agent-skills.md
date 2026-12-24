# Agent Skills

[![Open Graph Image](app/opengraph-image.png)](https://agent-skills.md)

[Agent-Skills.md](https://agent-skills.md) is a directory and explorer for AI
agent skills: folders with a SKILL.md file that teach Claude Code, Codex,
Cursor, Amp and other agents how to do a task. It indexes skill repositories
on GitHub, shows each SKILL.md with the command that installs it, and lets you
download a complete skill folder.

## Browse

- [All skills](https://agent-skills.md/skills), most starred repository first
- [Skill names](https://agent-skills.md/skill): every repository and version
  of a skill, such as [find-skills](https://agent-skills.md/skill/find-skills),
  [frontend-design](https://agent-skills.md/skill/frontend-design) and
  [skill-creator](https://agent-skills.md/skill/skill-creator)
- [Repositories](https://agent-skills.md/repos) and
  [authors](https://agent-skills.md/authors)
- [Collections](https://agent-skills.md/collections) that compare skills by
  topic
- [Guides](https://agent-skills.md/guides): what Agent Skills are, how to
  install them, and how they differ from MCP
- [State of Agent Skills](https://agent-skills.md/reports/state-of-agent-skills),
  a report from the directory's data

## For agents

- [llms.txt](https://agent-skills.md/llms.txt) describes the site for language
  models
- [API and Markdown pages](https://agent-skills.md/agents): a JSON API at
  `/api/v1/skills` and a Markdown version of every skill page

## Add your repository

[Submit a repository](https://agent-skills.md/submit) with SKILL.md files and
its skills get a page. Every repository page, such as
[obra/superpowers](https://agent-skills.md/repos/obra/superpowers), offers a
badge for your README.

## Tech Stack

- Next.js (App Router)
- React
- TypeScript
- Tailwind CSS
- Drizzle ORM
- PostgreSQL
- oRPC

## Development

Install dependencies:

```bash
pnpm install
```

Start the dev server:

```bash
pnpm dev
```

Open http://localhost:3000 to view the app.
