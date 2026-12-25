import { db } from "@/db";
import { reposTable, skillsTable } from "@/db/schema";
import { env } from "@/env";
import { getAuthorDisplayName } from "@/lib/author-utils";
import {
  buildFileTree,
  fetchFileContent,
  fetchSkillFolder,
} from "@/lib/github-files";
import { isListedSkill } from "@/lib/listed-skill";
import { relatedSkillIndex } from "@/lib/related-skills";
import { submitRepo } from "@/lib/repos";
import {
  asksForAnySkill,
  closestMatch,
  githubPath,
  nameDistance,
  searchFilter,
  searchWords,
} from "@/lib/search-filter";
import {
  joinSkillsPath,
  parseSkillId,
  resolveSkillsPath,
} from "@/lib/skill-path";
import { SKILL_HUB_PAGE_SIZE } from "@/lib/skill-seo";
import { DEFAULT_PAGE_SIZE } from "@/lib/skills-pagination";
import { timedCache } from "@/lib/timed-cache";
import { os } from "@orpc/server";
import {
  and,
  arrayContains,
  desc,
  eq,
  isNull,
  ne,
  sql,
  type SQL,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { unstable_cache } from "next/cache";
import * as z from "zod";

const paginationInput = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(60).default(DEFAULT_PAGE_SIZE),
});

const authorInput = z.object({
  author: z.string().min(1),
});

const authorPaginationInput = authorInput.merge(paginationInput);

const tagInput = z.object({
  tag: z.string().min(1),
});

const tagPaginationInput = tagInput.merge(paginationInput);

const categoryInput = z.object({
  category: z.string().min(1),
});

const categoryPaginationInput = categoryInput.merge(paginationInput);

const buildAuthorMatch = (normalizedAuthor: string) => {
  // Use indexed authorSlug column for efficient lookups
  return eq(skillsTable.authorSlug, normalizedAuthor);
};

// Written with @> so that the index on tags answers it.
const buildTagMatch = (normalizedTag: string) =>
  arrayContains(skillsTable.tags, [normalizedTag]);

const buildCategoryMatch = (normalizedCategory: string) =>
  eq(skillsTable.category, normalizedCategory);

const skillListColumns = {
  id: skillsTable.id,
  repoId: skillsTable.repoId,
  name: skillsTable.name,
  description: skillsTable.description,
  category: skillsTable.category,
  tags: skillsTable.tags,
  authorName: skillsTable.authorName,
  authorUrl: skillsTable.authorUrl,
  authorAvatarUrl: skillsTable.authorAvatarUrl,
  repoStars: reposTable.stars,
  repoForks: reposTable.forks,
};

// A repo's position among its own skills. A renamed repo keeps its old id
// with the new URL, so the URL is what tells two repos apart.
const rankInRepo = (
  closest: SQL,
  distance: SQL
) => sql<number>`row_number() over (
  partition by coalesce(${reposTable.url}, ${skillsTable.repoId}), ${closest}, ${distance} < 2
  order by ${skillsTable.indexable} desc, ${distance}, ${skillsTable.name}, ${skillsTable.id}
)`;

// A skill named exactly as the search counts as if its repo had this many times
// the stars, so it leads the well-known ones, but not when hardly anyone knows it.
const EXACT_NAME_WEIGHT = 10;

