// Finds new skill repositories on GitHub and, once someone has looked at them,
// lists them.
//
//   pnpm radar                               read only: a table of the repositories
//                                            created in the last 30 days that are not
//                                            listed as new yet
//   pnpm radar --add owner/repo ... --dry-run  what adding them would change
//   pnpm radar --add owner/repo ...            add them
//       --keep <file>   ids, one per line, whose pages never lose their place
//                       (default: .amp/in/radar-keep.txt)
//
// Read a repository's README and a SKILL.md before adding it: stars can be
// bought, and some of what the search finds is bait for a download.
//
// The site has a fixed number of indexable skill pages. Each page added here
// takes the place of the lowest-ranked one that never had a reader.

import { mkdir, readFile, writeFile } from "node:fs/promises";

import { eq, inArray, or, sql } from "drizzle-orm";

import { db } from "@/db";
import { reposTable, skillsTable } from "@/db/schema";
import { env } from "@/env";
import { hashBody } from "@/lib/hash-body";
import provenSkills from "@/lib/proven-skills.json";
import { submitRepo } from "@/lib/repos";
import {
  cloneTree,
  fetchRawFile,
  fetchSkillBody,
  forEachConcurrent,
  skillFilesOf,
} from "@/lib/skill-bodies";
import {
  countWords,
  currentNameIds,
  isNewRepository,
  MAX_INDEXABLE,
  MAX_PER_REPO,
  MIN_BODY_WORDS,
  NEW_REPO_DAYS,
  rankCandidates,
  selectIndexable,
  stripFrontmatter,
  withRepositoryCounts,
  type SkillBody,
  type SkillRow,
} from "@/lib/skill-selection";
import { fetchSkillsFromRepo } from "@/lib/skills-parser";

const OUTPUT_DIR = ".amp/in";
const DEFAULT_KEEP_FILE = `${OUTPUT_DIR}/radar-keep.txt`;

const SEARCH_DAYS = 30;
const MIN_STARS = 100;
const SEARCHES = [
  "topic:agent-skills",
  "topic:claude-skills",
  "topic:claude-code-skills",
  "topic:codex-skills",
  "skill in:name,description",
];

// Most repositories have a fork for every 5 to 20 stars. Of those with fewer
// than one for 40, nearly all were bait or bought when this was written.
const MIN_FORKS_PER_STAR = 0.025;
const YOUNG_OWNER_DAYS = 30;
const PROGRAM = /\.(exe|msi|dmg|pkg|apk)$/i;
// Names many repositories share by right.
const GENERIC_NAME = /^((my|agent|ai|claude|claude-code|codex)-)?skills?$/;

const CLONE_CONCURRENCY = 5;
const FETCH_CONCURRENCY = 5;
const GRAPHQL_BATCH = 20;

const DAY_MS = 86_400_000;
const daysSince = (date: string | Date) =>
  (Date.now() - new Date(date).getTime()) / DAY_MS;
const timestamp = () => new Date().toISOString().replace(/[:.]/g, "-");

