import { db } from "@/db";
import { reposTable, skillsTable } from "@/db/schema";
import {
  BADGE_LABEL,
  buildBadgeSvg,
  pickBadgeRepo,
  skillCountLabel,
} from "@/lib/badge";
import { repoPageId } from "@/lib/browse-queries";
import { isListedSkill } from "@/lib/listed-skill";
import { and, eq, inArray, or, sql } from "drizzle-orm";
import { unstable_cache } from "next/cache";

const REVALIDATE_SECONDS = 3600;

// GitHub's image proxy keeps a badge for as long as max-age says.
const BADGE_CACHE_CONTROL = `public, max-age=${REVALIDATE_SECONDS}, s-maxage=${REVALIDATE_SECONDS}, stale-while-revalidate=86400`;
// A repository submitted after its author added the badge shows up sooner.
const MISSING_CACHE_CONTROL = "public, max-age=300, s-maxage=300";

// The repository a badge address stands for, with every id it is stored under
// and the skills each holds. A README may spell the repository as GitHub does,
// while the stored id is in another letter case or is the name the repository
// had before a rename.
const fetchBadgeRepo = unstable_cache(
  async (requestedId: string) => {
    const lowerId = requestedId.toLowerCase();
    const sameRepository = db
      .select({ url: sql`lower(${reposTable.url})` })
      .from(reposTable)
      .where(
        or(
          eq(sql`lower(${reposTable.id})`, lowerId),
          eq(sql`lower(${reposTable.url})`, `https://github.com/${lowerId}`)
        )
      );
    const repos = await db
      .select({ id: reposTable.id, url: reposTable.url })
      .from(reposTable)
      .where(inArray(sql`lower(${reposTable.url})`, sameRepository));
    if (repos.length === 0) {
      return null;
    }
    const counts = await db
      .select({
        repoId: skillsTable.repoId,
        skillCount: sql<number>`count(*)::int`,
      })
      .from(skillsTable)
      .where(
        and(
          inArray(
            skillsTable.repoId,
            repos.map(({ id }) => id)
          ),
          isListedSkill
        )
      )
      .groupBy(skillsTable.repoId);
    const countOf = new Map(
      counts.map(({ repoId, skillCount }) => [repoId, skillCount])
    );
    const rows = repos.map((row) => ({
      ...row,
      skillCount: countOf.get(row.id) ?? 0,
    }));

    const repo = pickBadgeRepo(requestedId, rows);
    return repo ? { repo, rows } : null;
  },
  ["badge:repo:rows:listed"],
  { revalidate: REVALIDATE_SECONDS }
);

// The repository page redirects to the id repoPageId gives, so the badge
// counts that one. Asked here, outside the cached read: a cached read made
// inside another one never comes from the cache.
async function fetchBadge(requestedId: string) {
  const found = await fetchBadgeRepo(requestedId);
  if (!found) {
    return null;
  }
  const pageId = await repoPageId(found.repo);
  const page = found.rows.find(
    (row) => row.id === pageId && row.skillCount > 0
  );
  return page ?? found.repo;
}

function notListed() {
  return new Response("This repository is not listed on agent-skills.md.\n", {
    status: 404,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": MISSING_CACHE_CONTROL,
    },
  });
}

function decode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ owner: string; repo: string }> }
) {
  const { owner, repo } = await params;
  const requestedId = decode(`${owner}/${repo}`);
  // Longer than any stored id.
  if (!requestedId || requestedId.length > 255) {
    return notListed();
  }

  const badge = await fetchBadge(requestedId);
  if (!badge) {
    return notListed();
  }

  const message = skillCountLabel(badge.skillCount);
  return new Response(
    buildBadgeSvg({
      label: BADGE_LABEL,
      message,
      title: `${badge.id}: ${message} on ${BADGE_LABEL}`,
    }),
    {
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": BADGE_CACHE_CONTROL,
      },
    }
  );
}
