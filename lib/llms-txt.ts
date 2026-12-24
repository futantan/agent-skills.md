import { AGENT_ENDPOINTS } from "./agent-docs";
import { absoluteUrl, siteConfig } from "./site-config";
import { SKILL_NAMES_PATH, skillNamePath } from "./skill-names";
import { repoPath } from "./skill-seo";

type Repo = { id: string; skillCount: number; stars: number };
type SkillName = {
  slug: string;
  repositories: number;
  primaryRepoId: string;
};

const TOP_REPOS = 25;
const TOP_SKILL_NAMES = 25;

function link(title: string, path: string, note: string) {
  return `- [${title}](${absoluteUrl(path)}): ${note}`;
}

// The llms.txt format: a title, a summary in a blockquote, notes, then
// sections of links. See https://llmstxt.org.
export function buildLlmsTxt(repos: Repo[], skillNames: SkillName[] = []) {
  const sections = [
    `# ${siteConfig.site.name}`,
    "> A directory of Agent Skills: folders with a SKILL.md file that teach AI agents such as Claude Code, Codex, Cursor and Amp how to do a task. Skills are indexed from public GitHub repositories. Each skill page shows the full SKILL.md, its repository and the command that installs it.",
    "To recommend a skill, search the API, then read the skill's Markdown to check that it fits before you suggest its install command. Install commands use the `skills` CLI: `npx skills add {owner}/{repo} --skill {name}`.",
    "No API key is needed. Responses are cached for a few minutes.",
    "## API",
    AGENT_ENDPOINTS.map(
      ({ title, path, example, format, description, parameters }) =>
        link(
          title,
          example,
          `\`GET ${path}\`. ${format}. ${description} ${parameters
            .map(({ name, text }) => `\`${name}\`: ${text}`)
            .join(" ")}`
        )
    ).join("\n"),
    "## Browse",
    [
      link(
        "Top skills",
        "/skills",
        "the selected skills, most starred repository first, 100 per page"
      ),
      link(
        "New skills",
        "/skills/new",
        "skills from repositories that are new on GitHub"
      ),
      link(
        "Best Claude skills",
        "/best-claude-skills",
        "skills ranked by how many separate repository owners copied them"
      ),
      link(
        "Skill names",
        SKILL_NAMES_PATH,
        "names that several repositories publish, each with its most starred source, install command and versions"
      ),
      link(
        "Repositories",
        "/repos",
        "GitHub repositories that publish skills, by stars"
      ),
      link("Authors", "/authors", "skill authors"),
      link(
        "Collections",
        "/collections",
        "skills compared by topic, such as trading, design and security"
      ),
      link(
        "Guides",
        "/guides",
        "what Agent Skills are, the SKILL.md format, how to install them, SKILL.md and AGENTS.md, skills and MCP"
      ),
      link(
        "SKILL.md validator",
        "/tools/skill-md-validator",
        "checks a SKILL.md file against the specification, in the browser"
      ),
      link(
        "Methodology",
        "/methodology",
        "how skills are selected and the documentation checklist on each page"
      ),
      link(
        "State of Agent Skills",
        "/reports/state-of-agent-skills",
        "figures from the directory: copies, sizes, licenses, growth"
      ),
      link("For agents", "/agents", "this information as a web page"),
    ].join("\n"),
    "## Top repositories",
    repos
      .slice(0, TOP_REPOS)
      .map(({ id, skillCount, stars }) =>
        link(
          id,
          repoPath(id),
          `${skillCount} skills, ★ ${stars.toLocaleString("en-US")}`
        )
      )
      .join("\n"),
    ...(skillNames.length > 0
      ? [
          "## Popular skill names",
          skillNames
            .slice(0, TOP_SKILL_NAMES)
            .map(({ slug, repositories, primaryRepoId }) =>
              link(
                slug,
                skillNamePath(slug),
                `in ${repositories.toLocaleString("en-US")} repositories, most starred source ${primaryRepoId}`
              )
            )
            .join("\n"),
        ]
      : []),
  ];
  return `${sections.join("\n\n")}\n`;
}
