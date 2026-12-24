// Reads SKILL.md files from GitHub and stores them, for the scripts that fill the
// directory. The file list comes from a git clone without file contents and the
// files from raw.githubusercontent.com: neither spends the GitHub API quota,
// which the site needs for its own syncs.

import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

import { eq } from "drizzle-orm";

import { db } from "@/db";
import { skillsTable } from "@/db/schema";
import type { RepoTreeEntry } from "@/lib/github-files";
import {
  findSkillFileBySlug,
  resolveSkillFilePath,
  resolveSkillsPath,
  slugifySkillName,
} from "@/lib/skill-path";
import { hashBody } from "@/lib/hash-body";
import { stripFrontmatter } from "@/lib/skill-selection";
import { parseFrontmatter } from "@/lib/skills-parser";

const CLONE_TIMEOUT_MS = 120_000;
const FETCH_TIMEOUT_MS = 30_000;
const MAX_ATTEMPTS = 3;
const MAX_CONSECUTIVE_429 = 6;
const MAX_BACKOFF_MS = 300_000;

const exec = promisify(execFile);
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

type StoredSkill = {
  id: string;
  repoId: string;
  name: string;
  skillsPath: string;
};
// Every file of a repository.
export type Tree = RepoTreeEntry[] | "repo-gone" | "clone-failed";
export type Outcome =
  | "fetched"
  | "repo-gone"
  | "path-unresolved"
  | "http-404"
  | "name-mismatch"
  | "transient";

export class RateLimitedError extends Error {}

export const stats = { requests: 0, rateLimited: 0, retried: 0 };
const rateLimit = { consecutive: 0, pausedUntil: 0 };

export async function forEachConcurrent<T>(
  items: T[],
  limit: number,
  handle: (item: T) => Promise<void>
) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: limit }, async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) {
        await handle(item);
      }
    })
  );
}

export async function cloneTree(repoKey: string): Promise<Tree> {
  const dir = await mkdtemp(join(tmpdir(), "agent-skills-clone-"));
  const git = (args: string[]) =>
    exec("git", ["-c", "credential.helper=", ...args], {
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
      timeout: CLONE_TIMEOUT_MS,
      maxBuffer: 512 * 1024 * 1024,
    });
  try {
    await git([
      "clone",
      "-q",
      "--depth=1",
      "--filter=blob:none",
      "--no-checkout",
      `https://github.com/${repoKey}.git`,
      dir,
    ]);
    const { stdout } = await git(["-C", dir, "ls-tree", "-r", "-z", "HEAD"]);
    return stdout
      .split("\0")
      .filter(Boolean)
      .map((line) => line.match(/^100\d{3} blob (\w+)\t([\s\S]+)$/))
      .filter((match) => match !== null)
      .map(([, sha, path]) => ({ path, type: "blob" as const, sha }));
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    return /not found|could not read Username/i.test(message)
      ? "repo-gone"
      : "clone-failed";
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

// What fetchSkillBody looks a skill up in.
export function skillFilesOf(files: RepoTreeEntry[]) {
  return files.filter(
    ({ path }) => path === "SKILL.md" || path.endsWith("/SKILL.md")
  );
}

async function backOff(response: Response) {
  stats.rateLimited += 1;
  rateLimit.consecutive += 1;
  if (rateLimit.consecutive >= MAX_CONSECUTIVE_429) {
    throw new RateLimitedError("Too many consecutive 429 responses.");
  }
  const retryAfter = Number(response.headers.get("retry-after")) * 1000;
  const exponential = 5000 * 2 ** rateLimit.consecutive;
  const delay = Math.min(retryAfter || exponential, MAX_BACKOFF_MS);
  rateLimit.pausedUntil = Math.max(rateLimit.pausedUntil, Date.now() + delay);
  console.warn(`429 from raw.githubusercontent.com, pausing ${delay}ms`);
}

// Returns the file, null for a definite 404, or undefined when it should be
// retried on a later run.
export async function fetchRawFile(repoId: string, path: string) {
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  const url = `https://raw.githubusercontent.com/${repoId}/HEAD/${encodedPath}`;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; ) {
    const wait = rateLimit.pausedUntil - Date.now();
    if (wait > 0) {
      await sleep(wait);
      continue;
    }

    stats.requests += 1;
    try {
      const response = await fetch(url, {
        headers: { "User-Agent": "agent-skills" },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (response.status === 429) {
        await backOff(response);
        continue;
      }
      rateLimit.consecutive = 0;
      if (response.ok) {
        return (await response.text()).replaceAll("\0", "");
      }
      if (response.status === 404) {
        return null;
      }
    } catch (error) {
      if (error instanceof RateLimitedError) {
        throw error;
      }
    }

    stats.retried += 1;
    await sleep(1000 * 2 ** attempt);
    attempt += 1;
  }
  return undefined;
}

export async function fetchSkillBody(
  row: StoredSkill,
  // Only the SKILL.md files of the repository.
  tree: Tree,
  { dryRun }: { dryRun: boolean }
): Promise<{ outcome: Outcome; path?: string; contents?: string }> {
  const markFetched = async (values: {
    body?: string;
    bodyPath?: string;
    bodyHash?: string;
  }) => {
    if (dryRun) {
      return;
    }
    await db
      .update(skillsTable)
      .set({ ...values, bodyFetchedAt: new Date() })
      .where(eq(skillsTable.id, row.id));
  };

  if (tree === "clone-failed") {
    return { outcome: "transient" };
  }
  if (tree === "repo-gone") {
    await markFetched({});
    return { outcome: "repo-gone" };
  }

  const path =
    resolveSkillFilePath({
      entries: tree,
      basePath: resolveSkillsPath(row.skillsPath),
      skillName: row.name,
    }) ?? findSkillFileBySlug(tree, row.name);
  if (!path) {
    await markFetched({});
    return { outcome: "path-unresolved" };
  }

  const contents = await fetchRawFile(row.repoId, path);
  if (contents === undefined) {
    return { outcome: "transient", path };
  }
  if (contents === null) {
    await markFetched({});
    return { outcome: "http-404", path };
  }

  const fileName = parseFrontmatter(contents).name;
  if (slugifySkillName(fileName ?? "") !== slugifySkillName(row.name)) {
    await markFetched({});
    return { outcome: "name-mismatch", path };
  }

  await markFetched({
    body: contents,
    bodyPath: path,
    bodyHash: hashBody(stripFrontmatter(contents)),
  });
  return { outcome: "fetched", path, contents };
}
