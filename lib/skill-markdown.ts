import { stripFrontmatter } from "./skill-selection";
import { absoluteUrl } from "./site-config";
import {
  buildInstallCommands,
  isRealLicense,
  skillGithubUrl,
  skillPath,
} from "./skill-seo";

export type MarkdownSkill = {
  id: string;
  repoId: string;
  name: string;
  description: string;
  tags: string[];
  body: string | null;
  bodyPath: string | null;
  repoStars: number | null;
  repoLicense: string | null;
};

// The skill page for a reader that wants text: the facts an agent needs to
// cite and install the skill, then SKILL.md itself.
export function skillMarkdown(skill: MarkdownSkill) {
  const repoFacts = [
    `★ ${(skill.repoStars ?? 0).toLocaleString("en-US")}`,
    ...(isRealLicense(skill.repoLicense) ? [skill.repoLicense] : []),
  ].join(", ");
  const facts = [
    `- Repository: [${skill.repoId}](${skillGithubUrl(skill.repoId, skill.bodyPath)}) (${repoFacts})`,
    `- Install: \`${buildInstallCommands(skill.repoId, skill.name).npm}\``,
    `- Page: ${absoluteUrl(skillPath(skill.id))}`,
    ...(skill.tags.length > 0 ? [`- Tags: ${skill.tags.join(", ")}`] : []),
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