async function fetchSkillsPage({
  where,
  page,
  pageSize,
  spreadRepos = false,
  totalInList = false,
  closest,
  distance = sql<number>`2`,
  copiesLast = false,
}: {
  where?: SQL;
  // With spreadRepos: the matches to list before all the others.
  closest?: SQL;
  // With spreadRepos: how near the skill's name is to what was searched, as
  // nameDistance gives it. Names that hold the words come before the others.
  distance?: SQL<number>;
  // With spreadRepos: a skill that several repositories publish, under one
  // name and description, keeps its first place in the list. The others follow
  // after every other skill.
  copiesLast?: boolean;
  page: number;
  pageSize: number;
  // Indexable skills first. Among them, and then among the rest, every repo's
  // first skill comes before any repo's second, so one large repo cannot fill
  // a page.
  spreadRepos?: boolean;
  // Counts the matches in the statement that lists them, so a filter that is
  // costly to apply runs once. Without a filter the separate count is the
  // cheaper one: it reads an index, and counting in the list makes every
  // ranked row wider.
  totalInList?: boolean;
}) {
  const offset = (page - 1) * pageSize;
  const skills = db
    .select(skillListColumns)
    .from(skillsTable)
    .leftJoin(reposTable, eq(skillsTable.repoId, reposTable.id));
  const isClosest = sql<boolean>`coalesce(${closest ?? sql`true`}, false)`;
  const ranked = db
    .select({
      ...skillListColumns,
      indexable: skillsTable.indexable,
      closest: isClosest.as("closest"),
      distance: distance.as("distance"),
      rankInRepo: rankInRepo(isClosest, distance).as("rank_in_repo"),
    })
    .from(skillsTable)
    .leftJoin(reposTable, eq(skillsTable.repoId, reposTable.id))
    .where(where)
    .as("ranked");

  // The subquery's own columns, without the four it is ordered by.
  const {
    closest: isClosestMatch,
    distance: rankedDistance,
    rankInRepo: rank,
    indexable,
    ...rankedColumns
  } = ranked._.selectedFields;

  const listOrder = [
    desc(isClosestMatch),
    desc(indexable),
    desc(sql`${rankedDistance} < 2`),
    rank,
    desc(
      sql`coalesce(${ranked.repoStars}, 0) * case ${rankedDistance} when 0 then ${sql.raw(String(EXACT_NAME_WEIGHT))} else 1 end`
    ),
    ranked.id,
  ];
  const isRepeat = sql`row_number() over (
    partition by lower(${ranked.name}), md5(trim(${ranked.description}))
    order by ${sql.join(listOrder, sql`, `)}
  ) > 1`;
  const rankedOrder = copiesLast ? [isRepeat, ...listOrder] : listOrder;
  const countMatches = async () => {
    const [row] = await db
      .select({ count: sql<number>`count(*)` })
      .from(skillsTable)
      .where(where);
    return Number(row?.count ?? 0);
  };
  const pageOf = <Item>(items: Item[], total: number) => ({
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  });

  if (!spreadRepos) {
    const listByStars = skills
      .where(where)
      .orderBy(
        desc(sql`coalesce(${reposTable.stars}, 0)`),
        desc(skillsTable.updatedAt),
        skillsTable.id
      )
      .limit(pageSize)
      .offset(offset);
    return pageOf(...(await Promise.all([listByStars, countMatches()])));
  }

  if (!totalInList) {
    const listRanked = db
      .select(rankedColumns)
      .from(ranked)
      .orderBy(...rankedOrder)
      .limit(pageSize)
      .offset(offset);
    return pageOf(...(await Promise.all([listRanked, countMatches()])));
  }

  const rows = await db
    .select({
      ...rankedColumns,
      total: sql<number>`(count(*) over ())::int`,
    })
    .from(ranked)
    .orderBy(...rankedOrder)
    .limit(pageSize)
    .offset(offset);
  const counted = rows.map(({ total, ...item }) => ({ item, total }));
  return pageOf(
    counted.map(({ item }) => item),
    // Every row carries the total. A page past the last match has no row to
    // read it from, and a first page without rows means nothing matches.
    counted[0]?.total ?? (page > 1 ? await countMatches() : 0)
  );
}

// The listing without a query is the home page. Ranking every skill takes a
// few hundred milliseconds, and the result only moves when repos sync.
const fetchDefaultSkillsPage = unstable_cache(
  (page: number, pageSize: number) =>
    fetchSkillsPage({ page, pageSize, spreadRepos: true }),
  ["skills:default-page:indexable-first"],
  { revalidate: 300 }
);

// A word is offered as the right spelling of another when the two share half
// of their letter groups and it stands in skill names of this many
// repositories, which leaves out the names that are misspelt themselves.
const SPELLING_SIMILARITY = 0.5;
const SPELLING_MIN_REPOS = 5;

