// Fetches SKILL.md for candidate skills from raw.githubusercontent.com and
// writes the selection. Rerun to resume: rows with bodyFetchedAt are skipped, and
// the selection is only written once every candidate has an outcome.
//
//   pnpm skills:fetch                       fetch everything, then select
//   pnpm skills:fetch --dry-run --limit 50  fetch an even sample, write nothing
//   pnpm skills:fetch --retry-missing       also retry rows that found no body
//
// Skills in lib/proven-skills.json are always fetched and retried. One without a
// body stops being proven, so its group keeps its ordinary primary.
//
// Repo file lists come from a blobless git clone (anonymous, cached in the OS
// temp dir): skill ids hold the frontmatter name, not the path, and the GitHub
// API is off limits here.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { eq, isNotNull, sql } from "drizzle-orm";

import { db } from "@/db";
import { reposTable, skillsTable } from "@/db/schema";
import { hashBody } from "@/lib/hash-body";
import provenSkills from "@/lib/proven-skills.json";
import {
  cloneTree,
  fetchSkillBody,
  forEachConcurrent,
  RateLimitedError,
  skillFilesOf,
  stats,
  type Outcome,
  type Tree,
} from "@/lib/skill-bodies";
import {
  countWords,
  currentNameIds,
  rankCandidates,
  selectIndexable,
  stripFrontmatter,
  withRepositoryCounts,
  type SkillBody,
  type SkillRow,
} from "@/lib/skill-selection";

const FETCH_CONCURRENCY = 5;
const CLONE_CONCURRENCY = 4;
const MAX_TRANSIENT_RATE = 0.2;
const MIN_ATTEMPTS_FOR_RATE = 100;
const TREE_CACHE_DIR = join(tmpdir(), "agent-skills-trees");

type Candidate = SkillRow & { skillsPath: string };

function parseArgs(argv: string[]) {
  const limitIndex = argv.indexOf("--limit");
  return {
    dryRun: argv.includes("--dry-run"),
    retryMissing: argv.includes("--retry-missing"),
    limit: limitIndex === -1 ? null : Number(argv[limitIndex + 1]),
  };
}

function everyNth<T>(items: T[], count: number) {
  const step = Math.max(1, Math.floor(items.length / count));
  return items.filter((_, index) => index % step === 0).slice(0, count);
}

async function loadTree(repoKey: string): Promise<Tree> {
  const cachePath = join(TREE_CACHE_DIR, `${repoKey.replace("/", "__")}.json`);
  const cached = await readFile(cachePath, "utf8").catch(() => null);
  if (cached) {
    return JSON.parse(cached) as Tree;
  }
  const files = await cloneTree(repoKey);
  const tree = Array.isArray(files) ? skillFilesOf(files) : files;
  if (tree !== "clone-failed") {
    await writeFile(cachePath, JSON.stringify(tree));
  }
  return tree;
}

async function loadTrees(candidates: Candidate[]) {
  await mkdir(TREE_CACHE_DIR, { recursive: true });
  const repoKeys = [
    ...new Set(candidates.map((row) => row.repoId.toLowerCase())),
  ];
  const trees = new Map<string, Tree>();
  await forEachConcurrent(repoKeys, CLONE_CONCURRENCY, async (repoKey) => {
    trees.set(repoKey, await loadTree(repoKey));
  });
  return trees;
}

async function writeSelection(
  selected: string[],
  canonical: Map<string, string>
) {
  const selectedJson = JSON.stringify(selected);
  const canonicalJson = JSON.stringify(Object.fromEntries(canonical));

  await db.transaction(async (tx) => {
    await tx.execute(sql`
      update skills set "indexable" = false
      where "indexable"
        and id not in (select jsonb_array_elements_text(${selectedJson}::jsonb))
    `);
    await tx.execute(sql`
      update skills set "indexable" = true
      where not "indexable"
        and id in (select jsonb_array_elements_text(${selectedJson}::jsonb))
    `);
    await tx.execute(sql`
      update skills set "canonicalSkillId" = null
      where "canonicalSkillId" is not null
        and id not in (select key from jsonb_each_text(${canonicalJson}::jsonb))
    `);
    await tx.execute(sql`
      update skills s set "canonicalSkillId" = copy.value
      from jsonb_each_text(${canonicalJson}::jsonb) copy
      where s.id = copy.key
        and s."canonicalSkillId" is distinct from copy.value
    `);
  });
}

async function loadBodies() {
  const rows = await db
    .select({ id: skillsTable.id, body: skillsTable.body })
    .from(skillsTable)
    .where(isNotNull(skillsTable.bodyHash));

  return new Map<string, SkillBody>(
    rows.map(({ id, body }) => {
      const text = stripFrontmatter(body ?? "");
      return [id, { hash: hashBody(text), words: countWords(text) }];
    })
  );
}

