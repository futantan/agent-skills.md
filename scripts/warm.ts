// Requests the pages whose data every other page shares, so the first crawler
// after a deploy does not wait for them. A deploy empties the cache: the home
// page has taken 36 seconds on its first request and 2 on the next. Run it
// once `builtAt` at /api/health shows the new build.
//
//   pnpm warm

import { absoluteUrl } from "@/lib/site-config";

// Not in the sitemap, and read by agents.
const EXTRA_PATHS = ["/llms.txt", "/api/v1/skills"];

// One page of each kind stands for the rest: its first request fills what the
// kind shares.
const PAGE_KINDS = [
  /^\/skills\/[^/]+\/[^/]+\/.+/,
  /^\/skill\/.+/,
  /^\/repos\/[^/]+\/.+/,
  /^\/authors\/.+/,
];

// A page that takes longer was not worth waiting for: the next one may answer.
const PAGE_TIMEOUT_MS = 120_000;

const seconds = (milliseconds: number) => (milliseconds / 1000).toFixed(1);

// Status 0 stands for a request that got no whole answer: a connection cut
// on the way must not end the run, the pages after it still need their
// request.
async function timed(url: string) {
  const start = performance.now();
  const answer = await fetch(url, {
    redirect: "manual",
    signal: AbortSignal.timeout(PAGE_TIMEOUT_MS),
  })
    .then(async (response) => ({
      status: response.status,
      body: await response.text(),
    }))
    .catch(() => ({ status: 0, body: "" }));
  const result = { url, ...answer, milliseconds: performance.now() - start };
  // Printed as it comes, so a run that is stopped shows how far it got.
  console.log(
    `${result.status || "cut"} ${seconds(result.milliseconds).padStart(5)} s ${new URL(url).pathname}`
  );
  return result;
}

async function main() {
  const sitemap = await timed(absoluteUrl("/sitemap.xml"));
  if (sitemap.status !== 200) {
    throw new Error(
      sitemap.status
        ? `Sitemap answered ${sitemap.status}.`
        : "Sitemap did not arrive."
    );
  }
  const paths = [...sitemap.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    ([, url]) => new URL(url.replaceAll("&amp;", "&")).pathname
  );
  const hubs = paths.filter(
    (path) => !PAGE_KINDS.some((kind) => kind.test(path))
  );
  const samples = PAGE_KINDS.flatMap(
    (kind) => paths.find((path) => kind.test(path)) ?? []
  );

  const results = [sitemap];
  // One at a time: the point is to fill the cache, not to load the server.
  for (const path of [...hubs, ...EXTRA_PATHS, ...samples]) {
    results.push(await timed(absoluteUrl(path)));
  }

  const failed = results.filter(({ status }) => status !== 200);
  const total = results.reduce((sum, result) => sum + result.milliseconds, 0);
  console.log(
    `${results.length} pages in ${seconds(total)} s, ${failed.length} not 200.`
  );
  if (failed.length) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Unknown failure");
  process.exitCode = 1;
});