async function nearestNameWord(word: string) {
  const { rows } = await db.execute<{ word: string }>(sql`
    select word
    from ${skillsTable}, regexp_split_to_table(lower(${skillsTable.name}), '[^a-z0-9]+') word
    where ${word}::text <<% ${skillsTable.name}
      and similarity(word, ${word}) >= ${SPELLING_SIMILARITY}
    group by word
    having count(distinct ${skillsTable.repoId}) >= ${SPELLING_MIN_REPOS}
    order by similarity(word, ${word}) desc, count(distinct ${skillsTable.repoId}) desc
    limit 1
  `);
  return rows[0]?.word ?? word;
}

// For a query that found nothing: the same words as skill names spell them,
// when that finds something. A repository's address has no other spelling.
async function suggestQuery(query: string) {
  if (githubPath(query)?.repo) {
    return undefined;
  }
  const words = searchWords(query.toLowerCase()).slice(0, 8);
  const suggestion = (await Promise.all(words.map(nearestNameWord))).join(" ");
  if (suggestion === words.join(" ")) {
    return undefined;
  }
  const matches = await db.$count(skillsTable, searchFilter(suggestion));
  return matches > 0 ? suggestion : undefined;
}

const listSkills = os.input(paginationInput).handler(async ({ input }) => {
  return fetchSkillsPage({
    page: input.page,
    pageSize: input.pageSize,
  });
});

type SearchPage = Awaited<ReturnType<typeof fetchSkillsPage>> & {
  // Another spelling of a query that found nothing.
  didYouMean?: string;
};

const searchSkills = os
  .input(
    z.object({
      query: z.string().trim().max(200).optional(),
      page: z.number().int().min(1).default(1),
      pageSize: z.number().int().min(1).max(60).default(DEFAULT_PAGE_SIZE),
    })
  )
  .handler(async ({ input }): Promise<SearchPage> => {
    const query = input.query ?? "";
    if (!query || asksForAnySkill(query)) {
      return fetchDefaultSkillsPage(input.page, input.pageSize);
    }

    const found = await fetchSkillsPage({
      page: input.page,
      pageSize: input.pageSize,
      spreadRepos: true,
      totalInList: true,
      where: searchFilter(query),
      closest: closestMatch(query),
      distance: nameDistance(query),
      copiesLast: true,
    });
    return found.total > 0
      ? found
      : { ...found, didYouMean: await suggestQuery(query) };
  });

const listIndexableSkills = os
  .input(z.object({ page: z.number().int().min(1) }))
  .handler(async ({ input }) => {
    return fetchSkillsPage({
      where: eq(skillsTable.indexable, true),
      page: input.page,
      pageSize: SKILL_HUB_PAGE_SIZE,
    });
  });

const primarySkills = alias(skillsTable, "primary_skills");
const primaryRepos = alias(reposTable, "primary_repos");

const findSkill = os
  .input(z.object({ id: z.string() }))
  .handler(async ({ input }) => {
    const [row] = await db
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
        repoOwner: reposTable.owner,
        repoName: reposTable.name,
        repoUrl: reposTable.url,
        repoLicense: reposTable.license,
        repoStars: reposTable.stars,
        repoForks: reposTable.forks,
        repoOwnerName: reposTable.ownerName,
        repoOwnerUrl: reposTable.ownerUrl,
        repoOwnerAvatarUrl: reposTable.ownerAvatarUrl,
        body: skillsTable.body,
        bodyPath: skillsTable.bodyPath,
        goneAt: skillsTable.goneAt,
        indexable: skillsTable.indexable,
        primaryId: primarySkills.id,
        primaryRepoId: primarySkills.repoId,
        primaryRepoUrl: primaryRepos.url,
      })
      .from(skillsTable)
      .leftJoin(reposTable, eq(skillsTable.repoId, reposTable.id))
      .leftJoin(
        primarySkills,
        and(
          eq(primarySkills.id, skillsTable.canonicalSkillId),
          eq(primarySkills.indexable, true)
        )
      )
      .leftJoin(primaryRepos, eq(primaryRepos.id, primarySkills.repoId))
      .where(eq(skillsTable.id, input.id))
      .limit(1);
    return row;
  });

