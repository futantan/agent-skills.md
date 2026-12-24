import { stripFrontmatter } from "./skill-selection";
import { absoluteUrl } from "./site-config";
import {
  buildInstallCommands,
  COPY_REPOS_SHOWN,
  currentRepoId,
  isRealLicense,
  skillGithubUrl,
  skillPath,
  skillRawFolderUrl,
} from "./skill-seo";

export type MarkdownSkill = {
  id: string;
  repoId: string;
  name: string;
  description: string;
  tags: string[];
  body: string | null;
  bodyPath: string | null;
  // When the SKILL.md was found missing from the repository.
  goneAt: Date | null;
  repoStars: number | null;
  repoLicense: string | null;
};

export type CopyRepo = { url: string; stars: number };

const stars = (count: number) => `★ ${count.toLocaleString("en-US")}`;

// "Also in 32 other repositories: [a/b](url) (★ 5), ... and 24 more".
function copyReposFact(copyRepos: CopyRepo[]) {
  const named = copyRepos
    .slice(0, COPY_REPOS_SHOWN)
    .map(
      (repo) =>
        `[${currentRepoId(repo.url)}](${repo.url}) (${stars(repo.stars)})`
    );
  const rest = copyRepos.length - named.length;
  const noun = copyRepos.length === 1 ? "repository" : "repositories";
  return `- Also in ${copyRepos.length.toLocaleString("en-US")} other ${noun}: ${[
    ...named,
    ...(rest > 0 ? [`and ${rest.toLocaleString("en-US")} more`] : []),
  ].join(", ")}`;
}

// The skill page for a reader that wants text: the facts an agent needs to
// cite and install the skill, then SKILL.md itself. copyRepos are the other
// repositories that publish the skill, most starred first. A skill removed
// from its repository gets no install command: it would fail.
export function skillMarkdown(
  skill: MarkdownSkill,
  copyRepos: CopyRepo[] = []
) {
  const repoFacts = [
    stars(skill.repoStars ?? 0),
    ...(isRealLicense(skill.repoLicense) ? [skill.repoLicense] : []),
  ].join(", ");
  const facts = [
    `- Repository: [${skill.repoId}](${skillGithubUrl(skill.repoId, skill.goneAt ? null : skill.bodyPath)}) (${repoFacts})`,
    skill.goneAt
      ? `- Removed: no longer in the repository (checked ${skill.goneAt.toISOString().slice(0, 10)})${
          // Only a page that stored the file has a copy to show.
          skill.body ? "; what follows is the copy stored before" : ""
        }`
      : `- Install: \`${buildInstallCommands(skill.repoId, skill.name).npm}\``,
    // SKILL.md often names files of its folder, which this site does not serve.
    ...(skill.body && skill.bodyPath && !skill.goneAt
      ? [
          `- Files: relative paths below start from ${skillRawFolderUrl(skill.repoId, skill.bodyPath)}`,
        ]
      : []),
    `- Page: ${absoluteUrl(skillPath(skill.id))}`,
    ...(skill.tags.length > 0 ? [`- Tags: ${skill.tags.join(", ")}`] : []),
    ...(copyRepos.length > 0 ? [copyReposFact(copyRepos)] : []),
  ];
  const body = skill.body
    ? stripFrontmatter(skill.body.replaceAll("\r\n", "\n"))
    : "";

  return [
    `# ${skill.name}`,
    `> ${skill.description.replace(/\s+/g, " ").trim()}`,
    facts.join("\n"),
    ...(body ? ["---", body] : []),
  ]
    .join("\n\n")
    .concat("\n");
}
