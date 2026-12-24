import { authorPageIndexable, authorPath } from "@/lib/author-showcase";
import {
  fetchAuthorLeaderboard,
  fetchIndexableRepos,
  fetchSitemapSkills,
} from "@/lib/browse-queries";
import { COLLECTION_PATHS } from "@/lib/collections";
import { GUIDE_PATHS } from "@/lib/guides";
import { absoluteUrl } from "@/lib/site-config";
import { fetchSkillNameIndex } from "@/lib/skill-name-queries";
import { SKILL_NAMES_PATH, skillNamePath } from "@/lib/skill-names";
import { repoPath, skillPath } from "@/lib/skill-seo";
import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic";

const HUB_PATHS = [
  "/",
  "/skills",
  SKILL_NAMES_PATH,
  "/repos",
  "/authors",
  "/tags",
  "/categories",
  "/agents",
  ...COLLECTION_PATHS,
  ...GUIDE_PATHS,
  "/reports/state-of-agent-skills",
  "/methodology",
  "/about",
  "/contact",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [skillRows, repoRows, nameRows, authorRows] = await Promise.all([
    fetchSitemapSkills(),
    fetchIndexableRepos(),
    fetchSkillNameIndex(),
    fetchAuthorLeaderboard(),
  ]);
  const skills = skillRows.map(({ id, lastModified }) => ({
    url: absoluteUrl(skillPath(id)),
    lastModified: new Date(lastModified),
  }));
  const repos = repoRows.map(({ id, lastModified }) => ({
    url: absoluteUrl(repoPath(id)),
    lastModified: new Date(lastModified),
  }));
  // A name page changes with the skill it leads with.
  const names = nameRows.map(({ slug, lastModified }) => ({
    url: absoluteUrl(skillNamePath(slug)),
    lastModified: lastModified ? new Date(lastModified) : undefined,
  }));
  // Math.max of nothing is -Infinity, which is not a date.
  const lastModified =
    skills.length > 0
      ? new Date(
          Math.max(...skills.map((skill) => skill.lastModified.getTime()))
        )
      : undefined;

  // The author pages that are indexable, as the page itself decides.
  const authors = authorRows
    .filter(({ indexableCount }) => authorPageIndexable(indexableCount))
    .map(({ slug }) => ({ url: absoluteUrl(authorPath(slug)), lastModified }));

  return [
    ...HUB_PATHS.map((path) => ({ url: absoluteUrl(path), lastModified })),
    ...names,
    ...authors,
    ...repos,
    ...skills,
  ];
}