// Per group: skills from the same repository, and skills from other ones.
const RELATED_SKILLS_LIMIT = 6;
const RELATED_INDEX_TTL_MS = 60 * 60 * 1000;

// The indexable skills by the words they share. Built once an hour and kept in
// memory: with every description it is too large for the data cache.
const relatedIndexCache = timedCache<ReturnType<typeof relatedSkillIndex>>({
  ttlMs: RELATED_INDEX_TTL_MS,
  errorTtlMs: 30_000,
  maxWeight: 1,
  weigh: () => 1,
});

const relatedIndex = () =>
  relatedIndexCache("indexable", async () =>
    relatedSkillIndex(
      await db
        .select({
          id: skillsTable.id,
          repoId: skillsTable.repoId,
          name: skillsTable.name,
          description: skillsTable.description,
        })
        .from(skillsTable)
        .where(and(eq(skillsTable.indexable, true), isNull(skillsTable.goneAt)))
    )
  );

const relatedSkills = os
  .input(
    z.object({
      id: z.string(),
      repoId: z.string(),
      name: z.string(),
      description: z.string(),
    })
  )
  .handler(async ({ input }) => {
    const [sameRepo, findRelated] = await Promise.all([
      db
        .select({
          id: skillsTable.id,
          name: skillsTable.name,
          description: skillsTable.description,
        })
        .from(skillsTable)
        .where(
          and(
            eq(skillsTable.indexable, true),
            ne(skillsTable.id, input.id),
            eq(skillsTable.repoId, input.repoId)
          )
        )
        // Hashing with the page id spreads links across the set; the same page
        // always gets the same picks.
        .orderBy(sql`md5(${skillsTable.id} || ${input.id})`)
        .limit(RELATED_SKILLS_LIMIT),
      relatedIndex(),
    ]);
    return { sameRepo, otherRepos: findRelated(input, RELATED_SKILLS_LIMIT) };
  });

// Other GitHub repositories that hold this skill under the same name and
// description, most starred first. A renamed repository is stored under every
// name it had, all sharing one url, so the url counts it once.
const skillCopyRepos = os
  .input(z.object({ id: z.string(), repoUrl: z.string().nullable() }))
  .handler(async ({ input }) => {
    const stars = sql<number>`coalesce(max(${reposTable.stars}), 0)::int`;
    return db
      .select({ url: reposTable.url, stars })
      .from(skillsTable)
      .innerJoin(reposTable, eq(skillsTable.repoId, reposTable.id))
      .where(
        and(
          eq(skillsTable.canonicalSkillId, input.id),
          ne(skillsTable.id, input.id),
          // A repository that removed its copy no longer publishes the skill.
          isListedSkill,
          input.repoUrl ? ne(reposTable.url, input.repoUrl) : undefined
        )
      )
      .groupBy(reposTable.url)
      .orderBy(desc(stars), reposTable.url);
  });

const authorSummary = os.input(authorInput).handler(async ({ input }) => {
  const normalizedAuthor = input.author.trim().toLowerCase();
  const authorMatch = buildAuthorMatch(normalizedAuthor);

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(skillsTable)
    .where(authorMatch);

  const [sample] = await db
    .select({
      authorName: skillsTable.authorName,
      authorUrl: skillsTable.authorUrl,
      authorAvatarUrl: skillsTable.authorAvatarUrl,
    })
    .from(skillsTable)
    .where(authorMatch)
    .limit(1);

  const totalCount = Number(count ?? 0);
  const displayName =
    getAuthorDisplayName({
      name: sample?.authorName ?? input.author,
      url: sample?.authorUrl ?? undefined,
    }) ?? input.author;

  console.info("[author-summary] count", totalCount);

  return {
    totalCount,
    displayName,
    authorUrl: sample?.authorUrl ?? null,
    authorAvatarUrl: sample?.authorAvatarUrl ?? null,
  };
});

