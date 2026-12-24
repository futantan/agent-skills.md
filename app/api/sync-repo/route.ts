import { db } from "@/db";
import { reposTable } from "@/db/schema";
import { env } from "@/env";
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

export async function GET() {
  const repo = await claimRepoForSync();
  if (!repo) {
    return NextResponse.json(
      { ok: false, error: "No repositories available to sync." },
      { status: 404 }
    );
  }

  try {
    const repoInput = buildRepoInput(repo);
    const result = await submitRepo(repoInput, env.GITHUB_TOKEN);
    return NextResponse.json({
      ok: true,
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
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}
