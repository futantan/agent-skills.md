import { PUBLIC_API_PATH } from "./skill-seo";

const EXAMPLE_SKILL = "obra/superpowers/brainstorming";

// What an agent can call. llms.txt and the /agents page both list these, so
// the two cannot drift apart.
export const AGENT_ENDPOINTS = [
  {
    title: "Search skills",
    path: `${PUBLIC_API_PATH}?q={query}&page={page}&limit={limit}`,
    example: `${PUBLIC_API_PATH}?q=pdf&limit=5`,
    description:
      "JSON. Matches the query against skill names, descriptions and tags. Results take one skill from each repository, most starred repository first, before a second from any. limit is 1 to 50 and defaults to 20. Each result has its page URL, Markdown URL and install command.",
  },
  {
    title: "Get one skill as JSON",
    path: `${PUBLIC_API_PATH}/{owner}/{repo}/{skill}`,
    example: `${PUBLIC_API_PATH}/${EXAMPLE_SKILL}`,
    description:
      "JSON. One skill with its repository, author, install commands, the other repositories that publish it in alsoIn, and the full SKILL.md in skillMd.",
  },
  {
    title: "Read one skill as Markdown",
    path: "/skills/{owner}/{repo}/{skill}.md",
    example: `/skills/${EXAMPLE_SKILL}.md`,
    description:
      "Markdown. The skill's repository, install command and full SKILL.md. Sending Accept: text/markdown to the page URL without .md returns the same document.",
  },
];