const authorSkills = os
  .input(authorPaginationInput)
  .handler(async ({ input }) => {
    const normalizedAuthor = input.author.trim().toLowerCase();
    const authorMatch = buildAuthorMatch(normalizedAuthor);
    const offset = (input.page - 1) * input.pageSize;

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
      .limit(input.pageSize)
      .offset(offset);

    return { items, page: input.page, pageSize: input.pageSize };
  });

const tagSummary = os.input(tagInput).handler(async ({ input }) => {
  const normalizedTag = input.tag.trim();
  const tagMatch = buildTagMatch(normalizedTag);

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(skillsTable)
    .where(tagMatch);

  return {
    totalCount: Number(count ?? 0),
    tag: normalizedTag,
  };
});

const tagSkills = os.input(tagPaginationInput).handler(async ({ input }) => {
  const normalizedTag = input.tag.trim();
  const tagMatch = buildTagMatch(normalizedTag);
  const offset = (input.page - 1) * input.pageSize;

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
    .orderBy(desc(skillsTable.updatedAt))
    .limit(input.pageSize)
    .offset(offset);

  return { items, page: input.page, pageSize: input.pageSize };
});

const categorySummary = os.input(categoryInput).handler(async ({ input }) => {
  const normalizedCategory = input.category.trim();
  const categoryMatch = buildCategoryMatch(normalizedCategory);

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(skillsTable)
    .where(categoryMatch);

  return {
    totalCount: Number(count ?? 0),
    category: normalizedCategory,
  };
});

const categorySkills = os
  .input(categoryPaginationInput)
  .handler(async ({ input }) => {
    const normalizedCategory = input.category.trim();
    const categoryMatch = buildCategoryMatch(normalizedCategory);
    const offset = (input.page - 1) * input.pageSize;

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
      .where(categoryMatch)
      .orderBy(desc(skillsTable.updatedAt))
      .limit(input.pageSize)
      .offset(offset);

    return { items, page: input.page, pageSize: input.pageSize };
  });

const submitRepoHandler = os
  .input(
    z.object({
      url: z.string().min(1),
    })
  )
  .handler(async ({ input, context }) => {
    const headers = (context as { headers?: Headers })?.headers;
    const token =
      headers?.get("x-github-token") ?? env.GITHUB_TOKEN ?? undefined;
    return submitRepo(input.url, token);
  });

const skillTree = os
  .input(z.object({ id: z.string() }))
  .handler(async ({ input, context }) => {
    const params = parseSkillId(input.id);
    if (!params) {
      throw new Error("Invalid skill id.");
    }

    const headers = (context as { headers?: Headers })?.headers;
    const token =
      headers?.get("x-github-token") ?? env.GITHUB_TOKEN ?? undefined;

    const { owner, repo, skillDir } = params;
    const repoId = `${owner}/${repo}`;
    const [repoRow] = await db
      .select({
        skillsPath: reposTable.skillsPath,
        bodyPath: skillsTable.bodyPath,
        goneAt: skillsTable.goneAt,
      })
      .from(reposTable)
      .leftJoin(skillsTable, eq(skillsTable.id, `${repoId}/${skillDir}`))
      .where(eq(reposTable.id, repoId))
      .limit(1);
    // The site's GitHub token is spent only on repositories it lists.
    if (!repoRow) {
      throw new Error("Repository is not listed.");
    }
    // Nor on a skill known to be gone from its repository: the request would
    // fail, and for a deleted repository it would fail anew each time.
    if (repoRow.goneAt) {
      throw new Error("Skill was removed from its repository.");
    }
    const basePath = resolveSkillsPath(repoRow.skillsPath);
    const configuredPrefix = joinSkillsPath(basePath, skillDir);
    try {
      const { entries, prefix } = await fetchSkillFolder({
        owner,
        repo,
        basePath,
        skillDir,
        bodyPath: repoRow.bodyPath,
        token,
      });
      const root = buildFileTree(entries, prefix);
      if (!root.children?.length) {
        throw new Error("Skill folder not found.");
      }
      return { root };
    } catch (error) {
      console.error("skills.tree failed", {
        id: input.id,
        owner,
        repo,
        prefix: configuredPrefix,
        error,
      });
      throw error;
    }
  });