async function github<T>(path: string, body?: object): Promise<T> {
  const response = await fetch(`https://api.github.com${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      "User-Agent": "agent-skills",
    },
    body: body && JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(`GitHub ${response.status} for ${path}`);
  }
  return (await response.json()) as T;
}

type SearchItem = {
  full_name: string;
  description: string | null;
  stargazers_count: number;
  forks_count: number;
  created_at: string;
};

async function searchNewRepositories() {
  const since = new Date(Date.now() - SEARCH_DAYS * DAY_MS)
    .toISOString()
    .slice(0, 10);
  const found = new Map<string, SearchItem>();
  for (const search of SEARCHES) {
    const query = encodeURIComponent(
      `${search} created:>=${since} stars:>=${MIN_STARS}`
    );
    // GitHub returns at most 1,000 results: ten pages.
    for (let page = 1; page <= 10; page += 1) {
      const { items } = await github<{ items: SearchItem[] }>(
        `/search/repositories?q=${query}&sort=stars&per_page=100&page=${page}`
      );
      items.forEach((item) => found.set(item.full_name, item));
      if (items.length < 100) {
        break;
      }
    }
  }
  return [...found.values()];
}

type RepoFacts = {
  nameWithOwner: string;
  url: string;
  createdAt: string;
  stargazerCount: number;
  forkCount: number;
  owner: { createdAt?: string };
  releases: { nodes: { releaseAssets: { nodes: { name: string }[] } }[] };
};

const REPO_FACTS = `
  nameWithOwner url createdAt stargazerCount forkCount
  owner { ... on User { createdAt } ... on Organization { createdAt } }
  releases(first: 3, orderBy: { field: CREATED_AT, direction: DESC }) {
    nodes { releaseAssets(first: 20) { nodes { name } } }
  }`;

// By the name asked for. GraphQL answers for many repositories in one request
// and has a quota of its own.
async function fetchRepoFacts(names: string[]) {
  const facts = new Map<string, RepoFacts>();
  for (let start = 0; start < names.length; start += GRAPHQL_BATCH) {
    const batch = names.slice(start, start + GRAPHQL_BATCH);
    const fields = batch.map((fullName, index) => {
      const [owner, name] = fullName.split("/");
      return `r${index}: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) { ${REPO_FACTS} }`;
    });
    const { data } = await github<{
      data: Record<string, RepoFacts | null> | null;
    }>("/graphql", { query: `{ ${fields.join("\n")} }` });
    batch.forEach((fullName, index) => {
      const repo = data?.[`r${index}`];
      if (repo) {
        facts.set(fullName, repo);
      }
    });
  }
  return facts;
}

// What should make the person who reviews the list look twice.
function warningsFor(repo: {
  stars: number;
  forks: number;
  ownerCreatedAt?: string;
  assets: string[];
  skillFiles: number | null;
  sameName?: { id: string; stars: number };
}) {
  const ownerAge = repo.ownerCreatedAt
    ? Math.floor(daysSince(repo.ownerCreatedAt))
    : null;
  const program = repo.assets.find((name) => PROGRAM.test(name));
  return [
    repo.skillFiles === null && "could not be cloned",
    repo.skillFiles === 0 && "no SKILL.md",
    repo.forks < repo.stars * MIN_FORKS_PER_STAR &&
      `${repo.forks} forks for ${repo.stars} stars`,
    ownerAge !== null &&
      ownerAge < YOUNG_OWNER_DAYS &&
      `owner account is ${ownerAge} days old`,
    program && `release holds a program (${program})`,
    repo.sameName &&
      `same name as ${repo.sameName.id} (${repo.sameName.stars} stars)`,
  ].filter((warning) => typeof warning === "string");
}

async function list() {
  const stored = await db
    .select({
      id: reposTable.id,
      name: reposTable.name,
      url: reposTable.url,
      stars: reposTable.stars,
      githubCreatedAt: reposTable.githubCreatedAt,
    })
    .from(reposTable);
  const listed = new Set(
    stored
      .filter(({ githubCreatedAt }) => githubCreatedAt)
      .map(({ url }) => url.toLowerCase())
  );
  const mostStarredByName = new Map<string, { id: string; stars: number }>();
  for (const { id, name, stars } of stored) {
    const key = name.toLowerCase();
    if (stars > (mostStarredByName.get(key)?.stars ?? 0)) {
      mostStarredByName.set(key, { id, stars });
    }
  }

  const repos = (await searchNewRepositories()).filter(
    ({ full_name }) =>
      !listed.has(`https://github.com/${full_name}`.toLowerCase())
  );
  const facts = await fetchRepoFacts(repos.map(({ full_name }) => full_name));
  console.log(`${repos.length} repositories found, reading their file lists`);

  const rows: Array<{
    repo: string;
    stars: number;
    forks: number;
    ageDays: number;
    starsPerDay: number;
    skillFiles: number | null;
    description: string;
    warnings: string[];
  }> = [];
  await forEachConcurrent(repos, CLONE_CONCURRENCY, async (item) => {
    const repoFacts = facts.get(item.full_name);
    const tree = await cloneTree(item.full_name);
    const skillFiles = Array.isArray(tree) ? skillFilesOf(tree).length : null;
    const name = item.full_name.split("/")[1].toLowerCase();
    const sameName = GENERIC_NAME.test(name)
      ? undefined
      : mostStarredByName.get(name);
    const age = daysSince(item.created_at);
    rows.push({
      repo: item.full_name,
      stars: item.stargazers_count,
      forks: item.forks_count,
      ageDays: Math.round(age),
      // A repository of a few hours counts as one of a day.
      starsPerDay: Math.round(item.stargazers_count / Math.max(1, age)),
      skillFiles,
      description: item.description ?? "",
      warnings: warningsFor({
        stars: item.stargazers_count,
        forks: item.forks_count,
        ownerCreatedAt: repoFacts?.owner.createdAt,
        assets: (repoFacts?.releases.nodes ?? []).flatMap(({ releaseAssets }) =>
          releaseAssets.nodes.map((asset) => asset.name)
        ),
        skillFiles,
        sameName:
          sameName &&
          sameName.id.toLowerCase() !== item.full_name.toLowerCase() &&
          sameName.stars > item.stargazers_count
            ? sameName
            : undefined,
      }),
    });
  });
  rows.sort((left, right) => right.starsPerDay - left.starsPerDay);

  console.table(
    rows.map(({ description, warnings, ...row }) => ({
      ...row,
      description: Array.from(description).slice(0, 60).join(""),
      warnings: warnings.join("; "),
    }))
  );
  await mkdir(OUTPUT_DIR, { recursive: true });
  const file = `${OUTPUT_DIR}/radar-${timestamp()}.json`;
  await writeFile(file, JSON.stringify(rows, null, 1));
  console.log(
    `${rows.length} repositories, ${rows.filter(({ warnings }) => warnings.length === 0).length} without a warning. Full list: ${file}`
  );
}

