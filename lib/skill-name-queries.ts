import { db } from "@/db";
import { reposTable, skillsTable } from "@/db/schema";
import { fetchIndexableRepos } from "@/lib/browse-queries";
import { oneLine } from "@/lib/collections";
import { isListedSkill } from "@/lib/listed-skill";
import {
  countCopies,
  countRepositories,
  groupVersions,
  hasNamePage,
  listRepositories,
  NAME_PAGE_MIN_REPOSITORIES,
  NAME_REPOSITORIES_SHOWN,
  NAME_VERSIONS_SHOWN,
  pickPrimary,
  relatedNames,
  repositoryKey,
  SKILL_NAMES_PAGE_SIZE,
  skillNameSlug,
  versionSummary,
} from "@/lib/skill-names";
import { and, eq, inArray, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { unstable_cache } from "next/cache";
import { cache } from "react";

const SKILL_NAMES_REVALIDATE_SECONDS = 3600;

const slugOf = sql<string>`lower(${skillsTable.name})`;
// As repositoryKey reads a url.
const repositoryOf = sql<string>`lower(${reposTable.url})`;
const repositoryCount = sql<number>`count(distinct ${repositoryOf})::int`;

const primarySkills = alias(skillsTable, "primary_skills");

// Every name with a page, the name most repositories carry first, each with
// the skill its page leads with. Read once for the index, the sitemap and the
// links other pages make to a name. A repository carries a name while the
// skill is listed: one it removed no longer counts.
export const fetchSkillNameIndex = unstable_cache(
  async () => {
    const carried = and(
      sql`${repositoryCount} >= ${NAME_PAGE_MIN_REPOSITORIES}`,
      sql`bool_or(${skillsTable.indexable})`
    );
    const [names, candidates, copies] = await Promise.all([
      db
        .select({ slug: slugOf, repositories: repositoryCount })
        .from(skillsTable)
        .innerJoin(reposTable, eq(skillsTable.repoId, reposTable.id))
        .where(isListedSkill)
        .groupBy(slugOf)
        .having(carried),
      // The skills a page could lead with: those with a full page.
      db
        .select({
          id: skillsTable.id,
          repoId: skillsTable.repoId,
          slug: slugOf,
          description: skillsTable.description,
          stars: reposTable.stars,
          indexable: skillsTable.indexable,
          bodyFetchedAt: skillsTable.bodyFetchedAt,
        })
        .from(skillsTable)
        .innerJoin(reposTable, eq(skillsTable.repoId, reposTable.id))
        .where(
          and(
            eq(skillsTable.indexable, true),
            inArray(
              slugOf,
              db
                .select({ slug: slugOf.as("slug") })
                .from(skillsTable)
                .innerJoin(reposTable, eq(skillsTable.repoId, reposTable.id))
                .where(isListedSkill)
                .groupBy(slugOf)
                .having(carried)
            )
          )
        ),
      // Copies under the same name, as a name page counts them.
      db
        .select({
          id: primarySkills.id,
          copies: sql<number>`count(*)::int`,
        })
        .from(skillsTable)
        .innerJoin(
          primarySkills,
          eq(primarySkills.id, skillsTable.canonicalSkillId)
        )
        .where(
          and(sql`lower(${primarySkills.name}) = ${slugOf}`, isListedSkill)
        )
        .groupBy(primarySkills.id),
    ]);

    const copiesById = new Map(copies.map((row) => [row.id, row.copies]));
    const candidatesBySlug = new Map<string, typeof candidates>();
    for (const candidate of candidates) {
      candidatesBySlug.set(candidate.slug, [
        ...(candidatesBySlug.get(candidate.slug) ?? []),
        candidate,
      ]);
    }

    return names
      .flatMap(({ slug, repositories }) => {
        const primary = pickPrimary(
          (candidatesBySlug.get(slug) ?? []).map((candidate) => ({
            ...candidate,
            copies: copiesById.get(candidate.id) ?? 0,
          }))
        );
        if (!primary || !hasNamePage({ slug, repositories, indexable: true })) {
          return [];
        }
        return [
          {
            slug,
            repositories,
            primaryId: primary.id,
            primaryRepoId: primary.repoId,
            stars: primary.stars,
            description: oneLine(primary.description),
            // A string, because unstable_cache serializes to JSON.
            lastModified: primary.bodyFetchedAt?.toISOString() ?? null,
          },
        ];
      })
      .sort(
        (a, b) => b.repositories - a.repositories || (a.slug < b.slug ? -1 : 1)
      );
  },
  ["skill-names:index:listed"],
  { revalidate: SKILL_NAMES_REVALIDATE_SECONDS }
);

export type SkillNameEntry = Awaited<
  ReturnType<typeof fetchSkillNameIndex>
>[number];

export async function fetchSkillNamesPage(page: number) {
  const names = await fetchSkillNameIndex();
  const start = (page - 1) * SKILL_NAMES_PAGE_SIZE;
  return {
    names: names.slice(start, start + SKILL_NAMES_PAGE_SIZE),
    total: names.length,
    totalPages: Math.ceil(names.length / SKILL_NAMES_PAGE_SIZE),
  };
}

// The slug of a skill's name page, or null when its name has none.
export async function findSkillNameSlug(name: string) {
  const slug = skillNameSlug(name);
  const names = await fetchSkillNameIndex();
  return names.some((entry) => entry.slug === slug) ? slug : null;
}

// What a name page shows that its own rows decide. Null when the rows no
// longer make a page: the index that lists the name is up to an hour old.
const fetchSkillNameRows = unstable_cache(
  async (slug: string) => {
    const stored = await db
      .select({
        id: skillsTable.id,
        repoId: skillsTable.repoId,
        repoUrl: reposTable.url,
        name: skillsTable.name,
        description: skillsTable.description,
        stars: reposTable.stars,
        indexable: skillsTable.indexable,
        canonicalSkillId: skillsTable.canonicalSkillId,
        bodyPath: skillsTable.bodyPath,
        // Null where no SKILL.md is stored.
        words: sql<
          number | null
        >`regexp_count(${skillsTable.body}, '\\S+')::int`,
      })
      .from(skillsTable)
      .innerJoin(reposTable, eq(skillsTable.repoId, reposTable.id))
      .where(and(sql`${slugOf} = ${slug}`, isListedSkill));

    const copies = countCopies(stored);
    const rows = stored.map((row) => ({
      ...row,
      copies: copies.get(row.id) ?? 0,
    }));
    const primary = pickPrimary(rows);
    const repositoryCount = countRepositories(rows);
    if (
      !primary ||
      !hasNamePage({ slug, repositories: repositoryCount, indexable: true })
    ) {
      return null;
    }

    const { versions, unidentified } = groupVersions(rows);
    return {
      slug,
      primary: {
        id: primary.id,
        repoId: primary.repoId,
        repoUrl: primary.repoUrl,
        name: primary.name,
        description: primary.description,
        stars: primary.stars,
        bodyPath: primary.bodyPath,
      },
      repositoryCount,
      versionCount: versions.length,
      largestVersion: versions[0]?.repositories ?? 0,
      unidentified: countRepositories(unidentified),
      versions: versions
        .slice(0, NAME_VERSIONS_SHOWN)
        .map(({ description, best, repositories }) => ({
          description: versionSummary(description),
          skillId: best.id,
          repoId: best.repoId,
          stars: best.stars,
          words: best.words,
          repositories,
        })),
      stored: rows.map(({ repoId, repoUrl, stars }) => ({
        repoId,
        repoUrl,
        stars,
      })),
    };
  },
  ["skill-names:rows:listed"],
  { revalidate: SKILL_NAMES_REVALIDATE_SECONDS }
);

// The names of every skill a repository publishes, under all its ids. Many
// names lead with the same repository, so this is read once for all of them.
const fetchRepositorySlugs = unstable_cache(
  async (repository: string) => {
    const rows = await db
      .selectDistinct({ slug: slugOf })
      .from(skillsTable)
      .innerJoin(reposTable, eq(skillsTable.repoId, reposTable.id))
      .where(and(sql`${repositoryOf} = ${repository}`, isListedSkill));
    return rows.map(({ slug }) => slug);
  },
  ["skill-names:repository-slugs:listed"],
  { revalidate: SKILL_NAMES_REVALIDATE_SECONDS }
);

// Everything a name page shows. Null for a name without a page; the index
// answers that, so an unknown name costs no query of its own. The cached
// reads sit side by side here: one made inside another is never read from
// the cache.
export const fetchSkillNamePage = cache(async (slug: string) => {
  const names = await fetchSkillNameIndex();
  if (!names.some((entry) => entry.slug === slug)) {
    return null;
  }
  const page = await fetchSkillNameRows(slug);
  if (!page) {
    return null;
  }

  const { stored, ...shown } = page;
  const [mates, repoPages] = await Promise.all([
    fetchRepositorySlugs(repositoryKey(page.primary.repoUrl)),
    fetchIndexableRepos(),
  ]);
  const repoPageIds = new Set(repoPages.map(({ id }) => id));
  return {
    ...shown,
    repositories: listRepositories(stored, (id) => repoPageIds.has(id)).slice(
      0,
      NAME_REPOSITORIES_SHOWN
    ),
    related: relatedNames(slug, names, new Set(mates)),
  };
});

export type SkillNamePage = NonNullable<
  Awaited<ReturnType<typeof fetchSkillNamePage>>
>;
