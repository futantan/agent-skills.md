import { resolveSkillPrefixFromTree } from "@/lib/skill-path";
import { timedCache } from "@/lib/timed-cache";

const API_BASE = "https://api.github.com";

export type RepoTreeEntry = {
  path: string;
  type: "blob" | "tree";
  sha: string;
  size?: number;
};

export type FileNode = {
  name: string;
  path: string;
  type: "file" | "dir";
  size?: number;
  children?: FileNode[];
};

type RepoTreeResponse = {
  tree: RepoTreeEntry[];
  truncated: boolean;
};

// Every skill page a browser opens and every zip download asks for its
// repository's tree. Kept in memory, a repository costs one GitHub request an
// hour however many of its skills are opened. Next's data cache cannot do
// this for the largest repositories: it refuses anything over 2 MB.
const cachedRepoTree = timedCache<RepoTreeEntry[]>({
  ttlMs: 60 * 60 * 1000,
  errorTtlMs: 10 * 60 * 1000,
  // About 250 bytes an entry; the largest tree GitHub returns has 100,000.
  maxWeight: 300_000,
  weigh: (entries) => entries.length,
});

// GitHub treats owner and repository names case-insensitively.
const repoKey = (owner: string, repo: string) =>
  `${owner}/${repo}`.toLowerCase();

export function repoFilesCacheTag(owner: string, repo: string) {
  return `github-repo-files:${repoKey(owner, repo)}`;
}

// After a repository is read again its remembered tree is out of date, for
// every token that asked for it.
export function forgetRepoTree(owner: string, repo: string) {
  const prefix = `${repoKey(owner, repo)}\n`;
  cachedRepoTree.forget((key) => key.startsWith(prefix));
}

class TruncatedTreeError extends Error {}

// With a folder, only what it holds. Paths count from the repository either way.
export function fetchRepoTree(
  owner: string,
  repo: string,
  token?: string,
  folder?: string
): Promise<RepoTreeEntry[]> {
  // A caller's own token may see what the site's token does not.
  const key = `${repoKey(owner, repo)}\n${token ?? ""}\n${folder ?? ""}`;
  return cachedRepoTree(key, async () => {
    const headers = token ? { Authorization: `Bearer ${token}` } : undefined;
    // HEAD is the default branch, without asking for its name first.
    const tree = folder ? encodeURIComponent(`HEAD:${folder}`) : "HEAD";
    const treeResponse = await getJson<RepoTreeResponse>(
      `${API_BASE}/repos/${owner}/${repo}/git/trees/${tree}?recursive=1`,
      headers,
      { cache: "no-store" }
    );

    if (treeResponse.truncated) {
      throw new TruncatedTreeError("Repository tree is too large to fetch.");
    }

    return treeResponse.tree.map(({ path, type, sha, size }) => ({
      path: folder ? `${folder}/${path}` : path,
      type,
      sha,
      size,
    }));
  });
}

// The folder of a skill, and entries that include all its files. bodyPath is
// where its SKILL.md was last read; without it, or once the file has moved, the
// folder is looked for in the tree. GitHub cuts the tree of a very large
// repository short, and then the folder alone is read.
export async function fetchSkillFolder({
  owner,
  repo,
  basePath,
  skillDir,
  bodyPath,
  token,
}: {
  owner: string;
  repo: string;
  basePath: string;
  skillDir: string;
  bodyPath: string | null;
  token?: string;
}) {
  const folder = bodyPath?.split("/").slice(0, -1).join("/");
  const entries = await fetchRepoTree(owner, repo, token).catch((error) => {
    if (folder && error instanceof TruncatedTreeError) {
      return fetchRepoTree(owner, repo, token, folder);
    }
    throw error;
  });
  const prefix =
    folder && entries.some(({ path }) => path === bodyPath)
      ? folder
      : resolveSkillPrefixFromTree({ entries, basePath, skillDir });
  return { entries, prefix };
}

export async function fetchBlobContent(
  owner: string,
  repo: string,
  sha: string,
  token?: string
): Promise<{ content: string; encoding: string; size: number }> {
  const headers = token ? { Authorization: `Bearer ${token}` } : undefined;
  return getJson(
    `${API_BASE}/repos/${owner}/${repo}/git/blobs/${sha}`,
    headers
  );
}

export async function fetchFileContent(
  owner: string,
  repo: string,
  path: string,
  token?: string
): Promise<{
  content?: string;
  encoding?: string;
  size: number;
  type: string;
}> {
  const headers = token ? { Authorization: `Bearer ${token}` } : undefined;
  return getJson(
    `${API_BASE}/repos/${owner}/${repo}/contents/${path}`,
    headers,
    { next: { revalidate: 3600, tags: [repoFilesCacheTag(owner, repo)] } }
  );
}

export function buildFileTree(entries: RepoTreeEntry[], prefix: string) {
  const normalizedPrefix = prefix.replace(/\/+$/, "");
  const prefixWithSlash = `${normalizedPrefix}/`;
  const rootName = normalizedPrefix.split("/").pop() ?? normalizedPrefix;
  const root: FileNode = {
    name: rootName,
    path: normalizedPrefix,
    type: "dir",
    children: [],
  };

  for (const entry of entries) {
    if (!entry.path.startsWith(prefixWithSlash)) {
      continue;
    }

    const relativePath = entry.path.slice(prefixWithSlash.length);
    if (!relativePath) {
      continue;
    }

    const parts = relativePath.split("/");
    let current = root;

    for (let index = 0; index < parts.length; index += 1) {
      const part = parts[index];
      const isLast = index === parts.length - 1;
      const nextPath = `${current.path}/${part}`;
      const children = current.children ?? [];
      current.children = children;

      if (isLast) {
        if (entry.type === "tree") {
          if (!children.some((node) => node.path === nextPath)) {
            children.push({
              name: part,
              path: nextPath,
              type: "dir",
              children: [],
            });
          }
        } else {
          children.push({
            name: part,
            path: nextPath,
            type: "file",
            size: entry.size,
          });
        }
      } else {
        let nextDir = children.find((node) => node.path === nextPath);
        if (!nextDir) {
          nextDir = {
            name: part,
            path: nextPath,
            type: "dir",
            children: [],
          };
          children.push(nextDir);
        }
        current = nextDir;
      }
    }
  }

  sortTree(root);
  return root;
}

function sortTree(node: FileNode) {
  if (!node.children?.length) {
    return;
  }

  node.children.sort((a, b) => {
    if (a.type !== b.type) {
      return a.type === "dir" ? -1 : 1;
    }
    return a.name.localeCompare(b.name);
  });

  for (const child of node.children) {
    sortTree(child);
  }
}

async function getJson<T>(
  url: string,
  headers?: Record<string, string>,
  caching: RequestInit = { next: { revalidate: 3600 } }
) {
  const response = await fetch(url, {
    headers: {
      Accept: "application/vnd.github+json",
      "User-Agent": "agent-skills",
      ...headers,
    },
    ...caching,
  });
  if (!response.ok) {
    await response.text();
    console.warn(`GitHub API ${response.status} for ${url}`);
    throw new Error(
      `Failed to fetch ${url}: ${response.status} ${response.statusText}`
    );
  }
  return response.json() as Promise<T>;
}
