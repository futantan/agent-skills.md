import {
  type RepositoryRow,
  summarizeRepositories,
} from "@/app/reports/state-of-agent-skills/stats";
import { db } from "@/db";
import { repoPageId } from "@/lib/browse-queries";
import { currentRepoId, repoPath } from "@/lib/skill-seo";
import { sql } from "drizzle-orm";
import { unstable_cache } from "next/cache";

const REPORT_REVALIDATE_SECONDS = 86400;

export const MOST_COPIED_SHOWN = 15;
export const TAGS_SHOWN = 12;
// Skills in repositories with this many stars have their SKILL.md fetched
// first: MIN_REPO_STARS of the selection.
export const STARRED = 1000;

// One row per GitHub repository that holds a skill. A renamed repository is
// stored under every name it had, and some under two letter cases, all with
// one url: `kept` is the id holding the most skills, as the repository list
// keeps it. Stars are the highest count any of its ids has, and the license
// is the one read most recently.
const REPOSITORIES = `
  per_id as (
    select r.id, r.url, lower(r.url) as u, r.stars, r.license,
      r."lastParsedAt" as parsed, count(*)::int as n
    from skills s
    join repos r on r.id = s."repoId"
    group by r.id
  ),
  kept as (
    select distinct on (u) id, url, u, n,
      max(stars) over (partition by u) as stars,
      first_value(license) over (
        partition by u order by (license is null), parsed desc nulls last
      ) as license
    from per_id
    order by u, n desc, (id = replace(url, 'https://github.com/', '')) desc, id
  )`;

// Copies of a skill carry the same name and the same description. The stored
// SKILL.md cannot tell them apart: it is stored for a tenth of the skills.
const SAME_SKILL = `lower(s.name), md5(btrim(s.description))`;

const LINKED_FIRST = `
  s.indexable desc,
  (lower(k.id) = lower(replace(k.url, 'https://github.com/', ''))) desc,
  k.stars desc, s.id`;

async function rowsOf<Row>(query: string) {
  const result = await db.execute(sql.raw(query));
  return result.rows as Row[];
}

const fetchRepositories = () =>
  rowsOf<RepositoryRow>(`
    with ${REPOSITORIES}
    select id, url, n as "skillCount", stars, license from kept`);

const fetchTotals = async () => {
  const [row] = await rowsOf<{
    records: number;
    repoIds: number;
    distinctSkills: number;
    sharedSkills: number;
    sharedCopies: number;
    tagged: number;
    categorized: number;
  }>(`
    with ${REPOSITORIES},
    groups as (
      select count(distinct k.u)::int as repos, count(*)::int as n,
        (count(*) filter (where cardinality(s.tags) > 0))::int as tagged,
        (count(*) filter (
          where lower(btrim(coalesce(s.category, ''))) not in ('', 'uncategorized')
        ))::int as categorized
      from skills s
      join kept k on k.id = s."repoId"
      group by ${SAME_SKILL}
    )
    select
      (select count(*)::int from skills) as "records",
      (select count(*)::int from per_id) as "repoIds",
      count(*)::int as "distinctSkills",
      (count(*) filter (where repos > 1))::int as "sharedSkills",
      coalesce(sum(n) filter (where repos > 1), 0)::int as "sharedCopies",
      coalesce(sum(tagged), 0)::int as "tagged",
      coalesce(sum(categorized), 0)::int as "categorized"
    from groups`);
  return row;
};

// The copy a name links to: the one this directory indexes, or failing that
// the one in the most starred repository stored under its current name. A
// copy under an old name has a page that redirects.
const fetchMostCopied = () =>
  rowsOf<{ id: string; name: string; description: string; repos: number }>(`
    with ${REPOSITORIES}
    select
      (array_agg(s.id order by ${LINKED_FIRST}))[1] as id,
      (array_agg(s.name order by ${LINKED_FIRST}))[1] as name,
      min(btrim(s.description)) as description,
      count(distinct k.u)::int as repos
    from skills s
    join kept k on k.id = s."repoId"
    group by ${SAME_SKILL}
    order by repos desc, name
    limit ${MOST_COPIED_SHOWN}`);

