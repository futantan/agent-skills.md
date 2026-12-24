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

export function fetchRepoTree(
  owner: string,
  repo: string,
  token?: string
): Promise<RepoTreeEntry[]> {
  // A caller's own token may see what the site's token does not.
  const key = `${repoKey(owner, repo)}\n${token ?? ""}`;
  return cachedRepoTree(key, async () => {
    const headers = token ? { Authorization: `Bearer ${token}` } : undefined;
    // HEAD is the default branch, without asking for its name first.
    const treeResponse = await getJson<RepoTreeResponse>(
      `${API_BASE}/repos/${owner}/${repo}/git/trees/HEAD?recursive=1`,
      headers,
      { cache: "no-store" }
    );

    if (treeResponse.truncated) {
      throw new Error("Repository tree is too large to fetch.");
    }

    return treeResponse.tree.map(({ path, type, sha, size }) => ({
      path,
      type,
      sha,
      size,
    }));
  });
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

export function buildFileTree(
  entries: RepoTreeEntry[],
  prefix: string,
  rootName?: string
) {
  const normalizedPrefix = prefix.replace(/\/+$/, "");
  const prefixWithSlash = normalizedPrefix ? `${normalizedPrefix}/` : "";
  const root: FileNode = {
    name: rootName ?? (normalizedPrefix.split("/").pop() || "root"),
    path: normalizedPrefix,
    type: "dir",
    children: [],
  };

  for (const entry of entries) {
    if (prefixWithSlash && !entry.path.startsWith(prefixWithSlash)) {
      continue;
    }

    const relativePath = prefixWithSlash
      ? entry.path.slice(prefixWithSlash.length)
      : entry.path;
    if (!relativePath) {
      continue;
    }

    const parts = relativePath.split("/");
    let current = root;

    for (let index = 0; index < parts.length; index += 1) {
      const part = parts[index];
      const isLast = index === parts.length - 1;
      const nextPath = current.path ? `${current.path}/${part}` : part;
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
