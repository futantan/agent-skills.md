import { db } from "@/db";
import { reposTable, skillsTable } from "@/db/schema";
import { getAuthorDisplayName } from "@/lib/author-utils";
import { byIndexableSkills, indexableFirstWindow } from "@/lib/indexable-first";
import {
  currentRepoId,
  listOncePerRepository,
  REPO_MIN_INDEXABLE_SKILLS,
} from "@/lib/skill-seo";
import { and, desc, eq, isNotNull, not, sql, type SQL } from "drizzle-orm";
import { unstable_cache } from "next/cache";

export const BROWSE_REVALIDATE_SECONDS = 300;
const SITEMAP_REVALIDATE_SECONDS = 3600;

const buildTagMatch = (normalizedTag: string) =>
  sql`array_position(${skillsTable.tags}, ${normalizedTag}) is not null`;

const buildCategoryMatch = (normalizedCategory: string) =>
  eq(skillsTable.category, normalizedCategory);

// Written as the partial index on indexable skills states it.
const isIndexable = sql`${skillsTable.indexable}`;

export const AUTHORS_PAGE_SIZE = 100;

const indexableSkillCount = sql<number>`count(*) filter (where ${skillsTable.indexable})`;

// Authors with indexable skills first: the pages after them list authors whose
// skill pages are all noindex.
const fetchAuthorsPageUncached = async (page: number) => {
  const rows = await db
    .select({
      slug: sql<string>`${skillsTable.authorSlug}`,
      name: sql<
        string | null
      >`mode() within group (order by ${skillsTable.authorName})`,
      avatarUrl: sql<string | null>`max(${skillsTable.authorAvatarUrl})`,
      skillCount: sql<number>`count(*)::int`,
      indexableCount: sql<number>`(${indexableSkillCount})::int`,
      total: sql<number>`(count(*) over ())::int`,
    })
    .from(skillsTable)
    .where(isNotNull(skillsTable.authorSlug))
    .groupBy(skillsTable.authorSlug)
    .orderBy(
      desc(indexableSkillCount),
      desc(sql`count(*)`),
      skillsTable.authorSlug
    )
    .limit(AUTHORS_PAGE_SIZE)
    .offset((page - 1) * AUTHORS_PAGE_SIZE);

  return {
    authors: rows.map(
      ({ slug, name, avatarUrl, skillCount, indexableCount }) => ({
        slug,
        // Some frontmatter authors are bare URLs.
        name: name?.trim() && !name.startsWith("http") ? name.trim() : slug,
        avatarUrl,
        skillCount,
        indexableCount,
      })
    ),
    total: rows[0]?.total ?? 0,
  };
};

const fetchAuthorsPageCached = unstable_cache(
  fetchAuthorsPageUncached,
  ["browse:authors-page:indexable-first"],
  { revalidate: BROWSE_REVALIDATE_SECONDS }
);