async function main() {
  const { dryRun, retryMissing, limit } = parseArgs(process.argv.slice(2));

  const rows = withRepositoryCounts(
    await db
      .select({
        id: skillsTable.id,
        repoId: skillsTable.repoId,
        name: skillsTable.name,
        description: skillsTable.description,
        createdAt: skillsTable.createdAt,
        stars: reposTable.stars,
        forks: reposTable.forks,
        repoUrl: reposTable.url,
        indexable: skillsTable.indexable,
        githubCreatedAt: reposTable.githubCreatedAt,
        goneAt: skillsTable.goneAt,
        skillsPath: reposTable.skillsPath,
        bodyHash: skillsTable.bodyHash,
        bodyFetchedAt: skillsTable.bodyFetchedAt,
      })
      .from(skillsTable)
      .innerJoin(reposTable, eq(reposTable.id, skillsTable.repoId))
  );

  const byId = new Map(rows.map((row) => [row.id, row]));
  const proven = currentNameIds(
    provenSkills.filter((id) => byId.has(id)),
    rows
  );
  const provenIds = new Set(proven);
  const candidates = [
    ...new Set([
      ...proven,
      ...rankCandidates(rows, proven).candidates.map(({ id }) => id),
      ...rankCandidates(rows).candidates.map(({ id }) => id),
    ]),
  ];
  const pending = candidates
    .map((id) => byId.get(id)!)
    .filter(
      (row) =>
        !row.bodyFetchedAt ||
        ((retryMissing || provenIds.has(row.id)) && row.bodyHash === null)
    );
  const batch = limit ? everyNth(pending, limit) : pending;

  console.log({
    skills: rows.length,
    proven: `${proven.length}/${provenSkills.length}`,
    candidates: candidates.length,
    pending: pending.length,
    batch: batch.length,
    dryRun,
  });

  const trees = await loadTrees(batch);
  const treeStates = [...trees.values()];
  console.log({
    repos: trees.size,
    repoGone: treeStates.filter((tree) => tree === "repo-gone").length,
    cloneFailed: treeStates.filter((tree) => tree === "clone-failed").length,
  });

  const outcomes = new Map<Outcome, string[]>();
  const samples: Array<Record<string, unknown>> = [];
  let aborted: string | null = null;
  let done = 0;

  await forEachConcurrent(batch, FETCH_CONCURRENCY, async (row) => {
    if (aborted) {
      return;
    }
    try {
      const result = await fetchSkillBody(
        row,
        trees.get(row.repoId.toLowerCase())!,
        { dryRun }
      );
      outcomes.set(result.outcome, [
        ...(outcomes.get(result.outcome) ?? []),
        row.id,
      ]);
      if (dryRun) {
        const text = stripFrontmatter(result.contents ?? "");
        samples.push({
          id: row.id,
          outcome: result.outcome,
          path: result.path,
          words: countWords(text),
        });
      }
    } catch (error) {
      if (error instanceof RateLimitedError) {
        aborted = error.message;
        return;
      }
      throw error;
    }

    done += 1;
    if (done % 250 === 0) {
      console.log({ done, ...stats });
    }
    const transient = outcomes.get("transient")?.length ?? 0;
    if (
      done >= MIN_ATTEMPTS_FOR_RATE &&
      transient / done > MAX_TRANSIENT_RATE
    ) {
      aborted = `Transient failure rate too high: ${transient}/${done}.`;
    }
  });

  if (dryRun) {
    console.table(samples);
  }
  console.log({
    done,
    ...stats,
    outcomes: Object.fromEntries(
      [...outcomes].map(([outcome, ids]) => [outcome, ids.length])
    ),
  });
  console.log(
    "proven outcomes",
    Object.fromEntries(
      [...outcomes].map(([outcome, ids]) => [
        outcome,
        ids.filter((id) => provenIds.has(id)).length,
      ])
    )
  );
  for (const outcome of [
    "path-unresolved",
    "http-404",
    "name-mismatch",
  ] as const) {
    console.log(outcome, (outcomes.get(outcome) ?? []).slice(0, 15));
  }

  if (aborted) {
    console.error(`Stopped: ${aborted} Rerun to resume.`);
    process.exitCode = 1;
    return;
  }

  if (dryRun || limit) {
    return;
  }

  const unresolved = outcomes.get("transient")?.length ?? 0;
  if (unresolved > 0) {
    console.error(
      `${unresolved} candidates left to retry; selection not written.`
    );
    process.exitCode = 1;
    return;
  }

  const bodies = await loadBodies();
  const retrievable = proven.filter((id) => (bodies.get(id)?.words ?? 0) > 0);
  const ranked = rankCandidates(rows, retrievable);
  const { selected, dropped, canonical } = selectIndexable(
    ranked.candidates,
    ranked.primaryOf,
    bodies,
    retrievable
  );
  await writeSelection(selected, canonical);
  console.log({
    selected: selected.length,
    dropped: Object.fromEntries(
      Object.entries(dropped).map(([reason, ids]) => [reason, ids.length])
    ),
    canonical: canonical.size,
    provenRetrievable: retrievable.length,
    provenCopies: retrievable.filter((id) => canonical.has(id)).length,
  });
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : "Unknown failure");
    process.exitCode = 1;
  })
  .finally(() => db.$client.end());
