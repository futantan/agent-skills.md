// Rewrites `visited` in lib/sitemap-skills.json: the indexable skills with
// MIN_VISITS or more past visits, most visited first. A visit is a visitor
// with a source in Plausible, or a click on Google in the weeks before
// Plausible has data. The file holds ids only: the repository is public.
// `trending` is kept by hand and passes through unchanged.
//
//   npx tsx --env-file=.env scripts/visited-skills.ts            write the file
//   npx tsx --env-file=.env scripts/visited-skills.ts --dry-run  count only
//
// Needs PLAUSIBLE_API_KEY, NEXT_PUBLIC_PLAUSIBLE_DOMAIN (the address of the
// script the site loads from the Plausible server) and
// GSC_SERVICE_ACCOUNT_JSON. Search Console keeps 16 months: from May 2027 it
// returns less and less of the click window, and a skill known only by those
// clicks would drop out.

import { execFile } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { promisify } from "node:util";

import { eq } from "drizzle-orm";

import { db } from "@/db";
import { reposTable, skillsTable } from "@/db/schema";
import { currentRepoId, repoIdOfSkill } from "@/lib/skill-seo";

const FILE = "lib/sitemap-skills.json";
const MIN_VISITS = 8;
const PLAUSIBLE_FROM = "2026-03-01";
// The weeks before Plausible has data.
const CLICKS = { startDate: "2026-01-01", endDate: "2026-02-13" };
// A referrer whose visitors all leave at once.
const SPAM_SOURCE = "aocr.org";
// Since July 2026 nearly every visit Plausible files under Google on
// GNU/Linux leaves at once, on a page Google has not indexed: a crawler that
// sends Google as its referrer. Before that such visits were readers.
const CRAWLER_VISITS = "visit:source==Google;visit:os==GNU/Linux";
const CRAWLER_FROM = "2026-07-01";
const PLAUSIBLE_PAGE = 1000;
const GSC_PAGE = 25_000;

const exec = promisify(execFile);

type Visits = { path: string; visits: number };

async function visitorsByPage(
  visitFilter: string,
  from = PLAUSIBLE_FROM
): Promise<Visits[]> {
  const plausible = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN;
  if (!plausible) {
    throw new Error("NEXT_PUBLIC_PLAUSIBLE_DOMAIN is not set.");
  }
  const rows: Visits[] = [];
  for (let page = 1; ; page++) {
    const query = new URLSearchParams({
      site_id: "agent-skills.md",
      period: "custom",
      date: `${from},${new Date().toISOString().slice(0, 10)}`,
      property: "event:page",
      metrics: "visitors",
      limit: String(PLAUSIBLE_PAGE),
      page: String(page),
      filters: `event:page==/skills/**;${visitFilter}`,
    });
    const response = await fetch(
      new URL(`/api/v1/stats/breakdown?${query}`, plausible),
      {
        headers: { Authorization: `Bearer ${process.env.PLAUSIBLE_API_KEY}` },
      }
    );
    if (!response.ok) {
      throw new Error(`Plausible answered ${response.status}.`);
    }
    const { results } = (await response.json()) as {
      results: { page: string; visitors: number }[];
    };
    rows.push(
      ...results.map(({ page: path, visitors }) => ({ path, visits: visitors }))
    );
    if (results.length < PLAUSIBLE_PAGE) {
      return rows;
    }
  }
}

// This Plausible takes one source per filter, so the visits that are not
// readers are subtracted.
async function sourcedVisitors() {
  const [all, ...others] = await Promise.all([
    visitorsByPage("visit:source!=Direct / None"),
    visitorsByPage(`visit:source==${SPAM_SOURCE}`),
    visitorsByPage(CRAWLER_VISITS, CRAWLER_FROM),
  ]);
  const notReaders = new Map<string, number>();
  for (const { path, visits } of others.flat()) {
    notReaders.set(path, (notReaders.get(path) ?? 0) + visits);
  }
  return all.map(({ path, visits }) => ({
    path,
    visits: Math.max(0, visits - (notReaders.get(path) ?? 0)),
  }));
}

async function googleClicks(): Promise<Visits[]> {
  const rows: Visits[] = [];
  for (let startRow = 0; ; startRow += GSC_PAGE) {
    const body = {
      ...CLICKS,
      dimensions: ["page"],
      rowLimit: GSC_PAGE,
      startRow,
    };
    const { stdout } = await exec(
      "node",
      [
        "scripts/gsc.mjs",
        "query",
        "sc-domain:agent-skills.md",
        JSON.stringify(body),
      ],
      { maxBuffer: 1 << 28 }
    );
    const page: { keys: string[]; clicks: number }[] =
      JSON.parse(stdout).rows ?? [];
    rows.push(
      ...page.map(({ keys, clicks }) => ({
        path: new URL(keys[0]).pathname,
        visits: clicks,
      }))
    );
    if (page.length < GSC_PAGE) {
      return rows;
    }
  }
}

function skillIdOf(path: string) {
  try {
    return path.startsWith("/skills/")
      ? decodeURIComponent(path.slice("/skills/".length)).replace(/\/$/, "")
      : null;
  } catch {
    return null;
  }
}

async function main() {
  const [visitors, clicks, skills, repos] = await Promise.all([
    sourcedVisitors(),
    googleClicks(),
    db
      .select({ id: skillsTable.id })
      .from(skillsTable)
      .where(eq(skillsTable.indexable, true)),
    db.select({ id: reposTable.id, url: reposTable.url }).from(reposTable),
  ]);
  if (visitors.length === 0 || clicks.length === 0) {
    throw new Error("Plausible or Search Console returned no pages.");
  }

  // No two indexable ids differ in letter case alone.
  const indexable = new Map(skills.map(({ id }) => [id.toLowerCase(), id]));
  const repoUrls = new Map(repos.map(({ id, url }) => [id.toLowerCase(), url]));
  // The indexable id an address leads to today: itself in any letter case, or
  // the same skill under the name its repository has now.
  const currentId = (id: string) => {
    const repoId = repoIdOfSkill(id);
    const url = repoId && repoUrls.get(repoId.toLowerCase());
    return (
      indexable.get(id.toLowerCase()) ??
      (repoId && url
        ? indexable.get(
            (currentRepoId(url) + id.slice(repoId.length)).toLowerCase()
          )
        : undefined)
    );
  };

  const totals = new Map<string, number>();
  for (const { path, visits } of [...visitors, ...clicks]) {
    const requested = skillIdOf(path);
    const id = requested && currentId(requested);
    if (id) {
      totals.set(id, (totals.get(id) ?? 0) + visits);
    }
  }
  const visited = [...totals]
    .filter(([, visits]) => visits >= MIN_VISITS)
    .sort(([a, x], [b, y]) => y - x || (a < b ? -1 : 1))
    .map(([id]) => id);

  const before = JSON.parse(await readFile(FILE, "utf8")) as {
    visited: string[];
    trending: string[];
  };
  const known = new Set(before.visited);
  const kept = visited.filter((id) => known.has(id)).length;
  console.log(
    `${visited.length} skills: ${visited.length - kept} new, ${known.size - kept} gone.`
  );
  if (!process.argv.includes("--dry-run")) {
    await writeFile(
      FILE,
      `${JSON.stringify({ visited, trending: before.trending }, null, 2)}\n`
    );
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error instanceof Error ? error.message : "Unknown failure");
    process.exit(1);
  });
