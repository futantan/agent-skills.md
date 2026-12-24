import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  version: 1,
  committed: false,
  failTransaction: false,
  cache: new Map<string, { body: unknown; tags: string[] }>(),
  invalidations: [] as Array<{ tag: string; expire: number | undefined }>,
}));

vi.mock("@/db", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({ limit: async () => [{ id: "Acme/Widget" }] }),
      }),
    }),
    transaction: async (callback: (tx: unknown) => Promise<void>) => {
      const tx = {
        insert: () => ({
          values: () => ({ onConflictDoUpdate: async () => {} }),
        }),
        select: () => ({ from: () => ({ where: async () => [] }) }),
        delete: () => ({ where: async () => {} }),
      };
      await callback(tx);
      if (state.failTransaction) throw new Error("database failed");
      state.committed = true;
    },
  },
}));

vi.mock("next/cache", () => ({
  revalidateTag: (tag: string, options: { expire?: number }) => {
    if (!state.committed) throw new Error("invalidated before commit");
    state.invalidations.push({ tag, expire: options.expire });
    for (const [url, entry] of state.cache) {
      if (entry.tags.includes(tag)) state.cache.delete(url);
    }
  },
}));

import {
  fetchBlobContent,
  fetchFileContent,
  fetchRepoTree,
} from "./github-files";
import { submitRepo } from "./repos";

const skill = "---\nname: celery\ndescription: Example skill\n---\n";
const encoded = (content: string) => ({
  type: "file",
  content: Buffer.from(content).toString("base64"),
  encoding: "base64",
  size: Buffer.byteLength(content),
});

function fakeGitHub(url: string) {
  if (url.endsWith("/git/trees/HEAD?recursive=1")) {
    return {
      truncated: false,
      tree: [
        { path: "skills/celery/SKILL.md", type: "blob", sha: "skill" },
        {
          path: "skills/celery/references/guide.md",
          type: "blob",
          sha: `guide-${state.version}`,
        },
        ...(state.version > 1
          ? [{ path: "skills/celery/LICENSE", type: "blob", sha: "license" }]
          : []),
      ],
    };
  }
  if (url.endsWith("/contents/skills/celery"))
    return [{ type: "file", name: "SKILL.md" }];
  if (url.endsWith("/contents/skills/celery/SKILL.md")) return encoded(skill);
  if (url.endsWith("/contents/skills/celery/references/guide.md"))
    return encoded(`guide v${state.version}`);
  if (url.endsWith("/git/blobs/immutable")) return encoded("unchanged blob");
  if (/\/repos\/[^/]+\/[^/]+$/.test(url)) return { default_branch: "main" };
  throw new Error(`Unexpected GitHub request: ${url}`);
}

describe("repository refresh and file cache", () => {
  beforeEach(() => {
    state.version = 1;
    state.committed = false;
    state.failTransaction = false;
    state.cache.clear();
    state.invalidations.length = 0;
    vi.stubGlobal(
      "fetch",
      async (
        input: string | URL,
        init?: RequestInit & { next?: { revalidate?: number; tags?: string[] } }
      ) => {
        const url = String(input);
        const cached = state.cache.get(url);
        if (cached) return Response.json(cached.body);
        const body = fakeGitHub(url);
        if (init?.next?.revalidate)
          state.cache.set(url, { body, tags: init.next.tags ?? [] });
        return Response.json(body);
      }
    );
  });

  afterEach(() => vi.unstubAllGlobals());

  it("refreshes the changed resource and added file after reimport without invalidating another repo", async () => {
    const oldTree = await fetchRepoTree("Acme", "Widget");
    const oldPreview = await fetchFileContent(
      "Acme",
      "Widget",
      "skills/celery/references/guide.md"
    );
    const otherTree = await fetchRepoTree("Other", "Repo");
    await fetchBlobContent("Acme", "Widget", "immutable");

    state.version = 2; // SKILL.md itself is unchanged; one reference and the folder changed.
    expect(await fetchRepoTree("Acme", "Widget")).toEqual(oldTree);
    expect(
      await fetchFileContent(
        "Acme",
        "Widget",
        "skills/celery/references/guide.md"
      )
    ).toEqual(oldPreview);

    await submitRepo("Acme/Widget/skills/celery");

    expect(state.invalidations).toEqual([
      { tag: "github-repo-files:acme/widget", expire: 0 },
    ]);
    expect(
      (await fetchRepoTree("Acme", "Widget")).map((entry) => entry.path)
    ).toContain("skills/celery/LICENSE");
    expect(
      await fetchFileContent(
        "Acme",
        "Widget",
        "skills/celery/references/guide.md"
      )
    ).toEqual(encoded("guide v2"));
    expect(await fetchRepoTree("Other", "Repo")).toEqual(otherTree);
    expect(
      state.cache.has(
        "https://api.github.com/repos/Acme/Widget/git/blobs/immutable"
      )
    ).toBe(true);
  });

  it("does not invalidate the cached files if the database transaction fails", async () => {
    // A repository no other test has read: the tree cache outlives a test.
    const oldTree = await fetchRepoTree("Acme", "Gadget");
    state.version = 2;
    state.failTransaction = true;

    await expect(submitRepo("Acme/Gadget/skills/celery")).rejects.toThrow(
      "database failed"
    );
    expect(state.invalidations).toEqual([]);
    expect(await fetchRepoTree("Acme", "Gadget")).toEqual(oldTree);
  });
});
