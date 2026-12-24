import { db } from "@/db";
import { reposTable } from "@/db/schema";
import { env } from "@/env";
import { fetchRepoStars, starBatch } from "@/lib/repo-stars";
import { submitRepo } from "@/lib/repos";
import { asc, eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RepoSelection = {
  id: string;
  owner: string;
  name: string;
  skillsPath: string;
  lastParsedAt: Date | null;
  createdAt: Date;
};

// Picks the repo that has waited longest and moves it to the back of the queue
// before the sync starts. A repo that fails, or outlasts the schedule interval,
// is then not picked again by the next run, so lastParsedAt records the last
// attempt.
async function claimRepoForSync(): Promise<RepoSelection | null> {
  return db.transaction(async (tx) => {
    const [repo] = await tx
      .select({
        id: reposTable.id,
        owner: reposTable.owner,
        name: reposTable.name,
        skillsPath: reposTable.skillsPath,
        lastParsedAt: reposTable.lastParsedAt,
        createdAt: reposTable.createdAt,
      })
      .from(reposTable)
      .orderBy(
        asc(sql`coalesce(${reposTable.lastParsedAt}, ${reposTable.createdAt})`)
      )
      .limit(1)
      .for("update", { skipLocked: true });

    if (!repo) {
      return null;
    }

    await tx
      .update(reposTable)
      .set({ lastParsedAt: new Date() })
      .where(eq(reposTable.id, repo.id));

    return repo;
  });
}

function buildRepoInput(repo: RepoSelection) {
  const base = `${repo.owner}/${repo.name}`;
  return repo.skillsPath ? `${base}/${repo.skillsPath}` : base;
}

// A full sync reaches a repository once in months, while lists, search and the
// choice of indexable pages all rank by stars. So each call also reads the
// stars of a batch. Written per address, because ids that share one are the
// same repository; updatedAt stays the time of the last full sync.
async function refreshStars(token: string) {
  const rows = await db
    .selectDistinct({ url: reposTable.url })
    .from(reposTable)
    .orderBy(reposTable.url);
  const urls = starBatch(
    rows.map(({ url }) => url),
    Date.now()
  );
  const fresh = await fetchRepoStars(urls, token);
  const { rowCount } = await db.execute(sql`
    update ${reposTable} as r
    set stars = v.stars, forks = v.forks
    from json_to_recordset(${JSON.stringify(fresh)}::json)
      as v(url text, stars int, forks int)
    where r.url = v.url
      and (r.stars, r.forks) is distinct from (v.stars, v.forks)`);
  return { asked: urls.length, found: fresh.length, changed: rowCount };
}

export async function GET() {
  // The sync below goes on without it.
  const stars = env.GITHUB_TOKEN
    ? await refreshStars(env.GITHUB_TOKEN).catch((error) => {
        console.error("star refresh failed", error);
        return null;
      })
    : null;
  const repo = await claimRepoForSync();
  if (!repo) {
    return NextResponse.json(
      { ok: false, error: "No repositories available to sync.", stars },
      { status: 404 }
    );
  }

  try {
    const repoInput = buildRepoInput(repo);
    const result = await submitRepo(repoInput, env.GITHUB_TOKEN);
    return NextResponse.json({
      ok: true,
      stars,
      strategy: "oldest",
      selectedRepo: `${repo.owner}/${repo.name}`,
      lastParsedAt: repo.lastParsedAt,
      ...result,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Sync failed.";
    const status = message.includes("Invalid GitHub repository URL")
      ? 400
      : 502;
    return NextResponse.json({ ok: false, error: message, stars }, { status });
  }
}
