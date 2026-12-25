import { db } from "@/db";
import { reposTable, skillsTable } from "@/db/schema";
import {
  authorAvatarUrl,
  authorDisplayName,
  authorRank,
  authorTotals,
  buildAuthorLeaderboard,
  firstSkillsByRepository,
  leaderboardPage,
  listAuthorRepositories,
  pickTopSkills,
  skillsOfListedRepositories,
  summarizeCopies,
} from "@/lib/author-showcase";
import { byIndexableSkills, indexableFirstWindow } from "@/lib/indexable-first";
import {
  COPY_REPOS_SHOWN,
  currentRepoId,
  isRealCategory,
  listOncePerRepository,
  REPO_MIN_INDEXABLE_SKILLS,
} from "@/lib/skill-seo";
import {
  and,
  arrayContains,
  desc,
  eq,
  inArray,
  isNotNull,
  ne,
  not,
  sql,
  type SQL,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { unstable_cache } from "next/cache";

export const BROWSE_REVALIDATE_SECONDS = 300;
const SITEMAP_REVALIDATE_SECONDS = 3600;

// Written with @> so that the index on tags answers it.
const buildTagMatch = (normalizedTag: string) =>
  arrayContains(skillsTable.tags, [normalizedTag]);

const buildCategoryMatch = (normalizedCategory: string) =>
  eq(skillsTable.category, normalizedCategory);

// Written as the partial index on indexable skills states it.
const isIndexable = sql`${skillsTable.indexable}`;

// What the pages and counts of a repository or an author hold: the skills
// still in their repository, and the removed ones that stay indexable because
// readers still reach them.
export const isListedSkill = sql`(${skillsTable.goneAt} is null or ${skillsTable.indexable})`;

export const AUTHORS_PAGE_SIZE = 100;

const indexableSkillCount = sql<number>`count(*) filter (where ${skillsTable.indexable})`;

// Author pages change with repository syncs, which are rare next to reads.
const AUTHOR_REVALIDATE_SECONDS = 3600;

// The name most of an author's skills carry: one slug covers every name a
// frontmatter gave next to the same GitHub address.
const authorNameSql = sql<
  string | null
>`mode() within group (order by ${skillsTable.authorName})`;

// Every author with the totals of their page, most starred first: the ranks on
// author pages and the authors index are both read from it. Read it next to
// other cached reads, never inside one, where it would not be served from
// cache.
export const fetchAuthorLeaderboard = unstable_cache(
  async () => {
    const hasAuthor = and(isNotNull(skillsTable.authorSlug), isListedSkill);
    const [authors, repoRows] = await Promise.all([
      db
        .select({
          slug: sql<string>`${skillsTable.authorSlug}`,
          name: authorNameSql,
        })
        .from(skillsTable)
        .where(hasAuthor)
        .groupBy(skillsTable.authorSlug),
      db
        .select({
          slug: sql<string>`${skillsTable.authorSlug}`,
          id: reposTable.id,
          url: reposTable.url,
          ownerAvatarUrl: reposTable.ownerAvatarUrl,
          stars: reposTable.stars,
          skillCount: sql<number>`count(*)::int`,
          indexableCount: sql<number>`(${indexableSkillCount})::int`,
        })
        .from(skillsTable)
        .innerJoin(reposTable, eq(skillsTable.repoId, reposTable.id))
        .where(hasAuthor)
        .groupBy(skillsTable.authorSlug, reposTable.id)
        .orderBy(reposTable.id),
    ]);
    return buildAuthorLeaderboard(authors, repoRows);
  },
  ["browse:author-leaderboard:owner-avatar:listed"],
  { revalidate: AUTHOR_REVALIDATE_SECONDS }
);

// Authors with indexable skills first: the pages after them list authors whose
// skill pages are all noindex.
export async function fetchAuthorsPage(page: number) {
  return leaderboardPage(
    await fetchAuthorLeaderboard(),
    page,
    AUTHORS_PAGE_SIZE
  );
}

export const AUTHOR_TOP_SKILLS = 6;
// Repositories listed with their skills; an author with more gets the rest as
// plain links.
export const AUTHOR_REPOSITORIES_WITH_SKILLS = 24;
export const AUTHOR_REPOSITORY_SKILLS_SHOWN = 10;
export const AUTHOR_COPIED_SKILLS_SHOWN = 6;

// Everything an author's page, social card and README card show, or null for
// a slug no skill carries.
export const fetchAuthorShowcase = unstable_cache(
  async (author: string) => {
    const slug = author.trim().toLowerCase();
    // Longer than any stored slug.
    if (!slug || slug.length > 128) {
      return null;
    }
    const authorMatch = and(eq(skillsTable.authorSlug, slug), isListedSkill);
    const original = alias(skillsTable, "original");

    const [[identity], repoRows, skills, copyRows] = await Promise.all([
      db
        .select({
          name: authorNameSql,
          url: sql<string | null>`max(${skillsTable.authorUrl})`,
        })
        .from(skillsTable)
        .where(authorMatch),
      db
        .select({
          id: reposTable.id,
          url: reposTable.url,
          ownerAvatarUrl: reposTable.ownerAvatarUrl,
          license: reposTable.license,
          stars: reposTable.stars,
          forks: reposTable.forks,
          skillCount: sql<number>`count(*)::int`,
          indexableCount: sql<number>`(${indexableSkillCount})::int`,
        })
        .from(skillsTable)
        .innerJoin(reposTable, eq(skillsTable.repoId, reposTable.id))
        .where(authorMatch)
        .groupBy(reposTable.id)
        .orderBy(reposTable.id),
      // Indexable skills first, as on a repository's own page.
      db
        .select({
          id: skillsTable.id,
          repoId: skillsTable.repoId,
          name: skillsTable.name,
          indexable: skillsTable.indexable,
        })
        .from(skillsTable)
        .where(authorMatch)
        .orderBy(desc(skillsTable.indexable), skillsTable.name, skillsTable.id),
      // Skills anywhere whose primary is one of this author's.
      db
        .select({
          originalId: original.id,
          repoId: reposTable.id,
          repoUrl: reposTable.url,
          stars: reposTable.stars,
        })
        .from(skillsTable)
        .innerJoin(original, eq(original.id, skillsTable.canonicalSkillId))
        .innerJoin(reposTable, eq(reposTable.id, skillsTable.repoId))
        .where(eq(original.authorSlug, slug)),
    ]);
    if (repoRows.length === 0) {
      return null;
    }

    const repositories = listAuthorRepositories(slug, repoRows);
    const copies = summarizeCopies(slug, copyRows);
    const listedIdOfUrl = new Map(repositories.map(({ id, url }) => [url, id]));
    const listedSkills = skillsOfListedRepositories(
      skills,
      new Map(repoRows.map(({ id, url }) => [id, listedIdOfUrl.get(url)!]))
    );
    const top = pickTopSkills(
      listedSkills,
      repositories,
      copies.bySkill,
      AUTHOR_TOP_SKILLS
    );
    const details =
      top.length > 0
        ? await db
            .select({
              id: skillsTable.id,
              description: skillsTable.description,
              words: sql<number>`coalesce(regexp_count(${skillsTable.body}, '\\S+'), 0)`,
            })
            .from(skillsTable)
            .where(
              inArray(
                skillsTable.id,
                top.map(({ id }) => id)
              )
            )
        : [];
    const detailOf = new Map(details.map((detail) => [detail.id, detail]));
    const repositoryOf = new Map(repositories.map((repo) => [repo.id, repo]));
    const firstSkills = firstSkillsByRepository(
      listedSkills,
      AUTHOR_REPOSITORY_SKILLS_SHOWN
    );
    const nameOf = new Map(skills.map(({ id, name }) => [id, name]));

    return {
      slug,
      name: authorDisplayName(identity?.name ?? null, slug),
      url: identity?.url ?? null,
      avatarUrl: authorAvatarUrl(slug, repoRows),
      totals: authorTotals(repositories),
      repositories: repositories.map((repo, index) => ({
        ...repo,
        skills:
          index < AUTHOR_REPOSITORIES_WITH_SKILLS
            ? (firstSkills.get(repo.id) ?? []).map(
                ({ id, name, indexable }) => ({ id, name, indexable })
              )
            : [],
      })),
      topSkills: top.map((skill) => ({
        ...skill,
        description: detailOf.get(skill.id)?.description ?? "",
        words: detailOf.get(skill.id)?.words ?? 0,
        copies: copies.bySkill[skill.id] ?? 0,
        stars: repositoryOf.get(skill.repoId)?.stars ?? 0,
        license: repositoryOf.get(skill.repoId)?.license ?? null,
      })),
      copies: {
        repositoryCount: copies.repositoryCount,
        skillCount: copies.skillCount,
        repositories: copies.repositories.slice(0, COPY_REPOS_SHOWN),
        skills: Object.entries(copies.bySkill)
          .map(([id, count]) => ({ id, name: nameOf.get(id) ?? id, count }))
          .sort(
            (left, right) =>
              right.count - left.count || left.name.localeCompare(right.name)
          )
          .slice(0, AUTHOR_COPIED_SKILLS_SHOWN),
      },
    };
  },
  ["browse:author-showcase:owner-avatar:listed"],
  { revalidate: AUTHOR_REVALIDATE_SECONDS }
);

// An author's showcase with their place among all authors. Two cached reads
// side by side, so this one is not cached itself.
export async function fetchAuthorPage(author: string) {
  const [showcase, board] = await Promise.all([
    // As the slug is stored, so every spelling of an address shares one
    // cached answer.
    fetchAuthorShowcase(author.trim().toLowerCase()),
    fetchAuthorLeaderboard(),
  ]);
  return showcase
    ? { ...showcase, rank: authorRank(board, showcase.slug) }
    : null;
}

const fetchTagsIndexUncached = async () => {
  // Most skills have no tags, so only the rows that have any are read.
  const rows = await db
    .select({ tags: skillsTable.tags, indexable: skillsTable.indexable })
    .from(skillsTable)
    .where(sql`cardinality(${skillsTable.tags}) > 0`);
  const tagMap = new Map<
    string,
    { name: string; count: number; indexableCount: number }
  >();

  for (const row of rows) {
    for (const rawTag of row.tags ?? []) {
      const tag = rawTag.trim();
      if (!tag) {
        continue;
      }
      const key = tag.toLowerCase();
      const entry = tagMap.get(key) ?? {
        name: tag,
        count: 0,
        indexableCount: 0,
      };
      entry.count += 1;
      entry.indexableCount += row.indexable ? 1 : 0;
      tagMap.set(key, entry);
    }
  }

  return Array.from(tagMap.values()).sort(byIndexableSkills);
};

const fetchTagsIndexCached = unstable_cache(
  fetchTagsIndexUncached,
  ["browse:tags-index:indexable-first"],
  {
    revalidate: BROWSE_REVALIDATE_SECONDS,
  }
);

export async function fetchTagsIndex() {
  return fetchTagsIndexCached();
}

const fetchCategoriesIndexUncached = async () => {
  // Counted per spelling in the database, in two queries that each read an
  // index: every skill, and the indexable ones.
  const countPerSpelling = (where: SQL | undefined) =>
    db
      .select({
        category: skillsTable.category,
        count: sql<number>`count(*)::int`,
      })
      .from(skillsTable)
      .where(where)
      .groupBy(skillsTable.category)
      .orderBy(desc(sql`count(*)`), skillsTable.category);
  const hasCategory = isNotNull(skillsTable.category);
  const [rows, indexableRows] = await Promise.all([
    countPerSpelling(hasCategory),
    countPerSpelling(and(hasCategory, isIndexable)),
  ]);

  // Spellings that differ only in case are one category, named as its most
  // used spelling.
  const categoryMap = new Map<
    string,
    { name: string; count: number; indexableCount: number }
  >();
  const entryOf = (spelling: string | null) => {
    const category = spelling?.trim();
    // Skills that name no category are stored as Uncategorized.
    if (!category || !isRealCategory(category)) {
      return null;
    }
    const key = category.toLowerCase();
    const entry = categoryMap.get(key) ?? {
      name: category,
      count: 0,
      indexableCount: 0,
    };
    categoryMap.set(key, entry);
    return entry;
  };

  for (const row of rows) {
    const entry = entryOf(row.category);
    if (entry) {
      entry.count += row.count;
    }
  }
  for (const row of indexableRows) {
    const entry = entryOf(row.category);
    if (entry) {
      entry.indexableCount += row.count;
    }
  }

  return Array.from(categoryMap.values()).sort(byIndexableSkills);
};

const fetchCategoriesIndexCached = unstable_cache(
  fetchCategoriesIndexUncached,
  ["browse:categories-index:named"],
  { revalidate: BROWSE_REVALIDATE_SECONDS }
);

export async function fetchCategoriesIndex() {
  return fetchCategoriesIndexCached();
}

const fetchTagSummaryUncached = async (tag: string) => {
  const normalizedTag = tag.trim();
  const tagMatch = buildTagMatch(normalizedTag);

  const [countRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(skillsTable)
    .where(tagMatch);

  return {
    totalCount: Number(countRow?.count ?? 0),
    tag: normalizedTag,
  };
};

const fetchTagSummaryCached = unstable_cache(
  fetchTagSummaryUncached,
  ["browse:tag-summary"],
  {
    revalidate: BROWSE_REVALIDATE_SECONDS,
  }
);

export async function fetchTagSummary(tag: string) {
  return fetchTagSummaryCached(tag.trim());
}

const fetchTagSkillsPageUncached = async ({
  tag,
  page,
  pageSize,
}: {
  tag: string;
  page: number;
  pageSize: number;
}) => {
  const normalizedTag = tag.trim();
  const tagMatch = buildTagMatch(normalizedTag);
  const offset = (page - 1) * pageSize;

  const items = await db
    .select({
      id: skillsTable.id,
      repoId: skillsTable.repoId,
      name: skillsTable.name,
      description: skillsTable.description,
      category: skillsTable.category,
      tags: skillsTable.tags,
      authorName: skillsTable.authorName,
      authorUrl: skillsTable.authorUrl,
      authorAvatarUrl: skillsTable.authorAvatarUrl,
      createdAt: skillsTable.createdAt,
      updatedAt: skillsTable.updatedAt,
      repoStars: reposTable.stars,
      repoForks: reposTable.forks,
    })
    .from(skillsTable)
    .leftJoin(reposTable, eq(skillsTable.repoId, reposTable.id))
    .where(tagMatch)
    .orderBy(
      desc(skillsTable.indexable),
      desc(skillsTable.updatedAt),
      skillsTable.id
    )
    .limit(pageSize)
    .offset(offset);

  return { items, page, pageSize };
};

const fetchTagSkillsPageCached = unstable_cache(
  fetchTagSkillsPageUncached,
  ["browse:tag-skills-page:indexable-first"],
  { revalidate: BROWSE_REVALIDATE_SECONDS }
);

export async function fetchTagSkillsPage(input: {
  tag: string;
  page: number;
  pageSize: number;
}) {
  return fetchTagSkillsPageCached({ ...input, tag: input.tag.trim() });
}

const fetchCategorySummaryUncached = async (category: string) => {
  const normalizedCategory = category.trim();
  const categoryMatch = buildCategoryMatch(normalizedCategory);

  // Two counts: each one is answered from an index.
  const count = (where: SQL | undefined) =>
    db
      .select({ count: sql<number>`count(*)` })
      .from(skillsTable)
      .where(where);
  const [[countRow], [indexableRow]] = await Promise.all([
    count(categoryMatch),
    count(and(categoryMatch, isIndexable)),
  ]);

  return {
    totalCount: Number(countRow?.count ?? 0),
    indexableCount: Number(indexableRow?.count ?? 0),
    category: normalizedCategory,
  };
};

const fetchCategorySummaryCached = unstable_cache(
  fetchCategorySummaryUncached,
  ["browse:category-summary:indexable-count"],
  { revalidate: BROWSE_REVALIDATE_SECONDS }
);

export async function fetchCategorySummary(category: string) {
  return fetchCategorySummaryCached(category.trim());
}

// Indexable skills first, newest first within each part. One category holds
// nearly every skill, and sorting all of it by indexable takes a full sort;
// read as two parts, each one follows an index. Where the parts meet is the
// category's indexableCount, which the caller passes from the summary: read
// here, inside a cached function, the summary would never come from cache.
const fetchCategorySkillsPageUncached = async ({
  category,
  indexableCount,
  page,
  pageSize,
}: {
  category: string;
  indexableCount: number;
  page: number;
  pageSize: number;
}) => {
  const normalizedCategory = category.trim();
  const categoryMatch = buildCategoryMatch(normalizedCategory);
  const { indexable, rest } = indexableFirstWindow({
    page,
    pageSize,
    indexableCount,
  });

  const fetchPart = (part: SQL, window: { offset: number; limit: number }) =>
    window.limit > 0
      ? db
          .select({
            id: skillsTable.id,
            repoId: skillsTable.repoId,
            name: skillsTable.name,
            description: skillsTable.description,
            category: skillsTable.category,
            tags: skillsTable.tags,
            authorName: skillsTable.authorName,
            authorUrl: skillsTable.authorUrl,
            authorAvatarUrl: skillsTable.authorAvatarUrl,
            createdAt: skillsTable.createdAt,
            updatedAt: skillsTable.updatedAt,
            repoStars: reposTable.stars,
            repoForks: reposTable.forks,
          })
          .from(skillsTable)
          .leftJoin(reposTable, eq(skillsTable.repoId, reposTable.id))
          .where(and(categoryMatch, part))
          .orderBy(desc(skillsTable.updatedAt))
          .limit(window.limit)
          .offset(window.offset)
      : [];

  const [indexableItems, restItems] = await Promise.all([
    fetchPart(isIndexable, indexable),
    fetchPart(not(isIndexable), rest),
  ]);

  return { items: [...indexableItems, ...restItems], page, pageSize };
};

const fetchCategorySkillsPageCached = unstable_cache(
  fetchCategorySkillsPageUncached,
  ["browse:category-skills-page:indexable-first"],
  { revalidate: BROWSE_REVALIDATE_SECONDS }
);

export async function fetchCategorySkillsPage(input: {
  category: string;
  indexableCount: number;
  page: number;
  pageSize: number;
}) {
  return fetchCategorySkillsPageCached({
    ...input,
    category: input.category.trim(),
  });
}

export const REPO_PAGE_SKILL_LIMIT = 100;

export const REPO_SKILLS_PAGE_SIZE = 100;

const repoSkillColumns = {
  id: skillsTable.id,
  name: skillsTable.name,
  description: skillsTable.description,
  indexable: skillsTable.indexable,
};

// Indexable skills first, so a repo that has any fills the page with them.
export const fetchRepoPage = unstable_cache(
  async (repoId: string) => {
    const [repo] = await db
      .select({
        id: reposTable.id,
        url: reposTable.url,
        license: reposTable.license,
        stars: reposTable.stars,
        forks: reposTable.forks,
        ownerName: reposTable.ownerName,
        ownerAvatarUrl: reposTable.ownerAvatarUrl,
      })
      .from(reposTable)
      .where(eq(reposTable.id, repoId))
      .limit(1);
    if (!repo) {
      return null;
    }

    const rows = await db
      .select({
        ...repoSkillColumns,
        total: sql<number>`(count(*) over ())::int`,
      })
      .from(skillsTable)
      .where(and(eq(skillsTable.repoId, repoId), isListedSkill))
      .orderBy(desc(skillsTable.indexable), skillsTable.name, skillsTable.id)
      .limit(REPO_PAGE_SKILL_LIMIT);

    // The skills the directory listed that the repository no longer holds.
    const [removed] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(skillsTable)
      .where(and(eq(skillsTable.repoId, repoId), not(isListedSkill)));

    // The limit never cuts indexable skills: a repo with more of them than
    // fit lists them all.
    const moreIndexable =
      rows.length === REPO_PAGE_SKILL_LIMIT && rows[rows.length - 1].indexable
        ? await db
            .select(repoSkillColumns)
            .from(skillsTable)
            .where(and(eq(skillsTable.repoId, repoId), isIndexable))
            .orderBy(skillsTable.name, skillsTable.id)
            .offset(REPO_PAGE_SKILL_LIMIT)
        : [];

    // How many other repositories carry a copy of each skill, counted as on the
    // skill's own page: by address, so a renamed repository counts once.
    const copies = await db
      .select({
        skillId: sql<string>`${skillsTable.canonicalSkillId}`,
        repositories: sql<number>`count(distinct ${reposTable.url})::int`,
      })
      .from(skillsTable)
      .innerJoin(reposTable, eq(skillsTable.repoId, reposTable.id))
      .where(
        and(
          inArray(
            skillsTable.canonicalSkillId,
            [...rows, ...moreIndexable].map(({ id }) => id)
          ),
          ne(reposTable.url, repo.url)
        )
      )
      .groupBy(skillsTable.canonicalSkillId);
    const copyCounts = new Map(
      copies.map(({ skillId, repositories }) => [skillId, repositories])
    );

    // The author most of its skills name: the page links to their showcase.
    const [author] = await db
      .select({ slug: sql<string>`${skillsTable.authorSlug}` })
      .from(skillsTable)
      .where(
        and(
          eq(skillsTable.repoId, repoId),
          isNotNull(skillsTable.authorSlug),
          isListedSkill
        )
      )
      .groupBy(skillsTable.authorSlug)
      .orderBy(desc(sql`count(*)`), skillsTable.authorSlug)
      .limit(1);

    return {
      repo,
      authorSlug: author?.slug ?? null,
      skills: [...rows, ...moreIndexable].map(
        ({ id, name, description, indexable }) => ({
          id,
          name,
          description,
          indexable,
          copyRepositories: copyCounts.get(id) ?? 0,
        })
      ),
      totalSkills: rows[0]?.total ?? 0,
      removedSkills: removed?.count ?? 0,
    };
  },
  ["browse:repo-page:all-indexable:listed-author:copies:removed"],
  { revalidate: BROWSE_REVALIDATE_SECONDS }
);

// One page of everything a repository holds, in the order of its own page.
export const fetchRepoSkillsPage = unstable_cache(
  (repoId: string, page: number) =>
    db
      .select(repoSkillColumns)
      .from(skillsTable)
      .where(and(eq(skillsTable.repoId, repoId), isListedSkill))
      .orderBy(desc(skillsTable.indexable), skillsTable.name, skillsTable.id)
      .limit(REPO_SKILLS_PAGE_SIZE)
      .offset((page - 1) * REPO_SKILLS_PAGE_SIZE),
  ["browse:repo-skills-page:living"],
  { revalidate: BROWSE_REVALIDATE_SECONDS }
);

// Repos whose pages are indexable, most starred first.
export const fetchIndexableRepos = unstable_cache(
  async () => {
    const rows = await db
      .select({
        id: reposTable.id,
        url: reposTable.url,
        stars: reposTable.stars,
        ownerAvatarUrl: reposTable.ownerAvatarUrl,
        skillCount: sql<number>`count(*)::int`,
        lastModified: sql<string | null>`max(${skillsTable.bodyFetchedAt})`,
      })
      .from(skillsTable)
      .innerJoin(reposTable, eq(skillsTable.repoId, reposTable.id))
      .where(eq(skillsTable.indexable, true))
      .groupBy(reposTable.id)
      .having(sql`count(*) >= ${REPO_MIN_INDEXABLE_SKILLS}`)
      .orderBy(desc(reposTable.stars), reposTable.id);
    return listOncePerRepository(rows).map(({ lastModified, ...repo }) => ({
      ...repo,
      lastModified: new Date(lastModified ?? 0).toISOString(),
    }));
  },
  ["browse:indexable-repos:once-per-repository"],
  { revalidate: SITEMAP_REVALIDATE_SECONDS }
);

// The id a repository's page lives under. A renamed repository is listed under
// its current GitHub name once its skills have moved there; until then it
// keeps the id it is stored under.
export async function repoPageId(repo: { id: string; url: string }) {
  const currentId = currentRepoId(repo.url);
  if (currentId === repo.id) {
    return repo.id;
  }
  const repos = await fetchIndexableRepos();
  return repos.some(({ id }) => id === currentId) ? currentId : repo.id;
}

// bodyFetchedAt moves when the stored body does; updatedAt moves on every repo
// sync. Strings, because unstable_cache serializes to JSON.
export const fetchSitemapSkills = unstable_cache(
  async () => {
    const rows = await db
      .select({ id: skillsTable.id, bodyFetchedAt: skillsTable.bodyFetchedAt })
      .from(skillsTable)
      .where(eq(skillsTable.indexable, true));
    return rows.map(({ id, bodyFetchedAt }) => ({
      id,
      lastModified: (bodyFetchedAt ?? new Date(0)).toISOString(),
    }));
  },
  ["sitemap-skills"],
  { revalidate: SITEMAP_REVALIDATE_SECONDS }
);
