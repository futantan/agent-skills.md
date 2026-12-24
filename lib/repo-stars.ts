// How often the scheduled job calls /api/sync-repo.
const SYNC_INTERVAL_MS = 15 * 60 * 1000;
// One GraphQL request answers for this many repositories.
const BATCH_SIZE = 80;

export type RepoStars = { url: string; stars: number; forks: number };

// The repositories whose turn it is. The clock picks the batch, so nothing has
// to be stored; one batch per call goes through 7,680 repositories in a day.
export function starBatch(urls: string[], now: number) {
  const batches = Math.ceil(urls.length / BATCH_SIZE);
  if (batches === 0) {
    return [];
  }
  const start = (Math.floor(now / SYNC_INTERVAL_MS) % batches) * BATCH_SIZE;
  return urls.slice(start, start + BATCH_SIZE);
}

// Stars and forks as GitHub reports them now. A repository GitHub does not find
// is left out.
export async function fetchRepoStars(
  urls: string[],
  token: string
): Promise<RepoStars[]> {
  const fields = urls.map((url, index) => {
    const [owner, name] = new URL(url).pathname.split("/").filter(Boolean);
    return `r${index}: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) { stargazerCount forkCount }`;
  });
  const response = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ query: `{ ${fields.join("\n")} }` }),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  // With some repositories missing, GitHub sends data and errors together.
  const { data } = (await response.json()) as {
    data?: Record<
      string,
      { stargazerCount: number; forkCount: number } | null
    > | null;
  };
  if (!response.ok || !data) {
    throw new Error(`GitHub GraphQL answered ${response.status} without data.`);
  }
  return urls.flatMap((url, index) => {
    const repo = data[`r${index}`];
    return repo
      ? [{ url, stars: repo.stargazerCount, forks: repo.forkCount }]
      : [];
  });
}