export async function fetchAuthorsPage(page: number) {
  return fetchAuthorsPageCached(page);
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
    if (!category) {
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
  ["browse:categories-index:indexable-first"],
  { revalidate: BROWSE_REVALIDATE_SECONDS }
);

export async function fetchCategoriesIndex() {
  return fetchCategoriesIndexCached();
}

const fetchAuthorSummaryUncached = async (author: string) => {
  const normalizedAuthor = author.trim().toLowerCase();
  const authorMatch = eq(skillsTable.authorSlug, normalizedAuthor);

  const [countRows, sampleRows] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)` })
      .from(skillsTable)
      .where(authorMatch),
    db
      .select({
        authorName: skillsTable.authorName,
        authorUrl: skillsTable.authorUrl,
        authorAvatarUrl: skillsTable.authorAvatarUrl,
      })
      .from(skillsTable)
      .where(authorMatch)
      .limit(1),
  ]);

  const totalCount = Number(countRows[0]?.count ?? 0);
  const sample = sampleRows[0];
  const displayName =
    getAuthorDisplayName({
      name: sample?.authorName ?? author,
      url: sample?.authorUrl ?? undefined,
    }) ?? author;

  return {
    totalCount,
    displayName,
    authorUrl: sample?.authorUrl ?? null,
    authorAvatarUrl: sample?.authorAvatarUrl ?? null,
  };
};

const fetchAuthorSummaryCached = unstable_cache(
  fetchAuthorSummaryUncached,
  ["browse:author-summary"],
  { revalidate: BROWSE_REVALIDATE_SECONDS }
);

export async function fetchAuthorSummary(author: string) {
  return fetchAuthorSummaryCached(author);
}

const fetchAuthorSkillsPageUncached = async ({
  author,
  page,
  pageSize,
}: {
  author: string;
  page: number;
  pageSize: number;
}) => {
  const normalizedAuthor = author.trim().toLowerCase();
  const authorMatch = eq(skillsTable.authorSlug, normalizedAuthor);
  const offset = (page - 1) * pageSize;

  const items = await db
    .select({
      id: skillsTable.id,
      name: skillsTable.name,
      description: skillsTable.description,
      category: skillsTable.category,
      tags: skillsTable.tags,
      authorName: skillsTable.authorName,
      authorUrl: skillsTable.authorUrl,
      authorAvatarUrl: skillsTable.authorAvatarUrl,
    })
    .from(skillsTable)
    .where(authorMatch)
    .orderBy(desc(skillsTable.indexable), skillsTable.name, skillsTable.id)
    .limit(pageSize)
    .offset(offset);

  return { items, page, pageSize };
};

const fetchAuthorSkillsPageCached = unstable_cache(
  fetchAuthorSkillsPageUncached,
  ["browse:author-skills-page:indexable-first"],
  { revalidate: BROWSE_REVALIDATE_SECONDS }
);

export async function fetchAuthorSkillsPage(input: {
  author: string;
  page: number;
  pageSize: number;
}) {
  return fetchAuthorSkillsPageCached(input);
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
  return fetchTagSummaryCached(tag);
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
  return fetchTagSkillsPageCached(input);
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
  return fetchCategorySummaryCached(category);
}

// Indexable skills first, newest first within each part. One category holds
// nearly every skill, and sorting all of it by indexable takes a full sort;
// read as two parts, each one follows an index.
const fetchCategorySkillsPageUncached = async ({
  category,
  page,
  pageSize,
}: {
  category: string;
  page: number;
  pageSize: number;
}) => {
  const normalizedCategory = category.trim();
  const categoryMatch = buildCategoryMatch(normalizedCategory);
  const { indexableCount } = await fetchCategorySummaryCached(category);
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
  page: number;
  pageSize: number;
}) {
  return fetchCategorySkillsPageCached(input);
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
      .where(eq(skillsTable.repoId, repoId))
      .orderBy(desc(skillsTable.indexable), skillsTable.name, skillsTable.id)
      .limit(REPO_PAGE_SKILL_LIMIT);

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

    return {
      repo,
      skills: [...rows, ...moreIndexable].map(
        ({ id, name, description, indexable }) => ({
          id,
          name,
          description,
          indexable,
        })
      ),
      totalSkills: rows[0]?.total ?? 0,
    };
  },
  ["browse:repo-page:all-indexable"],
  { revalidate: BROWSE_REVALIDATE_SECONDS }
);

// One page of everything a repository holds, in the order of its own page.
export const fetchRepoSkillsPage = unstable_cache(
  (repoId: string, page: number) =>
    db
      .select(repoSkillColumns)
      .from(skillsTable)
      .where(eq(skillsTable.repoId, repoId))
      .orderBy(desc(skillsTable.indexable), skillsTable.name, skillsTable.id)
      .limit(REPO_SKILLS_PAGE_SIZE)
      .offset((page - 1) * REPO_SKILLS_PAGE_SIZE),
  ["browse:repo-skills-page"],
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
