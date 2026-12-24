import { fetchSitemapEntries } from "@/lib/sitemap-queries";

export const dynamic = "force-dynamic";

// Every indexable page. scripts/indexnow.ts reads it. robots.txt and the
// pages leave it out on purpose: Google is given /sitemap.xml.
export async function GET() {
  const { pages, skills } = await fetchSitemapEntries();
  // Every path is percent-encoded, so no URL holds a character XML reserves.
  const urls = [...pages, ...skills].map(
    ({ url, lastModified }) =>
      `<url><loc>${url}</loc>${
        lastModified ? `<lastmod>${lastModified.toISOString()}</lastmod>` : ""
      }</url>`
  );
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>
`,
    { headers: { "Content-Type": "application/xml" } }
  );
}
