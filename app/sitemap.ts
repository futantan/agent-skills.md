import { fetchSitemapSkills } from "@/lib/browse-queries";
import { absoluteUrl } from "@/lib/site-config";
import { skillPath } from "@/lib/skill-seo";
import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const skills = (await fetchSitemapSkills()).map(({ id, lastModified }) => ({
    url: absoluteUrl(skillPath(id)),
    lastModified: new Date(lastModified),
  }));
  const lastModified = new Date(
    Math.max(...skills.map((skill) => skill.lastModified.getTime()))
  );

  return [
    { url: absoluteUrl("/"), lastModified },
    { url: absoluteUrl("/skills"), lastModified },
    { url: absoluteUrl("/authors"), lastModified },
    { url: absoluteUrl("/tags"), lastModified },
    ...skills,
  ];
}
