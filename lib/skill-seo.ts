import { slugifySkillName } from "@/lib/skill-path";

export const SKILL_HUB_PAGE_SIZE = 100;

function encodePath(path: string) {
  return path.split("/").map(encodeURIComponent).join("/");
}

export function skillPath(id: string) {
  return `/skills/${encodePath(id)}`;
}

// The same page as Markdown, for agents.
export function skillMarkdownPath(id: string) {
  return `${skillPath(id)}.md`;
}

export const PUBLIC_API_PATH = "/api/v1/skills";

export function skillApiPath(id: string) {
  return `${PUBLIC_API_PATH}/${encodePath(id)}`;
}

// A repo page with a single skill says nothing its skill page does not.
export const REPO_MIN_INDEXABLE_SKILLS = 2;

export function repoPath(repoId: string) {
  return `/repos/${encodePath(repoId)}`;
}

// The owner/repo a skill id sits under, or null when the id names no skill.
export function repoIdOfSkill(skillId: string) {
  const [owner, repo, ...rest] = skillId.split("/");
  return owner && repo && rest.some(Boolean) ? `${owner}/${repo}` : null;
}

// An address may spell a skill's name another way than its id does:
// "telegram-bot-builder" for the skill named "Telegram Bot Builder". Among a
// repository's skills, the one whose name gives the same slug as the address,
// an indexable one first; null when none or several fit.
export function respelledSkillId(
  addressName: string,
  skills: { id: string; name: string; indexable: boolean }[]
) {
  const slug = slugifySkillName(addressName);
  const sameSlug = skills.filter(
    ({ name }) => slug !== "" && slugifySkillName(name) === slug
  );
  const indexable = sameSlug.filter((skill) => skill.indexable);
  const fitting = indexable.length > 0 ? indexable : sameSlug;
  return fitting.length === 1 ? fitting[0].id : null;
}

// The folder holding the stored SKILL.md, or the repo when its path is unknown.
export function skillGithubUrl(repoId: string, bodyPath: string | null) {
  const repoUrl = `https://github.com/${encodePath(repoId)}`;
  const folder = bodyPath?.split("/").slice(0, -1).join("/");
  return folder ? `${repoUrl}/tree/HEAD/${encodePath(folder)}` : repoUrl;
}

// The address that relative paths in the stored SKILL.md start from, for a
// reader that fetches the plain files.
export function skillRawFolderUrl(repoId: string, bodyPath: string) {
  const folder = bodyPath.split("/").slice(0, -1).concat("").join("/");
  return `https://raw.githubusercontent.com/${encodePath(repoId)}/HEAD/${encodePath(folder)}`;
}

