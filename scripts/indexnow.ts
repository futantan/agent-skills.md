// Submits every indexable URL to IndexNow, which Bing and the engines that
// share its index read. The list is /sitemap-all.xml: /sitemap.xml leaves out
// most skill pages. Run it after a deploy that adds or changes pages; the
// deployed site must serve the same INDEXNOW_KEY at /indexnow-key.txt.
//
//   pnpm indexnow            submit
//   pnpm indexnow --dry-run  count the URLs, submit nothing

import { absoluteUrl, siteConfig } from "@/lib/site-config";

const ENDPOINT = "https://api.indexnow.org/indexnow";
const MAX_URLS_PER_POST = 10_000;

async function readSitemapUrls() {
  const response = await fetch(absoluteUrl("/sitemap-all.xml"));
  if (!response.ok) {
    throw new Error(`Sitemap answered ${response.status}.`);
  }
  const xml = await response.text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) =>
    url.replaceAll("&amp;", "&")
  );
}

async function main() {
  const key = process.env.INDEXNOW_KEY;
  if (!key) {
    throw new Error("Set INDEXNOW_KEY: 8 to 128 letters, digits or dashes.");
  }

  const urls = await readSitemapUrls();
  if (process.argv.includes("--dry-run")) {
    console.log(`Would submit ${urls.length} URLs.`);
    return;
  }

  for (let start = 0; start < urls.length; start += MAX_URLS_PER_POST) {
    const urlList = urls.slice(start, start + MAX_URLS_PER_POST);
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host: new URL(siteConfig.site.url).host,
        key,
        keyLocation: absoluteUrl("/indexnow-key.txt"),
        urlList,
      }),
    });
    // 200 is accepted; 202 is accepted with the key still to be checked.
    if (response.status !== 200 && response.status !== 202) {
      throw new Error(
        `IndexNow answered ${response.status} for URLs ${start + 1} to ${start + urlList.length}.`
      );
    }
    console.log(`Submitted ${urlList.length} URLs (${response.status}).`);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Unknown failure");
  process.exitCode = 1;
});