// Words are what spaces, tabs and line breaks separate in the file after its
// frontmatter, much as the selection of indexable skills counts them. A file
// stored for several skills counts once. Each mention of body reads the whole
// compressed file again, so it is named once; replace() and the C collation,
// because translate() and matching every word take several times as long.
const fetchWords = async () => {
  const [row] = await rowsOf<{
    storedBodies: number;
    storedInStarred: number;
    files: number;
    p10: number;
    p25: number;
    p50: number;
    p75: number;
    p90: number;
    p99: number;
    max: number;
    under200: number;
    from200: number;
    from500: number;
    from1000: number;
    from2000: number;
    from5000: number;
  }>(`
    with files as materialized (
      select distinct on ("bodyHash") body
      from skills
      where "bodyHash" is not null
      order by "bodyHash", id
    ),
    counted as materialized (
      select cardinality(array_remove(string_to_array(
        replace(replace(replace(
          regexp_replace(body, '^---.*?\\n---', ''),
          E'\\n', ' '), E'\\r', ' '), E'\\t', ' ') collate "C",
        ' '), ''))::int as words
      from files
    )
    select
      (select count(*)::int from skills where "bodyHash" is not null) as "storedBodies",
      (
        select count(*)::int from skills s join repos r on r.id = s."repoId"
        where s."bodyHash" is not null and r.stars >= ${STARRED}
      ) as "storedInStarred",
      count(*)::int as "files",
      percentile_disc(0.1) within group (order by words) as "p10",
      percentile_disc(0.25) within group (order by words) as "p25",
      percentile_disc(0.5) within group (order by words) as "p50",
      percentile_disc(0.75) within group (order by words) as "p75",
      percentile_disc(0.9) within group (order by words) as "p90",
      percentile_disc(0.99) within group (order by words) as "p99",
      max(words) as "max",
      (count(*) filter (where words < 200))::int as "under200",
      (count(*) filter (where words >= 200 and words < 500))::int as "from200",
      (count(*) filter (where words >= 500 and words < 1000))::int as "from500",
      (count(*) filter (where words >= 1000 and words < 2000))::int as "from1000",
      (count(*) filter (where words >= 2000 and words < 5000))::int as "from2000",
      (count(*) filter (where words >= 5000))::int as "from5000"
    from counted`);
  return row;
};

const fetchTags = () =>
  rowsOf<{ tag: string; skills: number; repos: number }>(`
    with ${REPOSITORIES}
    select mode() within group (order by btrim(t)) as tag,
      count(*)::int as skills, count(distinct k.u)::int as repos
    from skills s
    join kept k on k.id = s."repoId"
    cross join unnest(s.tags) as t
    where cardinality(s.tags) > 0 and btrim(t) <> ''
    group by lower(btrim(t))
    order by repos desc, skills desc, tag
    limit ${TAGS_SHOWN}`);

// By the month a skill's row was created: when this directory first saw it.
const fetchMonths = () =>
  rowsOf<{ month: string; skills: number }>(`
    with ${REPOSITORIES}
    select to_char(date_trunc('month', s."createdAt" at time zone 'UTC'), 'YYYY-MM') as month,
      count(*)::int as skills
    from skills s
    join kept k on k.id = s."repoId"
    group by 1
    order by 1`);

async function linked({ id, url, skillCount, stars }: RepositoryRow) {
  return {
    // The name GitHub uses today, and the page that name redirects to.
    name: currentRepoId(url),
    path: repoPath(await repoPageId({ id, url })),
    skillCount,
    stars,
  };
}

const fetchReport = unstable_cache(
  async () => {
    const [repositoryRows, totals, mostCopied, words, tags, months] =
      await Promise.all([
        fetchRepositories(),
        fetchTotals(),
        fetchMostCopied(),
        fetchWords(),
        fetchTags(),
        fetchMonths(),
      ]);
    return {
      computedAt: new Date().toISOString(),
      ...totals,
      ...summarizeRepositories(repositoryRows),
      mostCopied,
      words,
      tags,
      months,
    };
  },
  ["reports:state-of-agent-skills:repository-rows"],
  { revalidate: REPORT_REVALIDATE_SECONDS }
);

// The repositories get their page links here, outside the cached report: a
// cached read made inside another one, as repoPageId makes, never comes from
// the cache.
export async function fetchStateOfAgentSkills() {
  const { largest, mostStarred, ...report } = await fetchReport();
  return {
    ...report,
    largest: await Promise.all(largest.map(linked)),
    mostStarred: await Promise.all(mostStarred.map(linked)),
  };
}

export type StateOfAgentSkills = Awaited<
  ReturnType<typeof fetchStateOfAgentSkills>
>;