type Row = SkillRow & {
  skillsPath: string;
  canonicalSkillId: string | null;
};
type ImportedSkill = Pick<
  Row,
  | "id"
  | "repoId"
  | "name"
  | "description"
  | "createdAt"
  | "indexable"
  | "canonicalSkillId"
  | "goneAt"
  | "skillsPath"
>;
type NewRepo = {
  id: string;
  url: string;
  createdAt: Date;
  stars: number;
  forks: number;
};

// submitRepo ends by expiring the site's cached files of the repository, which
// only works inside the web server. By then its transaction is committed.
async function importRepo(id: string) {
  try {
    await submitRepo(id, env.GITHUB_TOKEN);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (!message.includes("static generation store missing")) {
      throw error;
    }
  }
}

const skillColumns = {
  id: skillsTable.id,
  repoId: skillsTable.repoId,
  name: skillsTable.name,
  description: skillsTable.description,
  createdAt: skillsTable.createdAt,
  indexable: skillsTable.indexable,
  canonicalSkillId: skillsTable.canonicalSkillId,
  goneAt: skillsTable.goneAt,
};

const lowerName = sql<string>`lower(${skillsTable.name})`;

// The skills of a repository that is not stored yet, as the importer reads
// them.
async function previewSkills(repo: NewRepo): Promise<ImportedSkill[]> {
  const { skills, skillsPath } = await fetchSkillsFromRepo(repo.id, {
    token: env.GITHUB_TOKEN,
    skillsPath: "",
  });
  const byId = new Map(skills.toReversed().map((skill) => [skill.id, skill]));
  return [...byId.values()].map(({ id, name, description }) => ({
    id,
    repoId: repo.id,
    name,
    description,
    createdAt: new Date(),
    indexable: false,
    canonicalSkillId: null,
    goneAt: null,
    skillsPath,
  }));
}

// The order in which a repository presents its skills: the one named like the
// repository first, then as the README mentions them.
async function presentationOrder(repo: NewRepo, rows: Row[]) {
  const readme = (await fetchRawFile(repo.id, "README.md"))?.toLowerCase();
  const repoName = repo.id.split("/")[1].toLowerCase();
  const place = ({ name }: Row) => {
    const key = name.toLowerCase();
    if (key === repoName) {
      return -1;
    }
    const mention = readme?.indexOf(key) ?? -1;
    return mention === -1 ? Infinity : mention;
  };
  return rows
    .map((row) => ({ id: row.id, place: place(row) }))
    .sort((left, right) =>
      left.place === right.place ? 0 : left.place - right.place
    )
    .map(({ id }) => id);
}