const skillFile = os
  .input(z.object({ id: z.string(), path: z.string() }))
  .handler(async ({ input, context }) => {
    const params = parseSkillId(input.id);
    if (!params) {
      throw new Error("Invalid skill id.");
    }

    const decodedPath = decodeURIComponent(input.path);
    const { owner, repo, skillDir } = params;
    const repoId = `${owner}/${repo}`;
    const [repoRow] = await db
      .select({
        skillsPath: reposTable.skillsPath,
        bodyPath: skillsTable.bodyPath,
      })
      .from(reposTable)
      .leftJoin(skillsTable, eq(skillsTable.id, `${repoId}/${skillDir}`))
      .where(eq(reposTable.id, repoId))
      .limit(1);
    if (!repoRow) {
      throw new Error("Repository is not listed.");
    }
    const basePath = resolveSkillsPath(repoRow.skillsPath);
    const configuredPrefix = joinSkillsPath(basePath, skillDir);
    const configuredPrefixWithSlash = configuredPrefix
      ? `${configuredPrefix}/`
      : "";

    const headers = (context as { headers?: Headers })?.headers;
    const token =
      headers?.get("x-github-token") ?? env.GITHUB_TOKEN ?? undefined;

    let resolvedPrefix = configuredPrefix;
    if (
      configuredPrefixWithSlash &&
      !decodedPath.startsWith(configuredPrefixWithSlash)
    ) {
      ({ prefix: resolvedPrefix } = await fetchSkillFolder({
        owner,
        repo,
        basePath,
        skillDir,
        bodyPath: repoRow.bodyPath,
        token,
      }));
    }
    const resolvedPrefixWithSlash = resolvedPrefix ? `${resolvedPrefix}/` : "";
    if (
      !resolvedPrefixWithSlash ||
      !decodedPath.startsWith(resolvedPrefixWithSlash)
    ) {
      throw new Error("Path must be inside the skill folder.");
    }

    const MAX_PREVIEW_BYTES = 512 * 1024;
    const TEXT_EXTENSIONS = new Set([
      "md",
      "mdx",
      "txt",
      "json",
      "yaml",
      "yml",
      "toml",
      "js",
      "jsx",
      "ts",
      "tsx",
      "css",
      "html",
      "csv",
      "env",
      "py",
      "go",
      "rs",
      "sh",
      "bash",
      "zsh",
    ]);

    try {
      const response = await fetchFileContent(owner, repo, decodedPath, token);
      if (response.type !== "file") {
        throw new Error("Path is not a file.");
      }

      if (response.size > MAX_PREVIEW_BYTES) {
        return {
          kind: "too_large",
          path: decodedPath,
          size: response.size,
          maxBytes: MAX_PREVIEW_BYTES,
        };
      }

      const name = decodedPath.split("/").pop() ?? decodedPath;
      const extension = name.includes(".")
        ? (name.split(".").pop()?.toLowerCase() ?? "")
        : "";
      const isText = !extension || TEXT_EXTENSIONS.has(extension);

      if (!isText || !response.content || response.encoding !== "base64") {
        return {
          kind: "binary",
          path: decodedPath,
          size: response.size,
        };
      }

      const decoded = Buffer.from(response.content, "base64").toString("utf-8");
      return {
        kind: "text",
        path: decodedPath,
        size: response.size,
        content: decoded,
      };
    } catch (error) {
      console.error("skills.file failed", {
        id: input.id,
        owner,
        repo,
        path: decodedPath,
        error,
      });
      throw error;
    }
  });

export const router = {
  skills: {
    list: listSkills,
    listIndexable: listIndexableSkills,
    search: searchSkills,
    find: findSkill,
    related: relatedSkills,
    copyRepos: skillCopyRepos,
    tree: skillTree,
    file: skillFile,
  },
  authors: {
    summary: authorSummary,
    skills: authorSkills,
  },
  tags: {
    summary: tagSummary,
    skills: tagSkills,
  },
  categories: {
    summary: categorySummary,
    skills: categorySkills,
  },
  repos: {
    submit: submitRepoHandler,
  },
};
