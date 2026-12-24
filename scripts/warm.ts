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

const seconds = (milliseconds: number) => (milliseconds / 1000).toFixed(1);

async function timed(url: string) {
  const start = performance.now();
  const response = await fetch(url, { redirect: "manual" });
  const body = await response.text();
  return {
    url,
    status: response.status,
    milliseconds: performance.now() - start,
    body,
  };
}

async function main() {
  const sitemap = await timed(absoluteUrl("/sitemap.xml"));
  if (sitemap.status !== 200) {
    throw new Error(`Sitemap answered ${sitemap.status}.`);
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

  for (const { url, status, milliseconds } of results) {
    console.log(
      `${status} ${seconds(milliseconds).padStart(5)} s ${new URL(url).pathname}`
    );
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