async function add(
  names: string[],
  { dryRun, keepFile }: { dryRun: boolean; keepFile: string }
) {
  const keep = new Set(
    [...provenSkills, ...(await readFile(keepFile, "utf8")).split("\n")]
      .map((id) => id.trim().toLowerCase())
      .filter(Boolean)
  );

  const facts = await fetchRepoFacts(names);
  // A stored repository keeps its id, also when that is in another letter case.
  const storedIdOf = new Map(
    (await db.select({ id: reposTable.id }).from(reposTable)).map(({ id }) => [
      id.toLowerCase(),
      id,
    ])
  );
  const repos: NewRepo[] = names.map((name) => {
    const repo = facts.get(name);
    if (!repo) {
      throw new Error(`${name} was not found on GitHub.`);
    }
    if (daysSince(repo.createdAt) > NEW_REPO_DAYS) {
      throw new Error(`${name} is older than ${NEW_REPO_DAYS} days.`);
    }
    return {
      id:
        storedIdOf.get(repo.nameWithOwner.toLowerCase()) ?? repo.nameWithOwner,
      url: repo.url,
      createdAt: new Date(repo.createdAt),
      stars: repo.stargazerCount,
      forks: repo.forkCount,
    };
  });
  const repoIds = repos.map(({ id }) => id);

  const backupFile = `${OUTPUT_DIR}/radar-backup-${timestamp()}.json`;
  const [reposBefore, skillsBefore] = await Promise.all([
    db.select().from(reposTable).where(inArray(reposTable.id, repoIds)),
    db.select().from(skillsTable).where(inArray(skillsTable.repoId, repoIds)),
  ]);
  if (!dryRun) {
    await mkdir(OUTPUT_DIR, { recursive: true });
    await writeFile(
      backupFile,
      JSON.stringify({ repoIds, reposBefore, skillsBefore }, null, 1)
    );
    console.log(`Backup of what the import may change: ${backupFile}`);
  }

  // 1. The repositories, their skills and the text of each SKILL.md.
  const previews: ImportedSkill[] = [];
  const bodies = new Map<string, SkillBody>();
  for (const repo of repos) {
    if (!dryRun) {
      await importRepo(repo.id);
    }
    const skills: ImportedSkill[] = dryRun
      ? await previewSkills(repo)
      : await db
          .select({ ...skillColumns, skillsPath: reposTable.skillsPath })
          .from(skillsTable)
          .innerJoin(reposTable, eq(reposTable.id, skillsTable.repoId))
          .where(eq(skillsTable.repoId, repo.id));
    if (dryRun) {
      previews.push(...skills);
    }
    const tree = await cloneTree(repo.id);
    const files = Array.isArray(tree) ? skillFilesOf(tree) : tree;
    const outcomes: Record<string, number> = {};
    await forEachConcurrent(skills, FETCH_CONCURRENCY, async (skill) => {
      const { outcome, contents } = await fetchSkillBody(skill, files, {
        dryRun,
      });
      outcomes[outcome] = (outcomes[outcome] ?? 0) + 1;
      if (contents !== undefined && outcome === "fetched") {
        const text = stripFrontmatter(contents);
        bodies.set(skill.id, { hash: hashBody(text), words: countWords(text) });
      }
    });
    console.log(repo.id, { skills: skills.length, bodies: outcomes });
  }

  // 2. The rows the choice depends on: the new skills, whatever shares a name
  // with them, and every indexable skill. Reading all skills takes minutes.
  const allRepos = withRepositoryCounts([
    ...(
      await db
        .select({
          id: reposTable.id,
          repoUrl: reposTable.url,
          stars: reposTable.stars,
          forks: reposTable.forks,
          skillsPath: reposTable.skillsPath,
          githubCreatedAt: reposTable.githubCreatedAt,
        })
        .from(reposTable)
    ).filter(({ id }) => !repoIds.includes(id)),
    ...repos.map(({ id, url, stars, forks, createdAt }) => ({
      id,
      repoUrl: url,
      stars,
      forks,
      skillsPath: "",
      githubCreatedAt: createdAt,
    })),
  ]);
  const repoOf = new Map(allRepos.map((repo) => [repo.id, repo]));
  const repoIdsByUrl = new Map<string, string[]>();
  for (const { id, repoUrl } of allRepos) {
    repoIdsByUrl.set(repoUrl, [...(repoIdsByUrl.get(repoUrl) ?? []), id]);
  }
  const newNames = [
    ...new Set(
      (dryRun
        ? previews
        : await db
            .select({ name: skillsTable.name })
            .from(skillsTable)
            .where(inArray(skillsTable.repoId, repoIds))
      ).map(({ name }) => name.toLowerCase())
    ),
  ];
  const storedRows = await db
    .select(skillColumns)
    .from(skillsTable)
    .where(
      or(
        sql`${skillsTable.indexable}`,
        inArray(skillsTable.repoId, repoIds),
        newNames.length > 0 ? inArray(lowerName, newNames) : undefined
      )
    );
  const storedIds = new Set(storedRows.map(({ id }) => id));
  const rows: Row[] = [
    ...storedRows,
    ...previews.filter(({ id }) => !storedIds.has(id)),
  ].flatMap((row) => {
    const repo = repoOf.get(row.repoId);
    return repo ? [{ ...row, ...repo, id: row.id }] : [];
  });
  const byId = new Map(rows.map((row) => [row.id, row]));
  const isMine = ({ repoId }: { repoId: string }) => repoIds.includes(repoId);

  // 3. The pages to add: the rules of the full selection, over each
  // repository's skills in the order it presents them.
  const presented = new Map<string, number>();
  for (const repo of repos) {
    const mine = rows.filter(
      ({ id, repoId }) =>
        repoId === repo.id && (bodies.get(id)?.words ?? 0) >= MIN_BODY_WORDS
    );
    (await presentationOrder(repo, mine)).forEach((id, index) =>
      presented.set(id, index)
    );
  }
  const proven = currentNameIds(
    provenSkills.filter((id) => byId.has(id)),
    rows
  );
  const { candidates, primaryOf } = rankCandidates(
    // Marked so that the limit per repository cuts the last ones presented.
    rows.map((row) =>
      (presented.get(row.id) ?? Infinity) < MAX_PER_REPO
        ? { ...row, indexable: true }
        : row
    ),
    proven
  );
  // A skill that was elsewhere before its repository existed is a copy, even
  // when the new repository has more stars.
  const isCopied = (row: Row) =>
    rows.some(
      (other) =>
        primaryOf.get(other.id) === row.id &&
        other.repoUrl !== row.repoUrl &&
        other.createdAt < row.githubCreatedAt!
    );
  const hashes = [...bodies.values()].map(({ hash }) => hash);
  const hashesElsewhere = new Set(
    (hashes.length > 0
      ? await db
          .select({ repoId: skillsTable.repoId, hash: skillsTable.bodyHash })
          .from(skillsTable)
          .where(inArray(skillsTable.bodyHash, hashes))
      : []
    )
      .filter(
        ({ repoId }) =>
          !repos.some(({ url }) => url === repoOf.get(repoId)?.repoUrl)
      )
      .map(({ hash }) => hash)
  );
  const eligible = candidates
    .map(({ id }) => byId.get(id)!)
    .filter(
      (row) =>
        isMine(row) &&
        !isCopied(row) &&
        !hashesElsewhere.has(bodies.get(row.id)?.hash ?? null)
    )
    .sort(
      (left, right) =>
        Number(right.indexable) - Number(left.indexable) ||
        (presented.get(left.id) ?? presented.size) -
          (presented.get(right.id) ?? presented.size)
    );
  const { selected, canonical } = selectIndexable(
    eligible,
    primaryOf,
    bodies,
    proven
  );
  const toIndex = selected.filter((id) => !byId.get(id)!.indexable);

  // 4. As many places as that, from the lowest-ranked pages nobody has read
  // under any name their repository had. An indexable page the ranking leaves
  // out was made indexable by hand, so it stays.
  const isKept = (row: Row) =>
    (repoIdsByUrl.get(row.repoUrl) ?? []).some((repoId) =>
      keep.has((repoId + row.id.slice(row.repoId.length)).toLowerCase())
    );
  const rankOf = new Map(candidates.map(({ id }, index) => [id, index]));
  const indexableRows = rows.filter(({ indexable }) => indexable);
  const toFree = indexableRows
    .filter(
      (row) =>
        rankOf.has(row.id) &&
        !isMine(row) &&
        !isNewRepository(row) &&
        !isKept(row)
    )
    .sort((left, right) => rankOf.get(right.id)! - rankOf.get(left.id)!)
    .slice(0, toIndex.length)
    .map(({ id }) => id);
  if (toFree.length < toIndex.length) {
    throw new Error("Not enough pages without readers to replace.");
  }

  // 5. Copies follow: an indexable skill names no primary, the copies of an
  // added one name it, and a freed one names its primary if it is a copy.
  const indexableAfter = new Set(
    [...indexableRows.map(({ id }) => id), ...toIndex].filter(
      (id) => !toFree.includes(id)
    )
  );
  const planned = rows.map((row) => {
    const { id, indexable, canonicalSkillId } = row;
    const primary = primaryOf.get(id);
    const touched =
      canonical.has(id) || toIndex.includes(id) || toFree.includes(id);
    return {
      id,
      before: { indexable, canonicalSkillId },
      after: {
        indexable: indexableAfter.has(id),
        canonicalSkillId: !touched
          ? canonicalSkillId
          : !indexableAfter.has(id) && primary && indexableAfter.has(primary)
            ? primary
            : null,
      },
    };
  });
  const changes = planned.filter(
    ({ before, after }) =>
      before.indexable !== after.indexable ||
      before.canonicalSkillId !== after.canonicalSkillId
  );

  const describe = (id: string) => {
    const row = byId.get(id)!;
    return { id, stars: row.stars, words: bodies.get(id)?.words };
  };
  console.log(`Pages to add: ${toIndex.length}`);
  console.table(toIndex.map(describe));
  console.log(`Pages that lose their place: ${toFree.length}`);
  console.table(toFree.map((id) => ({ id, stars: byId.get(id)!.stars })));
  console.log(
    `Copies pointed at another primary: ${changes.filter(({ before, after }) => before.indexable === after.indexable).length}`
  );
  console.log(
    `Indexable pages: ${indexableRows.length} before, ${indexableAfter.size} after. Of those, naming a primary: ${planned.filter(({ after }) => after.indexable && after.canonicalSkillId).length}`
  );
  for (const { id } of repos) {
    if (!selected.some((skillId) => byId.get(skillId)!.repoId === id)) {
      console.warn(`${id} gets no indexable page: no skill passes the rules.`);
    }
  }

  if (dryRun) {
    console.log("Dry run: nothing written.");
    return;
  }

  await writeFile(
    backupFile,
    JSON.stringify({ repoIds, reposBefore, skillsBefore, changes }, null, 1)
  );
  await db.transaction(async (tx) => {
    const count = async () => {
      const [row] = await tx
        .select({
          indexable: sql<number>`(count(*) filter (where ${skillsTable.indexable}))::int`,
          both: sql<number>`(count(*) filter (where ${skillsTable.indexable} and ${skillsTable.canonicalSkillId} is not null))::int`,
        })
        .from(skillsTable);
      return row;
    };
    const before = await count();
    for (const { id, createdAt } of repos) {
      await tx
        .update(reposTable)
        .set({ githubCreatedAt: createdAt })
        .where(eq(reposTable.id, id));
    }
    await tx.execute(sql`
      update skills s
      set "indexable" = change.indexable,
        "canonicalSkillId" = change."canonicalSkillId"
      from jsonb_to_recordset(${JSON.stringify(
        changes.map(({ id, after }) => ({ id, ...after }))
      )}::jsonb) as change(id text, indexable boolean, "canonicalSkillId" text)
      where s.id = change.id
    `);
    const after = await count();
    if (
      after.indexable !== before.indexable ||
      after.indexable > MAX_INDEXABLE ||
      after.both > 0
    ) {
      // Throwing rolls the transaction back.
      throw new Error(
        `Selection not written: ${JSON.stringify({ before, after })}`
      );
    }
    console.log("Written.", { before, after });
  });
  console.log(`Old values of every changed row: ${backupFile}`);
}

async function main() {
  if (!env.GITHUB_TOKEN) {
    throw new Error("GITHUB_TOKEN is not set.");
  }
  const args = process.argv.slice(2);
  if (!args.includes("--add")) {
    return list();
  }
  // A mistyped --dry-run must not write.
  const unknown = args.find(
    (arg) =>
      arg.startsWith("--") && !["--add", "--dry-run", "--keep"].includes(arg)
  );
  if (unknown) {
    throw new Error(`Unknown option ${unknown}.`);
  }
  const keepIndex = args.indexOf("--keep");
  const keepFile = keepIndex === -1 ? DEFAULT_KEEP_FILE : args[keepIndex + 1];
  const names = args.filter(
    (arg, index) =>
      !arg.startsWith("--") && (keepIndex === -1 || index !== keepIndex + 1)
  );
  if (
    names.length === 0 ||
    names.some((name) => !/^[^/]+\/[^/]+$/.test(name))
  ) {
    throw new Error("Name each repository as owner/repo.");
  }
  return add(names, { dryRun: args.includes("--dry-run"), keepFile });
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => db.$client.end());
