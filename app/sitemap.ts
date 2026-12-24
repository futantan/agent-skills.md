import { fetchSitemapEntries } from "@/lib/sitemap-queries";
import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic";

// A crawler fetches only so many pages a day, so Google's sitemap leaves out
// the skill pages no reader has used. They stay indexable and linked, and
// /sitemap-all.xml lists them for IndexNow.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { pages, skills } = await fetchSitemapEntries();
  return [
    ...pages,
    ...skills
      .filter(({ focused }) => focused)
      .map(({ url, lastModified }) => ({ url, lastModified })),
  ];
}
