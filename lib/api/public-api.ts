import { absoluteUrl } from "@/lib/site-config";
import {
  buildInstallCommands,
  currentRepoId,
  isRealCategory,
  isRealLicense,
  skillApiPath,
  skillGithubUrl,
  skillMarkdownPath,
  skillPath,
} from "@/lib/skill-seo";
import type { Skill } from "@/lib/types";
import type { serverClient } from "@/lib/api/orpc.server";

type SkillDetail = NonNullable<
  Awaited<ReturnType<typeof serverClient.skills.find>>
>;

// Open to any origin and cached briefly; the JSON is not a search result.
const HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
  "X-Robots-Tag": "noindex",
};

export function apiJson(body: unknown, status = 200) {
  return Response.json(body, { status, headers: HEADERS });
}

function skillLinks(id: string) {
  return {
    url: absoluteUrl(skillPath(id)),
    markdownUrl: absoluteUrl(skillMarkdownPath(id)),
    apiUrl: absoluteUrl(skillApiPath(id)),
  };
}

export function toApiSkillSummary(skill: Skill) {
  return {
    id: skill.id,
    name: skill.name,
    description: skill.description,
    repository: skill.repoId,
    stars: skill.repoStars ?? 0,
    tags: skill.tags,
    ...skillLinks(skill.id),
    install: buildInstallCommands(skill.repoId, skill.name).npm,
  };
}

// copyRepos: the other repositories that publish the skill, most starred first.
// A skill removed from its repository carries the date of the check that found
// it missing and no install command: the command would fail. movedToId: the
// skill its owner publishes in another repository in its place, if any.
export function toApiSkill(
  skill: SkillDetail,
  copyRepos: { url: string; stars: number }[] = [],
  movedToId: string | null = null
) {
  return {
    id: skill.id,
    name: skill.name,
    description: skill.description,
    category: isRealCategory(skill.category) ? skill.category : null,
    tags: skill.tags,
    author: skill.authorName
      ? { name: skill.authorName, url: skill.authorUrl }
      : null,
    repository: {
      id: skill.repoId,
      url: skill.repoUrl,
      stars: skill.repoStars ?? 0,
      forks: skill.repoForks ?? 0,
      license: isRealLicense(skill.repoLicense) ? skill.repoLicense : null,
    },
    ...skillLinks(skill.id),
    githubUrl: skillGithubUrl(
      skill.repoId,
      skill.goneAt ? null : skill.bodyPath
    ),
    removedUpstream: skill.goneAt?.toISOString().slice(0, 10) ?? null,
    movedTo: movedToId ? { id: movedToId, ...skillLinks(movedToId) } : null,
    install: skill.goneAt
      ? null
      : buildInstallCommands(skill.repoId, skill.name),
    alsoIn: copyRepos.map(({ url, stars }) => ({
      repository: currentRepoId(url),
      url,
      stars,
    })),
    // SKILL.md as stored, frontmatter included; null if it was never fetched.
    skillMd: skill.body,
  };
}
