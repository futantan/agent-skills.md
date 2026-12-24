import { PUBLIC_API_PATH } from "./skill-seo";

const EXAMPLE_SKILL = "obra/superpowers/brainstorming";
const SKILL_ID = "{owner}/{repo}/{skill}";
const SKILL_ID_PARAMETER = {
  name: SKILL_ID,
  text: "The id of a skill, as a search result gives it.",
};

// What an agent can call. llms.txt and the /agents page both list these, so
// the two cannot drift apart.
export const AGENT_ENDPOINTS = [
  {
    title: "Search skills",
    path: `${PUBLIC_API_PATH}?q={query}&page={page}&limit={limit}`,
    example: `${PUBLIC_API_PATH}?q=pdf&limit=5`,
    format: "JSON",
    description:
      "Finds the skills that hold every word of the query in their name, description or tags. A query of one GitHub owner, repository (owner/repo) or GitHub address also finds the skills published there. A query in Chinese also finds skills described in English, for common words. Skills that hold it as typed come first, names that hold its words before the others. Results take one skill from each repository, most starred repository first, before a second from any. Copies of a listed skill come last. When nothing matches a misspelt word, didYouMean has the query to send instead. Each result has its page URL, Markdown URL and install command.",
    parameters: [
      {
        name: "q",
        text: "A few words for the task, such as fill pdf forms. Without it, every skill.",
      },
      { name: "page", text: "Starts at 1." },
      { name: "limit", text: "1 to 50, 20 by default." },
    ],
  },
  {
    title: "Get one skill as JSON",
    path: `${PUBLIC_API_PATH}/${SKILL_ID}`,
    example: `${PUBLIC_API_PATH}/${EXAMPLE_SKILL}`,
    format: "JSON",
    description:
      "One skill with its repository, author, install commands, the other repositories that publish it in alsoIn, and the full SKILL.md in skillMd. A skill that was removed from its repository has the date of the check in removedUpstream and null for install; skillMd is then the copy stored before. When its author publishes the skill in another repository now, movedTo names that skill; its page and its Markdown address redirect there.",
    parameters: [SKILL_ID_PARAMETER],
  },
  {
    title: "Read one skill as Markdown",
    path: `/skills/${SKILL_ID}.md`,
    example: `/skills/${EXAMPLE_SKILL}.md`,
    format: "Markdown",
    description:
      "The skill's repository, install command, the address its other files are read from, and the full SKILL.md. Sending Accept: text/markdown to the page URL without .md returns the same document.",
    parameters: [SKILL_ID_PARAMETER],
  },
];