// Where an address written in a repository's file leads. A relative one, such as
// "references/forms.md", counts from the file's folder on GitHub, not from the
// page that shows the file; one that starts with a slash from the top of the
// repository. "raw" gives the file itself, for images.
export function repoFileLink(
  repoId: string,
  filePath: string,
  url: string,
  view: "blob" | "raw" = "blob"
) {
  if (url === "" || /^(#|\/\/|[a-z][a-z\d+.-]*:)/i.test(url)) {
    return url;
  }
  const root = `https://github.com/${encodePath(repoId)}/${view}/HEAD/`;
  let link: string;
  try {
    link = new URL(url.replace(/^\/+/, root), root + encodePath(filePath)).href;
  } catch {
    return undefined;
  }
  // More ".." than there are folders would leave the repository.
  return link.startsWith(root) ? link : undefined;
}

// The name people search for; the first heading in SKILL.md often differs.
export function skillTitle(name: string, repo: string) {
  return `${name} skill by ${repo}`;
}

type SkillIndexing = {
  alternates?: { canonical: string };
  robots?: { index: false; follow: true };
};

// A page gets a canonical or noindex, never both.
export function skillIndexing({
  id,
  indexable,
  primaryId,
}: {
  id: string;
  indexable: boolean;
  primaryId: string | null;
}): SkillIndexing {
  if (indexable) {
    return { alternates: { canonical: skillPath(id) } };
  }
  if (primaryId) {
    return { alternates: { canonical: skillPath(primaryId) } };
  }
  return { robots: { index: false, follow: true } };
}

// Copies of a skill in other repositories named on its page and in its
// Markdown version; the rest are counted.
export const COPY_REPOS_SHOWN = 8;

// The owner/name GitHub reports for a repository today. A renamed repository
// keeps its old id here, with the new name in its url.
export function currentRepoId(repoUrl: string) {
  return repoUrl.replace(/^https:\/\/github\.com\//, "").replace(/\/+$/, "");
}

// A copy whose primary is the same skill in the same GitHub repository under
// another id: the repository was renamed, so the old address moves for good.
export function renamedSkillId({
  id,
  repoId,
  repoUrl,
  primaryId,
  primaryRepoId,
  primaryRepoUrl,
}: {
  id: string;
  repoId: string;
  repoUrl: string | null;
  primaryId: string | null;
  primaryRepoId: string | null;
  primaryRepoUrl: string | null;
}) {
  if (!primaryId || !primaryRepoId || !repoUrl || repoUrl !== primaryRepoUrl) {
    return null;
  }
  const sameSkill =
    repoId !== primaryRepoId &&
    id.slice(repoId.length) === primaryId.slice(primaryRepoId.length);
  return sameSkill ? primaryId : null;
}

// Repositories known under several ids share a url. The list keeps the one
// holding the most skills; on a tie, the one named as GitHub names it today.
export function listOncePerRepository<
  Repo extends { id: string; url: string; skillCount: number },
>(repos: Repo[]) {
  const kept = new Map<string, Repo>();
  for (const repo of repos) {
    const other = kept.get(repo.url);
    const wins =
      !other ||
      repo.skillCount > other.skillCount ||
      (repo.skillCount === other.skillCount &&
        repo.id === currentRepoId(repo.url));
    if (wins) {
      kept.set(repo.url, repo);
    }
  }
  return repos.filter((repo) => kept.get(repo.url) === repo);
}

// Without a skill name the CLI offers every skill in the repo.
export function buildInstallCommands(repo: string, skillName?: string) {
  const quoted =
    skillName && /\s/.test(skillName) ? `"${skillName}"` : skillName;
  const args = quoted
    ? `skills add ${repo} --skill ${quoted}`
    : `skills add ${repo}`;
  return {
    npm: `npx ${args}`,
    pnpm: `pnpm dlx ${args}`,
    yarn: `yarn dlx ${args}`,
    bun: `bunx ${args}`,
  };
}

export function summarize(text: string, maxLength: number) {
  const trimmed = text.trim();
  if (trimmed.length <= maxLength) {
    return trimmed;
  }
  const cut = trimmed.slice(0, maxLength);
  const wordEnd = cut.lastIndexOf(" ");
  return `${wordEnd > 0 ? cut.slice(0, wordEnd) : cut}…`;
}

const META_DESCRIPTION_LENGTH = 160;

// One line that fits a search result snippet.
export function metaDescription(text: string) {
  return summarize(text.replace(/\s+/g, " "), META_DESCRIPTION_LENGTH);
}

// GitHub reports SPDX ids, and NOASSERTION for a license it cannot name.
export function isRealLicense(
  license: string | null | undefined
): license is string {
  return Boolean(license) && license !== "NOASSERTION";
}

export function isRealCategory(category: string | null | undefined) {
  const value = category?.trim().toLowerCase();
  return Boolean(value) && value !== "uncategorized";
}

export function parseHubPage(value: string | string[] | undefined) {
  if (value === undefined) {
    return 1;
  }
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
    return null;
  }
  return Number(value);
}

export function skillHubPath(page: number) {
  return page > 1 ? `/skills?page=${page}` : "/skills";
}
