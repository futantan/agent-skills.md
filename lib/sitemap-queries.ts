import { db } from "@/db";
import { reposTable, skillsTable } from "@/db/schema";
import { authorPageIndexable, authorPath } from "@/lib/author-showcase";
import {
  fetchAuthorLeaderboard,
  fetchIndexableRepos,
  fetchSitemapSkills,
} from "@/lib/browse-queries";
import { COLLECTION_PATHS } from "@/lib/collections";
import { GUIDE_PATHS } from "@/lib/guides";
import { absoluteUrl } from "@/lib/site-config";
import sitemapSkills from "@/lib/sitemap-skills.json";
import { fetchSkillNameIndex } from "@/lib/skill-name-queries";
import { SKILL_NAMES_PATH, skillNamePath } from "@/lib/skill-names";
import { repoPath, skillPath } from "@/lib/skill-seo";
import { and, eq, gte, inArray, sql } from "drizzle-orm";
import { unstable_cache } from "next/cache";

const REVALIDATE_SECONDS = 3600;

// How long a repository the radar added counts as new.
const NEW_REPOSITORY_DAYS = 60;

export const POPULAR_SKILLS_PATH = "/skills/popular";

const HUB_PATHS = [
  "/",
  "/skills",
  POPULAR_SKILLS_PATH,
  "/skills/new",
  "/best-claude-skills",
  SKILL_NAMES_PATH,
  "/repos",
  "/authors",
  "/tags",
  "/categories",
  "/agents",
  ...COLLECTION_PATHS,
  ...GUIDE_PATHS,
  "/tools/skill-md-validator",
  "/reports/state-of-agent-skills",
  "/methodology",
  "/about",
  "/contact",
];

const fetchNewRepositorySkillIds = unstable_cache(
  async () => {
    const rows = await db
      .select({ id: skillsTable.id })
      .from(skillsTable)
      .innerJoin(reposTable, eq(skillsTable.repoId, reposTable.id))
      .where(
        and(
          eq(skillsTable.indexable, true),
          gte(
            reposTable.githubCreatedAt,
            sql`now() - make_interval(days => ${NEW_REPOSITORY_DAYS})`
          )
        )
      );
    return rows.map(({ id }) => id);
  },
  ["sitemap:new-repository-skills"],
  { revalidate: REVALIDATE_SECONDS }
);

export type SitemapEntry = { url: string; lastModified?: Date };

// Every indexable page, in the order /sitemap-all.xml lists them. `focused`
// says which skill pages /sitemap.xml keeps.
export async function fetchSitemapEntries() {
  const [skillRows, repoRows, nameRows, authorRows, newIds] = await Promise.all(
    [
      fetchSitemapSkills(),
      fetchIndexableRepos(),
      fetchSkillNameIndex(),
      fetchAuthorLeaderboard(),
      fetchNewRepositorySkillIds(),
    ]
  );
  const focusedIds = new Set([
    ...sitemapSkills.visited,
    ...sitemapSkills.trending,
    ...newIds,
  ]);
  const skills = skillRows.map(({ id, lastModified }) => ({
    url: absoluteUrl(skillPath(id)),
    lastModified: new Date(lastModified),
    focused: focusedIds.has(id),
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

  const pages: SitemapEntry[] = [
    ...HUB_PATHS.map((path) => ({ url: absoluteUrl(path), lastModified })),
    ...names,
    ...authors,
    ...repos,
  ];
  return { pages, skills };
}

// The visited skills that are indexable today, most visited first.
export const fetchPopularSkills = unstable_cache(
  async () => {
    const rows = await db
      .select({
        id: skillsTable.id,
        repoId: skillsTable.repoId,
        name: skillsTable.name,
        description: skillsTable.description,
        category: skillsTable.category,
        tags: skillsTable.tags,
        stars: reposTable.stars,
      })
      .from(skillsTable)
      .innerJoin(reposTable, eq(skillsTable.repoId, reposTable.id))
      .where(
        and(
          eq(skillsTable.indexable, true),
          inArray(skillsTable.id, sitemapSkills.visited)
        )
      );
    const byId = new Map(rows.map((row) => [row.id, row]));
    return sitemapSkills.visited.flatMap((id) => byId.get(id) ?? []);
  },
  ["popular-skills"],
  { revalidate: REVALIDATE_SECONDS }
);
