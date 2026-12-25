import { db } from "@/db";
import { reposTable, skillsTable } from "@/db/schema";
import {
  COLLECTIONS,
  matchesCollection,
  pickCollectionSkills,
  repositoriesWithMore,
} from "@/lib/collections";
import { isListedSkill } from "@/lib/listed-skill";
import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { unstable_cache } from "next/cache";

const COLLECTIONS_REVALIDATE_SECONDS = 3600;
const MORE_REPOSITORIES_SHOWN = 6;

// The skill a copy is a copy of, and its repository.
const original = alias(skillsTable, "original");
const originalRepos = alias(reposTable, "original_repos");

// Every skill some collection matches, read once for all collection pages:
// the rules run here over the indexable skills, then the matched ones get
// their SKILL.md size and the number of repositories carrying a copy. Running
// the rules is slow, so the answer keeps the collections each skill is in.
const fetchCollectionCandidates = unstable_cache(
  async () => {
    const indexable = await db
      .select({
        id: skillsTable.id,
        repoId: skillsTable.repoId,
        name: skillsTable.name,
        description: skillsTable.description,
        category: skillsTable.category,
        tags: skillsTable.tags,
        repoUrl: reposTable.url,
        stars: reposTable.stars,
        license: reposTable.license,
      })
      .from(skillsTable)
      .innerJoin(reposTable, eq(skillsTable.repoId, reposTable.id))
      .where(eq(skillsTable.indexable, true));

    const matched = indexable
      .map((skill) => ({
        ...skill,
        collections: COLLECTIONS.filter(({ rule }) =>
          matchesCollection(skill, rule)
        ).map(({ slug }) => slug),
      }))
      .filter(({ collections }) => collections.length > 0);
    const ids = matched.map(({ id }) => id);
    if (ids.length === 0) {
      return [];
    }

    const [sizes, copies] = await Promise.all([
      db
        .select({
          id: skillsTable.id,
          words: sql<number>`coalesce(regexp_count(${skillsTable.body}, '\\S+'), 0)`,
        })
        .from(skillsTable)
        .where(inArray(skillsTable.id, ids)),
      // Counted as on the skill's own page: the other repositories that
      // carry a copy, by address, so a renamed repository counts once.
      db
        .select({
          id: sql<string>`${skillsTable.canonicalSkillId}`,
          copies: sql<number>`count(distinct ${reposTable.url})::int`,
        })
        .from(skillsTable)
        .innerJoin(reposTable, eq(skillsTable.repoId, reposTable.id))
        .innerJoin(original, eq(original.id, skillsTable.canonicalSkillId))
        .innerJoin(originalRepos, eq(originalRepos.id, original.repoId))
        .where(
          and(
            inArray(skillsTable.canonicalSkillId, ids),
            isListedSkill,
            ne(reposTable.url, originalRepos.url)
          )
        )
        .groupBy(skillsTable.canonicalSkillId),
    ]);
    const wordsById = new Map(sizes.map(({ id, words }) => [id, words]));
    const copiesById = new Map(copies.map((row) => [row.id, row.copies]));

    return matched.map((skill) => ({
      ...skill,
      words: wordsById.get(skill.id) ?? 0,
      copies: copiesById.get(skill.id) ?? 0,
    }));
  },
  ["collections:candidates:copy-repositories"],
  { revalidate: COLLECTIONS_REVALIDATE_SECONDS }
);

export type CollectionSkill = Awaited<
  ReturnType<typeof fetchCollectionCandidates>
>[number];

// A collection's table, with the repositories that hold more matches than
// the table shows. Null for a slug that names no collection.
export async function fetchCollection(slug: string) {
  const collection = COLLECTIONS.find((item) => item.slug === slug);
  if (!collection) {
    return null;
  }
  const candidates = await fetchCollectionCandidates();
  const matched = candidates.filter(({ collections }) =>
    collections.includes(slug)
  );
  const skills = pickCollectionSkills(matched);
  return {
    collection,
    skills,
    totalMatches: matched.length,
    moreRepositories: repositoriesWithMore(
      matched,
      skills,
      MORE_REPOSITORIES_SHOWN
    ),
  };
}

export async function fetchCollections() {
  const pages = await Promise.all(
    COLLECTIONS.map(({ slug }) => fetchCollection(slug))
  );
  return pages.filter((page) => page !== null);
}
